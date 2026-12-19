import React, { useMemo, useState } from "react";
import dashboard from "../../../DashboardA/dashboardA.data";
import { openDoc } from "../../dashboardData";
import "./reportsF.scss";

// ─── F · THE READING QUEUE ─────────────────────────────────────────────────────────────────────
//
// THE CLAIM THIS TILE MAKES, and it is a claim about the work rather than about pixels: A PILE OF
// REPORTS IS A QUEUE OF ATTENTION, NOT A COUNTDOWN BOARD.
//
// The mechanic it reasons from is the one thing that is strange about a report: the retention
// clock does not start when the report is filed, it starts the first time it is READ (`openedAt`,
// stamped once by `Agent.documentOpened`). Two consequences follow, and they point the opposite
// way from each other:
//
//   AN UNREAD REPORT IS NOT DECAYING. Nothing is being lost, nothing will be lost, and nothing
//   will ever change about it on its own. It is an account somebody wrote that nobody has looked
//   at, and it stays that way until a person acts. That debt does not resolve itself.
//
//   AN EXPIRING REPORT IS THE SYSTEM WORKING. Retention is what a report is FOR — a report is the
//   only document kind that goes away, and expiring is the station it is travelling to. A surface
//   that leads with "4 about to go" is leading with the design functioning as designed.
//
// So this tile INVERTS the usual ranking: what has never been opened leads, and what is running
// out follows. That is the opinion, stated out loud because the sort order is the whole argument.
//
// AND THE CLOCK'S STATE IS THE LAYOUT. Three bands, side by side, so the shape of the pile is
// legible before a single row is read — a tall first column and a short second one is a different
// day from the reverse. The divide between them is the thing a PERSON crosses by opening a
// report, which is the only event in a report's life anybody causes.
//
// WHAT THIS TILE DELIBERATELY DOES NOT DO:
//   · it does not group by project. B does, and for a countdown that is right — a project that is
//     producing should not be buried. For a reading queue the project is an address, not an axis:
//     which repo an account came from does not change whether it has been read.
//   · it does not paint expiry red. `--sv-amber` is this codebase's "attention without failure",
//     and that is exactly what a window running out is.
//   · it holds no selection. A report cannot be a filter (nothing sits under one) and nothing but
//     an explicit arrow travels — between those two rulings there is no press left for a report
//     tile to own, and the only state here is how many rows a long band shows.

// ── THE BANDS ───────────────────────────────────────────────────────────────────────────────────
//
// The `means` line under each heading is the legend, and it is ON the page: the standing rule for
// a surface like this is that the reason you know what something is, is that it says so above it.
export const BANDS = [
  {
    id: "waiting",
    title: "nobody has opened these",
    means: "their clocks have not started — nothing here is being lost, and nothing here moves on its own",
  },
  {
    id: "running",
    title: "opened, and the window is running",
    means: "the first read started these clocks; retiring is where they are going",
  },
  {
    id: "outside",
    title: "outside the clock",
    means: "no window to run — kept for good, never declared one, or already gone",
  },
];

/**
 * Which band a card belongs to — exactly one, and RETIRED IS TESTED FIRST.
 *
 * `reportCard` sets `unread` from `windowMs != null && !openedAt`, which is true of a retired
 * report nobody ever opened: its window was declared and its stamp never landed. Reading the flags
 * in declaration order would file a dead report in the queue of things waiting to be read.
 */
export function bandOf(r) {
  if (!r) return "outside";
  if (r.retired || r.permanent || r.undeclared) return "outside";
  if (r.counting) return "running";
  if (r.unread) return "waiting";
  return "outside";
}

// WITHIN A BAND. The running band is ordered by the clock, soonest first, because that order is
// the clock's and not anybody's preference. The waiting band has no clock to order by — see
// `queueOrder` — so it is ordered by address, and the band says so rather than implying a ranking
// the data cannot support.
const outsideRank = (r) => (r.permanent ? 0 : r.undeclared ? 1 : 2);
const byAddress = (a, b) =>
  String(a.project).localeCompare(String(b.project)) ||
  String(a.title || a.id).localeCompare(String(b.title || b.id), undefined, { numeric: true });
const ORDER = {
  waiting: byAddress,
  running: (a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || (a.left || 0) - (b.left || 0) || byAddress(a, b),
  outside: (a, b) => outsideRank(a) - outsideRank(b) || byAddress(a, b),
};

/**
 * THE WAITING BAND IS ALPHABETICAL, AND THAT IS A GAP RATHER THAN A CHOICE.
 *
 * What a queue of unread accounts wants to be ordered by is how long each one has been waiting —
 * the oldest unread report is the one most likely to have been forgotten. The registry row carries
 * that (`row.at`), and `reportCard` does not pass it through, so no consumer of a card can order
 * by it. An alphabetical queue drawn with position numbers would read as a priority nobody
 * computed, so the numbers are left off.
 */
export const queueOrder = "by project, then by name";

/** The three bands over a set of cards, each sorted, each knowing its own count. */
export function bandsFrom(reports = []) {
  return BANDS.map((b) => {
    const cards = (reports || []).filter((r) => bandOf(r) === b.id).sort(ORDER[b.id]);
    return { ...b, cards, n: cards.length };
  });
}

// WHAT A ROW SAYS ABOUT ITS CLOCK. `clock` is `retainLine`'s answer and it is used verbatim
// wherever there is one — including the unread band, where "retires 30 days after first read" is
// already the sentence this tile most wants to put in front of him: it is the COST of reading.
//
// The two rows `retainLine` is silent for get a STATE NAME, never a span. "retired" and "no
// retention declared" are facts off the card's own flags; neither is a deadline, which is the one
// thing a silence must not be filled with.
export const says = (r) => r.clock || (r.retired ? "retired" : r.undeclared ? "no retention declared" : "");

// HOW MANY ROWS A BAND SHOWS BEFORE IT ASKS. A band is a column, and forty rows in one column push
// the other two bands' content off the bottom of a tile that is meant to be read at a glance.
const FIRST = 8;

const Row = ({ r, open }) => {
  const name = r.title || r.id;
  // The id is the address and the title is the name; printing both when they are the same word
  // reads as a repetition rather than as a reference.
  const where = [r.project, name === r.id ? "" : r.id, r.subtype ? `as ${r.subtype}` : ""].filter(Boolean).join(" · ");
  return (
    <li className={`dbf-row${r.urgent ? " is-urgent" : ""}${r.retired ? " is-gone" : ""}`}>
      <span className="dbf-row__body">
        <span className="dbf-row__name">
          {name}
          {/* THE REGISTRY ROW IS A CACHE OF THE LAST PARSE, and `stale` is the lag. On a pile of
              accounts it means the file moved since anybody read it, which is the one thing that
              can make the words beside it wrong. */}
          {r.stale ? (
            <i className="dbf-row__stale" title="the file has changed since it was last parsed">
              ∗
            </i>
          ) : null}
        </span>
        <span className="dbf-row__where">{where}</span>
        <span className="dbf-row__clock">
          {r.urgent ? <b aria-hidden="true">⧗ </b> : null}
          {says(r)}
        </span>
      </span>
      {/* THE ARROW IS THE WHOLE DOOR. Nothing else here is pressable: travel happens through an
          explicit symbol, never by clicking a card body. */}
      <button
        type="button"
        className="dbf-row__go"
        title={`open ${r.id}`}
        aria-label={`open ${r.id}`}
        onClick={() => open(r)}
      >
        →
      </button>
    </li>
  );
};

const Band = ({ band, open }) => {
  const [all, setAll] = useState(false);
  const shown = all ? band.cards : band.cards.slice(0, FIRST);
  const rest = band.cards.length - shown.length;
  return (
    <div className={`dbf-band dbf-band--${band.id}`}>
      <h3>
        <span className="dbf-band__n">{band.n}</span>
        {band.title}
      </h3>
      <p className="dbf-band__means">{band.means}</p>
      {band.cards.length ? (
        <ul className="dbf-band__rows">
          {shown.map((r) => (
            <Row key={r.key} r={r} open={open} />
          ))}
        </ul>
      ) : (
        // AN EMPTY BAND SAYS WHAT IS TRUE OF IT, not "none". Three columns reading "0" tell a
        // reader nothing about which emptiness is the good one.
        <p className="dbf-band__none">nothing here</p>
      )}
      {rest > 0 ? (
        <button type="button" className="dbf-band__more" onClick={() => setAll(true)}>
          {rest} more
        </button>
      ) : null}
      {all && band.cards.length > FIRST ? (
        <button type="button" className="dbf-band__more" onClick={() => setAll(false)}>
          show fewer
        </button>
      ) : null}
    </div>
  );
};

export default function ReportsTile({ data }) {
  const docs = (data && data.docs) || null;
  const roots = (data && data.roots) || null;
  const beat = (data && data.beat) || 0;

  // THE DERIVATION, NOT THE READ. `dashboard()` is the shared fold over the rows the surface
  // already read — no hub call, no `hostFiles`, no interval of this tile's own. It re-runs on the
  // surface's own `beat` so "retires in 4 hours" is not still on screen tomorrow, which is the
  // reason that minute exists.
  //
  // FOLDED WITH FIXTURES IN AND PARTITIONED HERE, so the number excluded is an exact count of
  // excluded REPORTS. `totals.fixtures` counts every kind's, and a reports tile reporting the
  // RFC fixtures as its own omission is a worse answer than no number.
  const fold = useMemo(
    () => (docs ? dashboard({ docs, roots: roots || {}, now: Date.now(), fixtures: true }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docs, roots, beat],
  );
  const live = useMemo(() => (fold ? fold.reports.filter((r) => !r.fixture) : []), [fold]);
  const bands = useMemo(() => bandsFrom(live), [live]);

  const open = (r) => ((data && data.open) || openDoc)({ project: r.project, path: r.path });

  // AN UNMEASURED NOTHING IS NOT A NOTHING. `read` stays false until an answer has landed, and a
  // zero nobody measured must never draw as a zero — "you have no reports" and "nothing came
  // back" are different sentences and only one of them is ever safe to show.
  if (!data || !fold) return <div className="dbf dbf--quiet">reading the registry…</div>;
  if (data.error) return <div className="dbf dbf--quiet is-bad">the registry could not be read — {data.error}</div>;
  if (!data.read) return <div className="dbf dbf--quiet">reading the registry…</div>;

  const hidden = fold.reports.length - live.length;
  const waiting = bands.find((b) => b.id === "waiting");

  return (
    <section className="dbf">
      <div className="dbf__head">
        <h2>the reading queue</h2>
        <span>
          a report does not progress, it ages — and its clock does not start until you first open it. So the pile that
          needs you is the unopened one, and the pile that is running out is the design working.
        </span>
        <span className="dbf__count">
          {live.length ? `${live.length} filed · ${waiting ? waiting.n : 0} nobody has opened` : "nothing filed"}
          {hidden ? ` · ${hidden} proof ${hidden === 1 ? "fixture" : "fixtures"} hidden` : ""}
          {live.length ? ` · the queue is ordered ${queueOrder}` : ""}
        </span>
      </div>
      {live.length ? (
        <div className="dbf__bands">
          {bands.map((b) => (
            <Band key={b.id} band={b} open={open} />
          ))}
        </div>
      ) : (
        <p className="dbf__none">no reports are registered in any project.</p>
      )}
    </section>
  );
}
