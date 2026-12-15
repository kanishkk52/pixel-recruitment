// A closed client connection must not turn a handled request into a process error.
export function sendJson(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  try {
    if (res.headersSent) {
      res.destroy?.();
      return;
    }
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
  } catch {
    res.destroy?.();
  }
}
