const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const KEYS_FILE = path.join(__dirname, "keys.json");

function loadKeys() {
  return JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"));
}
function saveKeys(data) {
  fs.writeFileSync(KEYS_FILE, JSON.stringify(data, null, 2));
}

app.post("/api/activate", (req, res) => {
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
});

app.get("/api/check/:key", (req, res) => {
  const keys = loadKeys();
  const entry = keys[req.params.key];
  if (!entry) return res.json({ valid: false });
  return res.json({ valid: true, used: entry.used, expires: entry.expires });
});

const PORT = process.env.PORT || 3000;

// Vercel serverless: export app, don't listen
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, "0.0.0.0", () => console.log("Modark running on port " + PORT));
}

module.exports = app;
