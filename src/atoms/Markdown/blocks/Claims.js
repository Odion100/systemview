import React, { useEffect, useState } from "react";
import { useDocMembers, useMarkdownWrite } from "../context";
import { useStickyRollup, PinToggle } from "./stickyRollup";
import { revealBlock } from "../revealBlock";
import { parseClaims, claimsOf } from "../claims";
import { pressClaim } from "../claimPress";
import { kindOf } from "systemview-plugin/claimKinds";
import { rowsOf } from "../claimRows";
import { fillStyle } from "../../meterWidth";
import { askProofs, clear as clearMarks, subscribe } from "../../../utils/proofsBus";
import { rollupOf } from "../../../utils/specRun";
import useEffectiveProject from "../../../utils/effectiveProject";
import "../../PlanLedger/styles.scss";

// `::claims` — HOW MANY ARE VERIFIED, counted off the `::claim` blocks in the same document every
// render. The number is derived and stored nowhere, which is the whole point: the STATUS line an
// author used to type ("built, 11/12 met") was an assertion; this cannot disagree with the marks
// below it. Unchecked is its own count, never folded into either side — a claim nobody looked at is
// not met, and it is not failed either.
//
// ALL MET IS A MOMENT, NOT A JUMP (RFC-075 round two, his: "when all claims are met, will it
// automatically jump to—"). All-met is arithmetic; BUILT is a declaration with a date. So the bar
// never advances the lifecycle by itself — it says "all met", and when the document has no STATUS
// yet it offers ONE press that writes the dated heading. The press changes the file, the watcher
// re-derives, and the trail at the top advances on its own: a jump through a dated line, never
// behind anyone's back.
// IT IS THE SUMMARY, AND ONLY THE SUMMARY. The arc's `::progress` was rebuilt as a summary block over rows
// that each say their own state and what is stopping them; this is the same display for the same
// reason. `::claims` drew one bar and then eight chips — `2 not met`, `2 marked, unproved`,
// `1 unchecked`, `3/5 spec'd`, `1 owed` — every one of them a count of rows the reader could not
// then see. Being told how many are wrong without being told WHICH is the failure the ledger
// exists to end, and it was happening here too.
//
// AND THE ROWS ARE NOT HERE. For one build every claim got a row under this bar carrying what it
// owed — which read well on a six-claim fixture and was a wall on a real file: three RFCs' worth
// of claims in one document, expanding the whole page, with each sentence two hundred pixels from
// the claim it was about. The sentences moved ONTO the claim cards, where the thing they describe
// already is. This keeps the bar, the counts and the two controls.
//
// THE SAME STYLESHEET as the arc's ledger, deliberately: one visual vocabulary for "where is this
// and what does it owe", so a colour or a control means the same thing in an arc and in a plan.
const Claims = ({ attrs = {} }) => {
  const { source = "", id: docId = "" } = useDocMembers() || {};
  const { editable, appendEnd, setAttr } = useMarkdownWrite();
  const projectCode = useEffectiveProject(attrs.projectCode);
  const c = claimsOf(source);
  const view = rowsOf(c);
  const rows = parseClaims(source);

  // The same marks the side panel's cards write — so a spec run anywhere lights the claim it
  // defends, without this block knowing a run exists.
  const { ref: stickyRef, pinned: stickyPinned, stuck: stickyStuck, toggle: stickyToggle } = useStickyRollup(source);
  const [marks, setMarks] = useState({});
  useEffect(() => subscribe((st) => setMarks(st.marks || {})), []);
  const tone = rollupOf(Object.keys(marks), marks);
  // THE LENS — one grouping for the links row, nudged left-right, never a second view. Each phase
  // of a document has one natural question, so the DEFAULT follows the phase: a fresh contract
  // (nothing signed) reads by KIND — what's what, behavioural or contractual; work in flight
  // reads by OWNER — the unchecked are the live question and the owner is who owes each one; a
  // finished document reads by WHO CHECKED — it is a record now, and the record's question is who
  // signed. A nudge wins while you are looking; a fresh open re-derives from the phase.
  const [chosenLens, setChosenLens] = useState(null);

  if (!view.total) return <div className="md-claims md-claims--empty">no claims in this document yet</div>;

  const hasStatus = /^##\s*STATUS/m.test(source);
  const allMet = view.met === view.total;
  const LENSES = ["kind", "owner", "by"];
  const LENS_LABEL = { kind: "kind", owner: "owner", by: "checked" };
  // FRESH IS READ OFF THE RAW MARKS, not the bar's counts — the bar's `met` carries its own
  // doctrine (a mark needs its proof, a foreign name needs its note), and a contract is fresh in
  // the plain sense the moment nobody has signed anything at all.
  const signed = rows.some((r) => String(r.by || "").trim());
  const phaseLens = !signed ? "kind" : allMet ? "by" : "owner";
  const lens = chosenLens || phaseLens;
  const nudgeLens = (dir) =>
    setChosenLens(LENSES[(LENSES.indexOf(lens) + dir + LENSES.length) % LENSES.length]);
  const today = () => {
    const d = new Date();
    const p = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  return (
    <div ref={stickyRef} className={`pl md-claims-ledger md-pin${stickyPinned ? " is-pinned" : ""}${stickyStuck ? " is-stuck" : ""}`}>
      <PinToggle pinned={stickyPinned} toggle={stickyToggle} />
      <div className="pl__head">
        <div className="pl__headline">
          <span className="pl__pct">{view.pct}%</span>
          <span className="pl__id">claims</span>
          {/* RUN THIS DOCUMENT'S SPECS, from the document. The same control the arc carries, so
              the press, the colour and the hover mean one thing wherever they appear. */}
          {docId && projectCode ? (
            <button
              type="button"
              className={`pl__play${tone ? ` is-${tone}` : ""}`}
              title={`run this document's specs in the side panel`}
              onClick={() => askProofs(projectCode, { kind: "document", id: docId })}
            >
              <svg viewBox="0 0 18 18" aria-hidden="true">
                <path d="M5 3.4 14.6 9 5 14.6z" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}
          {tone ? (
            <button type="button" className="pl__clear" title="clear these results" onClick={clearMarks}>
              clear
            </button>
          ) : null}
        </div>
        {/* THREE LAYERS, THREE WORDS, and the layering is the point — his, and I dropped it for a
            build by collapsing this to one fill. The PALE band is MARKED: somebody's word. The
            solid band is REVIEWED: a signature. The red tail is NOT MET. A mark alone never
            paints the bar done, and the gap between the pale and the solid is exactly how much
            of this document is resting on testimony. */}
        <div className="pl__bar pl__bar--layered" aria-hidden="true">
          <i className="is-marked" style={fillStyle(view.met + view.unproved, view.total)} />
          <i className="is-reviewed" style={fillStyle(view.reviewed, view.total)} />
          <i className="is-unmet" style={fillStyle(view.unmet, view.total)} />
        </div>
        <div className="pl__meta">
          <span className="pl__meta-label">met</span>
          <span>
            <b>{view.met}</b> of {view.total} claims
          </span>
          {/* THE DENOMINATOR IS THE CLAIMS THAT OWE A SPEC — the CONTRACTUAL ones, which are the
              only kind promising a defence the change loop re-runs. It used to read `behavioral`
              back when that was the one name for everything stricter than his eye; now behavioural
              is its own middle kind that owes a command, so counting it here would report a
              shortfall against a promise it never made. */}
          {view.contractual ? (
            <span>
              <b>{view.specd}</b> of {view.contractual} spec&apos;d
            </span>
          ) : null}
          {view.owed ? <span className="is-warn">{view.owed} owed</span> : null}
          {view.unproved ? <span className="is-warn">{view.unproved} marked, unproved</span> : null}
          {view.unmet ? <span className="is-warn">{view.unmet} not met</span> : null}
          {view.unchecked ? <span className="is-warn">{view.unchecked} unchecked</span> : null}
          <span>
            <b>{view.reviewed}</b> of {view.total} reviewed
          </span>
          {/* ALL MET IS A MOMENT, NOT A JUMP. Marked-and-proved across the board is arithmetic;
              BUILT is a declaration with a date, and review is a third axis that arithmetic
              cannot close — so the tag says which of the three is still open. */}
          {allMet ? (
            <span className="pl__tag">
              {view.reviewed !== view.total ? "all met — review open" : hasStatus ? "all met & reviewed" : "all met — awaiting STATUS"}
            </span>
          ) : null}
          {allMet && !hasStatus && editable && appendEnd ? (
            <button
              type="button"
              className="pl__clear"
              title="Writes the dated heading; the registry re-derives and the lifecycle advances to built"
              onClick={() => appendEnd(`## STATUS — built ${today()}\n\n::claims`)}
            >
              write the STATUS
            </button>
          ) : null}
        </div>
      </div>
      {/* EVERY CLAIM, PRESSABLE — the roll-up's own links row, always rendered (the pin has nothing
          to do with whether these exist; on decisions the ids are simply part of the block). Each
          chip is the claim's id — its NAME when the document named it, its place when it did not —
          wearing the claim's state, with the statement on hover so choosing is reading, not
          guessing. Press lands under whatever is pinned, with the arrival flash. */}
      {rows.length ? (
        <div className="md-claims__links">
          {/* THE GROUPS ARE THE LEFT COLUMN, THE LENS THE RIGHT — not its own row, which bought a
              whole empty line for a 110px control. Beside the list it stands in space the chips
              rarely reach, so the list keeps its shape. */}
          <span className="md-claims__groups">
          {(() => {
            // UNDER "BY CHECKED", A CLAIM LIVES UNDER THE AGENT WHO MADE IT — the FIRST signature,
            // the one whose work it was. One home per claim, and it never moves: a countersign is
            // a review, not authorship, so pressing met adds a name and relocates nothing
            // (grouping by the newest signature made his own review jump his group to the top —
            // measured, hated). Each lens has the same tail rule: whatever ANSWERS gathers first,
            // whatever is silent gathers at the end under its own word — `unchecked` for
            // signatures, `owner?` for an undeclared owner (the same word the claim's header
            // wears). Kind has no tail: silence reads contractual, so every claim answers.
            const names = (raw) => String(raw || "").split(/[|,]/).map((x) => x.trim()).filter(Boolean);
            const KIND_ORDER = ["contractual", "behavioral", "experiential"];
            const keyOf =
              lens === "kind"
                ? (r) => kindOf(r.kind).word
                : lens === "owner"
                ? (r) => names(r.owner)[0] || "owner?"
                : (r) => names(r.by)[0] || "unchecked";
            const tailWords = new Set(["unchecked", "owner?"]);
            const groups = new Map();
            // The kind lens groups in the law's own descent, not first-appearance order.
            if (lens === "kind") KIND_ORDER.forEach((k) => groups.set(kindOf(k).word, []));
            rows.forEach((r, i) => {
              const w = keyOf(r);
              groups.set(w, [...(groups.get(w) || []), { ...r, i }]);
            });
            const filled = [...groups.entries()].filter(([, list]) => list.length);
            const named = filled.filter(([w]) => !tailWords.has(w));
            const rest = filled.filter(([w]) => tailWords.has(w));
            return [...named, ...rest].map(([who, list]) => (
              <span key={who} className="md-claims__group">
                <span className="md-claims__who">{who}</span>
                <span className="md-claims__list">
                  {list.map((r, i) => (
                    <React.Fragment key={`${r.id || r.i}-${r.line}`}>
                      {i ? <span className="md-claims__sep"> · </span> : null}
                      {/* THE CHECK, BESIDE THE NAME — his ask: *"get a little check next to the
                          claims and the list. If I check them off, I will easily track them. It
                          could be the same style as the check that's the check off button on a
                          claim."* It IS that button: `md-claim__btn md-claim__btn--met` is the
                          card's own class, so the glyph, the size and the green it turns are one
                          definition and cannot drift. The press is the card's too — `pressClaim`,
                          which is why it countersigns rather than overwriting, and why pressing a
                          met claim you already signed steps your name off instead of clearing
                          somebody else's work.
                          IT MARKS; IT DOES NOT PROVE. A claim marked met with nothing in its fold
                          still reads `unheld` on the chip next to it, so walking the list cannot
                          turn the bar green on testimony alone. */}
                      <button
                        type="button"
                        className={`md-claim__btn md-claim__btn--met md-claims__check${r.state === "met" ? " is-on" : ""}`}
                        disabled={!editable}
                        title={
                          !editable
                            ? "this document is read-only here"
                            : r.state === "met"
                            ? "Take your signature off, or agree if you have not signed"
                            : `Met — writes into the document: ${r.statement}`
                        }
                        onClick={() => {
                          if (!editable || !setAttr) return;
                          const { pairs } = pressClaim({ mark: r, attrs: r, value: "met" });
                          setAttr(r.line, pairs);
                        }}
                      >
                        ✓
                      </button>
                      <button
                        type="button"
                        className={`md-claims__link md-claims__link--${
                          // THE CARD KNOWS BETTER THAN THE MARK (his catch): a met claim whose
                          // proof is missing wears amber on its own edge, so its link must not
                          // wear green — same derivation the card uses, met only when held.
                          r.state === "met" ? (r.proved && !r.owed ? "met" : "unheld") : r.state || "unchecked"
                        }`}
                        title={r.statement}
                        onClick={(e) =>
                          revealBlock(
                            e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest(".markdown") : null,
                            r.line,
                          )
                        }
                      >
                        {r.id || `#${r.i + 1}`}
                      </button>
                    </React.Fragment>
                  ))}
                </span>
              </span>
            ));
          })()}
          </span>
          <span className="md-claims__lens">
            <button type="button" className="md-claims__lens-nudge" aria-label="previous grouping" onClick={() => nudgeLens(-1)}>‹</button>
            <span className="md-claims__lens-word">{LENS_LABEL[lens]}</span>
            <button type="button" className="md-claims__lens-nudge" aria-label="next grouping" onClick={() => nudgeLens(1)}>›</button>
          </span>
        </div>
      ) : null}
    </div>
  );
};

export default Claims;
