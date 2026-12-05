import { subscribeNudge, nudgeNow, __resetNudgeStore } from "./nudgeStore";

// The whole point of the store: N bots, ONE read. These prove the sharing without touching the 5s
// timer (real timers, flushed by a microtask) so there is no fake-timer/promise flakiness.
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("nudgeStore — one shared read for every bot", () => {
  let reads;
  beforeEach(() => {
    reads = 0;
    window.systemview = {
      nudge: {
        read: () => {
          reads += 1;
          return Promise.resolve({ ok: true, settings: { idleMin: 10 }, picks: {}, quiet: {} });
        },
      },
    };
    __resetNudgeStore();
  });
  afterEach(() => {
    __resetNudgeStore();
    delete window.systemview;
  });

  it("two subscribers trigger ONE immediate read, not one each", async () => {
    const a = jest.fn();
    const b = jest.fn();
    subscribeNudge(a);
    subscribeNudge(b);
    await flush();
    expect(reads).toBe(1);
    expect(a).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
    expect(b).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
  });

  it("hands a late subscriber the latest result immediately", async () => {
    subscribeNudge(jest.fn());
    await flush();
    expect(nudgeNow()).toEqual(expect.objectContaining({ ok: true }));
    const late = jest.fn();
    subscribeNudge(late);
    expect(late).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
  });

  it("a failed read never notifies and leaves latest untouched", async () => {
    window.systemview.nudge.read = () => Promise.resolve({ ok: false });
    const fn = jest.fn();
    subscribeNudge(fn);
    await flush();
    expect(fn).not.toHaveBeenCalled();
    expect(nudgeNow()).toBeNull();
  });
});
