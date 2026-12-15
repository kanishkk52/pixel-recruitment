import { readFileSync, existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import assert from "node:assert/strict";
import api from "./api/applications.mjs";
import { googleScriptUrl } from "./sheets-config.mjs";

assert.equal(typeof api, "function", "The Vercel entry point must export the API handler.");
assert.match(googleScriptUrl, /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/, "A deployed Sheets endpoint is required.");
const roles = JSON.parse(readFileSync("public/roles.json", "utf8"));
assert.ok(Array.isArray(roles) && roles.length === 8 && roles.every(role => typeof role === "string" && role.trim()), "Eight valid role titles are required.");
assert.equal(new Set(roles).size, roles.length, "Role titles must be unique.");
const html = readFileSync("public/index.html", "utf8");
for (const file of ["public/index.html", "public/style.css", "public/portfolio-intro.js", "public/application-client.mjs"]) {
  assert.ok(existsSync(file), "Missing frontend asset: " + file);
}
function check(source, label) {
  const result = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: source, encoding: "utf8" });
  assert.equal(result.status, 0, label + ": " + result.stderr);
}
for (const directory of [".", "api", "public"]) {
  for (const file of readdirSync(directory)) {
    if (/\.(mjs|js)$/.test(file)) check(readFileSync(join(directory, file), "utf8"), join(directory, file));
  }
}
for (const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) check(match[1], "inline frontend script");
console.log("Deployment checks passed: API imports, Sheets URL, role data, frontend assets, and JavaScript syntax.");
