import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, webcrypto } from "node:crypto";
import { createRequestId, submitApplication } from "./public/application-client.mjs";

test("request references support browsers without crypto.randomUUID", () => {
  const fallback = { getRandomValues: bytes => webcrypto.getRandomValues(bytes) };
  const ids = Array.from({ length: 100 }, () => createRequestId(fallback));
  assert.equal(new Set(ids).size, 100);
  for (const id of ids) assert.match(id, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});

test("submission only succeeds with an acknowledged stored ID", async () => {
  const app = { requestId: randomUUID() };
  const id = "PIXEL-" + randomUUID();
  const result = await submitApplication(app, async (url, options) => {
    assert.equal(url, "/api/applications");
    assert.equal(JSON.parse(options.body).requestId, app.requestId);
    return { ok: true, json: async () => ({ saved: true, id }) };
  });
  assert.equal(result.id, id);
  for (const response of [
    { ok: true, json: async () => null },
    { ok: true, json: async () => ({ saved: true }) },
    { ok: false, status: 502, json: async () => { throw new Error("HTML error page"); } },
    { ok: false, status: 503, json: async () => ({ error: "Private server internals" }) }
  ]) {
    await assert.rejects(submitApplication(app, async () => response), /Retry with the same details/);
  }
  await assert.rejects(submitApplication(app, async () => { throw new Error("Network"); }), /Retry with the same details/);
  await assert.rejects(submitApplication(app, async () => ({ ok: false, status: 409, json: async () => ({ error: "An application already exists for this email." }) })), /already exists/);
});
