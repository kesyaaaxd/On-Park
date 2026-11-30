const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

function formatUserResponse(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name || row.fullName || row.username,
    email: row.email || "",
    photoUrl: row.photo_url || row.photoUrl || null,
    mustChangePassword: Boolean(
      row.must_change_password ?? row.mustChangePassword
    ),
    role: row.role,
  };
}

function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// POST /api/auth/register (public — creates ONLY client accounts, never admin)
router.post("/register", async (req, res) => {
  try {
    const { username, password, fullName, full_name, email } = req.body || {};
    const displayName = String(fullName || full_name || username || "").trim();
    const cleanEmail = typeof email === "string" ? email.trim() : "";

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

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        error: "Please enter a valid email address.",
        message: "Please enter a valid email address.",
      });
    }

    const cleanUsername = username.trim();
    const existing = await db.get(
      "SELECT id FROM users WHERE LOWER(username) = LOWER(?)",
      [cleanUsername]
    );

    if (existing) {
      return res.status(409).json({
        error: "Username is already taken.",
        message: "Username is already taken.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        error: "JWT_SECRET is not configured.",
        message: "JWT_SECRET is not configured.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.run(
      `
        INSERT INTO users (username, password_hash, full_name, email, role, must_change_password)
        VALUES (?, ?, ?, ?, 'client', 0)
      `,
      [
        cleanUsername,
        passwordHash,
        displayName || cleanUsername,
        cleanEmail || null,
      ]
    );

    const createdUser = await db.get(
      "SELECT id, username, full_name, email, photo_url, must_change_password, role FROM users WHERE id = ?",
      [result.lastInsertRowid]
    );

    const userPayload = formatUserResponse(createdUser);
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
        SELECT
          id,
          username,
          password_hash,
          full_name,
          email,
          photo_url,
          must_change_password,
          role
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
      user: formatUserResponse(user),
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
    user: formatUserResponse(req.user),
  });
});

// PUT /api/auth/profile (personalize account for both Admin & Client — Evaluasi 5)
router.put("/profile", authenticateToken, async (req, res) => {
  try {
    const { fullName, full_name, email, photoUrl, photo_url, username } =
      req.body || {};

    const existing = await db.get("SELECT * FROM users WHERE id = ?", [
      req.user.id,
    ]);
    if (!existing) {
      return res.status(404).json({
        error: "User not found.",
        message: "User not found.",
      });
    }

    const nextFullName =
      fullName !== undefined || full_name !== undefined
        ? String(fullName ?? full_name ?? "").trim()
        : existing.full_name;

    if (!nextFullName) {
      return res.status(400).json({
        error: "Display name cannot be empty.",
        message: "Display name cannot be empty.",
      });
    }

    const nextUsername =
      username !== undefined ? String(username).trim() : existing.username;
    if (nextUsername.length < 3) {
      return res.status(400).json({
        error: "Username must be at least 3 characters.",
        message: "Username must be at least 3 characters.",
      });
    }

    if (nextUsername.toLowerCase() !== existing.username.toLowerCase()) {
      const conflict = await db.get(
        "SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?",
        [nextUsername, req.user.id]
      );
      if (conflict) {
        return res.status(409).json({
          error: "That username is already taken.",
          message: "That username is already taken.",
        });
      }
    }

    const nextEmail =
      email !== undefined ? String(email || "").trim() : existing.email || "";
    if (nextEmail && !isValidEmail(nextEmail)) {
      return res.status(400).json({
        error: "Please enter a valid email address.",
        message: "Please enter a valid email address.",
      });
    }

    let nextPhotoUrl = existing.photo_url || null;
    if (photoUrl !== undefined || photo_url !== undefined) {
      const rawPhoto = String(photoUrl ?? photo_url ?? "").trim();
      if (!rawPhoto) {
        nextPhotoUrl = null;
      } else if (/^https?:\/\//i.test(rawPhoto)) {
        nextPhotoUrl = rawPhoto;
      } else {
        return res.status(400).json({
          error: "Profile photo must be a valid hosted image URL.",
          message: "Profile photo must be a valid hosted image URL.",
        });
      }
    }

    await db.run(
      `
        UPDATE users
        SET username = ?, full_name = ?, email = ?, photo_url = ?
        WHERE id = ?
      `,
      [
        nextUsername,
        nextFullName,
        nextEmail || null,
        nextPhotoUrl,
        req.user.id,
      ]
    );

    const updated = await db.get(
      "SELECT id, username, full_name, email, photo_url, must_change_password, role FROM users WHERE id = ?",
      [req.user.id]
    );

    return res.json({
      message: "Profile updated successfully.",
      user: formatUserResponse(updated),
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return res.status(500).json({
      error: "Internal server error.",
      message: "Internal server error.",
    });
  }
});

// PUT /api/auth/password (change password for both Admin & Client — Evaluasi 2C & 5)
router.put("/password", authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== "string" || !currentPassword) {
      return res.status(400).json({
        error: "Current password is required.",
        message: "Current password is required.",
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({
        error: "New password must be at least 6 characters.",
        message: "New password must be at least 6 characters.",
      });
    }

    const user = await db.get("SELECT * FROM users WHERE id = ?", [
      req.user.id,
    ]);
    if (!user) {
      return res.status(404).json({
        error: "User not found.",
        message: "User not found.",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        error: "Current password is incorrect.",
        message: "Current password is incorrect.",
      });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db.run(
      "UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?",
      [newHash, req.user.id]
    );

    const updated = await db.get(
      "SELECT id, username, full_name, email, photo_url, must_change_password, role FROM users WHERE id = ?",
      [req.user.id]
    );

    return res.json({
      message: "Password updated successfully.",
      user: formatUserResponse(updated),
    });
  } catch (error) {
    console.error("Password change error:", error);
    return res.status(500).json({
      error: "Internal server error.",
      message: "Internal server error.",
    });
  }
});

module.exports = router;
