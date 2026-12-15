import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { once } from "node:events";

test("local server routes submissions to the API without crashing", { timeout: 15000 }, async t => {
  const server = spawn(process.execPath, ["server.mjs"], {
    cwd: import.meta.dirname,
    env: { ...process.env, PORT: "0" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  t.after(() => server.kill());
  let errors = "";
  server.stderr.on("data", chunk => { errors += chunk; });
  const url = await new Promise((resolve, reject) => {
    let output = "";
    server.on("error", reject);
    server.on("exit", code => reject(new Error("Server exited " + code + ": " + errors)));
    server.stdout.on("data", chunk => {
      output += chunk;
      const match = output.match(/http:\/\/localhost:(\d+)/);
      if (match) resolve("http://127.0.0.1:" + match[1]);
    });
  });
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Submit application/);
  const rejected = await fetch(url + "/api/applications", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
  });
  assert.equal(rejected.status, 400);
  assert.match((await rejected.json()).error, /name/i);
  assert.equal((await fetch(url + "/roles.json")).status, 200);
  assert.equal((await fetch(url + "/application-client.mjs")).status, 200);
  assert.equal((await fetch(url + "/api/applications")).status, 405);
  const invalid = await Promise.all(Array.from({ length: 12 }, () => fetch(url + "/api/applications", { method: "POST", body: "{" })));
  for (const response of invalid) assert.equal(response.status, 400);
  // A browser disconnecting partway through its upload must not kill the process.
  const socket = createConnection({ host: "127.0.0.1", port: Number(new URL(url).port) });
  await once(socket, "connect");
  socket.write("POST /api/applications HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\n{", () => socket.destroy());
  await once(socket, "close");
  assert.equal((await fetch(url)).status, 200);
  assert.equal(server.exitCode, null, errors);
});
