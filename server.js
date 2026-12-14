const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// مفاتيح افتراضية في الذاكرة (Vercel serverless مش بيحفظ ملفات)
const DEFAULT_KEYS = {
  "SY-T4-AAAA-1111": { used: false, hwid: null, expires: "2026-12-31" },
  "SY-T4-BBBB-2222": { used: false, hwid: null, expires: "2026-12-31" },
  "SY-T4-CCCC-3333": { used: false, hwid: null, expires: "2026-12-31" },
  "SY-T4-DDDD-4444": { used: false, hwid: null, expires: "2026-12-31" },
  "SY-T4-EEEE-5555": { used: false, hwid: null, expires: "2026-12-31" }
};

let memoryKeys = JSON.parse(JSON.stringify(DEFAULT_KEYS));

function loadKeys() {
  try {
    const KEYS_FILE = path.join(__dirname, "keys.json");
    if (fs.existsSync(KEYS_FILE)) {
      return JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"));
    }
  } catch (e) {}
  return memoryKeys;
}

function saveKeys(data) {
  memoryKeys = data;
  try {
    const KEYS_FILE = path.join(__dirname, "keys.json");
    fs.writeFileSync(KEYS_FILE, JSON.stringify(data, null, 2));
  } catch (e) {}
}

app.post("/api/activate", (req, res) => {
  try {
    const { key, hwid } = req.body || {};
    if (!key || !hwid) {
      return res.status(400).json({ valid: false, reason: "missing_fields" });
    }

    const keys = loadKeys();
    const entry = keys[key];

    if (!entry) return res.json({ valid: false, reason: "invalid_key" });
    if (entry.expires && new Date(entry.expires) < new Date()) {
      return res.json({ valid: false, reason: "expired" });
    }
    if (entry.used && entry.hwid && entry.hwid !== hwid) {
      return res.json({ valid: false, reason: "already_bound" });
    }

    entry.used = true;
    entry.hwid = hwid;
    saveKeys(keys);

    return res.json({
      valid: true,
      expires: entry.expires,
      message: "Activated successfully"
    });
  } catch (err) {
    return res.status(500).json({ valid: false, reason: "server_error", error: String(err) });
  }
});

app.get("/api/check/:key", (req, res) => {
  try {
    const keys = loadKeys();
    const entry = keys[req.params.key];
    if (!entry) return res.json({ valid: false });
    return res.json({ valid: true, used: entry.used, expires: entry.expires });
  } catch (err) {
    return res.status(500).json({ valid: false, error: String(err) });
  }
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, "0.0.0.0", () => console.log("Modark running on port " + PORT));
}

module.exports = app;
