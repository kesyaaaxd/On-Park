const express = require("express");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

function getPositiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const LOCATION_SELECT = `
  SELECT
    pl.*,
    COUNT(ps.id) AS slot_count,
    COALESCE(
      SUM(CASE WHEN ps.status = 'available' THEN 1 ELSE 0 END),
      0
    ) AS available_slots
  FROM parking_locations pl
  LEFT JOIN parking_slots ps
    ON ps.parking_location_id = pl.id
`;

async function getLocationById(id) {
  return db.get(
    `
      ${LOCATION_SELECT}
      WHERE pl.id = ?
      GROUP BY pl.id
    `,
    [id]
  );
}

// GET /api/parking-locations (public so web, mobile & browser check can read locations)
router.get("/parking-locations", async (req, res, next) => {
  try {
    const { city, search } = req.query;
    const conditions = [];
    const params = [];

    if (typeof city === "string" && city.trim()) {
      conditions.push("LOWER(pl.address) = LOWER(?)");
      params.push(city.trim());
    }

    if (typeof search === "string" && search.trim()) {
      conditions.push(
        "(LOWER(pl.name) LIKE LOWER(?) OR LOWER(pl.address) LIKE LOWER(?))"
      );
      const pattern = `%${search.trim()}%`;
      params.push(pattern, pattern);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const locations = await db.all(
      `
        ${LOCATION_SELECT}
        ${whereClause}
        GROUP BY pl.id
        ORDER BY pl.id
      `,
      params
    );

    res.json(locations);
  } catch (error) {
    next(error);
  }
});

// GET /api/parking-locations/:id (public)
router.get("/parking-locations/:id", async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid location ID.",
        message: "Invalid location ID.",
      });
    }

    const location = await getLocationById(id);
    if (!location) {
      return res.status(404).json({
        error: "Parking location not found.",
        message: "Parking location not found.",
      });
    }

    res.json(location);
  } catch (error) {
    next(error);
  }
});

// POST /api/parking-locations (admin only)
router.post(
  "/parking-locations",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const { name, address, total_slots, price_per_hour } = req.body || {};
      const parsedSlots = Number(total_slots);
      const parsedPrice = Number(price_per_hour);

      if (
        typeof name !== "string" ||
        !name.trim() ||
        typeof address !== "string" ||
        !address.trim() ||
        !Number.isSafeInteger(parsedSlots) ||
        parsedSlots < 0 ||
        !Number.isFinite(parsedPrice) ||
        parsedPrice < 0
      ) {
        return res.status(400).json({
          error: "Provide valid location information.",
          message: "Provide valid location information.",
        });
      }

      const result = await db.run(
        `
          INSERT INTO parking_locations (name, address, total_slots, price_per_hour)
          VALUES (?, ?, ?, ?)
        `,
        [name.trim(), address.trim(), parsedSlots, parsedPrice]
      );

      const locationId = result.lastInsertRowid;
      const slotsToCreate = Math.min(parsedSlots, 200);

      for (let i = 1; i <= slotsToCreate; i++) {
        const slotNumber = `S-${String(i).padStart(2, "0")}`;
        await db.run(
          `
            INSERT INTO parking_slots (parking_location_id, slot_number, status)
            VALUES (?, ?, 'available')
          `,
          [locationId, slotNumber]
        );
      }

      const location = await getLocationById(locationId);

      res.status(201).json({
        message: "Parking location created.",
        location,
      });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/parking-locations/:id (admin only)
router.put(
  "/parking-locations/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const id = getPositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({
          error: "Invalid location ID.",
          message: "Invalid location ID.",
        });
      }

      const existing = await getLocationById(id);
      if (!existing) {
        return res.status(404).json({
          error: "Parking location not found.",
          message: "Parking location not found.",
        });
      }

      const {
        name = existing.name,
        address = existing.address,
        total_slots = existing.total_slots,
        price_per_hour = existing.price_per_hour,
      } = req.body || {};

      const parsedSlots = Number(total_slots);
      const parsedPrice = Number(price_per_hour);

      if (
        typeof name !== "string" ||
        !name.trim() ||
        typeof address !== "string" ||
        !address.trim() ||
        !Number.isSafeInteger(parsedSlots) ||
        parsedSlots < 0 ||
        !Number.isFinite(parsedPrice) ||
        parsedPrice < 0
      ) {
        return res.status(400).json({
          error: "Provide valid location information.",
          message: "Provide valid location information.",
        });
      }

      const countRow = await db.get(
        "SELECT COUNT(*) AS count FROM parking_slots WHERE parking_location_id = ?",
        [id]
      );
      const actualSlotCount = countRow ? countRow.count : 0;

      if (parsedSlots < actualSlotCount) {
        return res.status(400).json({
          error: `Total slots cannot be less than existing slot records (${actualSlotCount}).`,
          message: `Total slots cannot be less than existing slot records (${actualSlotCount}).`,
        });
      }

      await db.run(
        `
          UPDATE parking_locations
          SET name = ?, address = ?, total_slots = ?, price_per_hour = ?
          WHERE id = ?
        `,
        [name.trim(), address.trim(), parsedSlots, parsedPrice, id]
      );

      // Auto-create additional slots if total_slots was increased
      if (parsedSlots > actualSlotCount && parsedSlots <= 200) {
        let nextIndex = actualSlotCount + 1;
        let added = 0;
        const needed = parsedSlots - actualSlotCount;
        while (added < needed && nextIndex <= 500) {
          const candidate = `S-${String(nextIndex).padStart(2, "0")}`;
          const exists = await db.get(
            "SELECT id FROM parking_slots WHERE parking_location_id = ? AND slot_number = ?",
            [id, candidate]
          );
          if (!exists) {
            await db.run(
              "INSERT INTO parking_slots (parking_location_id, slot_number, status) VALUES (?, ?, 'available')",
              [id, candidate]
            );
            added++;
          }
          nextIndex++;
        }
      }

      res.json({
        message: "Parking location updated.",
        location: await getLocationById(id),
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/parking-locations/:id (admin only)
router.delete(
  "/parking-locations/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const id = getPositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({
          error: "Invalid location ID.",
          message: "Invalid location ID.",
        });
      }

      const existing = await getLocationById(id);
      if (!existing) {
        return res.status(404).json({
          error: "Parking location not found.",
          message: "Parking location not found.",
        });
      }

      const reservationRow = await db.get(
        `
          SELECT COUNT(*) AS count
          FROM reservations r
          JOIN parking_slots ps ON ps.id = r.parking_slot_id
          WHERE ps.parking_location_id = ?
        `,
        [id]
      );

      if (reservationRow && reservationRow.count > 0) {
        return res.status(409).json({
          error: "Cannot delete a location that has reservation history.",
          message: "Cannot delete a location that has reservation history.",
        });
      }

      await db.run("DELETE FROM parking_slots WHERE parking_location_id = ?", [
        id,
      ]);
      await db.run("DELETE FROM parking_locations WHERE id = ?", [id]);

      res.json({
        message: "Parking location deleted.",
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/parking-locations/:id/slots (public)
router.get("/parking-locations/:id/slots", async (req, res, next) => {
  try {
    const locationId = getPositiveId(req.params.id);
    if (!locationId) {
      return res.status(400).json({
        error: "Invalid location ID.",
        message: "Invalid location ID.",
      });
    }

    const location = await getLocationById(locationId);
    if (!location) {
      return res.status(404).json({
        error: "Parking location not found.",
        message: "Parking location not found.",
      });
    }

    const slots = await db.all(
      `
        SELECT *
        FROM parking_slots
        WHERE parking_location_id = ?
        ORDER BY slot_number
      `,
      [locationId]
    );

    res.json(slots);
  } catch (error) {
    next(error);
  }
});

// GET /api/parking-slots (public, optional ?location_id=)
router.get("/parking-slots", async (req, res, next) => {
  try {
    const locationId = req.query.location_id
      ? getPositiveId(req.query.location_id)
      : null;

    if (req.query.location_id && !locationId) {
      return res.status(400).json({
        error: "Invalid location ID.",
        message: "Invalid location ID.",
      });
    }

    const slots = locationId
      ? await db.all(
          `
            SELECT ps.*, pl.name AS parking_name
            FROM parking_slots ps
            JOIN parking_locations pl ON pl.id = ps.parking_location_id
            WHERE ps.parking_location_id = ?
            ORDER BY ps.slot_number
          `,
          [locationId]
        )
      : await db.all(
          `
            SELECT ps.*, pl.name AS parking_name
            FROM parking_slots ps
            JOIN parking_locations pl ON pl.id = ps.parking_location_id
            ORDER BY ps.parking_location_id, ps.slot_number
          `
        );

    res.json(slots);
  } catch (error) {
    next(error);
  }
});

// GET /api/parking-slots/:id (public)
router.get("/parking-slots/:id", async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({
        error: "Invalid slot ID.",
        message: "Invalid slot ID.",
      });
    }

    const slot = await db.get("SELECT * FROM parking_slots WHERE id = ?", [id]);
    if (!slot) {
      return res.status(404).json({
        error: "Parking slot not found.",
        message: "Parking slot not found.",
      });
    }

    res.json(slot);
  } catch (error) {
    next(error);
  }
});

// POST /api/parking-locations/:id/slots (admin only)
router.post(
  "/parking-locations/:id/slots",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const locationId = getPositiveId(req.params.id);
      const { slot_number, status = "available" } = req.body || {};

      if (!locationId) {
        return res.status(400).json({
          error: "Invalid location ID.",
          message: "Invalid location ID.",
        });
      }

      const location = await getLocationById(locationId);
      if (!location) {
        return res.status(404).json({
          error: "Parking location not found.",
          message: "Parking location not found.",
        });
      }

      const normalizedStatus = String(status).toLowerCase();
      const validStatuses = [
        "available",
        "held",
        "reserved",
        "occupied",
        "maintenance",
      ];

      if (
        typeof slot_number !== "string" ||
        !slot_number.trim() ||
        !validStatuses.includes(normalizedStatus)
      ) {
        return res.status(400).json({
          error: "Provide a valid slot number and status.",
          message: "Provide a valid slot number and status.",
        });
      }

      try {
        const result = await db.run(
          `
            INSERT INTO parking_slots (parking_location_id, slot_number, status)
            VALUES (?, ?, ?)
          `,
          [locationId, slot_number.trim(), normalizedStatus]
        );

        const countRow = await db.get(
          "SELECT COUNT(*) AS count FROM parking_slots WHERE parking_location_id = ?",
          [locationId]
        );
        if (countRow && countRow.count > location.total_slots) {
          await db.run(
            "UPDATE parking_locations SET total_slots = ? WHERE id = ?",
            [countRow.count, locationId]
          );
        }

        const slot = await db.get("SELECT * FROM parking_slots WHERE id = ?", [
          result.lastInsertRowid,
        ]);

        res.status(201).json({
          message: "Parking slot created.",
          slot,
        });
      } catch (error) {
        if (db.isUniqueConstraintError(error)) {
          return res.status(409).json({
            error: "That slot number already exists at this location.",
            message: "That slot number already exists at this location.",
          });
        }
        throw error;
      }
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/parking-slots/:id (admin only)
router.put(
  "/parking-slots/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const id = getPositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({
          error: "Invalid slot ID.",
          message: "Invalid slot ID.",
        });
      }

      const slot = await db.get("SELECT * FROM parking_slots WHERE id = ?", [
        id,
      ]);
      if (!slot) {
        return res.status(404).json({
          error: "Parking slot not found.",
          message: "Parking slot not found.",
        });
      }

      const { slot_number = slot.slot_number, status = slot.status } =
        req.body || {};
      const normalizedStatus = String(status).toLowerCase();

      const validStatuses = [
        "available",
        "held",
        "reserved",
        "occupied",
        "maintenance",
      ];

      if (
        typeof slot_number !== "string" ||
        !slot_number.trim() ||
        !validStatuses.includes(normalizedStatus)
      ) {
        return res.status(400).json({
          error: "Provide a valid slot number and status.",
          message: "Provide a valid slot number and status.",
        });
      }

      const activeReservation = await db.get(
        `
          SELECT id
          FROM reservations
          WHERE parking_slot_id = ?
            AND status IN ('confirmed', 'paid')
          LIMIT 1
        `,
        [id]
      );

      if (
        activeReservation &&
        ["available", "maintenance"].includes(normalizedStatus)
      ) {
        return res.status(409).json({
          error:
            "Cannot mark slot available or maintenance while an active reservation exists.",
          message:
            "Cannot mark slot available or maintenance while an active reservation exists.",
        });
      }

      try {
        await db.run(
          `
            UPDATE parking_slots
            SET slot_number = ?, status = ?
            WHERE id = ?
          `,
          [slot_number.trim(), normalizedStatus, id]
        );

        res.json({
          message: "Parking slot updated.",
          slot: await db.get("SELECT * FROM parking_slots WHERE id = ?", [id]),
        });
      } catch (error) {
        if (db.isUniqueConstraintError(error)) {
          return res.status(409).json({
            error: "That slot number already exists at this location.",
            message: "That slot number already exists at this location.",
          });
        }
        throw error;
      }
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/parking-slots/:id (admin only)
router.delete(
  "/parking-slots/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const id = getPositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({
          error: "Invalid slot ID.",
          message: "Invalid slot ID.",
        });
      }

      const slot = await db.get("SELECT * FROM parking_slots WHERE id = ?", [
        id,
      ]);
      if (!slot) {
        return res.status(404).json({
          error: "Parking slot not found.",
          message: "Parking slot not found.",
        });
      }

      const reservation = await db.get(
        "SELECT id FROM reservations WHERE parking_slot_id = ? LIMIT 1",
        [id]
      );

      if (reservation) {
        return res.status(409).json({
          error: "Cannot delete a slot that has reservation history.",
          message: "Cannot delete a slot that has reservation history.",
        });
      }

      await db.run("DELETE FROM parking_slots WHERE id = ?", [id]);

      const countRow = await db.get(
        "SELECT COUNT(*) AS count FROM parking_slots WHERE parking_location_id = ?",
        [slot.parking_location_id]
      );
      if (countRow) {
        await db.run(
          "UPDATE parking_locations SET total_slots = ? WHERE id = ?",
          [countRow.count, slot.parking_location_id]
        );
      }

      res.json({
        message: "Parking slot deleted.",
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
