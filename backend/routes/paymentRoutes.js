const express = require("express");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

function getPositiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function getReservationForUser(reservationId, user) {
  let query = `
    SELECT
      r.*,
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

// POST /api/reservations/:id/payments
router.post(
  "/reservations/:id/payments",
  authorizeRoles("client"),
  async (req, res, next) => {
    try {
      const reservationId = getPositiveId(req.params.id);
      const { payment_method } = req.body || {};

      const validMethods = [
        "E-Wallet",
        "Bank Transfer",
        "Virtual Account",
        "Cash",
      ];

      if (!reservationId || !validMethods.includes(payment_method)) {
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
          error: "This reservation is not eligible for payment.",
          message: "This reservation is not eligible for payment.",
        });
      }

      const start = Date.parse(reservation.start_time);
      const end = Date.parse(reservation.end_time);

      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        return res.status(400).json({
          error: "Reservation time information is invalid.",
          message: "Reservation time information is invalid.",
        });
      }

      const durationHours = (end - start) / 3600000;
      const amount = Math.round(durationHours * reservation.price_per_hour);

      const result = await db.run(
        `
          INSERT INTO payments (
            reservation_id,
            amount,
            payment_method,
            payment_status,
            paid_at
          )
          VALUES (?, ?, ?, 'paid', CURRENT_TIMESTAMP)
        `,
        [reservationId, amount, payment_method]
      );

      await db.run("UPDATE reservations SET status = 'paid' WHERE id = ?", [
        reservationId,
      ]);

      const payment = await db.get("SELECT * FROM payments WHERE id = ?", [
        result.lastInsertRowid,
      ]);

      res.status(201).json({
        message: "Simulated payment recorded successfully.",
        payment,
      });
    } catch (error) {
      console.error("Payment error:", error);
      next(error);
    }
  }
);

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
