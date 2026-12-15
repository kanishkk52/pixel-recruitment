export function createRequestId(source = globalThis.crypto) {
  if (typeof source?.randomUUID === "function") return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export async function submitApplication(application, request = fetch) {
  const retry = "We could not confirm your submission. Retry with the same details to avoid duplicates.";
  let response;
  try {
    response = await request("/api/applications", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(application), signal: AbortSignal.timeout(45000)
    });
  } catch { throw new Error(retry); }
  let result;
  try { result = await response.json(); } catch { throw new Error(retry); }
  if (!response.ok) {
    // A platform error page or unexpected server response is safe to retry.
    throw new Error(response.status < 500 && typeof result?.error === "string" ? result.error : retry);
  }
  if (result?.saved !== true || !/^PIXEL-[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(result.id)) {
    throw new Error(retry);
  }
  return result;
}
