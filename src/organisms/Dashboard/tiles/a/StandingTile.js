import React, { useEffect, useMemo, useState } from "react";
import "../../../DashboardA/styles.scss";
import { PHASES, foldLanes, holdLanes } from "../../../DashboardA/dashboardA.data";
import { Lane } from "./pieces";
import { useFold } from "./fold";
import { marksFor, writeMark, markKey } from "../../reviewMark";

// ─── KIND `standing`, VARIANT A — THE AXIS AND EVERY LANE UNDER IT ─────────────────────────────
//
// ONE TILE, NOT TWO, and the reason is the only thing on this page that cannot be re-created by
// putting two tiles side by side:
//
//   THE AXIS AND THE TRACKS SHARE ONE GRID. `$dba-grid` — five equal columns and a 210px stack —
//   is declared once and used by `.dba-axis` and by every `.dba-track`. The alignment IS the read:
//   *"scan straight down 'moving' across twelve lanes and you see what the system is actually
//   doing today."* Two tiles are two boxes the surface may size differently, and the moment the
//   axis is one pixel wider than the lanes the columns stop being columns and the legend starts
//   labelling the wrong dots. That is worse than no legend.
//
//   AND THE AXIS IS STICKY AT `top: 86px`, which it can only be while the lanes are its siblings
//   inside one scrolling section — a sticky header in its own tile has nothing to stick over.
//
// So it is filed under `standing` — "every document on its lifecycle, across every project",
// which is literally what the axis plus the lanes draws. `projects` would be the lane block on its
// own, and A does not have one that stands up without the axis above it.
// One frozen empty, so a lane nobody has filtered is handed the SAME array every render — a
// fresh `[]` per render is a new prop identity and defeats every memo below it.
const EMPTY = [];

export const StandingTileA = ({ data }) => {
  const { d, open } = useFold(data);
  const read = !!(data && data.read);
  const { totals } = d;

  const [fanned, setFanned] = useState("");
  // WHICH AXIS COLUMNS ARE HELD — phase ids, or "reports". Empty means everything, so there is
  // still no `all` to press. ANY COMBINATION, his call: *"I need to be able to select multiple
  // filters. I select RFC, I can unclick RFC if I select GAP as well. I can have RFCs and GAPs."*
  // That replaces the one-at-a-time rule this page used to keep, and it reaches the axis as well
  // as the lane counts, because they are one family of control and a page where half the filters
  // combine and half of them fight is a page you have to learn twice.
  const [held, setHeld] = useState(EMPTY);
  const hold = (k) => setHeld((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));
  // WHICH KINDS ARE HELD INSIDE EACH LANE, keyed by project code — alpha's gaps are not beta's.
  const [picks, setPicks] = useState({});
  const pick = (code, kind) => {
    const was = picks[code] || EMPTY;
    const next = was.includes(kind) ? was.filter((k) => k !== kind) : [...was, kind];
    setPicks((o) => ({ ...o, [code]: next }));
    // AND HOLDING `report` OPENS THE STACK, because that is where a report actually is — it never
    // travels, so there is no row of it to narrow to. Letting go closes the fan again.
    setFanned((f) => (next.includes("report") ? code : f === code ? "" : f));
  };
  // REPORTS, HIDEABLE — his ask: *"make the report row in that component hideable. I don't want to
  // see the report row in my particular use of it. I got reports somewhere else."* They have their
  // own tile, so in THIS one they are a choice rather than furniture.
  //
  // IT HIDES ALL THREE FACES AT ONCE, because they are one thing wearing three: the stack at the
  // end of each track, the `reports` column in the axis, and the count in every lane header.
  // Hiding one and leaving the others is a page that says reports are gone while still offering to
  // filter by them.
  //
  // REMEMBERED, because *"my particular use of it"* is a standing preference and not a gesture —
  // a toggle that resets on every open is one he has to press forever.
  const [noReports, setNoReports] = useState(() => {
    try {
      return window.localStorage.getItem("sv.dash.standing.noreports") === "1";
    } catch {
      return false;
    }
  });
  const toggleReports = () => {
    setNoReports((v) => {
      try {
        if (v) window.localStorage.removeItem("sv.dash.standing.noreports");
        else window.localStorage.setItem("sv.dash.standing.noreports", "1");
      } catch {
        /* a window that cannot remember still toggles for this sitting */
      }
      return !v;
    });
  };

  // THE FOOTNOTE LANES, OPENED ON REQUEST — folded by default, never dropped.
  const [quietOpen, setQuietOpen] = useState(false);

  // HIS OWN MARKS ON THESE ROWS — "have I been through this one". localStorage is the truth
  // (`reviewMark.js` carries why it is not in the document) and this is a reading of it, held in
  // state so a press redraws without a second pass over the store.
  //
  // THE ROWS ARRIVE AFTER THE FIRST RENDER, so the reading is re-taken when they do. `d.projects`
  // is empty on mount — the surface is still waiting on the hub — and a one-shot `useState`
  // initializer over it captured an empty map that nothing ever refilled: every mark was written
  // to the store and none was ever read back, so the dots held for the sitting and were blank
  // again on the next open. His report: *"it doesn't hold the stain… what do you think, it's just
  // until you refresh the page?"*
  //
  // One pass per row-set change rather than per render — two hundred documents is two hundred
  // `getItem` calls, which is worth memoising and not worth paying on a hover.
  const store = typeof window === "undefined" ? null : window.localStorage;
  const rows = useMemo(() => (d.projects || []).flatMap((p) => p.marks || []), [d.projects]);
  const [review, setReview_] = useState({});
  useEffect(() => {
    setReview_(marksFor(store, rows));
  }, [store, rows]);
  const setReview = (project, path, next) => {
    writeMark(store, project, path, next);
    setReview_((o) => {
      const k = markKey(project, path);
      if (!next) {
        const { [k]: _gone, ...rest } = o;
        return rest;
      }
      return { ...o, [k]: next };
    });
  };

  // THE FOLD FIRST, THEN THE FILTER, and they stay separate on purpose: a lane with nothing in it
  // is a fact about the project, and a lane the filter excluded is a fact about what he is
  // holding. One fold would make those read as the same thing.
  const { live: drawn, quiet } = foldLanes(d.projects);
  const lanes = holdLanes(drawn, held);
  const showing = lanes.reduce((n, p) => n + p.marks.length, 0);
  const showingReports = lanes.reduce((n, p) => n + p.reports.length, 0);

  return (
    <div className="dba-ctx">
      <section className="dba__flow">
        <h2 className="dba__h2">
          Every project, and where its work is standing
          {/* THE NUMBERS ARE WHAT IS ON SCREEN, not what the registry holds — a subhead that said
              "22 travelling documents" over a filtered page would be describing a page he is not
              looking at. With nothing held they are the same number. */}
          <span>
            {showing} travelling {showing === 1 ? "document" : "documents"}
            {noReports ? "" : ` · ${showingReports} reports`} · across {lanes.length} of {totals.projects} projects
            {held.length ? ` · holding ${held.join(" + ")}` : ""}
            {/* THE SUBHEAD IS WHAT IS ON SCREEN. With reports hidden it must stop counting them,
                or the one line whose job is to describe the page describes a different one. And
                the toggle lives here, beside the number it governs. */}
            <button type="button" className="dba__subtoggle" onClick={toggleReports}>
              {noReports ? "show reports" : "hide reports"}
            </button>
          </span>
        </h2>
        {/* THE LEGEND IS THE HEADER, ONCE, and the lanes are a grid under it so a column means the
            same thing all the way down — that alignment is what makes the mass readable. The
            columns are named for what is true of the WORK, not for any one kind's vocabulary:
            `built` means something only to an RFC and a column headed with it would be a lie about
            the other three.

            AND THE LEGEND IS ALSO THE FILTER. Hold a column and every lane below narrows to it,
            across every project at once — more than one at a time, and `reports` is a column like
            any other. Nothing held means everything, which is why there is nothing here that
            means "all": the page is already in that state before anybody presses. */}
        <div className={`dba-axis${noReports ? " dba-axis--nostack" : ""}`}>
          {PHASES.map((ph) => (
            <button
              key={ph.id}
              type="button"
              className={`dba-axis__col dba-axis__col--${ph.id}${held.includes(ph.id) ? " is-on" : ""}`}
              aria-pressed={held.includes(ph.id)}
              onClick={() => hold(ph.id)}
            >
              <b>{ph.label}</b>
              <i>{ph.hint}</i>
              <span className="dba-axis__n">{totals.phases[ph.id] || 0}</span>
            </button>
          ))}
          {noReports ? null : (
            <button
              type="button"
              className={`dba-axis__col dba-axis__col--stack${held.includes("reports") ? " is-on" : ""}`}
              aria-pressed={held.includes("reports")}
              onClick={() => hold("reports")}
            >
              <b>reports</b>
              <i>they do not travel — they expire. press a stack to fan it out</i>
              <span className="dba-axis__n">{totals.reports}</span>
            </button>
          )}
        </div>
        {lanes.map((p) => (
          <Lane
            key={p.code}
            p={p}
            fanned={fanned === p.code}
            onFan={() => setFanned((f) => (f === p.code ? "" : p.code))}
            pick={picks[p.code] || EMPTY}
            onPick={(kind) => pick(p.code, kind)}
            heldAny={held.length > 0}
            open={open}
            review={review}
            setReview={setReview}
            noReports={noReports}
          />
        ))}
        {/* A FILTER THAT MATCHES NOTHING SAYS SO IN THE FILTER'S OWN WORDS. "no projects" here
            would be a claim about the machine; this is a claim about what he is holding. */}
        {!lanes.length && drawn.length ? (
          <p className="dba-lane__none">nothing is {held.join(" or ")} in any project right now</p>
        ) : null}
        {!d.projects.length ? (
          <p className="dba-lane__none">
            {read
              ? "no projects — neither the registry nor the shell's folder list has anything in it"
              : "waiting on the hub"}
          </p>
        ) : null}
        {/* THE FOOTNOTE, FOLDED. The count IS the statement — he can read "4 with nothing in them"
            and never open it, which is the whole ask; and the lanes are still in there, each one
            still saying why it is empty, so nothing has been hidden from him. */}
        {quiet.length ? (
          <div className={`dba-quiet${quietOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="dba-quiet__more"
              aria-expanded={quietOpen}
              onClick={() => setQuietOpen((q) => !q)}
            >
              {quietOpen ? "⌃" : "⌄"} {quiet.length} {quiet.length === 1 ? "project" : "projects"} with nothing in them
              {quiet.filter((p) => !p.registered).length === quiet.length
                ? " — nothing registered"
                : " — nothing registered, or everything in them has gone"}
            </button>
            {quietOpen
              ? quiet.map((p) => (
                  <Lane
                    key={p.code}
                    p={p}
                    fanned={fanned === p.code}
                    onFan={() => setFanned((f) => (f === p.code ? "" : p.code))}
                    pick={picks[p.code] || EMPTY}
                    onPick={(kind) => pick(p.code, kind)}
                    heldAny={held.length > 0}
                    open={open}
                    review={review}
                    setReview={setReview}
                    noReports={noReports}
                  />
                ))
              : null}
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default StandingTileA;
