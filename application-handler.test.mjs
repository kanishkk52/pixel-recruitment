import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import handler, { createApplicationHandler } from "./application-handler.mjs";
import vercelHandler from "./api/applications.mjs";

const input = () => ({ name: "Test Applicant", email: "TEST@example.com", institution: "Arena Animation", course: "Design", year: "1st Year", whatsapp: "+919876543210", primary: 1, secondary: null, requestId: randomUUID() });
const id = "PIXEL-" + randomUUID();

async function invoke(fn, req) {
  const res = {
    headers: {}, setHeader(key, value) { this.headers[key] = value; },
    writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers); },
    end(body) { this.body = JSON.parse(body); }
  };
  await fn(req, res);
  return res;
}

test("Vercel entry point uses the shared application handler", () => {
  assert.equal(handler, vercelHandler);
});

test("accepts Vercel parsed JSON, JSON text, and buffers and sends every field to storage", async () => {
  const app = input();
  const received = [];
  const fn = createApplicationHandler(async value => { received.push(value); return { saved: true, id }; });
  for (const body of [app, JSON.stringify(app), Buffer.from(JSON.stringify(app))]) {
    const response = await invoke(fn, { method: "POST", body });
    assert.equal(response.status, 201);
    assert.equal(response.body.id, id);
    assert.equal(response.headers["Cache-Control"], "no-store");
  }
  assert.deepEqual(received[0], {
    name: app.name, email: "test@example.com", institution: app.institution,
    course: app.course, year: app.year, whatsapp: app.whatsapp,
    primaryRole: "Technical & Digital Media", secondaryRole: "", requestId: app.requestId
  });
});

test("rejects invalid methods, malformed bodies, oversized bodies, and missing fields before storage", async () => {
  const fn = createApplicationHandler(() => { throw new Error("Storage must not be called"); });
  const method = await invoke(fn, { method: "GET" });
  assert.equal(method.status, 405);
  assert.equal(method.headers.Allow, "POST");
  for (const body of ["{", null, {}, [], { ...input(), course: "" }]) {
    assert.equal((await invoke(fn, { method: "POST", body })).status, 400);
  }
  assert.equal((await invoke(fn, { method: "POST", body: { ...input(), name: "a".repeat(9000) } })).status, 413);
});

test("returns replay, duplicate, and unavailable storage outcomes", async () => {
  const replay = createApplicationHandler(async () => ({ saved: true, id, replayed: true }));
  assert.equal((await invoke(replay, { method: "POST", body: input() })).status, 200);
  for (const status of [409, 503]) {
    const failed = createApplicationHandler(async () => { throw Object.assign(new Error("Storage error"), { status, code: status === 409 ? "DUPLICATE_EMAIL" : "TEST_FAILURE" }); });
    const response = await invoke(failed, { method: "POST", body: input() });
    assert.equal(response.status, status);
    assert.equal(response.body.saved, undefined);
  }
});

test("unexpected storage failures and invalid acknowledgements return safe errors", async () => {
  for (const value of [null, undefined, "failure", { status: 999, message: "sensitive detail" }, new Error("sensitive detail")]) {
    const fn = createApplicationHandler(async () => { throw value; });
    const response = await invoke(fn, { method: "POST", body: input() });
    assert.equal(response.status, 503);
    assert.doesNotMatch(JSON.stringify(response.body), /sensitive detail/);
  }
  for (const value of [null, undefined, {}, { saved: false }]) {
    const response = await invoke(createApplicationHandler(async () => value), { method: "POST", body: input() });
    assert.equal(response.status, 503);
  }
});

test("closed or broken response connections do not reject the request handler", async () => {
  const fn = createApplicationHandler(async () => ({ saved: true, id }));
  const closed = { destroyed: true, writeHead() { throw new Error("closed"); } };
  await assert.doesNotReject(fn({ method: "POST", body: input() }, closed));
  const broken = { writeHead() { throw new Error("broken pipe"); }, destroy() {} };
  await assert.doesNotReject(fn({ method: "POST", body: input() }, broken));
});

test("shared handler accepts raw HTTP streams and rejects oversized streams", async t => {
  const server = createServer(createApplicationHandler(async () => ({ saved: true, id })));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const url = "http://127.0.0.1:" + server.address().port;
  const saved = await fetch(url, { method: "POST", body: JSON.stringify(input()) });
  assert.equal(saved.status, 201);
  assert.equal((await saved.json()).id, id);
  const malformed = await fetch(url, { method: "POST", body: "{" });
  assert.equal(malformed.status, 400);
  const large = await fetch(url, { method: "POST", body: "x".repeat(9000) });
  assert.equal(large.status, 413);
});
