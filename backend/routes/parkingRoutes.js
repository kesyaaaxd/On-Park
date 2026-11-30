const express = require("express");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

const DEFAULT_LOCATION_IMAGE =
  "https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=900&q=80";

const VALID_VEHICLE_TYPES = ["motor", "mobil"];
const VALID_SLOT_STATUSES = [
  "available",
  "held",
  "reserved",
  "occupied",
  "maintenance",
];

function getPositiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizeLocationRow(row) {
  if (!row) return undefined;
  return {
    ...row,
    image_url:
      row.image_url && String(row.image_url).trim()
        ? String(row.image_url).trim()
        : DEFAULT_LOCATION_IMAGE,
    has_custom_image: Boolean(row.image_url && String(row.image_url).trim()),
    latitude:
      row.latitude !== null && row.latitude !== undefined
        ? Number(row.latitude)
        : null,
    longitude:
      row.longitude !== null && row.longitude !== undefined
        ? Number(row.longitude)
        : null,
  };
}

const LOCATION_SELECT = `
  SELECT
    pl.*,
    COUNT(ps.id) AS slot_count,
    COALESCE(
      SUM(CASE WHEN ps.status = 'available' THEN 1 ELSE 0 END),
      0
    ) AS available_slots,
    COALESCE(
      SUM(CASE WHEN ps.status = 'available' AND ps.vehicle_type = 'motor' THEN 1 ELSE 0 END),
      0
    ) AS available_motor_slots,
    COALESCE(
      SUM(CASE WHEN ps.status = 'available' AND ps.vehicle_type = 'mobil' THEN 1 ELSE 0 END),
      0
    ) AS available_mobil_slots,
    COALESCE(
      SUM(CASE WHEN ps.vehicle_type = 'motor' THEN 1 ELSE 0 END),
      0
    ) AS motor_slots,
    COALESCE(
      SUM(CASE WHEN ps.vehicle_type = 'mobil' THEN 1 ELSE 0 END),
      0
    ) AS mobil_slots
  FROM parking_locations pl
  LEFT JOIN parking_slots ps
    ON ps.parking_location_id = pl.id
`;

async function getLocationById(id) {
  const row = await db.get(
    `
      ${LOCATION_SELECT}
      WHERE pl.id = ?
      GROUP BY pl.id
    `,
    [id]
  );
  return normalizeLocationRow(row);
}

// GET /api/parking-locations
router.get("/parking-locations", async (req, res, next) => {
  try {
    const { city, search } = req.query;
    const conditions = [];
    const params = [];

    if (typeof city === "string" && city.trim()) {
      conditions.push("LOWER(pl.address) LIKE LOWER(?)");
      params.push(`%${city.trim()}%`);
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

    res.json(locations.map(normalizeLocationRow));
  } catch (error) {
    next(error);
  }
});

// GET /api/parking-locations/:id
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
      const {
        name,
        address,
        total_slots,
        price_per_hour,
        image_url,
        latitude,
        longitude,
        motor_slots,
        default_vehicle_type,
      } = req.body || {};

      const parsedSlots = Number(total_slots);
      const parsedPrice = Number(price_per_hour);
      const parsedLat =
        latitude !== undefined && latitude !== null && latitude !== ""
          ? Number(latitude)
          : null;
      const parsedLng =
        longitude !== undefined && longitude !== null && longitude !== ""
          ? Number(longitude)
          : null;
      const cleanImageUrl =
        typeof image_url === "string" && /^https?:\/\//i.test(image_url.trim())
          ? image_url.trim()
          : null;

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

      if (
        (parsedLat !== null &&
          (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
        (parsedLng !== null &&
          (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
      ) {
        return res.status(400).json({
          error: "Provide valid map coordinates (latitude & longitude).",
          message: "Provide valid map coordinates (latitude & longitude).",
        });
      }

      const result = await db.run(
        `
          INSERT INTO parking_locations (
            name,
            address,
            latitude,
            longitude,
            image_url,
            total_slots,
            price_per_hour
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
          name.trim(),
          address.trim(),
          parsedLat,
          parsedLng,
          cleanImageUrl,
          parsedSlots,
          parsedPrice,
        ]
      );

      const locationId = result.lastInsertRowid;
      const slotsToCreate = Math.min(parsedSlots, 200);
      const requestedMotorCount =
        motor_slots !== undefined && motor_slots !== null && motor_slots !== ""
          ? Math.max(0, Math.min(slotsToCreate, Number(motor_slots) || 0))
          : null;
      const fallbackType = VALID_VEHICLE_TYPES.includes(
        String(default_vehicle_type || "").toLowerCase()
      )
        ? String(default_vehicle_type).toLowerCase()
        : null;

      for (let i = 1; i <= slotsToCreate; i++) {
        const slotNumber = `S-${String(i).padStart(2, "0")}`;
        let slotVehicleType = "mobil";
        if (requestedMotorCount !== null) {
          slotVehicleType =
            i > slotsToCreate - requestedMotorCount ? "motor" : "mobil";
        } else if (fallbackType) {
          slotVehicleType = fallbackType;
        } else {
          slotVehicleType = i % 3 === 0 ? "motor" : "mobil";
        }

        await db.run(
          `
            INSERT INTO parking_slots (
              parking_location_id,
              slot_number,
              vehicle_type,
              status
            )
            VALUES (?, ?, ?, 'available')
          `,
          [locationId, slotNumber, slotVehicleType]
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

      const rawExisting = await db.get(
        "SELECT * FROM parking_locations WHERE id = ?",
        [id]
      );
      if (!rawExisting) {
        return res.status(404).json({
          error: "Parking location not found.",
          message: "Parking location not found.",
        });
      }

      const {
        name = rawExisting.name,
        address = rawExisting.address,
        total_slots = rawExisting.total_slots,
        price_per_hour = rawExisting.price_per_hour,
        image_url = rawExisting.image_url,
        latitude = rawExisting.latitude,
        longitude = rawExisting.longitude,
      } = req.body || {};

      const parsedSlots = Number(total_slots);
      const parsedPrice = Number(price_per_hour);
      const parsedLat =
        latitude !== undefined && latitude !== null && latitude !== ""
          ? Number(latitude)
          : null;
      const parsedLng =
        longitude !== undefined && longitude !== null && longitude !== ""
          ? Number(longitude)
          : null;

      let cleanImageUrl = rawExisting.image_url || null;
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, "image_url")) {
        const trimmedImg = String(image_url || "").trim();
        cleanImageUrl =
          trimmedImg &&
          /^https?:\/\//i.test(trimmedImg) &&
          trimmedImg !== DEFAULT_LOCATION_IMAGE
            ? trimmedImg
            : null;
      }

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
          SET
            name = ?,
            address = ?,
            latitude = ?,
            longitude = ?,
            image_url = ?,
            total_slots = ?,
            price_per_hour = ?
          WHERE id = ?
        `,
        [
          name.trim(),
          address.trim(),
          parsedLat,
          parsedLng,
          cleanImageUrl,
          parsedSlots,
          parsedPrice,
          id,
        ]
      );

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
            const vType = nextIndex % 3 === 0 ? "motor" : "mobil";
            await db.run(
              "INSERT INTO parking_slots (parking_location_id, slot_number, vehicle_type, status) VALUES (?, ?, ?, 'available')",
              [id, candidate, vType]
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

// GET /api/parking-locations/:id/slots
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

    const vehicleFilter = req.query.vehicle_type
      ? String(req.query.vehicle_type).toLowerCase()
      : "";

    if (vehicleFilter && !VALID_VEHICLE_TYPES.includes(vehicleFilter)) {
      return res.status(400).json({
        error: "Invalid vehicle_type filter. Use 'motor' or 'mobil'.",
        message: "Invalid vehicle_type filter. Use 'motor' or 'mobil'.",
      });
    }

    const slots = vehicleFilter
      ? await db.all(
          `
            SELECT *
            FROM parking_slots
            WHERE parking_location_id = ? AND vehicle_type = ?
            ORDER BY slot_number
          `,
          [locationId, vehicleFilter]
        )
      : await db.all(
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

// GET /api/parking-slots
router.get("/parking-slots", async (req, res, next) => {
  try {
    const locationId = req.query.location_id
      ? getPositiveId(req.query.location_id)
      : null;
    const vehicleFilter = req.query.vehicle_type
      ? String(req.query.vehicle_type).toLowerCase()
      : "";

    if (req.query.location_id && !locationId) {
      return res.status(400).json({
        error: "Invalid location ID.",
        message: "Invalid location ID.",
      });
    }

    if (vehicleFilter && !VALID_VEHICLE_TYPES.includes(vehicleFilter)) {
      return res.status(400).json({
        error: "Invalid vehicle_type filter. Use 'motor' or 'mobil'.",
        message: "Invalid vehicle_type filter. Use 'motor' or 'mobil'.",
      });
    }

    const conditions = [];
    const params = [];

    if (locationId) {
      conditions.push("ps.parking_location_id = ?");
      params.push(locationId);
    }
    if (vehicleFilter) {
      conditions.push("ps.vehicle_type = ?");
      params.push(vehicleFilter);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const slots = await db.all(
      `
        SELECT ps.*, pl.name AS parking_name
        FROM parking_slots ps
        JOIN parking_locations pl ON pl.id = ps.parking_location_id
        ${whereClause}
        ORDER BY ps.parking_location_id, ps.slot_number
      `,
      params
    );

    res.json(slots);
  } catch (error) {
    next(error);
  }
});

// GET /api/parking-slots/:id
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

async function handleCreateSlot(locationId, body, res) {
  const {
    slot_number,
    status = "available",
    vehicle_type = "mobil",
  } = body || {};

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
  const normalizedVehicleType = String(vehicle_type || "mobil").toLowerCase();

  if (
    typeof slot_number !== "string" ||
    !slot_number.trim() ||
    !VALID_SLOT_STATUSES.includes(normalizedStatus) ||
    !VALID_VEHICLE_TYPES.includes(normalizedVehicleType)
  ) {
    return res.status(400).json({
      error:
        "Provide a valid slot number, status, and vehicle_type ('motor' or 'mobil').",
      message:
        "Provide a valid slot number, status, and vehicle_type ('motor' or 'mobil').",
    });
  }

  try {
    const result = await db.run(
      `
        INSERT INTO parking_slots (
          parking_location_id,
          slot_number,
          vehicle_type,
          status
        )
        VALUES (?, ?, ?, ?)
      `,
      [
        locationId,
        slot_number.trim(),
        normalizedVehicleType,
        normalizedStatus,
      ]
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

    return res.status(201).json({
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
}

// POST /api/parking-slots (admin only — API contract endpoint)
router.post(
  "/parking-slots",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const locationId = getPositiveId(req.body?.parking_location_id);
      await handleCreateSlot(locationId, req.body, res);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/parking-locations/:id/slots (admin only)
router.post(
  "/parking-locations/:id/slots",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const locationId = getPositiveId(req.params.id);
      await handleCreateSlot(locationId, req.body, res);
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

      const {
        slot_number = slot.slot_number,
        status = slot.status,
        vehicle_type = slot.vehicle_type || "mobil",
      } = req.body || {};

      const normalizedStatus = String(status).toLowerCase();
      const normalizedVehicleType = String(vehicle_type).toLowerCase();

      if (
        typeof slot_number !== "string" ||
        !slot_number.trim() ||
        !VALID_SLOT_STATUSES.includes(normalizedStatus) ||
        !VALID_VEHICLE_TYPES.includes(normalizedVehicleType)
      ) {
        return res.status(400).json({
          error:
            "Provide a valid slot number, status, and vehicle_type ('motor' or 'mobil').",
          message:
            "Provide a valid slot number, status, and vehicle_type ('motor' or 'mobil').",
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
        (["available", "maintenance"].includes(normalizedStatus) ||
          normalizedVehicleType !== String(slot.vehicle_type || "mobil").toLowerCase())
      ) {
        return res.status(409).json({
          error:
            "Cannot mark slot available/maintenance or change vehicle type while an active reservation exists.",
          message:
            "Cannot mark slot available/maintenance or change vehicle type while an active reservation exists.",
        });
      }

      try {
        await db.run(
          `
            UPDATE parking_slots
            SET slot_number = ?, vehicle_type = ?, status = ?
            WHERE id = ?
          `,
          [slot_number.trim(), normalizedVehicleType, normalizedStatus, id]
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
