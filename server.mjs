import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import applicationHandler from "./application-handler.mjs";
import { sendJson } from "./http-response.mjs";

const publicDir = join(import.meta.dirname, "public");
const roles = JSON.parse(readFileSync(join(publicDir, "roles.json"), "utf8"));

if (
  !Array.isArray(roles) ||
  roles.length !== 8 ||
  !roles.every(title => typeof title === "string" && title.trim())
) {
  throw new Error("public/roles.json must contain eight nonempty position titles.");
}

{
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
  register("application-client.mjs", "text/javascript; charset=utf-8");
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

  const json = sendJson;
  async function handleRequest(req, res) {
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

    if (path !== "/api/applications") {
      if (head) {
        res.writeHead(404).end();
      } else {
        json(res, 404, { error: "Page not found." });
      }
      return;
    }

    return applicationHandler(req, res);
  }

  const server = createServer((req, res) => {
    req.on("error", () => {}); // Aborted uploads are handled by the body reader.
    res.on("error", () => {}); // A disconnected browser does not stop the server.
    void handleRequest(req, res).catch(() => {
      json(res, 500, { error: "Could not process the request. Please try again." });
    });
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 15000;
  server.on("error", error => {
    console.error(error.code === "EADDRINUSE"
      ? "The selected port is already in use. Set PORT to a free port and restart."
      : "The server could not start: " + (error.code ?? "UNKNOWN"));
    process.exitCode = 1;
  });

  const host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1";
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, host, () => console.log("Open http://localhost:" + server.address().port));
}
