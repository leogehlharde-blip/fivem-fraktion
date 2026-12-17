require("dotenv").config();
const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const multer = require("multer");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error("FEHLER: Bitte in .env einen SESSION_SECRET mit mindestens 32 Zeichen setzen.");
  process.exit(1);
}
const app = express();
const isProd = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT || 3000);
const dataDir = path.join(__dirname, "data");
const uploadDir = path.join(__dirname, "uploads");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });

const db = new Database(path.join(dataDir, "site.db"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS content (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age TEXT NOT NULL, discord TEXT NOT NULL, experience TEXT NOT NULL, motivation TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
`);

// Admin-Konto beim ersten Start automatisch erstellen
const adminCount = db.prepare("SELECT COUNT(*) AS count FROM admins").get().count;

if (adminCount === 0) {
  const username = String(process.env.ADMIN_USERNAME || "").trim();
  const password = String(process.env.ADMIN_PASSWORD || "");

  if (username && password) {
    if (password.length < 12) {
      console.error("ADMIN_PASSWORD muss mindestens 12 Zeichen haben.");
      process.exit(1);
    }

    const passwordHash = bcrypt.hashSync(password, 12);

    db.prepare(
      "INSERT INTO admins (username, password_hash) VALUES (?, ?)"
    ).run(username, passwordHash);

    console.log("Erstes Admin-Konto wurde erstellt.");
  } else {
    console.log("Noch kein Admin-Konto eingerichtet. ADMIN_USERNAME und ADMIN_PASSWORD fehlen.");
  }
}

const defaultContent = {
  factionName: "DEINE FRAKTION",
  tagline: "OFFICIAL ROLEPLAY ORGANIZATION",
  accent: "#c7a45b",
  description: "Eine starke Gemeinschaft. Ein gemeinsames Ziel.",
  about: "Hier stellst du deine Fraktion vor. Beschreibe, wofür ihr steht und was euch auszeichnet.",
  history: "Erzähle hier die Geschichte deiner Fraktion.",
  rules: ["Respektvoller Umgang miteinander.", "Interne Informationen bleiben intern.", "Die Serverregeln sind jederzeit einzuhalten."],
  ranks: [
    { name: "Anführer", description: "Leitung der Fraktion" },
    { name: "Stellvertretung", description: "Unterstützt die Leitung" },
    { name: "Mitglied", description: "Aktives Fraktionsmitglied" }
  ],
  members: [
    { name: "Beispiel-Mitglied", rank: "Anführer", image: "", description: "Hier kann eine kurze Beschreibung stehen." }
  ],
  news: [{ title: "Willkommen", date: "Heute", text: "Hier kannst du Neuigkeiten veröffentlichen." }],
  gallery: []
};
const existing = db.prepare("SELECT id FROM content WHERE id=1").get();
if (!existing) db.prepare("INSERT INTO content (id, json) VALUES (1, ?)").run(JSON.stringify(defaultContent));

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: isProd ? [] : null
    }
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
if (isProd) app.set("trust proxy", 1);

app.use(session({
  store: new SQLiteStore({ db: "sessions.db", dir: dataDir }),
  name: "fivem.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: isProd, sameSite: "strict", maxAge: 1000 * 60 * 60 * 8 }
}));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Zu viele Login-Versuche. Bitte später erneut versuchen." } });
const requireAdmin = (req, res, next) => req.session.admin ? next() : res.status(401).json({ error: "Nicht angemeldet." });
const sameOrigin = (req, res, next) => {
  const origin = req.get("origin");
  if (origin && origin !== `${req.protocol}://${req.get("host")}`) return res.status(403).json({ error: "Ungültige Anfragequelle." });
  next();
};
const getContent = () => JSON.parse(db.prepare("SELECT json FROM content WHERE id=1").get().json);

app.use("/uploads", express.static(uploadDir, { fallthrough: false, maxAge: "1d" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/content", (req, res) => res.json(getContent()));
app.post("/api/applications", sameOrigin, rateLimit({ windowMs: 60 * 60 * 1000, limit: 3 }), (req, res) => {
  const { name, age, discord, experience, motivation } = req.body || {};
  const values = [name, age, discord, experience, motivation].map(v => String(v || "").trim());
  if (values.some(v => !v) || values.some(v => v.length > 2000)) return res.status(400).json({ error: "Bitte alle Felder ausfüllen (max. 2.000 Zeichen je Feld)." });
  db.prepare("INSERT INTO applications (name, age, discord, experience, motivation) VALUES (?, ?, ?, ?, ?)").run(...values);
  res.json({ ok: true });
});

app.post("/api/login", loginLimiter, sameOrigin, async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const admin = db.prepare("SELECT * FROM admins WHERE username=?").get(username);
  const valid = admin ? await bcrypt.compare(password, admin.password_hash) : false;
  if (!valid) return res.status(401).json({ error: "Benutzername oder Passwort falsch." });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Anmeldung fehlgeschlagen." });
    req.session.admin = { id: admin.id, username: admin.username };
    res.json({ ok: true });
  });
});
app.get("/api/me", (req, res) => req.session.admin ? res.json({ admin: req.session.admin }) : res.status(401).json({ error: "Nicht angemeldet." }));
app.post("/api/logout", requireAdmin, sameOrigin, (req, res) => req.session.destroy(() => {
  res.clearCookie("fivem.sid", { httpOnly: true, sameSite: "strict", secure: isProd });
  res.json({ ok: true });
}));
app.put("/api/content", requireAdmin, sameOrigin, (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return res.status(400).json({ error: "Ungültige Inhalte." });
  const json = JSON.stringify(incoming);
  if (json.length > 500000) return res.status(413).json({ error: "Inhalte sind zu groß." });
  db.prepare("UPDATE content SET json=? WHERE id=1").run(json);
  res.json({ ok: true });
});
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Nur JPG, PNG, WEBP oder GIF sind erlaubt."), allowed.includes(file.mimetype));
  }
});
app.post("/api/upload", requireAdmin, sameOrigin, (req, res) => {
  upload.single("image")(req, res, err => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "Keine Bilddatei ausgewählt." });
    res.json({ url: `/uploads/${req.file.filename}` });
  });
});
app.get("/api/applications", requireAdmin, (_req, res) => {
  res.json(db.prepare("SELECT id, name, age, discord, experience, motivation, created_at FROM applications ORDER BY id DESC LIMIT 200").all());
});
app.delete("/api/applications/:id", requireAdmin, sameOrigin, (req, res) => {
  db.prepare("DELETE FROM applications WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

app.get("/admin", (_req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Interner Serverfehler." });
});
app.listen(PORT, () => console.log(`Fraktionswebseite läuft auf Port ${PORT}`));
