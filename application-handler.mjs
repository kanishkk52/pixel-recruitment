import { readFileSync } from "node:fs";
import { validateApplication } from "./validation.mjs";
import { saveApplication } from "./sheets-store.mjs";
import { sendJson } from "./http-response.mjs";

const roles = JSON.parse(readFileSync(new URL("./public/roles.json", import.meta.url), "utf8"));
const limit = 8192;

export function createApplicationHandler(save = saveApplication) {
  return async function applicationHandler(req, res) {
    const json = (status, data) => sendJson(res, status, data);
    if (res.destroyed || res.writableEnded) return;
    try {
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return json(405, { error: "Use POST to submit an application." });
      }
      let payload;
      try {
        // Vercel may parse JSON before calling the handler. Local Node uses a stream.
        if (req.body !== undefined) {
          const raw = typeof req.body === "string" || Buffer.isBuffer(req.body)
            ? req.body.toString() : JSON.stringify(req.body);
          if (Buffer.byteLength(raw) > limit) return json(413, { error: "Application is too large." });
          payload = JSON.parse(raw);
        } else {
          const chunks = [];
          let size = 0;
          for await (const chunk of req.iterator({ destroyOnReturn: false })) {
            size += chunk.length;
            if (size > limit) {
              req.resume();
              return json(413, { error: "Application is too large." });
            }
            chunks.push(chunk);
          }
          payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        }
      } catch {
        return json(400, { error: "Invalid application." });
      }
      const application = validateApplication(payload, roles);
      if (application.error) return json(400, application);
      try {
        const result = await save(application);
        if (!result || result.saved !== true || typeof result.id !== "string") {
          throw new Error("Invalid storage acknowledgement");
        }
        return json(result.replayed ? 200 : 201, result);
      } catch (error) {
        // Arbitrary thrown values/status codes must never crash the handler or leak internals.
        if (error?.status === 409 && error.code === "DUPLICATE_EMAIL") {
          return json(409, { error: "An application already exists for this email." });
        }
        if (error?.status === 409 && error.code === "REQUEST_CONFLICT") {
          return json(409, { error: "This submission reference has already been used. Reload the page." });
        }
        return json(503, { error: "Could not confirm storage. Please retry with the same details." });
      }
    } catch {
      return json(500, { error: "Could not process your application. Please try again." });
    }
  };
}

export default createApplicationHandler();
