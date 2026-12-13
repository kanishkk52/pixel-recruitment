import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const publicDir = join(import.meta.dirname, "public");
const dataDir = join(import.meta.dirname, "data");
const roles = JSON.parse(readFileSync(join(publicDir, "roles.json"), "utf8"));

if (
  !Array.isArray(roles) ||
  roles.length !== 8 ||
  !roles.every(title => typeof title === "string" && title.trim())
) {
  throw new Error("roles.json must contain eight nonempty position titles.");
}

mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(join(dataDir, "applications.sqlite"));

db.exec(`
  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    primary_role TEXT NOT NULL,
    secondary_role TEXT,
    submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

if (process.argv.includes("--list")) {
  console.table(db.prepare(`
    SELECT submitted_at, name, email, primary_role, secondary_role
    FROM applications ORDER BY id DESC
  `).all());
  db.close();
} else {
  const files = new Map([
    ["/art/web/card1-640.webp",["art/web/card1-640.webp","image/webp"]],
    ["/art/web/card1-1280.webp",["art/web/card1-1280.webp","image/webp"]],
    ["/art/web/card2-640.webp",["art/web/card2-640.webp","image/webp"]],
    ["/art/web/card2-1280.webp",["art/web/card2-1280.webp","image/webp"]],
    ["/art/web/card3-640.webp",["art/web/card3-640.webp","image/webp"]],
    ["/art/web/card3-1280.webp",["art/web/card3-1280.webp","image/webp"]],
    ["/art/web/card4-640.webp",["art/web/card4-640.webp","image/webp"]],
    ["/art/web/card4-1280.webp",["art/web/card4-1280.webp","image/webp"]],
    ["/art/web/card5-640.webp",["art/web/card5-640.webp","image/webp"]],
    ["/art/web/card5-1280.webp",["art/web/card5-1280.webp","image/webp"]],
    ["/art/web/card6-640.webp",["art/web/card6-640.webp","image/webp"]],
    ["/art/web/card6-1280.webp",["art/web/card6-1280.webp","image/webp"]],
    ["/art/web/card7-640.webp",["art/web/card7-640.webp","image/webp"]],
    ["/art/web/card7-1280.webp",["art/web/card7-1280.webp","image/webp"]],
    ["/art/web/card8-640.webp",["art/web/card8-640.webp","image/webp"]],
    ["/art/web/card8-1280.webp",["art/web/card8-1280.webp","image/webp"]],
    ["/art/web/logo.webp",["art/web/logo.webp","image/webp"]],
    ["/art/web/pixel-pattern.webp",["art/web/pixel-pattern.webp","image/webp"]],
    ["/pixel-polish.css",["pixel-polish.css","text/css"]],
    ["/pixel-polish.js",["pixel-polish.js","text/javascript"]],
    ["/art/pixel-pattern.png",["art/pixel-pattern.png","image/png"]],
    ["/art/pixel-lanyard.webp",["art/pixel-lanyard.webp","image/webp"]],
    ["/art/stick1.png",["art/stick1.png","image/png"]],
    ["/art/stick2.png",["art/stick2.png","image/png"]],
    ["/art/stick3.png",["art/stick3.png","image/png"]],
    ["/art/stick4.png",["art/stick4.png","image/png"]],
    ["/art/stick5.png",["art/stick5.png","image/png"]],
    ["/art/stick6.png",["art/stick6.png","image/png"]],
    ["/art/stick7.png",["art/stick7.png","image/png"]],
    ["/art/stick8.png",["art/stick8.png","image/png"]],
    ["/", ["index.html", "text/html; charset=utf-8"]],
    ["/roles.json", ["roles.json", "application/json"]],
    ["/art/logo.png", ["art/logo.png", "image/png"]],
    ["/fonts/nohemi-regular.ttf",["fonts/nohemi-regular.ttf","font/ttf"]],
    ["/fonts/nohemi-medium.ttf",["fonts/nohemi-medium.ttf","font/ttf"]],
    ["/fonts/working.otf",["fonts/working.otf","font/otf"]],
    ["/fonts/inter-semibold.ttf",["fonts/inter-semibold.ttf","font/ttf"]]
  ]);

  for (let i = 1; i <= roles.length; i++) {
    const file = `art/card${i}.png`;
    files.set(`/${file}`, [file, "image/png"]);
  }

  const insert = db.prepare(`
    INSERT INTO applications (name, email, primary_role, secondary_role)
    VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING
  `);

  const validRole = value =>
    Number.isInteger(value) && value >= 1 && value <= roles.length;

  const server = createServer(async (req, res) => {
    const reply = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };

    const path = req.url.split("?")[0];

    if (req.method === "GET" && files.has(path)) {
      const [file, type] = files.get(path);
      try {
        const data = await readFile(join(publicDir, file));
        res.writeHead(200, { "Content-Type": type });
        res.end(data);
      } catch (error) {
        reply(error.code === "ENOENT" ? 404 : 500, { error: "File unavailable." });
      }
      return;
    }

    if (req.method !== "POST" || path !== "/api/applications") {
      return reply(404, { error: "Page not found." });
    }

    let size = 0;
    const chunks = [];
    let payload;

    try {
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 8192) {
          req.resume();
          return reply(413, { error: "Application is too large." });
        }
        chunks.push(chunk);
      }
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return reply(400, { error: "Invalid application." });
    }

    const { name, email, primary, secondary } = payload ?? {};
    const applicant = typeof name === "string" ? name.trim() : "";
    const contact = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!applicant || applicant.length > 100) {
      return reply(400, { error: "Enter a name of up to 100 characters." });
    }

    if (contact.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return reply(400, { error: "Enter a valid email address." });
    }

    if (!validRole(primary) || (secondary != null && (!validRole(secondary) || primary === secondary))) {
      return reply(400, { error: "Choose a primary and, optionally, a different secondary position." });
    }

    try {
      const result = insert.run(
        applicant,
        contact,
        roles[primary - 1],
        secondary == null ? null : roles[secondary - 1]
      );

      if (result.changes === 0) {
        return reply(409, { error: "An application already exists for this email." });
      }

      reply(201, { saved: true });
    } catch (error) {
      console.error(error);
      reply(500, { error: "Could not save your application." });
    }
  });

  const host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1";
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, host, () => console.log(`Open http://localhost:${port}`));
}