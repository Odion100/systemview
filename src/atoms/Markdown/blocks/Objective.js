import React, { useEffect, useState } from "react";
import { useDocMembers, useInDocument, useMarkdownWrite } from "../context";
import { normalizeState, parseObjectives, parseArc, resolveNeeds } from "../objectives";
import { planOf, stoppersOf, detachGapFromArc } from "../arcPlan";
import { hostFiles } from "../../../utils/hostFiles";
import { raiseError } from "../../Banner/bannerStore";
import { useAttachedPlans } from "../arcPlans";
import { openAddress } from "../openRef";
import { askProofs, subscribe } from "../../../utils/proofsBus";
import { DocMark, ClaimMark, SpecDot, Play, rollup, SAID, toneOf, wordOf, worstStation } from "../../PlanLedger/PlanLedger";
import "../../PlanLedger/styles.scss";

// RFC-072 §4 — `::objective{id=O2 owner=autobot state=open needs=ARC-004-O1}`.
//
// THE BLOCK IS THE RECORD — and THE STATE IS DERIVED, NOT PRESSED (his ruling, 2026-11-15: *"you
// don't make it a button, you make it an indicator"*). An objective's state is a reading of the
// plans serving it: a plan past draft or a claim landing is in progress, every plan settled is
// done, and attaching a new plan to a done objective honestly derives it backward. The one state a
// person SAYS is `blocked`, written into the file with its reason — there is no press, because a
// press on a derived state is a hand overruling a derivation (the rule the old ledger already
// carried, which this block alone had kept breaking).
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
  const inDoc = useInDocument();
  // HIS READING MARK (2026-11-17: "a way to check off objectives as I'm reviewing them"). A check
  // that writes `reviewed=<date>` into the block — a fact about the REVIEW, never a state of the
  // work, which stays derived from the plans. Pressing it again takes it back (the approval's
  // rule: the first click must not be a trap). The local echo is Approval's too — the write is
  // the record, the echo is just not waiting for the reparse.
  const { editable, setAttr } = useMarkdownWrite() || {};
  const [localRev, setLocalRev] = useState(null);
  const reviewed = localRev != null ? localRev : String(attrs.reviewed || "");
  const toggleReviewed = () => {
    if (!editable || line == null) return;
    const next = reviewed ? "" : new Date().toISOString().slice(0, 10);
    setLocalRev(next);
    setAttr(line, "reviewed", next || null);
  };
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
  // GAPS DETACHED FROM THIS OBJECTIVE IN THIS SITTING — the write went to the gap's own file, and
  // the registry catches up on its next parse; this hides the row in the meantime so the press
  // visibly did something. State the row re-derives from is the file, never this set.
  const [detached, setDetached] = useState(() => new Set());
  // G-129 — AND THIS ONE WRITES INTO SOMEBODY ELSE'S REPO. `hostFiles(p.project)` is the GAP's
  // project, not this window's, so a stale whole-file write here lands on a document whose owner
  // may be answering a thread in it at that moment: the detach would have silently taken their
  // paragraph with it, in a repo where nobody here would ever look. Handing the hub the bytes the
  // transform was computed from turns that into a refusal.
  //
  // AND A HELD WRITE MUST NOT JOIN `detached`. That set exists to make the press visibly do
  // something while the registry catches up — so adding to it after a refusal would show the row
  // gone while the gap is still attached, which is the gap's own shape rather than a cosmetic one.
  const detachGap = async (p) => {
    try {
      const files = hostFiles(p.project);
      const { content } = await files.readFile({ path: p.path });
      const next = detachGapFromArc(content);
      if (next == null) return;
      const w = await files.writeFile({ path: p.path, content: next, base: content });
      if (w && w.conflict) {
        raiseError(
          "Not detached — that gap changed while this was open",
          `${p.id} was written by someone else after this page read it, so the detach was held instead of overwriting their edit. The gap is still attached; press again to detach it from the version that is there now.`,
        );
        return;
      }
      setDetached((prev) => new Set([...prev, p.id]));
    } catch {}
  };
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

  // ONE STATE, SAID ONCE, DERIVED EVERYWHERE — the card's word, its spine, the strip's tones and
  // the bar's link all read the same toneOf off the same planOf, so no two surfaces can disagree
  // about one objective. Outside an arc there is nothing to derive from, so the typed word stands.
  const tone = row ? toneOf(row) : state;
  const word = row ? wordOf(row) : state;

  // THE SPINE TAKES THE REVIEW (his call): reviewed paints the card's left border the review's
  // blue — except blocked and cycle, where the warning keeps the spine (the links' rule, here).
  const spineChecked = reviewed && tone !== "blocked" && tone !== "cycle";

  return (
    <div className={`md-objective md-objective--${tone}${spineChecked ? " is-checked" : ""}`}>
      <div className="md-objective__head">
        {/* IT SAYS WHAT IT IS. `::progress` and `::timeline` name themselves and this did not, so a
            card with an id, a title and a state could be anything — his: *"make it say objective."* */}
        <span className="md-objective__kind">objective</span>
        {id ? <span className="md-objective__id">{id}</span> : null}
        {attrs.title ? <span className="md-objective__title">{attrs.title}</span> : null}
        {/* AN INDICATOR, NOT A BUTTON (his ruling): the derived word, in its tone, nothing to
            press — a press on a derived state is a hand overruling a derivation. */}
        <span className={`md-objective__state md-objective__state--${tone}`} title={row ? "derived from the plans serving this objective" : "as written — nothing here to derive from"}>
          {word}
        </span>
        {/* HIS CHECK — reviewed, or not yet. A reading mark, so it sits quiet: hollow until he
            presses it, a green tick and the date once he has, pressable again to take it back.
            Rendered even read-only (the fact still shows); the press only works where edits do. */}
        <button
          type="button"
          className={`md-objective__reviewed${reviewed ? " is-on" : ""}`}
          title={
            reviewed
              ? `reviewed ${reviewed} — press to take it back`
              : "not reviewed yet — press when you have read this one"
          }
          onClick={toggleReviewed}
        >
          <svg viewBox="0 0 14 14" aria-hidden="true">
            <path d="M3 7.4 6 10.4 11 4.4" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {reviewed ? "reviewed" : "review"}
        </button>
        {/* ONE CHIP PER OWNER — `owner=buapi|sv` is two hands, and a raw "buapi|sv" is a name
            nobody has. */}
        {attrs.owner
          ? String(attrs.owner)
              .split(/[|,]/)
              .map((w) => w.trim())
              .filter(Boolean)
              .map((w) => (
                <span key={w} className="md-objective__owner">
                  {w}
                </span>
              ))
          : null}
        {needs.length ? (
          <span className="md-objective__needs">
            {needs.map((n) => {
              // A MET NEED IS A MARK, AND A MARK CAN BE UNPROVED (his rule — the claims grammar,
              // one level up): the target's written `done` counts as met, but when its plans have
              // not settled the chip wears the unproved amber instead of a clean tick. Testimony
              // counts; it just says it is testimony.
              const target = n.status === "met" && plan ? plan.objectives.find((o) => o.id === n.objective) : null;
              const said = !!target && !target.complete;
              return (
                // AN ADDRESS THAT DOES NOT RESOLVE SAYS SO. Rendering an unresolved need as nothing
                // would read as "no dependency", and work started in the wrong order is the failure
                // this whole field exists to prevent.
                <span
                  key={n.address || Math.random()}
                  className={`md-objective__need md-objective__need--${said ? "said" : n.status}`}
                  title={
                    n.status === "unresolved"
                      ? `${n.address || "this need"} — ${n.why || "does not resolve"}`
                      : n.status === "elsewhere"
                      ? `${n.address} — in another arc or repo; this document cannot see its state`
                      : said
                      ? `${n.address} — written done, and its plans have not settled: met on somebody's word, unproved`
                      : `${n.address} — ${n.status}`
                  }
                >
                  {n.status === "met" ? "✓" : n.status === "unresolved" ? "⚠" : "↳"} {n.address || String(n.address || "?")}
                </span>
              );
            })}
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
        <div className="pl md-objective__ledger">
          <div className="md-objective__counts">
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
              {row.plans.filter((p) => !detached.has(p.id)).map((p) => {
                const keys = (p.specRows || []).map((r) => r.key);
                const ptone = rollup(keys, marks);
                return (
                  <li key={p.id} className={`pl__plan${p.kind === "arc" ? " is-arc" : ""}${p.stale ? " is-stale" : ""}${ptone ? ` has-${ptone}` : ""}`}>
                    <button
                      type="button"
                      className="pl__plan-open"
                      title={`open ${p.id}${p.title ? ` — ${p.title}` : ""}${p.kind === "arc" ? "\na child arc — a whole arc serving this objective as a plan" : p.kind === "gap" ? "\na gap — closing it is what serves this objective; resolved is its settled" : ""}`}
                      onClick={() => open({ project: p.project, path: p.path })}
                    >
                      <DocMark station={p.station || "draft"} />
                      <span className="pl__plan-id">{p.id}</span>
                      {/* WHICH KIND OF PLAN. "Open this and find a whole arc" is a different trip
                          from "open this and find a design" or "find a bug to kill", and the
                          reader decides before the click — a word, because a glyph would mean
                          nothing (his rule). An rfc is the unmarked case. */}
                      {p.kind === "arc" || p.kind === "gap" ? <span className="pl__plan-kind">{p.kind}</span> : null}
                      {p.title ? <span className="pl__plan-title">{p.title}</span> : null}
                    </button>
                    <span className={`pl__station is-${p.station || "draft"}`}>{p.station || "draft"}</span>
                    {/* A DECLINED FORK CAN BE TAKEN OFF THE OBJECTIVE. The × strips arc= from the
                        gap's own leaf — the document and every reason in it stay where the filer
                        reads them; only the attachment goes, so this objective stops counting a
                        road the repo declined to walk. Rejected only: a live gap leaves by being
                        resolved, not by being swept out of view. */}
                    {p.kind === "gap" && p.station === "rejected" ? (
                      <button
                        type="button"
                        className="pl__detach"
                        title={`remove ${p.id} from this objective — clears arc= on the gap; the document and its reason stay in ${p.project}`}
                        onClick={() => detachGap(p)}
                      >
                        ×
                      </button>
                    ) : null}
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
