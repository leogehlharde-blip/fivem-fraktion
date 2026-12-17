require("dotenv").config();
const readline = require("readline");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "data", "site.db"));
db.exec(`CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

(async () => {
  const username = (await ask("Admin-Benutzername: ")).trim();
  const password = await ask("Admin-Passwort (mind. 12 Zeichen): ");
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) throw new Error("Benutzername: 3–32 Zeichen, nur Buchstaben/Zahlen/._-");
  if (password.length < 12) throw new Error("Das Passwort muss mindestens 12 Zeichen lang sein.");
  const hash = await bcrypt.hash(password, 12);
  db.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)").run(username, hash);
  console.log("Admin-Konto wurde angelegt. Zugangsdaten sicher aufbewahren.");
  rl.close();
  db.close();
})().catch(err => { console.error(err.message); rl.close(); process.exit(1); });
