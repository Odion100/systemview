// THE DELTA FRAME — the delta state's own axis, in REAL percent of the agent's context window.
//
// His design, converged across two conversations 2026-12-26 (the rounds are the reason this header
// is explicit):
//
//   · THE AXIS RUNS RIGHT TO LEFT. 0% — the empty window — is the RIGHT edge, and the bar grows
//     LEFTWARD toward the compaction lines: "the foot of the bar is on the right side, growing,
//     moving left towards a compaction… why is zero still on the fucking left side." This chart is
//     a COUNTDOWN. Post-compaction the feet crowd wherever the window actually restarts — "nobody's
//     bar actually starts at zero unless it was born there."
//   · THERE IS NO TIME FACTOR. His ruling, flat, both modes: "Is the table still being affected by
//     time? … this is all about how much you're gaining context. There is no time factor." The
//     first delta build carried a time-share stand-in (age against the cliff span) and it made bars
//     and their lines DRIFT with the wall clock at zero context gain — the exact motion he saw and
//     refused. Nothing in this frame consumes an age. A row the record cannot place is a STAND-IN
//     ON THE NOW LINE and says so (G-159: "you're lined up with now when you first start") — a
//     width-zero mark where a just-born bar stands, never a fabricated span from the origin.
//   · THE FRAME IS STATIC; ONLY BARS MOVE, AND ONLY ON A MEASUREMENT. The grid (0%, the cliff, the
//     valve) is config. The per-row finish line sits at a fixed distance from the foot. The now
//     line and every bar's head move when a reading lands — never between readings.
//   · WEIGHT GOES INTO THE BAR'S SPEED, NEVER INTO THE LINE. "Each bar is growing 1% per delta —
//     the weight goes into the percentage. A weight of 2, 2%… that just controls how fast the bar
//     grows." This FLIPS the first build, which pulled the finish line down by weight (25 ÷ w):
//     same truth (a weight-2 row still rots out at 12.5 real), but his version keeps the line
//     static at BASE_DELTA_PCT from every foot and puts all the motion in the bar — which is the
//     grammar of the whole table. A heavy bar can run AHEAD of the now line: the bar is
//     rot-distance, not position, the same way a bar past the cliff reads.
//   · THE CLIFF IS THE AGENT'S AUTO-COMPACTION LINE — `softPct`, config the door reads off the real
//     files, DOTTED, one per chart. "Cliff, compaction, who gives a fuck — no confusion." It CAN be
//     passed — "sometimes the compaction goes past it" — so the axis runs past it to the hard valve
//     (`hardPct`) plus a margin, and an overshoot draws instead of clipping.
//   · A bar's FOOT is its own injection point; a re-dial or boundary re-delivery REPLANTS it at the
//     window position of that moment. A replant is a bar event — allowed to move; it never drifts.
//
// WHAT IS REAL AND WHAT STANDS IN: the thresholds are REAL (config off disk, shipped by the door).
// A held row's foot is REAL where its delivery ledger carries a position (`pos.p`, G-155/RFC-100);
// a dialed concept's foot is REAL where the dial carries `contextTokens` (G-122), placed as its
// share of the newest reading. A row with neither is a stand-in at the origin, named as one.

export const BASE_DELTA_PCT = 25; // his default: "a good delta of 25 in a 50-point window"

// HIS KNOB (2026-12-26, watching the weight fixtures): "I should be able to control what the
// delta is… if I could right now, I could bring it down to two just to see if they all fire."
// The base is a PARAMETER of the frame with 25 as its default — one number, clamped to a band a
// chart can draw, because a hand-typed 500 would push every finish line off the axis and read as
// the lines being broken.
export const clampBaseDelta = (v) => {
  const n = num(v);
  return n !== null && n >= 1 && n <= 50 ? n : BASE_DELTA_PCT;
};

// ABSENT IS NOT ZERO, BY NAME — `Number(null)` is 0 and 0 is a REAL reading here (a token position
// of 0 is the very start of the window), so null and undefined are excluded before the Number is
// taken. Typed wrong the first time and caught in his window, not in the suite. Third appearance
// of this exact trap on this page in one night — which is why it is a named function with the
// warning ON it rather than an inline cast.
const num = (v) => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** The REAL window growth at which a weighted bar reaches the finish line — arithmetic for the
 *  facts and titles, NOT geometry: the drawn line stays at BASE_DELTA_PCT from the foot and the
 *  WEIGHT is in the bar's speed, so a weight-2 bar arrives there at 12.5 real points. */
export function maxDeltaOf(weight, base = BASE_DELTA_PCT) {
  const w = num(weight);
  const b = clampBaseDelta(base);
  return w !== null && w > 0 ? b / w : b;
}

/**
 * The delta axis, or null when the two lines are not real — a percent axis with invented
 * compaction lines would be testimony, so absence falls back to the normalized frame and says so.
 *
 * @param softPct   the agent's auto-compaction line — THE CLIFF (config, real), drawn dotted
 * @param hardPct   the forced valve (config, real) — the axis runs to it plus a margin
 * @param nowPct    where now sits, in real % of the window — THE one source, the top bar's own
 *                  number; every bar's head derives from it, which is the alignment he asked for
 * @param newestPos the newest token position on record — the denominator that places a dial row
 */
export function deltaAxis({ softPct, hardPct, nowPct, newestPos, baseDelta } = {}) {
  const soft = num(softPct);
  const hard = num(hardPct);
  if (soft === null || hard === null || soft <= 0 || hard <= 0) return null;
  // The finish distance — his knob, defaulting to 25. Every cap and every finish line below reads
  // THIS, so turning the dial moves the whole geometry together or not at all.
  const base = clampBaseDelta(baseDelta);
  const edgePct = Math.max(hard, soft) + 2; // room past the valve, so an overshoot draws
  const np = Math.min(edgePct - 1, Math.max(1, num(nowPct) === null ? 1 : num(nowPct)));
  // `len` is a DISTANCE in track percent; `x` is a POSITION, mirrored — zero on the right.
  const len = (q) => Math.max(0, Math.min(100, (q / edgePct) * 100));
  const x = (q) => 100 - len(q);
  const newest = num(newestPos);

  // THE FOOT, in window points, from a MEASUREMENT or not at all. `p` is a ledger position (a
  // fraction of the raw window — held rows, and since G-159 a run's birth stamp); `tokens` is a
  // dial's reading placed as its share of the newest reading (concept rows). No measurement →
  // null: the caller draws the stand-in ON THE NOW LINE for a living row and SAYS SO, and states
  // absence for a closed one — nothing here consumes an age, because there is no time factor.
  const footQ = ({ p, tokens } = {}) => {
    const pf = num(p);
    if (pf !== null) return Math.max(0, Math.min(1, pf)) * 100;
    const t = num(tokens);
    if (t !== null && newest !== null && newest > 0) return np * Math.min(1, t / newest);
    return null;
  };

  // THE HEAD — the foot plus the WEIGHTED delta since entry, capped at the finish distance. The
  // only mover is `np`: a bar grows when the window grows, at `weight ×` the real gain, and stands
  // perfectly still between readings. A frozen row (lost — its record stopped at the cliff) passes
  // weight 0 and stays a point at its foot.
  const headQ = (foot, weight) => {
    const f = num(foot);
    if (f === null) return null;
    const w = num(weight);
    // Unsaid (null) is the identity; an EXPLICIT zero is FROZEN — the lost-row case, a record that
    // stopped gaining context. `w > 0 ? w : 1` would silently thaw it, which is the Number(null)
    // trap's cousin: zero meaning something and being treated as unsaid.
    const speed = w === null ? 1 : Math.max(0, w);
    const real = Math.max(0, np - f);
    return f + Math.min(speed * real, base);
  };

  // THE FINISH LINE — static, the same distance from every foot: `base` window points (his dial,
  // default 25). Weight never moves it; weight decides how fast the bar arrives.
  const finishQ = (foot) => {
    const f = num(foot);
    return f === null ? null : f + base;
  };

  return {
    window: true,
    delta: true,
    mirror: true,
    edgePct,
    soft,
    hard,
    base,
    np,
    nowX: x(np),
    x,
    len,
    footQ,
    headQ,
    finishQ,
    // Shape-compat with the ruler: the frame holds no mapping from an age to a place — there is no
    // time factor — so the one honest answer is null, and the consumers that still ask (the curve
    // overlay, hidden in delta) guard on it.
    pct: () => null,
    // ONLY THE LINES THAT MEAN SOMETHING — his cut: "25% doesn't mean anything. It's 25 DELTA
    // that means anything, and we already got that [the per-row finish line]. Extra lines make
    // confusion." So: the origin, the cliff, the valve, and now. Nothing decorative.
    ticks: [
      { label: "0%", pct: x(0) },
      // THE CLIFF — dotted, through the lanes — and the VALVE with it: two lines, each its own
      // tone, so where a bar stands between them is readable without the ruler. THE PERCENT LEADS
      // AND THE NAME FOLLOWS — his catch, refined twice: the word BEFORE the number pushed the
      // number off its mark; trailing, the percent stays where the line is and the name rides
      // behind it. These two ticks anchor at the mark instead of centering, for the same reason.
      { label: `${soft}% · auto-compact`, pct: x(soft), boundary: true },
      { label: `${hard}% · hard valve`, pct: x(hard), hard: true },
      // The moving tick says its PERCENTAGE, not the word — his ask: bold, wearing the same tone
      // as the line it labels, so the pair reads as one thing wherever it lands.
      { label: `${Math.round(np)}%`, pct: x(np), now: true },
    ],
  };
}
