import React, { useEffect, useMemo, useRef, useState } from "react";
import { pctStyle, fillStyle } from "../../meterWidth";
import { useDocMembers } from "../context";
import { parseArc } from "../objectives";
import { planOf } from "../arcPlan";
import { useAttachedPlans } from "../arcPlans";
import { useStickyRollup, PinToggle } from "./stickyRollup";
import { revealBlock } from "../revealBlock";
import { askProofs, clear as clearMarks, subscribe } from "../../../utils/proofsBus";
import { rollup, SpecDot, Play, SAID, toneOf } from "../../PlanLedger/PlanLedger";
import "../../PlanLedger/styles.scss";

// RFC-072 §5 — `::progress`. THE ROLL-UP, IN THE DECISIONS/CLAIMS SHAPE (his design, 2026-11-15):
// the bar carries the count and the NAVIGATION, the `::objective` cards carry the state. The
// ledger that lived here — per-objective rows, their plans, their stoppers — moved onto the cards,
// where the thing each row described already is; what stays is the one thing that speaks for the
// whole plan: the percent, the counts, run-all, and a pressable id per objective that jumps the
// page. "The whole reason I want it sticky is that list — it lets me navigate the page."
//
// ONE COMPOSITION, `arcPlan.planOf` — the same object the cards read, so the bar and a card can
// never disagree about an objective. It used to compute a percent off `progressOf` for its own
// header while handing the diagram a second, differently-derived count — `1/7 done · 14%` two
// hundred pixels from chips summing `5/16 · 31%`. Never again: every number on this surface is a
// field of the one object.
const Objectives = () => {
  const { source = "", projectCode = "" } = useDocMembers() || {};
  const src = String(source || "");
  const arc = parseArc(src);
  const { byObj, arcRow } = useAttachedPlans(arc && arc.id, projectCode);
  const plan = useMemo(() => planOf(src, { byObj, arcRow }), [src, byObj, arcRow]);

  // The same marks the side panel's cards write — a spec run anywhere fills the dot and the play
  // here, without this block knowing a run exists.
  const { ref: stickyRef, pinned, stuck, toggle } = useStickyRollup(source);
  const [marks, setMarks] = useState({});
  useEffect(() => subscribe((s) => setMarks(s.marks || {})), []);

  // HIS REVIEW CURSOR — the decisions chips' stepper, on the reviewed count: press, and it jumps
  // to the next objective he has NOT checked off, wrapping. "So I can see where I haven't looked."
  const revCursor = useRef(0);

  // A document with no objectives says so. A bar at 0/0 reading 100% complete is the kind of
  // cheerful lie this system refuses everywhere else.
  if (!plan.totals.objectives)
    return <div className="md-objectives md-objectives--empty">no objectives in this document yet</div>;

  const { totals, objectives } = plan;
  const allTone = rollup(
    objectives.flatMap((o) => (o.plans || []).flatMap((p) => (p.specRows || []).map((sp) => sp.key))),
    marks,
  );

  // The link's tone is the card's — the SAME toneOf the strip's word wears (one derivation, so a
  // link and the card it jumps to can never say two things).

  // AN OBJECTIVE LIVES UNDER ITS OWNER — `owner=` is required at write time (arc-planning's four
  // parts), so unlike claims there is nothing to earn: the grouping is total from the document's
  // first version. The unowned gather at the end under the name that says they need one.
  // SEVERAL OWNERS, SEVERAL ROWS: a two-owner objective appears under BOTH names, because each
  // owner reading their own group has to find everything they owe — one shared link beats one
  // owner scanning somebody else's group for work that is also theirs.
  const groups = new Map();
  objectives.forEach((o) => {
    const keys = o.owners && o.owners.length ? o.owners : ["unowned"];
    keys.forEach((w) => groups.set(w, [...(groups.get(w) || []), o]));
  });
  const named = [...groups.entries()].filter(([w]) => w !== "unowned");
  const rest = [...groups.entries()].filter(([w]) => w === "unowned");

  return (
    <div ref={stickyRef} className={`pl md-objectives-ledger md-pin${pinned ? " is-pinned" : ""}${stuck ? " is-stuck" : ""}`}>
      <PinToggle pinned={pinned} toggle={toggle} />
      <div className="pl__head">
        <div className="pl__headline">
          <span className="pl__pct">{totals.pct}%</span>
          <span className="pl__id">objectives</span>
          {/* THE ARC'S OWN STATION — derived UPWARD the same way an objective is: approved with
              objectives unplanned, inProgress while a plan still moves, settled when every plan is.
              NOTHING ELSE RIDES THE HEADLINE: the run control crowded the pin's corner and an
              empty spec count read as a random zero (his catch) — the pin keeps the corner, and
              running lives at the far end of the meta line below. */}
          {plan.arc && plan.arc.station ? <span className={`pl__station is-${plan.arc.station}`}>{plan.arc.station}</span> : null}
        </div>
        {/* THE BAR HAS LAYERS, like the claims bar and for the same reason (his: the claims bar
            carries nuance the progress bar lost). The PALE band is the claims walked across every
            plan — testimony-weight progress. The SOLID band is objectives whose plans have
            SETTLED — the hard number. The amber tail from the right is the blocked share: work
            somebody has to unstick. The gap between pale and solid is how much of this arc is
            marked but not landed. */}
        <div className="pl__bar pl__bar--layered" aria-hidden="true">
          <i className="is-marked" style={pctStyle(totals.pct)} />
          <i className="is-reviewed" style={fillStyle(totals.complete, totals.objectives)} />
          {totals.blocked ? <i className="is-stalled" style={fillStyle(totals.blocked, totals.objectives)} /> : null}
        </div>
        {/* SETTLED IS THE WORD — what the system already calls a finished objective and a walked
            claim. The counts name what the cards hold; the NAMES are on the cards themselves. */}
        <div className="pl__meta">
          <span className="pl__meta-label">settled</span>
          <span>
            <b>{totals.complete}</b> of {totals.objectives} objectives
          </span>
          {totals.claims.total ? (
            <span>
              <b>{totals.claims.met}</b> of {totals.claims.total} claims
            </span>
          ) : null}
          {totals.blocked ? <span className="is-warn">{totals.blocked} blocked</span> : null}
          {totals.unplanned ? <span className="is-warn">{totals.unplanned} with no plan</span> : null}
          {/* HIS REVIEW METER (2026-11-17) — how much of this he has actually read, and a STEPPER:
              press, and it jumps to the next unreviewed card, wrapping. Green only when every card
              is checked; until then it carries the amber of work a hand still owes. */}
          <button
            type="button"
            className={`md-objectives__toreview${totals.reviewed === totals.objectives ? " is-done" : ""}`}
            title={
              totals.reviewed === totals.objectives
                ? "every objective reviewed"
                : `${totals.objectives - totals.reviewed} not reviewed yet — press to jump to the next one`
            }
            onClick={(e) => {
              const left = objectives.filter((o) => !o.reviewed && o.line);
              if (!left.length) return;
              const i = revCursor.current % left.length;
              revCursor.current = i + 1;
              revealBlock(
                e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest(".markdown") : null,
                left[i].line,
              );
            }}
          >
            <b>{totals.reviewed}</b> of {totals.objectives} reviewed
          </button>
          {/* RUN ALL, at the far end of the counts (his placement) — collects the scope into the
              side panel and asks its ▶ Run all to drive it; the dot reads the marks those cards
              write as they go. Only when there are specs: a control that can do nothing is a lie. */}
          {totals.specs ? (
            <span className="md-objectives__run">
              <span className="pl__n" title={`${totals.specs} specs in this arc`}>
                <SpecDot tone={allTone} />
                {totals.specs}
              </span>
              {allTone ? (
                <button type="button" className="pl__clear" title="clear these results" onClick={clearMarks}>
                  clear
                </button>
              ) : null}
              {plan.arc ? (
                <Play
                  tone={allTone}
                  title={`run all ${totals.specs} specs in ${plan.arc.id}, in the side panel\n${SAID[allTone || ""]}`}
                  onRun={() => askProofs(projectCode, { kind: "arc", id: plan.arc.id })}
                />
              ) : null}
            </span>
          ) : null}
        </div>
      </div>
      {/* EVERY OBJECTIVE, PRESSABLE — the roll-up's own links row, the same grammar as decisions
          and claims (spoken by its own rules: the blocks are different things and these rows carry
          their own tones). The title on hover so choosing is reading; press lands under whatever
          is pinned, with the arrival flash. */}
      <div className="md-objectives__links">
        {[...named, ...rest].map(([who, list]) => (
          <span key={who} className="md-objectives__group">
            <span className={`md-objectives__who${who === "unowned" ? " is-unowned" : ""}`}>{who}</span>
            <span className="md-objectives__list">
              {list.map((o, i) => {
                // THE WARNING NEVER LOSES TO THE COMFORT COLOR (his ruling, 2026-11-17 — the
                // disagreement-outranks-ready rule again): blocked and cycle keep their ink on a
                // reviewed link. Reviewing a stuck objective does not unstick it — the review
                // still counts in the chip; the amber stays scannable.
                const t = toneOf(o);
                const checked = o.reviewed && t !== "blocked" && t !== "cycle";
                // A PLANNED OBJECTIVE HAS SOMEWHERE TO GO — one or more plans serve it, so its
                // station wears a persistent underline in its own tone and the holes are the bare
                // ids beside it. The holes stand out by the absence of the mark on the plans, which
                // is the simplest signal: nothing new to colour, nothing to count (the bar already
                // counts), and it layers on the review/work tone rather than replacing it.
                const planned = (o.plans || []).length > 0;
                return (
                <React.Fragment key={o.id}>
                  {i ? <span className="md-objectives__sep"> · </span> : null}
                  <button
                    type="button"
                    className={`md-objectives__link md-objectives__link--${t}${checked ? " is-checked" : ""}${planned ? " is-planned" : ""}`}
                    title={`${o.title ? `${o.title} — ${t}` : t}${planned ? ` · ${(o.plans || []).length} plan${(o.plans || []).length > 1 ? "s" : ""}` : " · no plan yet"}${o.reviewed ? ` · reviewed ${o.reviewed}` : " · not reviewed yet"}`}
                    onClick={(e) =>
                      revealBlock(
                        e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest(".markdown") : null,
                        o.line,
                      )
                    }
                  >
                    {o.id}
                  </button>
                </React.Fragment>
                );
              })}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};

export default Objectives;
