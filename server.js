const express = require("express");
const cors = require("cors");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const SUPABASE_URL = process.env.SUPABASE_URL || "https://jninpyfcxksevjbeudkb.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "sb_publishable_kyfbUlp_A3n0vdSmJlOqcw_-3ljnZuH";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

function generateKey() {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return "BBBB-" + digits;
}

app.post("/api/activate", async (req, res) => {
  try {
    const { key, hwid } = req.body || {};
    if (!key || !hwid) {
      return res.status(400).json({ valid: false, reason: "missing_fields" });
    }

    const { data, error } = await supabase
      .from("keys")
      .select("*")
      .eq("key", key)
      .single();

    if (error || !data) {
      return res.json({ valid: false, reason: "invalid_key" });
    }

    if (data.expires && new Date(data.expires) < new Date()) {
      return res.json({ valid: false, reason: "expired" });
    }

    if (data.used && data.hwid && data.hwid !== hwid) {
      return res.json({ valid: false, reason: "already_bound" });
    }

    const { error: updateError } = await supabase
      .from("keys")
      .update({ used: true, hwid: hwid })
      .eq("key", key);

    if (updateError) {
      return res.status(500).json({ valid: false, reason: "server_error" });
    }

    return res.json({
      valid: true,
      expires: data.expires,
      message: "Activated successfully"
    });
  } catch (err) {
    return res.status(500).json({ valid: false, reason: "server_error", error: String(err) });
  }
});

app.post("/api/generate", async (req, res) => {
  try {
    const { admin_key } = req.body || {};
    if (admin_key !== "MODARK_ADMIN_2025") {
      return res.status(403).json({ valid: false, reason: "forbidden" });
    }

    let newKey;
    let attempts = 0;
    while (attempts < 10) {
      newKey = generateKey();
      const { data } = await supabase
        .from("keys")
        .select("key")
        .eq("key", newKey)
        .single();
      if (!data) break;
      attempts++;
    }

    const { error } = await supabase
      .from("keys")
      .insert({ key: newKey, used: false, hwid: null, expires: "2026-12-31" });

    if (error) {
      return res.status(500).json({ valid: false, reason: "server_error", error: error.message });
    }

    return res.json({ valid: true, key: newKey });
  } catch (err) {
    return res.status(500).json({ valid: false, reason: "server_error", error: String(err) });
  }
});

app.get("/api/keys", async (req, res) => {
  try {
    const admin_key = req.query.admin_key;
    if (admin_key !== "MODARK_ADMIN_2025") {
      return res.status(403).json({ valid: false, reason: "forbidden" });
    }

    const { data, error } = await supabase
      .from("keys")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({ valid: false, error: error.message });
    }

    return res.json({ valid: true, keys: data });
  } catch (err) {
    return res.status(500).json({ valid: false, error: String(err) });
  }
});

app.get("/api/check/:key", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("keys")
      .select("*")
      .eq("key", req.params.key)
      .single();

    if (error || !data) return res.json({ valid: false });
    return res.json({ valid: true, used: data.used, expires: data.expires });
  } catch (err) {
    return res.status(500).json({ valid: false, error: String(err) });
  }
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, "0.0.0.0", () => console.log("Modark running on port " + PORT));
}

module.exports = app;
