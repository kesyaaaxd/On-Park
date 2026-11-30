const express = require("express");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

const VALID_VEHICLE_TYPES = ["motor", "mobil"];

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
    ps.vehicle_type AS slot_vehicle_type,
    ps.parking_location_id,
    pl.name AS parking_name,
    pl.address AS parking_address,
    pl.price_per_hour,
    pl.image_url AS parking_image_url,
    pl.latitude AS parking_latitude,
    pl.longitude AS parking_longitude,
    (
      SELECT p.id
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_id,
    (
      SELECT p.payment_method
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_method,
    (
      SELECT p.amount
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_amount,
    (
      SELECT p.payment_status
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_status,
    (
      SELECT p.payment_code
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_code,
    (
      SELECT p.qr_code_url
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS qr_code_url,
    (
      SELECT p.expires_at
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_expires_at,
    (
      SELECT p.payment_verified
      FROM payments p
      WHERE p.reservation_id = r.id
      ORDER BY p.id DESC
      LIMIT 1
    ) AS payment_verified,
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

// POST /api/reservations (client — validates vehicle_type & matches slot)
router.post("/", authorizeRoles("client"), async (req, res, next) => {
  try {
    const {
      parking_slot_id,
      parking_location_id,
      start_time,
      end_time,
      vehicle_number,
      vehicle_type = "mobil",
    } = req.body || {};

    const normalizedVehicleType = String(vehicle_type || "").toLowerCase();
    if (!VALID_VEHICLE_TYPES.includes(normalizedVehicleType)) {
      return res.status(400).json({
        error: "Please choose a valid vehicle type ('motor' or 'mobil').",
        message: "Please choose a valid vehicle type ('motor' or 'mobil').",
      });
    }

    if (
      typeof start_time !== "string" ||
      typeof end_time !== "string" ||
      typeof vehicle_number !== "string" ||
      !vehicle_number.trim()
    ) {
      return res.status(400).json({
        error: "Provide a valid time range and vehicle plate number.",
        message: "Provide a valid time range and vehicle plate number.",
      });
    }

    const start = Date.parse(start_time);
    const end = Date.parse(end_time);

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      start < Date.now() - 5 * 60 * 1000
    ) {
      return res.status(400).json({
        error:
          "End time must be after start time, and start time cannot be in the past.",
        message:
          "End time must be after start time, and start time cannot be in the past.",
      });
    }

    let slot = null;
    const requestedSlotId = getPositiveId(parking_slot_id);
    const requestedLocationId = getPositiveId(parking_location_id);

    if (requestedSlotId) {
      slot = await db.get(
        `
          SELECT ps.*, pl.price_per_hour
          FROM parking_slots ps
          JOIN parking_locations pl ON pl.id = ps.parking_location_id
          WHERE ps.id = ?
        `,
        [requestedSlotId]
      );

      if (!slot) {
        return res.status(404).json({
          error: "Parking slot not found.",
          message: "Parking slot not found.",
        });
      }

      const slotVehicleType = String(slot.vehicle_type || "mobil").toLowerCase();
      if (slotVehicleType !== normalizedVehicleType) {
        return res.status(400).json({
          error: `Slot ${slot.slot_number} is designated for ${slotVehicleType} vehicles, not ${normalizedVehicleType}.`,
          message: `Slot ${slot.slot_number} is designated for ${slotVehicleType} vehicles, not ${normalizedVehicleType}.`,
        });
      }
    } else if (requestedLocationId) {
      slot = await db.get(
        `
          SELECT ps.*, pl.price_per_hour
          FROM parking_slots ps
          JOIN parking_locations pl ON pl.id = ps.parking_location_id
          WHERE ps.parking_location_id = ?
            AND ps.status = 'available'
            AND ps.vehicle_type = ?
          ORDER BY ps.slot_number
          LIMIT 1
        `,
        [requestedLocationId, normalizedVehicleType]
      );

      if (!slot) {
        return res.status(409).json({
          error: `No available ${normalizedVehicleType} slots at this location.`,
          message: `No available ${normalizedVehicleType} slots at this location.`,
        });
      }
    } else {
      return res.status(400).json({
        error: "Please select an available parking slot.",
        message: "Please select an available parking slot.",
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
      [slot.id, end_time, start_time]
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
          vehicle_type,
          status
        )
        VALUES (?, ?, ?, ?, ?, ?, 'confirmed')
      `,
      [
        req.user.id,
        slot.id,
        start_time,
        end_time,
        vehicle_number.trim(),
        normalizedVehicleType,
      ]
    );

    await syncSlotAvailability(slot.id);

    const reservation = await db.get(
      `
        ${reservationQuery}
        WHERE r.id = ?
      `,
      [result.lastInsertRowid]
    );

    res.status(201).json({
      message: "Reservation created. Complete QRIS payment to finalize.",
      reservation,
    });
  } catch (error) {
    console.error("Reservation error:", error);
    next(error);
  }
});

// PUT /api/reservations/:id/cancel (client cancels own unpaid reservation)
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
        error: "Only unpaid reservations can be cancelled.",
        message: "Only unpaid reservations can be cancelled.",
      });
    }

    await db.run(
      "UPDATE payments SET payment_status = 'failed' WHERE reservation_id = ? AND payment_status = 'pending'",
      [id]
    );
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

// DELETE /api/reservations/:id (client deletes own unpaid/cancelled/completed reservation — Evaluasi 6)
router.delete("/:id", authorizeRoles("client"), async (req, res, next) => {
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
        error: "Reservation not found or does not belong to your account.",
        message: "Reservation not found or does not belong to your account.",
      });
    }

    if (reservation.status === "paid") {
      return res.status(409).json({
        error:
          "Active paid reservations cannot be deleted until parking is completed.",
        message:
          "Active paid reservations cannot be deleted until parking is completed.",
      });
    }

    const slotId = reservation.parking_slot_id;
    await db.run("DELETE FROM payments WHERE reservation_id = ?", [id]);
    await db.run("DELETE FROM reservations WHERE id = ? AND user_id = ?", [
      id,
      req.user.id,
    ]);
    await syncSlotAvailability(slotId);

    res.json({
      message: "Reservation deleted successfully.",
      deletedId: id,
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
