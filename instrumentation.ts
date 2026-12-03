// Runs once when the server starts. Accepts deliveries nobody reviewed in time.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDb } = await import("./lib/db");
  const { autoCompleteStale } = await import("./lib/requests");
  const sweep = () => {
    try {
      const n = autoCompleteStale(getDb());
      if (n) console.info(`[newoo] auto-accepted ${n} stale deliveries`);
    } catch (e) {
      console.error("[newoo] auto-accept failed:", e);
    }
  };
  sweep();
  setInterval(sweep, 60 * 60 * 1000).unref();
}
