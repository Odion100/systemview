// THE CHASE RAN OUT — one definition, so the row and its test read the same rule.
//
// HIS RULING, 2026-12-28: the nudging stops at the top of the cycle ("10 times, first cycle,
// boom"), reversing his 2026-10-26 rule that reaching the end of a cycle is not an ending. The
// reversal is only safe because of THIS: the first stop-at-the-top shipped SILENT, and a run the
// chaser had given up on looked exactly like a run it was not pointing at this second — both show
// no countdown. Runs "stood at 7/9 forever with nothing anyone could read about why", which is why
// it was reverted. The row has to say it, so the row needs a rule it can state.
//
// WHAT IT IS NOT: an excuse. A stopped chase does not end the run, does not complete it, and does
// not account for it — the run stays open, stays unfinished, and still owes one of its two endings.
// What stopped is the waking. That is the sentence the chip's title carries.
//
// THE OTHER HALF lives in autobot (`movedFrom`, worklist.cjs): the count only climbs across a
// stretch where the list did not MOVE. Before 2026-12-28 any write reset it — including the
// rewrite the nudge itself demands — so this state was unreachable and the surface never needed it.
export const chaseStopped = ({ nudges = null, giveUpAfter = 0, complete = false, muted = false, abandoned = false, accounted = false } = {}) => {
  if (complete) return false; // a finished run is not being chased; it ENDED
  if (muted) return false; // his press: this list is LONG, not stopped — a different fact entirely
  if (abandoned && accounted) return false; // the declared ending, which is an ending and not a timeout
  const top = Number(giveUpAfter) || 0;
  if (top <= 0) return false; // 0 = the chaser is off by that knob; nothing to have run out of
  return (Number(nudges && nudges.count) || 0) >= top;
};

// HOW MANY TIMES IT WAS RAISED — rendered beside the word, because "chase stopped" without the
// count reads as a setting rather than as a history of being ignored.
export const chaseCountOf = (nudges) => Number(nudges && nudges.count) || 0;
