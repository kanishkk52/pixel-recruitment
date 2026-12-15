import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { randomUUID, createHash } from "node:crypto";
import { validateApplication, institutions } from "./validation.mjs";
import { saveApplication } from "./sheets-store.mjs";
import { googleScriptUrl } from "./sheets-config.mjs";

const roles = JSON.parse(readFileSync("public/roles.json", "utf8"));
const input = () => ({ name: "Test Applicant", email: "test@example.com", institution: institutions[0], course: "Computer Science", year: "1st Year", whatsapp: "+919876543210", primary: 1, secondary: 2, requestId: randomUUID() });

function script() {
  const rows = [];
  const writes = [];
  let locked = false;
  const sheet = {
    getLastRow: () => rows.length, setFrozenRows() {},
    getRange(row, col, count, width) {
      return {
        getValues: () => rows.slice(row - 1, row - 1 + count).map(r => r.slice(col - 1, col - 1 + width)),
        setNumberFormat() {},
        setValues(values) { writes.push(...values); values.forEach((r, i) => { rows[row - 1 + i] = r.map(v => typeof v === "string" && v.startsWith("'") ? v.slice(1) : v); }); }
      };
    }
  };
  const context = vm.createContext({
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) },
    LockService: { getScriptLock: () => ({ waitLock() { assert.equal(locked, false); locked = true; }, hasLock: () => locked, releaseLock() { locked = false; } }) },
    SpreadsheetApp: { openById: () => ({ getSheetById: () => sheet }), flush() { assert.equal(locked, true); } },
    Utilities: { getUuid: randomUUID, DigestAlgorithm: { SHA_256: "sha256" }, computeDigest: (_, text) => createHash("sha256").update(text).digest(), base64Encode: bytes => Buffer.from(bytes).toString("base64") }
  });
  vm.runInContext(readFileSync("google-apps-script/Code.gs", "utf8"), context);
  return { rows, writes, post: application => context.doPost({ postData: { contents: JSON.stringify({ application }) } }) };
}

test("validates all fields and normalizes email", () => {
  assert.equal(validateApplication({ ...input(), email: " TEST@EXAMPLE.COM " }, roles).email, "test@example.com");
  for (const [key, value] of Object.entries({ name: "", email: "bad", institution: "bad", course: "", year: "bad", whatsapp: "abc", primary: 99, secondary: 1, requestId: "bad" })) {
    assert.ok(validateApplication({ ...input(), [key]: value }, roles).error, key);
  }
});

test("stores all fields with unique IDs; retries reuse the row; email duplicates fail", () => {
  const store = script();
  const app = validateApplication(input(), roles);
  const first = store.post(app);
  assert.equal(first.saved, true);
  assert.match(first.id, /^PIXEL-[\da-f-]{36}$/);
  assert.equal(store.rows[1][7], "+919876543210");
  assert.equal(store.rows[1][4], app.institution);
  assert.equal(store.rows[1][9], roles[1]);
  assert.equal(store.post(app).id, first.id);
  assert.equal(store.rows.length, 2);
  assert.equal(store.post({ ...app, course: "Changed" }).code, "REQUEST_CONFLICT");
  assert.equal(store.post({ ...app, requestId: randomUUID() }).code, "DUPLICATE_EMAIL");
  const second = store.post({ ...app, email: "second@example.com", requestId: randomUUID() });
  assert.notEqual(first.id, second.id);
  assert.equal(store.rows.length, 3);
});

test("public endpoint rejects invalid input and protects formula-like text", () => {
  const store = script();
  const app = validateApplication({ ...input(), name: "=IMPORTXML(1)" }, roles);
  assert.equal(store.post({ ...app, institution: "Invalid" }).code, "INVALID_APPLICATION");
  assert.equal(store.post({ ...app, name: "x".repeat(9000) }).code, "INVALID_APPLICATION");
  assert.equal(store.rows.length, 0);
  assert.equal(store.post(app).saved, true);
  assert.equal(store.writes[1][2], "'=IMPORTXML(1)");
  assert.equal(store.writes[1][7], "'+919876543210");
});

test("proxy requires acknowledged persistence and never reports false success", async () => {
  const env = { GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/test/exec" };
  const app = validateApplication(input(), roles);
  await assert.rejects(saveApplication(app, { env: {}, configuredUrl: "" }), { status: 503 });
  await assert.rejects(saveApplication(app, { env, request: async () => ({ ok: true, json: async () => ({}) }) }), { status: 503 });
  for (const result of [null, "unexpected", { saved: true, id: "PIXEL-" + "-".repeat(36) }]) {
    await assert.rejects(saveApplication(app, { env, request: async () => ({ ok: true, json: async () => result }) }), { status: 503 });
  }
  await assert.rejects(saveApplication(app, { env, request: async () => { throw new Error("network"); } }), { status: 503 });
  const store = script();
  const request = async (_, options) => ({ ok: true, json: async () => store.post(JSON.parse(options.body).application) });
  assert.equal((await saveApplication(app, { env, request })).saved, true);
  assert.equal((await saveApplication(app, { env, request })).replayed, true);
  await assert.rejects(saveApplication({ ...app, requestId: randomUUID() }, { env, request }), { status: 409 });
});

test("committed submission URL works without Vercel secrets or environment variables", async () => {
  const store = script();
  const app = validateApplication(input(), roles);
  assert.match(googleScriptUrl, /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  const request = async (url, options) => {
    assert.equal(url, googleScriptUrl);
    const body = JSON.parse(options.body);
    assert.equal(body.secret, undefined);
    return { ok: true, json: async () => store.post(body.application) };
  };
  assert.equal((await saveApplication(app, { env: {}, request })).saved, true);
});
