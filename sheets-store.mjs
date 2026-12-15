import { googleScriptUrl } from "./sheets-config.mjs";

export async function saveApplication(application, { env = process.env, request = fetch, configuredUrl = googleScriptUrl } = {}) {
  const unavailable = () => Object.assign(new Error("Could not confirm storage. Please retry with the same details."), { status: 503 });
  const endpoint = env.GOOGLE_SCRIPT_URL || configuredUrl;
  if (!endpoint) {
    throw Object.assign(new Error("Applications are temporarily unavailable. Please try again later."), { status: 503, code: "NOT_CONFIGURED" });
  }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) throw unavailable();
  let result;
  try {
    const response = await request(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ application }),
      redirect: "follow", signal: AbortSignal.timeout(35000)
    });
    if (!response.ok) throw unavailable();
    result = await response.json();
  } catch { throw unavailable(); }
  if (!result || typeof result !== "object") throw unavailable();
  if (result.code === "DUPLICATE_EMAIL") throw Object.assign(new Error("An application already exists for this email."), { status: 409, code: result.code });
  if (result.code === "REQUEST_CONFLICT") throw Object.assign(new Error("This submission reference has already been used. Reload the page."), { status: 409, code: result.code });
  if (result.saved !== true || !/^PIXEL-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.id)) throw unavailable();
  return { saved: true, id: result.id, replayed: result.replayed === true };
}
