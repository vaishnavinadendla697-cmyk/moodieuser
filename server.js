// MoodieFoodie ADMIN app (Node 18+). No login required.
// It stores no data itself: every screen and action is sent to the USER app's private /internal API
// (USER_API_URL) using the shared ADMIN_API_KEY, so users, free sign-ups, payments and Premium are always the live data.

const express = require("express");
const fs = require("fs");
const path = require("path");

["settings.env", ".env"].forEach(f => {
  try {
    fs.readFileSync(path.join(__dirname, f), "utf8").split(/\r?\n/).forEach(l => {
      const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
      if (m && m[2] && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    });
  } catch (e) { /* file not present: fine */ }
});

const HOSTED = !!process.env.PORT || !!process.env.VERCEL;
const USER_API_URL = (process.env.USER_API_URL || "http://localhost:3000").replace(/\/+$/, "");
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || (HOSTED ? "" : "dev-local-key-change-me");
if (!ADMIN_API_KEY) { console.error("Could NOT start: set ADMIN_API_KEY (the same value as in the user app)."); process.exit(1); }
if (HOSTED && !process.env.USER_API_URL) { console.error("Could NOT start: set USER_API_URL to the address of the user app, e.g. https://moodiefoodie.onrender.com"); process.exit(1); }

const app = express();
app.set("trust proxy", HOSTED ? 1 : "loopback");
app.use(express.json({ limit: "10kb" }));

const lock = res => res.set({ "Cache-Control": "no-store", "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
const page = f => (req, res) => { lock(res); res.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"); res.sendFile(path.join(__dirname, f)); };

app.get(["/", "/admin"], page("admin.html"));
app.get(["/admin.js", "/admin/admin.js"], page("admin.js"));
app.get("/healthz", (req, res) => res.send("ok"));

app.use("/api", (req, res, next) => {
  lock(res);
  if (req.method !== "GET" && req.get("x-admin") !== "1") return res.status(403).json({ error: "Bad request." });
  next();
});

// Only these calls are passed on to the user app (this is not an open proxy).
const forward = (method, target) => async (req, res) => {
  try {
    const r = await fetch(USER_API_URL + "/internal" + target(req), {
      method, headers: { "x-admin-key": ADMIN_API_KEY, "content-type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(req.body || {}), signal: AbortSignal.timeout(60000)
    });
    const text = await r.text();
    if (r.status === 401 || r.status === 403 || r.status === 503) {
      let m = ""; try { m = JSON.parse(text).error; } catch (e) {}
      return res.status(502).json({ error: m || "The user app refused the connection (check ADMIN_API_KEY)." });
    }
    res.status(r.status).set("Content-Type", "application/json").send(text);
  } catch (e) {
    res.status(502).json({ error: "Cannot reach the user app at " + USER_API_URL + ". " + (e.name === "TimeoutError" ? "It took too long to answer (a free host may be waking up). Try again in a minute." : "Check USER_API_URL and that the user app is running.") });
  }
};

const enc = encodeURIComponent;
app.get("/api/summary", forward("GET", () => "/summary"));
app.get("/api/users", forward("GET", () => "/users"));
app.get("/api/payments", forward("GET", () => "/payments"));
app.post("/api/claims/:utr/approve", forward("POST", r => "/claims/" + enc(r.params.utr) + "/approve"));
app.post("/api/claims/:utr/reject", forward("POST", r => "/claims/" + enc(r.params.utr) + "/reject"));
["grant", "revoke", "reset-password", "delete"].forEach(a => app.post("/api/users/" + a, forward("POST", () => "/users/" + a)));

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 3001;
  app.listen(PORT, err => {
    if (err) {
      console.error("\nCould NOT start: " + (err.code === "EADDRINUSE" ? "port " + PORT + " is already in use (an older copy may still be running)." : err.message));
      process.exit(1);
    }
    console.log("Admin app running ->  http://localhost:" + PORT);
    console.log("Linked to user app ->  " + USER_API_URL);
    if (!process.env.ADMIN_API_KEY) console.log("Using the built-in local test key. Set ADMIN_API_KEY (same value in the user app) before putting it online.");
  });
}

module.exports = app;
