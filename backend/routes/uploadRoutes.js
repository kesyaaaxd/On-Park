const crypto = require("crypto");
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

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function cleanEnv(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/^['"]+|['"]+$/g, "").trim();
}

function detectMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  // GIF: GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return "image/gif";
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

function parseBase64Image(imageData) {
  if (typeof imageData !== "string" || !imageData.trim()) {
    return null;
  }

  const trimmed = imageData.trim();
  const match = trimmed.match(
    /^data:([a-zA-Z0-9.+/-]+)(?:;[^,]*)?;base64,([\s\S]+)$/i
  );

  const declaredMime = match ? match[1].toLowerCase() : "image/jpeg";
  const rawBase64 = (match ? match[2] : trimmed).replace(/\s+/g, "");
  if (!rawBase64) {
    return null;
  }

  const buffer = Buffer.from(rawBase64, "base64");
  const sniffedMime = detectMimeFromBuffer(buffer);
  const mimeType = sniffedMime || declaredMime;

  return {
    mimeType,
    isValidBinaryImage: Boolean(sniffedMime),
    base64: rawBase64,
    buffer,
  };
}

function buildSafeFileName(fileName, mimeType) {
  const ext = MIME_TO_EXT[mimeType] || "jpg";
  const stem =
    String(fileName || "onpark-upload")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 40) || "onpark-upload";
  return `${stem}.${ext}`;
}

function resolveCloudinaryConfig() {
  let cloudName = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME).toLowerCase();
  let apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY);
  let apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET);
  const uploadPreset = cleanEnv(process.env.CLOUDINARY_UPLOAD_PRESET);
  const cloudinaryUrl = cleanEnv(process.env.CLOUDINARY_URL);

  const urlSource = cloudinaryUrl.startsWith("cloudinary://")
    ? cloudinaryUrl
    : cloudName.startsWith("cloudinary://")
      ? cloudName
      : "";

  if (urlSource) {
    try {
      const parsedUrl = new URL(urlSource);
      cloudName = parsedUrl.hostname.toLowerCase();
      apiKey = apiKey || decodeURIComponent(parsedUrl.username || "");
      apiSecret = apiSecret || decodeURIComponent(parsedUrl.password || "");
    } catch {
      // Ignore malformed CLOUDINARY_URL and fall back to explicit env vars
    }
  }

  return { cloudName, apiKey, apiSecret, uploadPreset };
}

async function uploadToCloudStorage(parsed, fileName = "onpark-upload.jpg") {
  const safeName = buildSafeFileName(fileName, parsed.mimeType);
  const providerErrors = [];

  // 1. Optional Cloudinary support (Signed via API Key/Secret OR Unsigned via Upload Preset)
  const cloudinary = resolveCloudinaryConfig();
  if (
    cloudinary.cloudName &&
    ((cloudinary.apiKey && cloudinary.apiSecret) || cloudinary.uploadPreset)
  ) {
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      cloudinary.cloudName
    )}/image/upload`;
    const dataUri = `data:${parsed.mimeType};base64,${parsed.base64}`;

    // 1a. Signed upload (works out-of-the-box without requiring an unsigned preset)
    if (cloudinary.apiKey && cloudinary.apiSecret) {
      try {
        const timestamp = String(Math.floor(Date.now() / 1000));
        const folder = "onpark";
        const signature = crypto
          .createHash("sha1")
          .update(`folder=${folder}&timestamp=${timestamp}${cloudinary.apiSecret}`)
          .digest("hex");

        const fd = new FormData();
        fd.append("file", dataUri);
        fd.append("api_key", cloudinary.apiKey);
        fd.append("timestamp", timestamp);
        fd.append("folder", folder);
        fd.append("signature", signature);

        const res = await fetch(endpoint, {
          method: "POST",
          body: fd,
          signal: AbortSignal.timeout(15000),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.secure_url) {
          return data.secure_url;
        }
        providerErrors.push(
          `Cloudinary(signed ${res.status}): ${
            data.error?.message || "Upload rejected"
          }`
        );
      } catch (err) {
        providerErrors.push(`Cloudinary(signed): ${err.message}`);
      }
    }

    // 1b. Unsigned upload preset
    if (cloudinary.uploadPreset) {
      try {
        const fd = new FormData();
        fd.append("file", dataUri);
        fd.append("upload_preset", cloudinary.uploadPreset);

        const res = await fetch(endpoint, {
          method: "POST",
          body: fd,
          signal: AbortSignal.timeout(15000),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.secure_url) {
          return data.secure_url;
        }
        providerErrors.push(
          `Cloudinary(preset ${res.status}): ${
            data.error?.message || "Upload rejected"
          }`
        );
      } catch (err) {
        providerErrors.push(`Cloudinary(preset): ${err.message}`);
      }
    }
  }

  // 2. Optional ImgBB support if configured on server
  const imgbbKey = cleanEnv(process.env.IMGBB_API_KEY);
  if (imgbbKey) {
    try {
      const fd = new FormData();
      fd.append("key", imgbbKey);
      fd.append("image", parsed.base64);
      const res = await fetch("https://api.imgbb.com/1/upload", {
        method: "POST",
        body: fd,
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.data?.url) {
        return data.data.url;
      }
      providerErrors.push(
        `ImgBB(${res.status}): ${data?.error?.message || "Upload rejected"}`
      );
    } catch (err) {
      providerErrors.push(`ImgBB: ${err.message}`);
    }
  }

  // 3. PixelVault Cloud Image CDN (Cloudflare R2 — works from cloud servers with or without key)
  try {
    const fd = new FormData();
    fd.append(
      "file",
      new Blob([parsed.buffer], { type: parsed.mimeType }),
      safeName
    );
    const headers = { "User-Agent": "OnPark-SmartParking/1.1" };
    const pixelVaultKey = cleanEnv(process.env.PIXELVAULT_API_KEY);
    if (pixelVaultKey) {
      headers.Authorization = `Bearer ${pixelVaultKey}`;
    }

    const res = await fetch("https://api.pixelvault.dev/v1/images", {
      method: "POST",
      headers,
      body: fd,
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    const uploadedUrl = data?.data?.url || data?.url;
    if (res.ok && uploadedUrl && /^https:\/\//i.test(uploadedUrl)) {
      return uploadedUrl;
    }
    providerErrors.push(
      `PixelVault(${res.status}): ${
        data?.error?.message || "Unexpected response"
      }`
    );
  } catch (err) {
    providerErrors.push(`PixelVault: ${err.message}`);
  }

  // 4. x0.at Cloud File CDN (zero-key HTTPS hosting, ~100-day retention for compact images)
  try {
    const fd = new FormData();
    fd.append(
      "file",
      new Blob([parsed.buffer], { type: parsed.mimeType }),
      safeName
    );
    const res = await fetch("https://x0.at/", {
      method: "POST",
      headers: { "User-Agent": "OnPark-SmartParking/1.1" },
      body: fd,
      signal: AbortSignal.timeout(15000),
    });
    const textUrl = (await res.text()).trim();
    if (res.ok && /^https:\/\//i.test(textUrl)) {
      return textUrl;
    }
    providerErrors.push(`x0.at(${res.status}): ${textUrl.slice(0, 120)}`);
  } catch (err) {
    providerErrors.push(`x0.at: ${err.message}`);
  }

  // 5. Optional Freeimage.host if a custom FREEIMAGE_API_KEY is configured
  const freeimageKey = cleanEnv(process.env.FREEIMAGE_API_KEY);
  if (freeimageKey) {
    try {
      const fd = new FormData();
      fd.append("key", freeimageKey);
      fd.append("action", "upload");
      fd.append("source", parsed.base64);
      fd.append("format", "json");
      const res = await fetch("https://freeimage.host/api/1/upload", {
        method: "POST",
        body: fd,
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.image?.url) {
        return data.image.url;
      }
      providerErrors.push(
        `Freeimage(${res.status}): ${data?.error?.message || "Upload rejected"}`
      );
    } catch (err) {
      providerErrors.push(`Freeimage: ${err.message}`);
    }
  }

  // 6. Fallback Linx Cloud Storage (put.icu)
  try {
    const res = await fetch(
      `https://put.icu/upload/${encodeURIComponent(safeName)}`,
      {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "Content-Type": parsed.mimeType,
          "User-Agent": "OnPark-SmartParking/1.1",
        },
        body: parsed.buffer,
        signal: AbortSignal.timeout(15000),
      }
    );
    const data = await res.json().catch(() => ({}));
    const directUrl = data?.direct_url || data?.url;
    if (res.ok && directUrl && /^https:\/\//i.test(directUrl)) {
      return directUrl;
    }
    providerErrors.push(`put.icu(${res.status}): Unexpected response`);
  } catch (err) {
    providerErrors.push(`put.icu: ${err.message}`);
  }

  // 7. Last-resort Catbox fallback (guarded against datacenter IP blocks)
  try {
    const fdFallback = new FormData();
    fdFallback.append("reqtype", "fileupload");
    fdFallback.append(
      "fileToUpload",
      new Blob([parsed.buffer], { type: parsed.mimeType }),
      safeName
    );
    const resFallback = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      headers: { "User-Agent": "OnPark-Capstone/1.1" },
      body: fdFallback,
      signal: AbortSignal.timeout(10000),
    });
    const textUrl = (await resFallback.text()).trim();
    if (resFallback.ok && /^https:\/\//i.test(textUrl)) {
      return textUrl;
    }
    providerErrors.push(
      `Catbox(${resFallback.status}): ${textUrl.slice(0, 120)}`
    );
  } catch (err) {
    providerErrors.push(`Catbox: ${err.message}`);
  }

  console.error("All cloud image storage providers failed:", providerErrors);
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

    if (
      !parsed.isValidBinaryImage ||
      !ALLOWED_IMAGE_MIMES.includes(parsed.mimeType)
    ) {
      return res.status(400).json({
        error: "Only valid JPG, PNG, WEBP, or GIF images are allowed.",
        message: "Only valid JPG, PNG, WEBP, or GIF images are allowed.",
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
