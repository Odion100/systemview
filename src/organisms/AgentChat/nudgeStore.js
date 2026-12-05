// ONE nudge read for every bot — the "glance from one central source" half of the loading scheme.
//
// Each bot used to poll `window.systemview.nudge.read()` on its OWN 5s timer (twice over, from
// `useNudgeEta` and `useProjectNudge`), and the read returns EVERY project's data in a single bulk
// object — so N non-parked agents meant 2N identical reads at boot and 2N timers forever. With "mad
// agents" open that is the per-agent cost the window pays just to show a nudge dot. This collapses it
// to one read and one timer shared by every subscriber, with no change to what any bot derives: the
// bulk result is handed through untouched and each hook still reads its own `projectCode` out of it.
//
// A plain module singleton rather than a React context, so it needs no provider in the tree and the
// hooks that use it do not care where they are mounted (the floating bot, a dock spot, a summoned
// frame). The poll starts on the first subscriber and stops on the last, so a window with no bots on
// screen costs nothing.

const subs = new Set();
let latest = null; // the last successful { ok, settings, quiet, picks } from the hub
let timer = null;

function readOnce() {
  const api = typeof window !== "undefined" && window.systemview && window.systemview.nudge;
  if (!api || typeof api.read !== "function") return;
  Promise.resolve(api.read())
    .then((r) => {
      if (!r || !r.ok) return;
      latest = r;
      subs.forEach((fn) => {
        try {
          fn(r);
        } catch {}
      });
    })
    .catch(() => {});
}

/**
 * Subscribe to the shared nudge read. The newcomer is handed the latest result immediately if one has
 * arrived, so a late-mounting bot does not wait up to 5s for its first dot. Returns an unsubscribe.
 * The 5s poll runs only while someone is listening.
 */
export function subscribeNudge(fn) {
  subs.add(fn);
  if (latest) {
    try {
      fn(latest);
    } catch {}
  }
  if (!timer) {
    readOnce();
    timer = setInterval(readOnce, 5000);
  }
  return () => {
    subs.delete(fn);
    if (!subs.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** The last result, for a consumer that wants it without subscribing. */
export function nudgeNow() {
  return latest;
}

// TEST SEAM ONLY — reset the singleton between cases. Never called by the app.
export function __resetNudgeStore() {
  subs.clear();
  latest = null;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
