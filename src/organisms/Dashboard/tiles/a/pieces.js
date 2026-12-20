import React from "react";
import DocCard, { Chip, KIND_WORD, fromMark } from "../../../../molecules/DocCard/DocCard";
import { PHASES } from "../../../DashboardA/dashboardA.data";
import { fillStyle } from "../../../../atoms/meterWidth";
import ReviewDot from "../../ReviewDot";
import { markKey } from "../../reviewMark";

// ─── A'S PIECES — THE PARTS MORE THAN ONE OF A'S TILES DRAWS ───────────────────────────────────
//
// These came out of `DashboardA.js` unchanged, character for character, because the one thing this
// extraction may not do is move a pixel. They live here rather than in a tile file because the
// chip is in all three tiles and the mark is in two, and a copy per tile is how two versions of
// the same dot start disagreeing about what a colour means.
//
// NOTHING HERE READS THE HUB and nothing here holds a timer. Every one of them is handed what it
// draws, including `open` — the surface's own opener, so a tile on the configurable surface and a
// tile on this page send a file address through the same single door.

export { Chip, KIND_WORD };

// THE REVIEW FILTERS, for the lane's own row. `none` is offered alongside the two marked states —
// *"what is left that I have not looked at"* is the question a reviewer asks most, and the one a
// page of two hundred rows cannot answer by eye.
export const REVIEW_PREFIX = "review:";
export const REVIEW_FILTERS = [
  { id: "seen", symbol: "✓", word: "reviewed", title: "only the ones you have been through" },
  { id: "flag", symbol: "!", word: "flagged", title: "only the ones you flagged to come back to" },
  { id: "none", symbol: "○", word: "not looked at", title: "only the ones you have not marked" },
].map((f) => ({ ...f, key: `${REVIEW_PREFIX}${f.id}` }));

/**
 * ONE MARK ON A TRACK — three facts in one 18px circle.
 *
 *   COLOUR    which kind it is (the same four hues the How-we-work page uses, so a colour means
 *             the same thing on both surfaces).
 *   THE RING  how far through its own interior it is — claims met for an RFC, objectives done for
 *             an arc — with the HONEST MIDDLE drawn in the dimmed hue: marked-but-unproved claims
 *             and blocked objectives are neither done nor untouched, and a ring that folded them
 *             into either neighbour would be the lie the derivations were written to stop.
 *   THE PULSE it owes him something. The pulse is a POINTER, not a press.
 *
 * PRESSING ONE OPENS THE DOCUMENT. The hover card is what the mark SAYS — kind, id, title, the
 * station it is parked at and its own progress — so there is nothing a filtered row could add that
 * the card has not already answered, and nothing left for the press to do but be the door.
 *
 * A mark whose file has drifted past the last parse gets a motion trail, because on a page about
 * movement the one honest signal of movement is the registry's own lag (§1.4).
 */
export const Mark = ({ m, onPress, review = "none" }) => {
  const total = m.bar ? m.bar.total : 0;
  const done = total ? Math.round((m.bar.done / total) * 100) : 0;
  const extra = total ? Math.round(((m.bar.done + m.bar.extra) / total) * 100) : 0;
  const cls = [
    "dba-mark",
    `dba-mark--${m.kind}`,
    m.press ? "is-press" : m.work ? "is-work" : "",
    m.stale ? "is-stale" : "",
    m.missing ? "is-gone" : "",
    m.fixture ? "is-fixture" : "",
    m.bar ? "has-ring" : "",
    // WHERE *HE* STANDS, as a band around where the WORK stands. His ask: *"the circle charts can
    // grow an extra border that helps you see what you've reviewed and flagged… so that it matches
    // the list."* The lane already COUNTED his marks into the chips above and filtered by them; the
    // circles themselves said nothing, so the same document read two ways on one screen.
    review === "seen" ? "is-reviewed" : review === "flag" ? "is-flagged" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      className={cls}
      style={{ "--done": done, "--extra": extra }}
      onClick={onPress}
      aria-label={`open ${m.id} — ${m.title}${review === "seen" ? " — reviewed" : review === "flag" ? " — flagged" : ""}`}
    >
      <span className="dba-mark__dot" />
      <DocCard {...fromMark(m)} />
    </button>
  );
};

/**
 * THE REPORT STACK — his one visual instruction, taken literally: *"reports looking like a stack
 * with numbers, and then you click them and they expand out horizontally."*
 *
 * Closed, it is a pile with a number and the SOONEST clock on its face, because that is the only
 * thing in the pile that is about to be destroyed. Open, the cards fan out sideways and each one
 * says its own clock in `retainLine`'s words. Clicking a card opens the report, where the
 * keep-or-let-go actually lives.
 */
export const StackPile = ({ reports, open: fanned, onToggle }) => {
  if (!reports.length) return <div className="dba-pile-none">no reports</div>;
  const lead = reports[0];
  const depth = Math.min(reports.length, 4);
  return (
    <button
      type="button"
      className={`dba-pile${fanned ? " is-open" : ""}`}
      onClick={onToggle}
      aria-expanded={fanned}
      aria-label={`${reports.length} ${reports.length === 1 ? "report" : "reports"} — press to fan them out`}
    >
      {Array.from({ length: depth }).map((_, i) => (
        <span key={i} className="dba-pile__sheet" style={{ "--i": depth - 1 - i }} />
      ))}
      <span className="dba-pile__n">{reports.length}</span>
      <span className={`dba-pile__lead${lead.urgent ? " is-soon" : ""}`}>
        {lead.counting ? lead.clock : `${reports.filter((r) => r.unread).length || reports.length} to read`}
      </span>
    </button>
  );
};

// THE FAN IS A SIBLING OF THE TRACK, NOT A CHILD OF ITS LAST CELL — "expand out horizontally"
// needs the lane's whole width, and a cell 200px wide cannot give it one. The stagger is a
// transition-delay off each card's index, so the pile opens as a deal rather than a pop.
export const StackFan = ({ reports, open: fanned, onOpen }) =>
  !reports.length ? null : (
    <div className={`dba-fan${fanned ? " is-open" : ""}`} aria-hidden={!fanned}>
      {reports.map((r, i) => (
        <button
          type="button"
          key={r.key}
          className={`dba-sheet${r.urgent ? " is-soon" : ""}${r.retired ? " is-retired" : ""}${r.fixture ? " is-fixture" : ""}`}
          style={{ "--i": i }}
          tabIndex={fanned ? 0 : -1}
          onClick={() => onOpen({ project: r.project, path: r.path })}
        >
          <span className="dba-sheet__sub">{r.subtype || "report"}</span>
          <span className="dba-sheet__title">{r.title || r.id}</span>
          <span className={`dba-sheet__clock${r.urgent ? " is-soon" : ""}`}>
            {r.clock || (r.undeclared ? "no retention declared" : "")}
            {r.unread ? " · never opened" : ""}
          </span>
        </button>
      ))}
    </div>
  );

/**
 * ONE DOCUMENT, ONE ROW — and its obligations are what the row opens into.
 *
 * *"It has multiple of the same RFC or arc with multiple things outstanding — outstanding should
 * be expandable, it should be bringing those things together."* An arc with five blocked
 * objectives is one place to go and work, so it gets one line; the five are behind a fold.
 *
 * THE FACE CARRIES THE STRONGEST ONE, never a summary. `groupOwed` inherits the first item's
 * words because the list arrived ranked — so the row says the worst thing about the document and
 * the count says how much else is in there. "3 outstanding" on its own would make him open every
 * row to find out whether any of it mattered.
 *
 * A ROW OF ONE IS AN ORDINARY ROW: no fold, no count, and the press opens the document. A fold
 * that opens to reveal the sentence already on its face is furniture.
 */
export const OwedGroup = ({ g, open: shown, onToggle, onOpen }) => {
  const one = g.n === 1;
  return (
    <div className={`dba-owed__g${shown ? " is-open" : ""}`}>
      <button
        type="button"
        className={`dba-owed is-${g.group} is-${g.why}${one ? "" : " is-many"}`}
        aria-expanded={one ? undefined : shown}
        onClick={() => (one ? onOpen({ project: g.project, path: g.path, line: g.line }) : onToggle())}
      >
        <span className="dba-owed__mark">{g.group === "press" ? (g.why === "clock" ? "⧗" : "⚑") : "·"}</span>
        <Chip kind={g.kind} />
        <b className="dba-owed__id">{g.id}</b>
        <span className="dba-owed__says">{g.says}</span>
        <i className="dba-owed__tail">{g.tail}</i>
        {/* RENDERED EVEN WHEN EMPTY: the row is a grid, and a missing cell slides the
            project column left on every single-obligation row. */}
        <em className="dba-owed__n">{one ? "" : `+${g.n - 1} more`}</em>
        <span className="dba-owed__where">{g.project}</span>
        <span className="dba-owed__fold" aria-hidden="true">{one ? "" : shown ? "⌃" : "⌄"}</span>
      </button>
      {one || !shown ? null : (
        <div className="dba-owed__items">
          {g.items.map((o) => (
            <button
              key={o.key}
              type="button"
              className={`dba-owed__item is-${o.why}`}
              onClick={() => onOpen({ project: o.project, path: o.path, line: o.line })}
            >
              <span className="dba-owed__says">{o.says}</span>
              <i className="dba-owed__tail">{o.tail}</i>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** One project: who it is, what it owes, the track, the stack, and the numbers it is asked for. */
// `review`/`setReview`, NOT `marks` — in this file a "mark" is already a DOCUMENT on the track
// (`p.marks`), and a second meaning for the word inside the same component is how a reader ends up
// debugging the wrong thing. His review state is its own noun.
export const Lane = ({ p, fanned, onFan, pick, onPick, heldAny, open, review = {}, setReview = () => {}, noReports = false }) => {
  // REPORTS DO NOT TRAVEL, so holding them means something different from holding a kind that
  // does: the stack opens and the rest of the lane goes quiet. *"Yes, hide the rest, open up
  // that."* Everything else narrows the numbers.
  // THE PICK IS A SET NOW — any combination, his call: *"I select RFC, I can unclick RFC if I
  // select GAP as well. I can have RFCs and GAPs."* A bare string is still accepted because the
  // retired page still passes one, and a prop shape that throws on the old caller would make this
  // component the reason that page died rather than his ruling.
  const picked = Array.isArray(pick) ? pick : pick ? [pick] : [];
  const onReports = picked.includes("report");
  // WHAT HE HAS DONE IN THIS LANE — counted off the live rows rather than the store, so the chip
  // and the rows under it can never disagree about how many there are.
  const reviewOf = (m) => review[markKey(m.project, m.path)] || "none";
  const reviewCounts = p.marks.reduce((acc, m) => {
    const r = reviewOf(m);
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});
  // KIND AND REVIEW ARE TWO AXES, AND THEY COMBINE THE WAY FILTERS ARE EXPECTED TO: OR inside one
  // axis, AND across them. Picking `rfc` and `gap` widens to both; picking `rfc` and `✓ reviewed`
  // narrows to reviewed RFCs. He asked only for the first — the second is the reading that makes
  // two selected filters mean something rather than fight, and it is recorded here so a different
  // answer is an edit to a stated choice instead of a discovery.
  const reviewPicks = picked.filter((k) => k.startsWith(REVIEW_PREFIX)).map((k) => k.slice(REVIEW_PREFIX.length));
  const kindPicks = picked.filter((k) => k !== "report" && !k.startsWith(REVIEW_PREFIX));
  const narrowed = p.marks.filter(
    (m) =>
      (kindPicks.length ? kindPicks.includes(m.kind) : true) &&
      (reviewPicks.length ? reviewPicks.includes(reviewOf(m)) : true),
  );
  // HOLDING `report` ALONE STILL EMPTIES THE LANE — *"yes, hide the rest, open up that."* But it
  // no longer has to be alone: held WITH a travelling kind it opens the stack and leaves that
  // kind's rows standing, which is the thing single-select could not say.
  const marks = onReports && !kindPicks.length && !reviewPicks.length ? [] : narrowed;
  // THE NUMBERS ARE ALWAYS SHOWING — that is the whole reason the show-hide went. Nothing held is
  // every document in the lane; a count NARROWS it, it does not open it.
  //
  // The counts are the only thing that narrows this list. A mark is a door, so the list does not
  // answer to it.
  const rows = marks;
  return (
  <article className={`dba-lane${p.registered ? "" : " is-quiet"}`}>
    <header className="dba-lane__head">
      <h3 className="dba-lane__code">{p.code}</h3>
      {/* THE COUNTS BESIDE THE TITLE ARE THE FILTERS. They already said the one thing a filter
          needs to say — a kind and how much of it is here — so a second row of words underneath
          was the same sentence twice. Nothing about them changed but what happens when you press
          one: *"nothing changed about its look."*

          ANY COMBINATION. Each press adds or removes its own filter and nothing lets go of
          anything else — *"I select RFC, I can unclick RFC if I select GAP as well. I can have
          RFCs and GAPs."* */}
      <span className="dba-lane__counts">
        {["rfc", "arc", "gap", "report"].map((k) =>
          p.counts[k] && !(noReports && k === "report") ? (
            <button
              key={k}
              type="button"
              className={`dba-count dba-count--${k}${picked.includes(k) ? " is-on" : ""}`}
              aria-pressed={picked.includes(k)}
              onClick={() => onPick(k)}
            >
              {p.counts[k]} {KIND_WORD[k]}
              {p.counts[k] === 1 || k === "rfc" ? "" : "s"}
            </button>
          ) : null,
        )}
        {/* THE REVIEW FILTER, IN THE SAME ROW — his ask: *"add those options as a filter at the
            top. Because at the top they got filters, you could click on RFCs, ARCs, gaps and
            reports. In that same row, we could have a new filter based on that."* Same row, same
            toggle grammar as its neighbours: each one holds or lets go on its own.
            A STATE WITH NOTHING IN IT IS NOT DRAWN, exactly as a kind with no documents is not —
            so no lane grows three dead controls.
            EACH CARRIES ITS COUNT, which is what makes it worth being a filter rather than a
            toggle: per project, how many he has been through and how many he flagged. */}
        {REVIEW_FILTERS.map((f) =>
          reviewCounts[f.id] ? (
            <button
              key={f.id}
              type="button"
              className={`dba-count dba-count--review dba-count--review-${f.id}${picked.includes(f.key) ? " is-on" : ""}`}
              aria-pressed={picked.includes(f.key)}
              title={f.title}
              onClick={() => onPick(f.key)}
            >
              <span className="dba-count__sym">{f.symbol}</span> {reviewCounts[f.id]} {f.word}
            </button>
          ) : null,
        )}
      </span>
      <span className="dba-lane__owes">
        {/* THE FOURTH FACE OF HIDING REPORTS (his, 2026-12-19): *"it still has that part that says
            12 to press, 28 outstanding — kind of felt like that was a part of the reports, even if
            it wasn't. I kind of want that to go away when the reports aren't showing."*

            And it is not only how it reads. `press` COUNTS REPORTS — `dashboardA.data.js` builds it
            as the documents' presses PLUS `rep.filter((r) => r.urgent)` — so with the stack, the
            axis column and the lane count all hidden, this pair went on counting the very things
            the page had just said were gone. That is the same disagreement the three faces above
            are grouped to prevent, arriving in a fourth place nobody had grouped.

            THE FAULT LINES BELOW STAY, and that is deliberate rather than an oversight: a document
            pointing at a file that is gone, or a project with no folder registered, is something
            BROKEN, not something filtered. A view toggle may hide a category of work; it may never
            hide the fact that the page cannot read what it is describing. */}
        {noReports ? null : (
          <>
            {p.press ? <b className="is-press">⚑ {p.press} to press</b> : null}
            {p.work ? <b className="is-work">{p.work} outstanding</b> : null}
          </>
        )}
        {p.stale ? <i>{p.stale} moved since the last parse</i> : null}
        {p.gone ? <i className="is-press">{p.gone} pointing at a file that is gone</i> : null}
        {p.unknownRoot ? <i className="is-press">no folder registered for this project</i> : null}
      </span>
    </header>
    {p.registered ? (
      <>
        <div className={`dba-track${noReports ? " dba-track--nostack" : ""}`}>
          {PHASES.map((ph) => (
            <div key={ph.id} className={`dba-cell dba-cell--${ph.id}`}>
              {marks
                .filter((m) => m.phase === ph.id)
                .map((m) => (
                  <Mark
                    key={m.key}
                    m={m}
                    review={reviewOf(m)}
                    onPress={() => open({ project: m.project, path: m.path, line: (m.owes[0] && m.owes[0].line) || 1 })}
                  />
                ))}
            </div>
          ))}
          {/* ALL THREE FACES GO TOGETHER — the stack here, the `reports` column in the axis, and
              the count in the header. They are one thing wearing three, and hiding one while the
              others stand is a page that says reports are gone and still offers to filter by
              them. */}
          {noReports ? null : (
            <div className="dba-track__stack">
              {p.reports.length || !heldAny ? <StackPile reports={p.reports} open={fanned} onToggle={onFan} /> : null}
            </div>
          )}
        </div>
        {noReports ? null : <StackFan reports={p.reports} open={fanned} onOpen={open} />}
        {rows.length ? (
          <ul className="dba-list">
            {rows.map((m) => (
              // THE ROW AND ITS DOT ARE SIBLINGS. `.dba-row` is a `<button>`, so the dot cannot be
              // inside it — a button within a button is invalid markup and the browser hoists the
              // inner one out, which breaks the row rather than the dot. The `<li>` lays them out
              // together; "at the end of the row" is where it lands.
              <li key={m.key} className="dba-list__item">
                <button type="button" className="dba-row" onClick={() => open({ project: m.project, path: m.path, line: (m.owes[0] && m.owes[0].line) || 1 })}>
                  <Chip kind={m.kind} />
                  <b className="dba-row__id">{m.id}</b>
                  <span className="dba-row__title">{m.title || "untitled"}</span>
                  {m.bar ? (
                    <span className="dba-row__bar">
                      <span className="dba-bar">
                        <span className="dba-bar__done" style={fillStyle(m.bar.done, m.bar.total)} />
                        <span className="dba-bar__extra" style={fillStyle(m.bar.extra, m.bar.total)} />
                      </span>
                      <em>
                        {m.bar.done}/{m.bar.total} {m.bar.doneWord}
                        {m.bar.extra ? ` · ${m.bar.extra} ${m.bar.extraWord}` : ""}
                      </em>
                    </span>
                  ) : (
                    <span className="dba-row__bar" />
                  )}
                  <i className="dba-row__state">{m.line || m.station}</i>
                  <DocCard {...fromMark(m)} quiet />
                </button>
                {/* WHERE HE STANDS, beside where the WORK stands — two axes, never merged. The
                    `approved`/`built` to its left is the document's own truth and nothing here can
                    move it; this is whether he has been through it. */}
                <ReviewDot
                  mark={review[markKey(m.project, m.path)] || ""}
                  title={m.id}
                  onSet={(next) => setReview(m.project, m.path, next)}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </>
    ) : (
      // A PROJECT IS DRAWN EVEN WITH NOTHING IN IT, and it says WHY it is empty. A lane missing
      // from the page reads as "no work here"; a lane that says "nothing has ever been parsed"
      // reads as what it is. Those are not the same sentence and only one of them is ever true of
      // a folder nobody has looked at. This lane lives behind the fold now — folded, not dropped,
      // so the sentence is still there to open.
      <p className="dba-lane__none">
        nothing registered — no document in this project carries a leaf anything has parsed
        {p.root ? <code>{p.root}</code> : null}
      </p>
    )}
  </article>
  );
};
