const express = require("express");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

function parseBase64Image(imageData) {
  if (typeof imageData !== "string" || !imageData.trim()) {
    return null;
  }
  const trimmed = imageData.trim();
  const match = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    const mimeType = match[1].toLowerCase();
    const base64 = match[2];
    return { mimeType, base64, buffer: Buffer.from(base64, "base64") };
  }
  return {
    mimeType: "image/jpeg",
    base64: trimmed,
    buffer: Buffer.from(trimmed, "base64"),
  };
}

async function uploadToCloudStorage(parsed, fileName = "onpark-upload.jpg") {
  console.log("Cloudinary configuration check:", {
    cloudNameExists: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
    uploadPresetExists: Boolean(process.env.CLOUDINARY_UPLOAD_PRESET),
  });
  
  // 1. Optional Cloudinary support if configured on server
  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_UPLOAD_PRESET
  ) {
    const fd = new FormData();
    fd.append(
      "file",
      `data:${parsed.mimeType};base64,${parsed.base64}`
    );
    fd.append("upload_preset", process.env.CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: fd }
    );
    const data = await res.json().catch(() => ({}));

    if (res.ok && data.secure_url) {
      console.log("Cloudinary upload successful.");
      return data.secure_url;
    }

    console.error("Cloudinary upload failed:", {
      status: res.status,
      error: data.error?.message || "Unknown Cloudinary error",
    });
  }

  // 2. Optional ImgBB support if configured on server
  if (process.env.IMGBB_API_KEY) {
    const fd = new FormData();
    fd.append("key", process.env.IMGBB_API_KEY);
    fd.append("image", parsed.base64);
    const res = await fetch("https://api.imgbb.com/1/upload", {
      method: "POST",
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.data?.url) {
      return data.data.url;
    }
  }

  // 3. Freeimage.host CDN (iili.io — zero-key cloud image hosting)
  try {
    const fd = new FormData();
    fd.append("key", "6d207e02198a847aa98d0a2a901485a5");
    fd.append("action", "upload");
    fd.append("source", parsed.base64);
    fd.append("format", "json");
    const res = await fetch("https://freeimage.host/api/1/upload", {
      method: "POST",
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.image?.url) {
      return data.image.url;
    }
  } catch (err) {
    console.warn("Primary cloud storage warning:", err.message);
  }

  // 4. Fallback cloud file storage (catbox.moe CDN)
  const ext = parsed.mimeType.split("/")[1] || "png";
  const safeName =
    String(fileName || `onpark.${ext}`).replace(/[^a-zA-Z0-9._-]/g, "") ||
    `onpark.${ext}`;
  const fdFallback = new FormData();
  fdFallback.append("reqtype", "fileupload");
  fdFallback.append(
    "fileToUpload",
    new Blob([parsed.buffer], { type: parsed.mimeType }),
    safeName
  );
  const resFallback = await fetch("https://catbox.moe/user/api.php", {
    method: "POST",
    headers: { "User-Agent": "OnPark-Capstone/1.0" },
    body: fdFallback,
  });
  const textUrl = (await resFallback.text()).trim();
  if (resFallback.ok && /^https?:\/\//i.test(textUrl)) {
    return textUrl;
  }

  throw new Error("Cloud image storage service is temporarily unavailable.");
}

// POST /api/upload — Uploads image to external cloud storage & returns URL only
router.post("/upload", authenticateToken, async (req, res) => {
  try {
    const { imageData, fileName } = req.body || {};
    const parsed = parseBase64Image(imageData);

    if (!parsed || !parsed.buffer || parsed.buffer.length === 0) {
      return res.status(400).json({
        error: "Please provide a valid image file to upload.",
        message: "Please provide a valid image file to upload.",
      });
    }

    if (!ALLOWED_IMAGE_MIMES.includes(parsed.mimeType)) {
      return res.status(400).json({
        error: "Only JPG, PNG, WEBP, or GIF images are allowed.",
        message: "Only JPG, PNG, WEBP, or GIF images are allowed.",
      });
    }

    if (parsed.buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({
        error: "Image size must be 5 MB or smaller.",
        message: "Image size must be 5 MB or smaller.",
      });
    }

    const url = await uploadToCloudStorage(parsed, fileName);

    return res.status(201).json({
      message: "Image uploaded successfully.",
      url,
    });
  } catch (error) {
    console.error("Upload error:", error.message);
    return res.status(502).json({
      error:
        error.message || "Could not upload image to cloud storage right now.",
      message:
        error.message || "Could not upload image to cloud storage right now.",
    });
  }
});

// GET /api/geocode/reverse?lat=...&lon=... — OpenStreetMap Nominatim reverse geocoding
router.get("/geocode/reverse", authenticateToken, async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return res.status(400).json({
        error: "Valid latitude and longitude are required.",
        message: "Valid latitude and longitude are required.",
      });
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&accept-language=id,en`;

    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "OnPark-SmartParking-Capstone/1.0 (official.onpark7@gmail.com)",
      },
    });

    if (!response.ok) {
      throw new Error(`Geocoding service responded with ${response.status}`);
    }

    const data = await response.json();
    const addr = data.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.municipality ||
      addr.county ||
      addr.state_district ||
      addr.state ||
      "";
    const road = [addr.road, addr.house_number].filter(Boolean).join(" ");
    const area = [addr.suburb || addr.village || addr.neighbourhood, city]
      .filter(Boolean)
      .join(", ");
    const formatted =
      [road, area].filter(Boolean).join(", ") ||
      data.display_name ||
      `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

    return res.json({
      address: formatted,
      displayName: data.display_name || formatted,
      city,
      latitude: lat,
      longitude: lon,
    });
  } catch (error) {
    console.error("Reverse geocode error:", error.message);
    return res.status(502).json({
      error: "Could not resolve street address from map coordinates.",
      message: "Could not resolve street address from map coordinates.",
    });
  }
});

// GET /api/geocode/search?q=... — OpenStreetMap Nominatim place search
router.get("/geocode/search", authenticateToken, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) {
      return res.json([]);
    }

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(
      q
    )}&accept-language=id,en`;

    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "OnPark-SmartParking-Capstone/1.0 (official.onpark7@gmail.com)",
      },
    });

    if (!response.ok) {
      throw new Error(`Search geocoder responded with ${response.status}`);
    }

    const items = await response.json();
    const results = (Array.isArray(items) ? items : []).map((item) => ({
      displayName: item.display_name,
      latitude: Number(item.lat),
      longitude: Number(item.lon),
    }));

    return res.json(results);
  } catch (error) {
    console.error("Search geocode error:", error.message);
    return res.status(502).json({
      error: "Could not search map locations right now.",
      message: "Could not search map locations right now.",
    });
  }
});

module.exports = router;
