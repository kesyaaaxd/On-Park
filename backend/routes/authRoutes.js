const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

// POST /api/auth/register (creates a client account)
router.post("/register", async (req, res) => {
  try {
    const { username, password, fullName, full_name } = req.body || {};
    const displayName = (fullName || full_name || username || "").trim();

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      username.trim().length < 3
    ) {
      return res.status(400).json({
        error: "Username must be at least 3 characters.",
        message: "Username must be at least 3 characters.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: "Password must be at least 6 characters.",
        message: "Password must be at least 6 characters.",
      });
    }

    const cleanUsername = username.trim();
    const existing = await db.get(
      "SELECT id FROM users WHERE username = ?",
      [cleanUsername]
    );

    if (existing) {
      return res.status(409).json({
        error: "Username is already taken.",
        message: "Username is already taken.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.run(
      `
        INSERT INTO users (username, password_hash, full_name, role)
        VALUES (?, ?, ?, 'client')
      `,
      [cleanUsername, passwordHash, displayName || cleanUsername]
    );

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        error: "JWT_SECRET is not configured.",
        message: "JWT_SECRET is not configured.",
      });
    }

    const userPayload = {
      id: result.lastInsertRowid,
      username: cleanUsername,
      fullName: displayName || cleanUsername,
      role: "client",
    };

    const token = jwt.sign(
      { userId: userPayload.id, role: userPayload.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    return res.status(201).json({
      message: "Account registered successfully.",
      token,
      user: userPayload,
    });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({
      error: "Internal server error.",
      message: "Internal server error.",
    });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Username and password are required.",
        message: "Username and password are required.",
      });
    }

    const user = await db.get(
      `
        SELECT id, username, password_hash, full_name, role
        FROM users
        WHERE username = ?
      `,
      [username.trim()]
    );

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        error: "Invalid username or password.",
        message: "Invalid username or password.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        error: "JWT_SECRET is not configured.",
        message: "JWT_SECRET is not configured.",
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      }
    );

    return res.json({
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      error: "Internal server error.",
      message: "Internal server error.",
    });
  }
});

// GET /api/auth/me
router.get("/me", authenticateToken, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      fullName: req.user.fullName,
      role: req.user.role,
    },
  });
});

module.exports = router;
