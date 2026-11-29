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

const reservationQuery = `
  SELECT
    r.*,
    u.username,
    u.full_name AS client_name,
    ps.slot_number,
    ps.parking_location_id,
    pl.name AS parking_name,
    pl.address AS parking_address,
    pl.price_per_hour,
    (
      SELECT p.payment_method
      FROM payments p
      WHERE p.reservation_id = r.id AND p.payment_status = 'paid'
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_method,
    (
      SELECT p.amount
      FROM payments p
      WHERE p.reservation_id = r.id AND p.payment_status = 'paid'
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_amount,
    (
      SELECT p.paid_at
      FROM payments p
      WHERE p.reservation_id = r.id AND p.payment_status = 'paid'
      ORDER BY p.id DESC
      LIMIT 1
    ) AS paid_at
  FROM reservations r
  JOIN users u ON u.id = r.user_id
  JOIN parking_slots ps ON ps.id = r.parking_slot_id
  JOIN parking_locations pl ON pl.id = ps.parking_location_id
`;

async function syncSlotAvailability(slotId) {
  const active = await db.get(
    `
      SELECT id
      FROM reservations
      WHERE parking_slot_id = ?
        AND status IN ('confirmed', 'paid')
      LIMIT 1
    `,
    [slotId]
  );

  if (active) {
    await db.run(
      `
        UPDATE parking_slots
        SET status = CASE WHEN status = 'occupied' THEN 'occupied' ELSE 'reserved' END
        WHERE id = ?
      `,
      [slotId]
    );
  } else {
    await db.run(
      `
        UPDATE parking_slots
        SET status = 'available'
        WHERE id = ? AND status IN ('reserved', 'occupied', 'held')
      `,
      [slotId]
    );
  }
}

// GET /api/reservations (admin)
router.get("/", authorizeRoles("admin"), async (req, res, next) => {
  try {
    const reservations = await db.all(`
      ${reservationQuery}
      ORDER BY r.id DESC
    `);

    res.json(reservations);
  } catch (error) {
    next(error);
  }
});

// GET /api/reservations/my (client — filtered by token user_id on server)
router.get("/my", authorizeRoles("client"), async (req, res, next) => {
  try {
    const reservations = await db.all(
      `
        ${reservationQuery}
        WHERE r.user_id = ?
        ORDER BY r.id DESC
      `,
      [req.user.id]
    );

    res.json(reservations);
  } catch (error) {
    next(error);
  }
});

// GET /api/reservations/:id
router.get("/:id", async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid reservation ID.",
        message: "Invalid reservation ID.",
      });
    }

    let query = `
      ${reservationQuery}
      WHERE r.id = ?
    `;
    const params = [id];

    if (req.user.role === "client") {
      query += " AND r.user_id = ?";
      params.push(req.user.id);
    }

    const reservation = await db.get(query, params);
    if (!reservation) {
      return res.status(404).json({
        error: "Reservation not found.",
        message: "Reservation not found.",
      });
    }

    res.json(reservation);
  } catch (error) {
    next(error);
  }
});

// POST /api/reservations (client)
router.post("/", authorizeRoles("client"), async (req, res, next) => {
  try {
    const { parking_slot_id, start_time, end_time, vehicle_number } =
      req.body || {};

    const slotId = getPositiveId(parking_slot_id);

    if (
      !slotId ||
      typeof start_time !== "string" ||
      typeof end_time !== "string" ||
      typeof vehicle_number !== "string" ||
      !vehicle_number.trim()
    ) {
      return res.status(400).json({
        error: "Provide a valid slot, time range, and vehicle number.",
        message: "Provide a valid slot, time range, and vehicle number.",
      });
    }

    const start = Date.parse(start_time);
    const end = Date.parse(end_time);

    // Allow a 5-minute grace window so booking "right now" never fails due to minor clock drift
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      start < Date.now() - 5 * 60 * 1000
    ) {
      return res.status(400).json({
        error: "End time must be after start time, and start time cannot be in the past.",
        message: "End time must be after start time, and start time cannot be in the past.",
      });
    }

    const slot = await db.get(
      `
        SELECT ps.*, pl.price_per_hour
        FROM parking_slots ps
        JOIN parking_locations pl ON pl.id = ps.parking_location_id
        WHERE ps.id = ?
      `,
      [slotId]
    );

    if (!slot) {
      return res.status(404).json({
        error: "Parking slot not found.",
        message: "Parking slot not found.",
      });
    }

    if (slot.status !== "available") {
      return res.status(409).json({
        error: "This parking slot is not currently available.",
        message: "This parking slot is not currently available.",
      });
    }

    const conflictingReservation = await db.get(
      `
        SELECT id
        FROM reservations
        WHERE parking_slot_id = ?
          AND status IN ('confirmed', 'paid')
          AND start_time < ?
          AND end_time > ?
        LIMIT 1
      `,
      [slotId, end_time, start_time]
    );

    if (conflictingReservation) {
      return res.status(409).json({
        error: "This slot already has a reservation during that period.",
        message: "This slot already has a reservation during that period.",
      });
    }

    const result = await db.run(
      `
        INSERT INTO reservations (
          user_id,
          parking_slot_id,
          start_time,
          end_time,
          vehicle_number,
          status
        )
        VALUES (?, ?, ?, ?, ?, 'confirmed')
      `,
      [req.user.id, slotId, start_time, end_time, vehicle_number.trim()]
    );

    await syncSlotAvailability(slotId);

    const reservation = await db.get(
      `
        ${reservationQuery}
        WHERE r.id = ?
      `,
      [result.lastInsertRowid]
    );

    res.status(201).json({
      message: "Reservation created.",
      reservation,
    });
  } catch (error) {
    console.error("Reservation error:", error);
    next(error);
  }
});

// PUT /api/reservations/:id/cancel (client)
router.put("/:id/cancel", authorizeRoles("client"), async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid reservation ID.",
        message: "Invalid reservation ID.",
      });
    }

    const reservation = await db.get(
      "SELECT * FROM reservations WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    if (!reservation) {
      return res.status(404).json({
        error: "Reservation not found.",
        message: "Reservation not found.",
      });
    }

    if (reservation.status !== "confirmed") {
      return res.status(409).json({
        error: "Only unpaid confirmed reservations can be cancelled.",
        message: "Only unpaid confirmed reservations can be cancelled.",
      });
    }

    await db.run("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [
      id,
    ]);
    await syncSlotAvailability(reservation.parking_slot_id);

    const updated = await db.get(`${reservationQuery} WHERE r.id = ?`, [id]);

    res.json({
      message: "Reservation cancelled.",
      reservation: updated,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/reservations/:id (admin updates reservation status)
router.put("/:id", authorizeRoles("admin"), async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const { status } = req.body || {};
    const normalizedStatus = String(status || "").toLowerCase();

    const validStatuses = ["confirmed", "paid", "completed", "cancelled"];

    if (!id || !validStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        error: "Provide a valid reservation ID and status.",
        message: "Provide a valid reservation ID and status.",
      });
    }

    const existing = await db.get("SELECT * FROM reservations WHERE id = ?", [
      id,
    ]);
    if (!existing) {
      return res.status(404).json({
        error: "Reservation not found.",
        message: "Reservation not found.",
      });
    }

    await db.run("UPDATE reservations SET status = ? WHERE id = ?", [
      normalizedStatus,
      id,
    ]);
    await syncSlotAvailability(existing.parking_slot_id);

    const reservation = await db.get(`${reservationQuery} WHERE r.id = ?`, [
      id,
    ]);

    res.json({
      message: "Reservation status updated.",
      reservation,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
