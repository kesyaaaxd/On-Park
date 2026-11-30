require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./db");

const authRoutes = require("./routes/authRoutes");
const parkingRoutes = require("./routes/parkingRoutes");
const reservationRoutes = require("./routes/reservationRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const aiRoutes = require("./routes/aiRoutes");

const {
  authenticateToken,
  authorizeRoles,
} = require("./middleware/authMiddleware");

const app = express();
const PORT = process.env.PORT || 5000;

function buildAllowedOrigins() {
  const defaults = [
    "http://localhost:5173",
    "http://localhost:4173",
    "http://localhost:8081",
    "https://kesyaaaxd.github.io",
  ];
  const raw = process.env.FRONTEND_ORIGIN || "";
  const configured = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      try {
        return new URL(item).origin;
      } catch {
        return item.replace(/\/+$/, "");
      }
    });

  return Array.from(new Set([...defaults, ...configured]));
}

const allowedOrigins = buildAllowedOrigins();

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (Expo Go mobile app, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
  res.json({
    message: "OnPark Backend is running!",
    version: "1.0.0",
    database: db.isTurso ? "turso" : "sqlite",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api", parkingRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api", paymentRoutes);
app.use("/api/ai", aiRoutes);

// Protected admin summary endpoint
app.get(
  "/api/admin/dashboard",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res, next) => {
    try {
      const locationRow = await db.get(
        "SELECT COUNT(*) AS count FROM parking_locations"
      );
      const slotRow = await db.get(
        "SELECT COUNT(*) AS count FROM parking_slots"
      );
      const reservationRow = await db.get(
        "SELECT COUNT(*) AS count FROM reservations"
      );

      res.json({
        message: "Administrator dashboard data.",
        statistics: {
          parkingLocations: locationRow ? locationRow.count : 0,
          parkingSlots: slotRow ? slotRow.count : 0,
          reservations: reservationRow ? reservationRow.count : 0,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Not found
app.use((req, res) => {
  res.status(404).json({
    error: "API endpoint not found.",
    message: "API endpoint not found.",
  });
});

// Error handler
app.use((error, req, res, next) => {
  console.error(error);

  if (res.headersSent) {
    return next(error);
  }

  if (String(error?.message || "").includes("not allowed by CORS")) {
    return res.status(403).json({
      error: error.message,
      message: error.message,
    });
  }

  res.status(500).json({
    error: "Internal server error.",
    message: "Internal server error.",
  });
});

db.initDb()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`OnPark server running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize database:", error);
    process.exit(1);
  });
