const crypto = require("crypto");
const express = require("express");
const QRCode = require("qrcode");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

const PAYMENT_EXPIRY_MINUTES = 30;
const VALID_METHODS = [
  "QRIS",
  "E-Wallet",
  "Bank Transfer",
  "Virtual Account",
];

function getPositiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function generatePaymentCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  let code = "ONP";
  for (let i = 0; i < 7; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code; // 10-character alphanumeric code, e.g. ONP8K4M9X2
}

function buildQrisPayload({ paymentCode, amount, locationName, slotNumber }) {
  const cleanMerchant = String(locationName || "ON-PARK SMART PARKING")
    .toUpperCase()
    .slice(0, 25);
  return [
    "000201010212",
    "26580014ID.CO.ONPARK.QRIS",
    `011893600914${paymentCode}`,
    "52047523",
    "5303360",
    `54${String(String(amount).length).padStart(2, "0")}${amount}`,
    "5802ID",
    `59${String(cleanMerchant.length).padStart(2, "0")}${cleanMerchant}`,
    "6007JAKARTA",
    `62180510${paymentCode}0704${String(slotNumber || "S01").slice(0, 4)}`,
    "6304A1B2",
  ].join("");
}

async function getReservationForUser(reservationId, user) {
  let query = `
    SELECT
      r.*,
      ps.slot_number,
      pl.name AS parking_name,
      pl.price_per_hour
    FROM reservations r
    JOIN parking_slots ps ON ps.id = r.parking_slot_id
    JOIN parking_locations pl ON pl.id = ps.parking_location_id
    WHERE r.id = ?
  `;
  const params = [reservationId];

  if (user.role === "client") {
    query += " AND r.user_id = ?";
    params.push(user.id);
  }

  return db.get(query, params);
}

// POST /api/reservations/:id/payments — Generates QRIS + unique payment_code + expires_at (Evaluasi 3)
router.post(
  "/reservations/:id/payments",
  authorizeRoles("client"),
  async (req, res, next) => {
    try {
      const reservationId = getPositiveId(req.params.id);
      const { payment_method = "QRIS", force_new = false } = req.body || {};

      if (!reservationId || !VALID_METHODS.includes(payment_method)) {
        return res.status(400).json({
          error: "Provide a valid reservation ID and payment method.",
          message: "Provide a valid reservation ID and payment method.",
        });
      }

      const reservation = await getReservationForUser(reservationId, req.user);

      if (!reservation) {
        return res.status(404).json({
          error: "Reservation not found.",
          message: "Reservation not found.",
        });
      }

      if (reservation.status !== "confirmed") {
        return res.status(409).json({
          error: "This reservation is already paid or cancelled.",
          message: "This reservation is already paid or cancelled.",
        });
      }

      // Reuse active non-expired pending QRIS invoice unless force_new is requested
      if (!force_new) {
        const existingPending = await db.get(
          `
            SELECT *
            FROM payments
            WHERE reservation_id = ?
              AND payment_status = 'pending'
              AND payment_verified = 0
            ORDER BY id DESC
            LIMIT 1
          `,
          [reservationId]
        );

        if (
          existingPending &&
          existingPending.expires_at &&
          Date.parse(existingPending.expires_at) > Date.now()
        ) {
          if (existingPending.payment_method !== payment_method) {
            await db.run(
              "UPDATE payments SET payment_method = ? WHERE id = ?",
              [payment_method, existingPending.id]
            );
            existingPending.payment_method = payment_method;
          }
          return res.status(200).json({
            message:
              "Active QRIS payment invoice retrieved. Scan QRIS and verify before expiry.",
            payment: existingPending,
          });
        }
      }

      const start = Date.parse(reservation.start_time);
      const end = Date.parse(reservation.end_time);

      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        return res.status(400).json({
          error: "Reservation time information is invalid.",
          message: "Reservation time information is invalid.",
        });
      }

      // Expire any stale pending payments for this reservation
      await db.run(
        "UPDATE payments SET payment_status = 'failed' WHERE reservation_id = ? AND payment_status = 'pending'",
        [reservationId]
      );

      const durationHours = (end - start) / 3600000;
      const amount = Math.max(
        1000,
        Math.round(durationHours * Number(reservation.price_per_hour || 0))
      );

      let paymentCode = generatePaymentCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const clash = await db.get(
          "SELECT id FROM payments WHERE payment_code = ?",
          [paymentCode]
        );
        if (!clash) break;
        paymentCode = generatePaymentCode();
      }

      const expiresAt = new Date(
        Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000
      ).toISOString();

      const qrisPayload = buildQrisPayload({
        paymentCode,
        amount,
        locationName: reservation.parking_name,
        slotNumber: reservation.slot_number,
      });

      const qrCodeDataUrl = await QRCode.toDataURL(qrisPayload, {
        width: 320,
        margin: 2,
        color: {
          dark: "#2B261F",
          light: "#FFFFFF",
        },
      });

      const result = await db.run(
        `
          INSERT INTO payments (
            reservation_id,
            amount,
            payment_method,
            payment_status,
            payment_code,
            qr_code_url,
            expires_at,
            payment_verified,
            paid_at
          )
          VALUES (?, ?, ?, 'pending', ?, ?, ?, 0, NULL)
        `,
        [
          reservationId,
          amount,
          payment_method,
          paymentCode,
          qrCodeDataUrl,
          expiresAt,
        ]
      );

      const payment = await db.get("SELECT * FROM payments WHERE id = ?", [
        result.lastInsertRowid,
      ]);

      res.status(201).json({
        message:
          "QRIS payment generated. Scan the QR code and verify using your payment code before it expires.",
        payment,
      });
    } catch (error) {
      console.error("Payment creation error:", error);
      next(error);
    }
  }
);

async function verifyPaymentRecord(payment, req, res) {
  if (!payment) {
    return res.status(404).json({
      error: "Payment invoice not found.",
      message: "Payment invoice not found.",
    });
  }

  if (req.user.role === "client" && payment.user_id !== req.user.id) {
    return res.status(404).json({
      error: "Payment invoice not found.",
      message: "Payment invoice not found.",
    });
  }

  if (payment.payment_status === "paid" && Number(payment.payment_verified) === 1) {
    return res.json({
      message: "Payment is already verified.",
      payment,
    });
  }

  if (
    payment.expires_at &&
    Date.parse(payment.expires_at) <= Date.now()
  ) {
    await db.run(
      "UPDATE payments SET payment_status = 'failed' WHERE id = ?",
      [payment.id]
    );
    return res.status(410).json({
      error:
        "This QRIS payment code has expired. Please generate a new QRIS code.",
      message:
        "This QRIS payment code has expired. Please generate a new QRIS code.",
    });
  }

  const submittedCode = String(req.body?.payment_code || "")
    .trim()
    .toUpperCase();

  // Clients must authenticate the transaction with the unique payment code
  if (req.user.role === "client") {
    if (
      !submittedCode ||
      submittedCode !== String(payment.payment_code || "").toUpperCase()
    ) {
      return res.status(400).json({
        error:
          "Invalid payment code. Enter the exact 10-character Payment Code shown below your QRIS to verify payment.",
        message:
          "Invalid payment code. Enter the exact 10-character Payment Code shown below your QRIS to verify payment.",
      });
    }
  }

  const paidAtIso = new Date().toISOString();

  await db.run(
    `
      UPDATE payments
      SET payment_status = 'paid', payment_verified = 1, paid_at = ?
      WHERE id = ?
    `,
    [paidAtIso, payment.id]
  );

  await db.run("UPDATE reservations SET status = 'paid' WHERE id = ?", [
    payment.reservation_id,
  ]);

  const updatedPayment = await db.get("SELECT * FROM payments WHERE id = ?", [
    payment.id,
  ]);

  return res.json({
    message: "QRIS payment verified successfully! Your reservation is now Paid.",
    payment: updatedPayment,
  });
}

// POST /api/payments/:id/verify — Verify payment by payment ID
router.post("/payments/:id/verify", async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid payment ID.",
        message: "Invalid payment ID.",
      });
    }

    const payment = await db.get(
      `
        SELECT p.*, r.user_id
        FROM payments p
        JOIN reservations r ON r.id = p.reservation_id
        WHERE p.id = ?
      `,
      [id]
    );

    await verifyPaymentRecord(payment, req, res);
  } catch (error) {
    next(error);
  }
});

// POST /api/reservations/:id/payments/verify — Verify latest pending payment for reservation
router.post("/reservations/:id/payments/verify", async (req, res, next) => {
  try {
    const reservationId = getPositiveId(req.params.id);
    if (!reservationId) {
      return res.status(400).json({
        error: "Invalid reservation ID.",
        message: "Invalid reservation ID.",
      });
    }

    const payment = await db.get(
      `
        SELECT p.*, r.user_id
        FROM payments p
        JOIN reservations r ON r.id = p.reservation_id
        WHERE p.reservation_id = ?
        ORDER BY p.id DESC
        LIMIT 1
      `,
      [reservationId]
    );

    await verifyPaymentRecord(payment, req, res);
  } catch (error) {
    next(error);
  }
});

// GET /api/reservations/:id/payments
router.get("/reservations/:id/payments", async (req, res, next) => {
  try {
    const reservationId = getPositiveId(req.params.id);
    if (!reservationId) {
      return res.status(400).json({
        error: "Invalid reservation ID.",
        message: "Invalid reservation ID.",
      });
    }

    const reservation = await getReservationForUser(reservationId, req.user);
    if (!reservation) {
      return res.status(404).json({
        error: "Reservation not found.",
        message: "Reservation not found.",
      });
    }

    const payments = await db.all(
      `
        SELECT *
        FROM payments
        WHERE reservation_id = ?
        ORDER BY id DESC
      `,
      [reservationId]
    );

    res.json(payments);
  } catch (error) {
    next(error);
  }
});

// GET /api/payments/:id
router.get("/payments/:id", async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid payment ID.",
        message: "Invalid payment ID.",
      });
    }

    const payment = await db.get(
      `
        SELECT p.*, r.user_id
        FROM payments p
        JOIN reservations r ON r.id = p.reservation_id
        WHERE p.id = ?
      `,
      [id]
    );

    if (
      !payment ||
      (req.user.role === "client" && payment.user_id !== req.user.id)
    ) {
      return res.status(404).json({
        error: "Payment not found.",
        message: "Payment not found.",
      });
    }

    res.json(payment);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
