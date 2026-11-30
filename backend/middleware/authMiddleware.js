const jwt = require("jsonwebtoken");
const db = require("../db");

async function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Authentication token is required.",
      message: "Authentication token is required.",
    });
  }

  const token = authHeader.split(" ")[1];

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      error: "Server authentication is not configured.",
      message: "Server authentication is not configured.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.userId || decoded.id;

    const user = await db.get(
      `
        SELECT
          id,
          username,
          full_name,
          email,
          photo_url,
          must_change_password,
          role
        FROM users
        WHERE id = ?
      `,
      [userId]
    );

    if (!user) {
      return res.status(401).json({
        error: "User account no longer exists.",
        message: "User account no longer exists.",
      });
    }

    req.user = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      fullName: user.full_name,
      email: user.email || "",
      photo_url: user.photo_url || null,
      photoUrl: user.photo_url || null,
      mustChangePassword: Boolean(user.must_change_password),
      role: user.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      error: "Invalid or expired token.",
      message: "Invalid or expired token.",
    });
  }
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: "You do not have permission to access this resource.",
        message: "You do not have permission to access this resource.",
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};
