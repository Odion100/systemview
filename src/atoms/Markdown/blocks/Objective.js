import React, { useEffect, useState } from "react";
import { useMarkdownWrite, useDocMembers, useInDocument } from "../context";
import { nextState, normalizeState, parseObjectives, parseArc, resolveNeeds } from "../objectives";
import { planOf, stoppersOf } from "../arcPlan";
import { useAttachedPlans } from "../arcPlans";
import { openAddress } from "../openRef";
import { askProofs, subscribe } from "../../../utils/proofsBus";
import { DocMark, ClaimMark, SpecDot, Play, rollup, SAID, toneOf, wordOf, worstStation } from "../../PlanLedger/PlanLedger";
import "../../PlanLedger/styles.scss";

// RFC-072 §4 — `::objective{id=O2 owner=autobot state=open needs=ARC-004-O1}`.
//
// THE BLOCK IS THE RECORD. There is no issue store behind this and no row in a database that the
// markdown describes: the attributes ARE the fields, the document IS the state, and this renderer
// is the only view. That is why pressing the state writes back into the file — marking an
// objective done is a step somebody performs, not something a surface derives.
//
// THE SPLIT IS THE DESIGN: attributes carry what the MACHINE addresses — `id`, `owner`, `state`,
// `needs` — and the content carries what a PERSON reads: the what, the **why**, the **requirements**. The
// prose stays prose, wrapped the way `:::approval` wraps real content instead of encoding it into
// attributes, because an arc is a document first and a record second.
//
// WHY `why` IS A PART AT ALL. An objective travels alone: it reaches an agent hours or days later,
// usually with nobody to ask, and the ground has often moved. One that says only WHAT leaves that
// agent two bad options — stop, or do the literal thing that no longer serves. The purpose gives
// it the third and correct one: serve the intent, say what changed, say what you did instead.
//
// THE CARD CARRIES ITS OWN STATE (his design, 2026-11-15: the ledger's per-objective rows moved
// here, mostly as they were — the same marks, the same tones). In an arc, the card shows the plans
// serving it, their claims and specs, a run for this objective, and what is stopping it — read off
// `arcPlan.planOf`, the SAME composition `::progress` reads, so the bar and the card can never
// disagree about one objective.
const Objective = ({ attrs = {}, line, children }) => {
  const { editable, setAttr } = useMarkdownWrite();
  const inDoc = useInDocument();
  // THE WHOLE DOCUMENT, not this block's slice. `src` is the block's own text — "a block cannot
  // see past its own slice" — and `needs` is a question about the document, so it is answered
  // from the source the atom already parses once and hands down.
  const { source: docSource = "", projectCode = "" } = useDocMembers() || {};
  const state = normalizeState(attrs.state);
  const id = attrs.id || "";

  // Needs are resolved against the document this block is sitting in — the only thing it can
  // honestly answer for. Anything in another repo or another arc comes back `elsewhere`, which is
  // rendered as such rather than being quietly dropped.
  const source = String(docSource || "");
  const ctx = { objectives: parseObjectives(source), arc: parseArc(source) };
  const needs = resolveNeeds({ needs: String(attrs.needs || "").split(/[|,]/).map((s) => s.trim()).filter(Boolean) }, ctx);

  // THE REGISTRY HALF — only when the document IS an arc. A planning report's objectives have no
  // address a plan can point at yet, and painting "no plan attached" on those would be noise about
  // a wiring that does not exist. The read is shared with `::progress` (arcPlans.js): one interval
  // however many cards are mounted.
  const arc = ctx.arc;
  const { byObj, arcRow } = useAttachedPlans(arc && arc.id, projectCode);
  const plan = arc ? planOf(source, { byObj, arcRow }) : null;
  const row = plan ? plan.objectives.find((o) => o.id === id) : null;
  // The stoppers come back onto the card they stop — except `blocked`, whose sentence the card
  // already says in full below (saying it twice is the drift this system refuses).
  const stops = plan ? stoppersOf(plan).filter((s) => s.id === id && s.kind !== "blocked") : [];

  // The same marks the side panel's cards write — so a spec run anywhere lights this objective's
  // dot and play, without the card knowing a run exists.
  const [marks, setMarks] = useState({});
  useEffect(() => subscribe((st) => setMarks(st.marks || {})), []);
  const specRows = row ? (row.plans || []).flatMap((p) => p.specRows || []) : [];
  const specTone = rollup(specRows.map((sp) => sp.key), marks);

  const open = (where) =>
    where && where.path
      ? openAddress({
          projectCode: where.project || projectCode,
          path: where.path,
          language: "markdown",
          beside: inDoc,
        })
      : undefined;

  const press = () => {
    if (!editable || !line) return;
    setAttr(line, "state", nextState(state));
  };

  return (
    <div className={`md-objective md-objective--${state}`}>
      <div className="md-objective__head">
        {/* IT SAYS WHAT IT IS. `::progress` and `::timeline` name themselves and this did not, so a
            card with an id, a title and a state could be anything — his: *"make it say objective."* */}
        <span className="md-objective__kind">objective</span>
        {id ? <span className="md-objective__id">{id}</span> : null}
        {attrs.title ? <span className="md-objective__title">{attrs.title}</span> : null}
        <button
          type="button"
          className={`md-objective__state md-objective__state--${state}`}
          disabled={!editable}
          onClick={press}
          title={
            editable
              ? `${state} — press for ${nextState(state)}`
              : "Read-only here — this surface has nothing to save to"
          }
        >
          {state}
        </button>
        {attrs.owner ? <span className="md-objective__owner">{attrs.owner}</span> : null}
        {needs.length ? (
          <span className="md-objective__needs">
            {needs.map((n) => (
              // AN ADDRESS THAT DOES NOT RESOLVE SAYS SO. Rendering an unresolved need as nothing
              // would read as "no dependency", and work started in the wrong order is the failure
              // this whole field exists to prevent.
              <span
                key={n.address || Math.random()}
                className={`md-objective__need md-objective__need--${n.status}`}
                title={
                  n.status === "unresolved"
                    ? `${n.address || "this need"} — ${n.why || "does not resolve"}`
                    : n.status === "elsewhere"
                    ? `${n.address} — in another arc or repo; this document cannot see its state`
                    : `${n.address} — ${n.status}`
                }
              >
                {n.status === "met" ? "✓" : n.status === "unresolved" ? "⚠" : "↳"} {n.address || String(n.address || "?")}
              </span>
            ))}
          </span>
        ) : null}
      </div>
      {state === "blocked" ? (
        // UNEXPLAINED IS SAID OUT LOUD. The alternative is a state nobody can act on rendering as
        // though it were complete — and the reader cannot tell "nobody wrote the reason" from
        // "there isn't one", which is the difference between a question to ask and a thing to fix.
        <div className={`md-objective__blocked${attrs.blocked ? "" : " is-unsaid"}`}>
          {attrs.blocked ? `Blocked — ${attrs.blocked}` : "Blocked, and no reason was given"}
        </div>
      ) : null}
      <div className="md-objective__body">{children}</div>
      {row ? (
        // THE LEDGER ROW, ON THE CARD, UNDER THE PROSE (his call: the prose says what the
        // objective IS; the indicators say where it STANDS, and standing pops up underneath) —
        // the derived state word in its colour, the counts with their nouns, the plans serving
        // this, and the run, as the arc's ledger drew them (`.pl` carries the vocabulary so a
        // mark means one thing on either surface). The counts wear NOUNS because a card is read,
        // not scanned — three bare marks on a card named nothing (his catch).
        <div className={`pl md-objective__ledger is-${toneOf(row)}`}>
          <div className="md-objective__counts">
            <span className="pl__state">{wordOf(row)}</span>
            <span
              className={`pl__n${row.plans.length ? "" : " is-none"}`}
              title={`${row.plans.length} ${row.plans.length === 1 ? "plan serves" : "plans serve"} this objective`}
            >
              <i className="md-objective__noun">plans</i>
              {/* the mark wears the WORST station under it — green only when every plan has
                  earned it; "approved" the moment one plan existed painted green over drafts */}
              <DocMark station={row.plans.length ? worstStation(row.plans) : "draft"} />
              {row.plans.length}
            </span>
            <span
              className={`pl__n${row.claims.total ? "" : " is-none"}`}
              title={`${row.claims.met} of ${row.claims.total} claims settled across every plan serving this objective`}
            >
              <i className="md-objective__noun">claims</i>
              <ClaimMark />
              {row.claims.total ? `${row.claims.met}/${row.claims.total}` : "0"}
            </span>
            <span
              className={`pl__n${specRows.length ? "" : " is-none"}`}
              title={`${specRows.length} ${specRows.length === 1 ? "spec" : "specs"} across this objective's plans${specTone ? ` — last run: ${SAID[specTone]}` : ""}`}
            >
              <i className="md-objective__noun">specs</i>
              <SpecDot tone={specTone} />
              {specRows.length}
            </span>
            {specRows.length ? (
              <Play
                tone={specTone}
                title={`run this objective's ${specRows.length} ${specRows.length === 1 ? "spec" : "specs"} in the side panel\n${SAID[specTone || ""]}`}
                onRun={() => askProofs(projectCode, { kind: "objective", id: arc ? `${arc.id}-${id}` : id })}
              />
            ) : null}
          </div>
          {row.plans.length ? (
            <ul className="pl__plans">
              {row.plans.map((p) => {
                const keys = (p.specRows || []).map((r) => r.key);
                const ptone = rollup(keys, marks);
                return (
                  <li key={p.id} className={`pl__plan${p.stale ? " is-stale" : ""}${ptone ? ` has-${ptone}` : ""}`}>
                    <button
                      type="button"
                      className="pl__plan-open"
                      title={`open ${p.id}${p.title ? ` — ${p.title}` : ""}`}
                      onClick={() => open({ project: p.project, path: p.path })}
                    >
                      <DocMark station={p.station || "draft"} />
                      <span className="pl__plan-id">{p.id}</span>
                      {p.title ? <span className="pl__plan-title">{p.title}</span> : null}
                    </button>
                    <span className={`pl__station is-${p.station || "draft"}`}>{p.station || "draft"}</span>
                    <span className="pl__gap" />
                    <span
                      className={`pl__n${p.total ? "" : " is-none"}`}
                      title={`${p.met} of ${p.total} claims settled in ${p.id}`}
                    >
                      <ClaimMark />
                      {p.total ? `${p.met}/${p.total}` : "0"}
                    </span>
                    <span
                      className={`pl__n${(p.specRows || []).length ? "" : " is-none"}`}
                      title={`${(p.specRows || []).length} in ${p.id}${ptone ? ` — last run: ${SAID[ptone]}` : ""}`}
                    >
                      <SpecDot tone={ptone} />
                      {(p.specRows || []).length}
                    </span>
                    {(p.specRows || []).length ? (
                      <Play
                        tone={ptone}
                        title={`run ${p.id} — ${p.specRows.length} ${p.specRows.length === 1 ? "spec" : "specs"}, in the side panel\n${SAID[ptone || ""]}\nshift-click to open the document`}
                        onRun={() => askProofs(projectCode, { kind: "document", id: p.id })}
                        onOpen={() => open({ project: p.project, path: p.path })}
                      />
                    ) : (
                      <span className="pl__play-gap" />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {/* THE REASON, IN THE SENTENCE IT WAS WRITTEN IN — "no plan attached", an unmet need, a
              written done the plans disagree with. It used to reach the screen only inside the
              ledger; it belongs where the objective is. */}
          {stops.length ? (
            <ul className="pl__why">
              {stops.map((s, i) => (
                <li key={i} className={`is-${s.kind}`}>
                  {s.text}
                  {s.to ? <span className="pl__to">{s.to}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default Objective;
