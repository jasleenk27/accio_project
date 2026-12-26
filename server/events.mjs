// Short authenticated streams keep the browser up to date for the simulator's 36 s lifetime.
// Read the current workspace again on each tick to honor logout and cancellations.
export const eventHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  "X-Accel-Buffering": "no",
};
export function watchOrder(first, read, send, end) {
  let timer,
    stopped = false,
    last;
  const until = Date.now() + 45000;
  function stop() {
    stopped = true;
    clearTimeout(timer);
  }
  function finish() {
    if (!stopped) {
      stop();
      end();
    }
  }
  async function tick() {
    try {
      publish(await read());
    } catch {
      finish();
    }
  }
  function publish({ order_id, status, status_code }) {
    if (stopped) return;
    if (status_code !== last) {
      send("data: " + JSON.stringify({ order_id, status, status_code }) + "\n\n");
      last = status_code;
    }
    if (["CANCELLED", "DELIVERED"].includes(status_code) || Date.now() >= until) return finish();
    timer = setTimeout(tick, 2000);
  }
  publish(first);
  return stop;
}
