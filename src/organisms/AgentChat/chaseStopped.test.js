import { chaseStopped, chaseCountOf } from "./chaseStopped";

// THE CONDITION HIS 2026-12-28 STOP IS ALLOWED ON. The stop itself is autobot's; what is tested
// here is the surface's obligation — that a run the chaser gave up on is DRAWN as given-up-on
// rather than going quiet, which is the exact reason the first attempt was reverted.
describe("chaseStopped — a chase that ended must be legible as ended", () => {
  const live = { nudges: { count: 10 }, giveUpAfter: 10 };

  it("says so at the top of the cycle, and not before it", () => {
    expect(chaseStopped(live)).toBe(true);
    expect(chaseStopped({ ...live, nudges: { count: 9 } })).toBe(false);
    expect(chaseStopped({ ...live, nudges: { count: 11 } })).toBe(true);
  });

  it("is silent about runs that were never chased", () => {
    expect(chaseStopped({ nudges: null, giveUpAfter: 10 })).toBe(false);
    expect(chaseStopped({ nudges: { count: 0 }, giveUpAfter: 10 })).toBe(false);
  });

  // EACH OF THESE IS A DIFFERENT FACT, and drawing the chip over any of them would be the surface
  // telling him a run was ignored when it was finished, muted by his own press, or honestly ended.
  it("never speaks over an ending, a mute, or a declared abandonment with its account", () => {
    expect(chaseStopped({ ...live, complete: true })).toBe(false);
    expect(chaseStopped({ ...live, muted: true })).toBe(false);
    expect(chaseStopped({ ...live, abandoned: true, accounted: true })).toBe(false);
  });

  // THE WORD WITHOUT THE RECORD IS NOT AN ENDING — and such a run is still being chased for its
  // report, so if the chase ran out on it, that is precisely the state worth showing.
  it("DOES speak over a declaration with no account, because that run was still owed", () => {
    expect(chaseStopped({ ...live, abandoned: true, accounted: false })).toBe(true);
  });

  it("stands down when the chaser is off by the cycle knob", () => {
    expect(chaseStopped({ nudges: { count: 50 }, giveUpAfter: 0 })).toBe(false);
  });

  it("carries the count, because the word alone reads as a setting", () => {
    expect(chaseCountOf({ count: 28 })).toBe(28);
    expect(chaseCountOf(null)).toBe(0);
  });
});
