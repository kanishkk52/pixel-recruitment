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
  throw new Error("public/roles.json must contain eight nonempty position titles.");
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
  const css = "text/css; charset=utf-8";
  const png = "image/png";
  const webp = "image/webp";

  const files = new Map([
    ["/", ["index.html", "text/html; charset=utf-8"]]
  ]);

  function register(file, type) {
    files.set("/" + file, [file, type]);
  }

  register("index.html", "text/html; charset=utf-8");
  register("style.css", css);
  register("portfolio-intro.js", "text/javascript; charset=utf-8");
  register("roles.json", "application/json; charset=utf-8");
  register("fonts/nohemi-regular.ttf", "font/ttf");
  register("fonts/nohemi-medium.ttf", "font/ttf");
  register("fonts/working.otf", "font/otf");
  register("fonts/inter-semibold.ttf", "font/ttf");
  register("art/pixel-pattern.png", png);
  register("art/web/pixel-pattern.webp", webp);

  for (let i = 1; i <= roles.length; i++) {
    register("art/card" + i + ".png", png);
    for (const width of [640, 1280]) {
      register("art/web/card" + i + "-" + width + ".webp", webp);
    }
  }

  for (let i = 1; i <= 16; i++) {
    register("art/intro/web/" + i + ".webp", webp);
  }
  register("art/intro/web/13-hero.webp", webp);

  // Assets referenced by earlier versions of the page.
  register("art/logo.png", png);
  register("art/web/logo.webp", webp);
  register("art/pixel-lanyard.webp", webp);
  register("art/pixel-badge.webp", webp);
  register("pixel-polish.css", css);
  register("pixel-polish.js", "text/javascript; charset=utf-8");
  for (let i = 1; i <= 8; i++) register("art/stick" + i + ".png", png);

  const insert = db.prepare(`
    INSERT INTO applications (name, email, primary_role, secondary_role)
    VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING
  `);

  function validRole(value) {
    return Number.isInteger(value) && value >= 1 && value <= roles.length;
  }

  function json(res, status, data) {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
  }

  const server = createServer(async (req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    const head = req.method === "HEAD";
    const file = files.get(path);

    if ((req.method === "GET" || head) && file) {
      const [filename, type] = file;

      try {
        const contents = await readFile(join(publicDir, filename));
        res.writeHead(200, {
          "Content-Type": type,
          "Content-Length": contents.length
        });
        res.end(head ? undefined : contents);
      } catch (error) {
        const code = error.code === "ENOENT" ? 404 : 500;
        if (head) {
          res.writeHead(code).end();
        } else {
          json(res, code, { error: "File unavailable." });
        }
      }
      return;
    }

    if (req.method !== "POST" || path !== "/api/applications") {
      if (head) {
        res.writeHead(404).end();
      } else {
        json(res, 404, { error: "Page not found." });
      }
      return;
    }

    let size = 0;
    const chunks = [];
    let payload;

    try {
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 8192) {
          req.resume();
          return json(res, 413, { error: "Application is too large." });
        }
        chunks.push(chunk);
      }
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return json(res, 400, { error: "Invalid application." });
    }

    const { name, email, primary, secondary } = payload ?? {};
    const applicant = typeof name === "string" ? name.trim() : "";
    const contact = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!applicant || applicant.length > 100) {
      return json(res, 400, { error: "Enter a name of up to 100 characters." });
    }
    if (contact.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return json(res, 400, { error: "Enter a valid email address." });
    }
    if (!validRole(primary) || (secondary != null && (!validRole(secondary) || secondary === primary))) {
      return json(res, 400, { error: "Choose a primary and, optionally, a different secondary position." });
    }

    try {
      const result = insert.run(
        applicant,
        contact,
        roles[primary - 1],
        secondary == null ? null : roles[secondary - 1]
      );

      if (result.changes === 0) {
        return json(res, 409, { error: "An application already exists for this email." });
      }

      json(res, 201, { saved: true });
    } catch (error) {
      console.error(error);
      json(res, 500, { error: "Could not save your application." });
    }
  });

  const host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1";
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, host, () => console.log("Open http://localhost:" + port));
}
