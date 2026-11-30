import React, { useState, useEffect } from "react";
import { useDocMembers, useMarkdownWrite } from "../context";
import { normalizeState, normalizeKind, ordinalOf, claimAt } from "../claims";
import { kindOf, DEFAULT_KIND, KIND_NAMES } from "systemview-plugin/claimKinds";
import { inlineParts } from "../inlineText";
import { owesOf } from "../claimRows";
import { marksProvisional } from "./facilitation";
import { useBlockFailure } from "../blockFailure";

// THE BADGE WORD PER KIND. `by eye` was his word for the experiential one and it stays, because it
// says WHO answers in two syllables; the other two say what the proof is. Short on purpose — the
// chip exists to be scanned, not read.

// HOW LONG A MARK MAY SIT UNPROVED BEFORE ITS AUTHOR IS TOLD. Long enough to cover mark-then-prove
// as one motion, short enough that a mark genuinely left bare still gets reported while the window
// is open. The reader's `unproved` badge is immediate and unaffected by this.
const UNPROVED_GRACE_MS = 60000;

// `::claim[do this → this should happen]{id=…}` — a statement somebody can check, and the mark.
//
// It reads like the numbered claim it replaces and it can be PRESSED: met, not met, or back to
// unchecked. The press writes the mark into the line — `state= by= at= note=` — exactly as
// `:::approval` takes `verdict=`, so the document carries who checked what and when, and a reader
// opening it sees which claims were verified before they got there. An unmarked claim reads as
// UNCHECKED, visibly; silence is never a pass.
//
// THE STATEMENT RULE IS FOR AN AGENT, NOT FOR HIM. An agent's mark is its word, and the note is the
// only thing the word rests on — `met` says what was done and seen, `unmet` what happens instead —
// so an agent writing `by=<projectCode>` without `note=` has not marked anything (the chapter says
// so; the block cannot police a file write). His press is its own evidence: he looked. So ✓ and ✗
// write at once — `state= by=you at=` — and a note is OPTIONAL afterwards (his: *"I'm never as a
// human going to write what I saw"*). Pressing the state somebody ELSE gave COUNTERSIGNS it; the
// state you yourself signed takes your signature off — "I take that back" stays expressible without
// a second person's press ever meaning erase.
const when = (ms) => {
  if (!ms) return "";
  const d = new Date(Number(ms));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const Claim = ({ attrs = {}, kind, label, line, children }) => {
  const { editable, setAttr } = useMarkdownWrite();
  const { source = "", projectCode = "" } = useDocMembers() || {};
  const [local, setLocal] = useState(null); // { state, by, at, note } after a press, until the save lands
  // RFC-075 — THE PROOF, folded. A container claim is the same claim grown a body: the children are
  // ordinary result blocks (`:::cmd`, `:::run`, `::test`) rendered live through the registry, so
  // pressing one runs it where it stands. Folded by default — fifty-six claims never become
  // fifty-six walls — and the fold holds only the proof: the statement rides the opening line
  // (directives.js lifts the label out of the body).
  const [proofOpen, setProofOpen] = useState(false);
  const hasProof = kind === "container";

  const mark = local || {
    state: normalizeState(attrs.state),
    by: attrs.by || "",
    at: Number(attrs.at) || 0,
    note: attrs.note || "",
  };
  const n = ordinalOf(source, line);
  const statement = String(label || "").trim();
  // WHAT THIS CLAIM OWES, on the claim itself. A behavioural claim owes a SPEC — a defence the
  // change loop runs without anybody remembering to — and one marked met with nothing in its fold
  // but a screenshot or a grep is a commitment defended by nobody once the conversation ends.
  // (The LIVING SPEC is this whole arrangement, the claim carrying its proof; the spec is the part
  // that re-runs. Naming the missing part "a living spec" named the wrong thing.)
  // So the row says it, quietly, rather than reading identical to a claim that is actually held.
  // An experiential claim says what it is instead: his eye IS the instrument, no spec will exist,
  // and that is honest rather than missing.
  const claimKind = normalizeKind(attrs.kind);
  const parsed = claimAt(source, line);
  const owesSpec = kindOf(attrs.kind).defended && !!mark.state && !(parsed && parsed.hasSpec);
  // MARKED IS NOT MET, AND THE CLAIM HAS TO SAY SO ON ITSELF. `metClaims` counts only claims that
  // are marked met AND carry their proof, so one marked met with nothing embedded does not count —
  // it lands in the row's `unproved` and the document looked identical to a claim that was held.
  // Worst where it was most invisible: an EXPERIENTIAL claim marked met with nothing shown drew only
  // `by eye` and read as finished, while `kind=` exempts the SPEC and never the PROOF.
  const unproved = mark.state === "met" && !!parsed && !parsed.proved;
  // AN UNPROVED MARK TELLS THE AGENT THAT MADE IT — same line ::commit carries, same once-only
  // key. The row already says `unproved` to the reader; the writer is the one who can embed the
  // proof or take the mark off, and until now nobody told them.
  //
  // BUT NOT THE INSTANT IT APPEARS, because unproved is a NORMAL TRANSIENT STATE in the order the
  // work is actually done. `rfc-execution` prescribes "verify, mark, THEN prove" — the mark lands
  // through one door and the fold is embedded by a later edit — so every correctly-authored claim
  // passes through marked-and-unproved on its way to being held. Firing immediately nudges the
  // author FOR FOLLOWING THE PROCEDURE, and the once-only key means that false nudge is the only
  // one they ever get about this claim.
  //
  // Measured 2026-11-08, twice in one session: c33 and then c39 were marked, given their folds
  // minutes later, and the steer still arrived describing the gap — pointing a reader at a document
  // that was already correct. The badge below is NOT delayed; the reader sees `unproved` the moment
  // it is true. Only the writer's nudge waits, because the writer is mid-sentence.
  const report = useBlockFailure();
  useEffect(() => {
    if (!unproved) return undefined;
    const t = setTimeout(() => {
      report({
        kind: "claim",
        ref: attrs.id || statement,
        // A STATE FAULT, NOT A RESOLUTION ONE — and saying so is the whole of this flag. `c1`
        // resolved: it exists and it is marked. The composer's default wording would open with
        // "points at "c1" and it does not resolve", which describes nothing that happened and
        // sends the reader hunting a bad reference they never wrote.
        fault: "state",
        reason: "marked met with no proof embedded — it does not count as met",
      }).catch(() => {});
    }, UNPROVED_GRACE_MS);
    // The cleanup IS the fix: embed the fold and this unmounts before it ever fires.
    return () => clearTimeout(t);
  }, [unproved, attrs.id, statement, report]);
  // AND A JAMMED FOLD TELLS ITS AUTHOR TOO, because nobody else can fix it. A fence at the claim's
  // own depth ends the claim there, so the proof written after it is outside the fold — and the
  // author is the only party who can widen that fence. It goes out as a STATE fault: the claim
  // resolved perfectly, it is the document's shape that is wrong, so the resolution wording would
  // send them hunting a bad reference they never wrote.
  //
  // NO GRACE PERIOD, unlike the unproved nudge above. That one waits because marked-and-unproved is
  // a NORMAL transient state in the prescribed order of work — mark, then prove. A jammed fence is
  // never a stage of anything: it is wrong the moment it is written and stays wrong until edited.
  const jammed = !!parsed && !!parsed.jammed;
  useEffect(() => {
    if (!jammed) return;
    report({
      kind: "claim",
      ref: attrs.id || statement,
      fault: "state",
      reason:
        "closed early by a fence at its own depth — everything after that line is outside the fold, including any proof. Widen the claim's fence by one colon",
    }).catch(() => {});
  }, [jammed, attrs.id, statement, report]);
  // RFC-075 round two — A CLAIM KNOWS ITS REVIEWERS (his: "the badges show up because the claim
  // knows who the reviewer is. And you check it off"). `reviewers=` declares who owes this claim a
  // look; each renders as a HOLLOW badge until their signature lands in `by=`. The human is the one
  // implicit reviewer — his badge is always offered, and it is the one badge a press can fill.

  // A PRESS IS A SIGNATURE, AND A PRESS NEVER ERASES WORDS (his, after his agreement-press wiped an
  // agent's mark and note: "sometimes I click mark-as-met when you already marked it met… let's stop
  // erasing it"). `by=` is a LIST — the two-signatures design needs the line to hold both names:
  //   · press the standing state when you haven't signed → you COUNTERSIGN (by= gains |you)
  //   · press it when you have → your signature comes off; the mark stands while anyone else holds it
  //   · last signature off → unchecked, but the note STAYS IN THE LINE — withdrawal is not erasure
  //   · press the OTHER state → the state flips under your name alone — and the note still stays;
  //     what somebody saw is a record. There is no note UI at all (his: "there's no need for that")
  //     — notes are the statements agents write WITH their marks; changing one is a document edit.
  const signersOf = (by) => String(by || "").split(/[|,]/).map((s) => s.trim()).filter(Boolean);
  const press = (value) => {
    if (!editable) return;
    const signers = signersOf(mark.by);
    if (mark.state === value) {
      if (!signers.includes("you")) {
        // countersign — agreement adds a name, touches nothing else
        const by = [...signers, "you"].join("|");
        setLocal({ ...mark, by });
        setAttr(line, { by });
      } else if (signers.length > 1) {
        // step off — the mark stands on the other signatures
        const by = signers.filter((s) => s !== "you").join("|");
        setLocal({ ...mark, by });
        setAttr(line, { by });
      } else {
        // the last signature comes off — unchecked, the note kept in the line
        setLocal({ state: "", by: "", at: 0, note: mark.note });
        setAttr(line, { state: null, by: null, at: null });
      }
      return;
    }
    // A FLIP NEVER EATS SIGNATURES (his: "why did yours go away just because I said unmet? It
    // better come back when I switch to met"). A signature belongs to the STATE it signed: the
    // outgoing state's signers are stashed (metBy=/unmetBy=) and restored when the state returns.
    const stashKey = mark.state === "met" ? "metBy" : mark.state === "unmet" ? "unmetBy" : null;
    const restoreKey = value === "met" ? "metBy" : "unmetBy";
    const restored = signersOf(attrs[restoreKey]).filter((s) => s !== "you");
    const by = [...restored, "you"].join("|");
    const pairs = { state: value, by, at: Date.now(), [restoreKey]: null };
    if (stashKey) {
      const others = signers.filter((s) => s !== "you");
      pairs[stashKey] = others.length ? others.join("|") : null;
    }
    setLocal({ state: value, by, at: pairs.at, note: mark.note });
    setAttr(line, pairs);
  };

  // CLICK THE KIND BADGE TO RECLASSIFY — his ask, 2026-11-29 ("it shows me if it's behaviour or
  // whatever; I just click to toggle it myself"). The kind was display-only; a human pressing it
  // is the deliberate reclassify the blind pass otherwise owns, written straight into the document
  // like any other mark. It cycles the declared kinds in rot order — contractual → behavioural →
  // experiential → back — and an UNDECLARED claim's first press DECLARES the default explicitly
  // (drops the question mark) before the cycle begins, so every click is a visible change.
  const cycleKind = () => {
    if (!editable) return;
    const next = attrs.kind
      ? KIND_NAMES[(KIND_NAMES.indexOf(normalizeKind(attrs.kind)) + 1) % KIND_NAMES.length]
      : KIND_NAMES[0];
    setAttr(line, { kind: next });
  };

  // On an UNMET claim the badges wear the ✗ (his): a signature there signs "not met, and I
  // checked" — the glyph says what is being signed, the fill says it was.
  const glyph = mark.state === "unmet" ? "✗" : "✓";
  // THE EDGE SAYS HELD, THE MARK SAYS SOMEBODY SAID SO (his: *"the border can't be green, but the
  // mark can be checked in green"*). The green left edge is what reads from across the document,
  // and it used to come on for any mark at all.
  //
  // HELD IS A HIGHER BAR THAN PROVED, AND THAT IS THE WHOLE RULE (his: *"as soon as there's a spec,
  // a spec, not a CMD, then it can go green"*). `proved` counts a `:::cmd` — pressable evidence,
  // which is why the claim can read met — but a cmd is defended by whoever remembers to press it,
  // so a claim carrying only one is not HELD. Green needs the spec the change loop runs on its own.
  // Measured when this landed: 42 of RFC-076's claims are exactly that shape, every one of them
  // wearing a full green edge over a `no spec` chip.
  const held = mark.state === "met" && !unproved && !owesSpec;
  const cls = `md-claim${mark.state ? ` md-claim--${mark.state}` : " md-claim--unchecked"}${
    mark.state === "met" && !held ? " md-claim--unheld" : ""
  }`;
  const word = mark.state === "met" ? "met" : mark.state === "unmet" ? "not met" : "unchecked";
  const ro = !editable ? "Read-only here — this surface has nothing to save to" : "";
  // One derivation, shared with everything else that reports on a claim.
  // THE LIVE MARK, not the parsed one. `parsed` is the file as it was read; `mark` is what the
  // press just wrote and has not been re-parsed yet — so `by` has to come from the mark or his
  // own press is still read as an agent's and asked for an account it does not owe.
  // A MARK ON A DOCUMENT WHOSE CONTRACT IS STILL MOVING. Not a fault and not refused — the press
  // works, the proof counts, the work was real. What it is not yet is final, and a reader cannot
  // tell that from the mark alone.
  const provisional = !!mark.state && marksProvisional(source);
  const owes = parsed
    ? owesOf({ ...parsed, state: mark.state, note: mark.note, by: mark.by, provisional })
    : [];

  return (
    <div className={cls} data-claim-id={attrs.id || undefined}>
      {/* THE HEADER — the decision card's grammar on the claim card: what it is, which one it is,
          where it stands. The id up here is the card's NAME (the id, not the position — "c14b" is
          addressed out loud, and ordinals diverge the moment a document inserts one; no `id=`
          falls back to the place). The state word rides beside it: the definitive state, first. */}
      <div className="md-claim__head">
        <span className="md-claim__head-kind">claim</span>
        <span className="md-claim__n">{attrs.id || n || "·"}</span>
        {/* WHO OWES THE WORK, ON THE CLAIM ITSELF (his). The owner builds the thing, writes the
            proof into the fold and makes the mark — so a claim crossing a repo boundary says whose
            it is where the reader lands, not in a table further down. Silence means this document's
            own project, which is why nothing renders for the common case: a badge on every claim
            saying "ours" is a badge nobody reads. */}
        <span
          className={`md-claim__owner${attrs.owner ? "" : " md-claim__owner--undeclared"}`}
          title={
            attrs.owner
              ? `${attrs.owner} owns this claim — theirs to build, to prove, and to mark. A reviewer co-signs a mark; an owner makes it.`
              : `nobody declared an owner, so this reads as ${projectCode ? `${projectCode}, this document's own project` : "this document's own project"}. Every claim names one — the undeclared ones are where an author assumed the work was theirs without checking.`
          }
        >
          {/* UNDECLARED NAMES THE DEFAULT AND FLAGS IT, the way the kind badge reads `contractual?`:
              the project this claim falls back to, with a `?` that says nobody chose it. A bare
              `owner?` named the gap without naming what it defaults TO. Falls back to the bare word
              only off-scope (no project in context — a Router-free read where none is known). */}
          {attrs.owner || (projectCode ? `${projectCode}?` : "owner?")}
        </span>
        {/* WHAT KIND OF CLAIM THIS IS, AHEAD OF WHERE IT STANDS (his) — the kind is what the claim
            IS and the state is where it got to, so the header reads in that order: contractual,
            unchecked. One span driven by the shared kind list rather than a branch per kind, so a
            fourth arriving in `claimKinds` renders without touching this file; the word and its
            explanation are the kind's own and only the LOOK is here. An undeclared claim wears the
            question mark its title explains — it is the strictest kind by silence, not by choice. */}
        {editable ? (
          <button
            type="button"
            className={`md-claim__kind md-claim__kind--${claimKind} md-claim__kind--editable`}
            onClick={cycleKind}
            title={`${attrs.kind ? kindOf(attrs.kind).says : `${kindOf("").says} Nothing was declared, and silence reads ${DEFAULT_KIND} — the strictest — so it owes that proof all the same.`}\n\nClick to reclassify: contractual → behavioural → experiential.`}
          >
            {attrs.kind ? kindOf(claimKind).word : `${kindOf(claimKind).word}?`}
          </button>
        ) : (
          <span
            className={`md-claim__kind md-claim__kind--${claimKind}`}
            title={attrs.kind ? kindOf(attrs.kind).says : `${kindOf("").says} Nothing was declared, and silence reads ${DEFAULT_KIND} — the strictest — so it owes that proof all the same.`}
          >
            {attrs.kind ? kindOf(claimKind).word : `${kindOf(claimKind).word}?`}
          </span>
        )}
        <span className={`md-claim__state md-claim__state--${mark.state || "unchecked"}`}>{word}</span>
        {/* THE UNPROVED INDICATOR, IN THE HEADER (his) — the same condition as the card's amber
            edge and the link's amber tone: marked met, held by nothing. The owes lines below keep
            the full sentences; this is the word you see without reading. */}
        {unproved ? <span className="md-claim__unproved">unproved</span> : null}
        {mark.at ? <span className="md-claim__when">{when(mark.at)}</span> : null}
        {signersOf(mark.by).length ? (
          <span className="md-claim__who">by {signersOf(mark.by).join(" · ")}</span>
        ) : null}
      </div>
      <div className="md-claim__row">
        {/* The rendered label when there is one — inline code keeps its look — else the flat text.
            A CONTAINER's children are its proof, never its statement: the flat label is the row. */}
        <span className="md-claim__statement">
          {!hasProof && React.Children.count(children)
            ? children
            : statement || <em>an empty claim — the statement goes in the brackets</em>}
        </span>
        <span className="md-claim__actions">
          <button
            type="button"
            className={`md-claim__btn md-claim__btn--met${mark.state === "met" ? " is-on" : ""}`}
            disabled={!editable}
            title={
              ro ||
              (mark.state === "met"
                ? signersOf(mark.by).includes("you")
                  ? "Take your signature off"
                  : "Agree — adds your signature"
                : "Met — writes into the document")
            }
            onClick={() => press("met")}
          >
            ✓
          </button>
          <button
            type="button"
            className={`md-claim__btn md-claim__btn--unmet${mark.state === "unmet" ? " is-on" : ""}`}
            disabled={!editable}
            title={
              ro ||
              (mark.state === "unmet"
                ? signersOf(mark.by).includes("you")
                  ? "Take your signature off"
                  : "Agree — adds your signature"
                : "Not met — writes into the document")
            }
            onClick={() => press("unmet")}
          >
            ✗
          </button>
        </span>
      </div>
      <div className="md-claim__stamp">
        {/* EVERY SIGNATURE IS ITS OWN CHIP — by= is a |-list the moment somebody countersigns, and
            a comma blob read as one mystery name. Filled = signed; hollow = a declared reviewer
            who has not signed yet — an open obligation you can SEE. */}
        {/* THE BADGE GRAMMAR (his): dashed + ✓ is the INVITATION — "click this and you've checked
            it" — and signing FILLS it. The check glyph never moves; the fill is the signature. */}
        {signersOf(mark.by)
          .filter((who) => who !== "you") // yours renders once, below, as the pressable badge
          .map((who) => (
            <span key={who} className="md-claim__signer md-claim__signer--signed">
              {glyph} {who}
            </span>
          ))}
        {signersOf(attrs.reviewers)
          .filter((r) => r !== "you" && !signersOf(mark.by).includes(r))
          .map((r) => (
            <span key={r} className="md-claim__signer md-claim__signer--invite" title="named a reviewer — has not checked it yet">
              {glyph} {r}
            </span>
          ))}
        {/* YOUR badge — the one a press can fill. On an unchecked claim it signs met; on a marked
            one it countersigns the standing state; pressed again it steps your signature off. The
            corner ✓/✗ stay for the first call and for saying unmet — his ruling. */}
        {!signersOf(mark.by).includes("you") ? (
          <button
            type="button"
            className="md-claim__signer md-claim__signer--invite md-claim__signer--press"
            disabled={!editable}
            title={
              !editable
                ? "Read-only here — this surface has nothing to save to"
                : mark.state
                  ? "Agree — adds your signature"
                  : "Check it met — writes into the document"
            }
            onClick={() => press(mark.state || "met")}
          >
            {glyph} you
          </button>
        ) : (
          <button
            type="button"
            className="md-claim__signer md-claim__signer--signed md-claim__signer--press"
            disabled={!editable}
            title={!editable ? "Read-only here — this surface has nothing to save to" : "Take your signature off"}
            onClick={() => press(mark.state)}
          >
            {glyph} you
          </button>
        )}
        {unproved ? (
          <span
            className="md-claim__unproved"
            title="marked met with no proof embedded — it does NOT count as met; the row reports it as unproved. The mark is a statement, the proof is what pays it."
          >
            unproved
          </span>
        ) : null}
        {provisional ? (
          <span
            className="md-claim__provisional"
            title="this document's claims are not pressed yet, so the set can still change under this mark — a claim can still be reworded, split or dropped. The mark stands; it is just not final."
          >
            provisional
          </span>
        ) : null}
        {owesSpec ? (
          <span
            className="md-claim__owed"
            title="contractual and marked, with no ::test or :::run in its fold — nothing the change loop runs defends this claim once the conversation ends"
          >
            no spec
          </span>
        ) : null}
        {mark.state && mark.at ? <span className="md-claim__at">{when(mark.at)}</span> : null}
        {/* THE NOTE IS AN ATTRIBUTE, so everything in it arrives as literal characters — a note
            written with **bold** or a `\n` rendered the asterisks and the backslash. `inlineParts`
            gives back the small grammar an attribute can carry and nothing more; a note wanting
            more than bold, code and a break is a note that should be shorter with a longer body
            above the proof, where the real renderer is already running. */}
        {mark.state && mark.note ? (
          <span className="md-claim__note">
            {inlineParts(mark.note).map((lineParts, i) => (
              <React.Fragment key={`n${i}`}>
                {i ? <br /> : null}
                {lineParts.map((part) =>
                  part.strong ? (
                    <strong key={part.key}>{part.strong}</strong>
                  ) : part.code ? (
                    <code key={part.key}>{part.code}</code>
                  ) : (
                    <React.Fragment key={part.key}>{part.text}</React.Fragment>
                  ),
                )}
              </React.Fragment>
            ))}
          </span>
        ) : null}
      </div>
      {/* WHAT IT OWES, ON THE CLAIM. These were rows under `::claims` for one build and that was
          the wrong home twice over: a document with three RFCs' worth of claims grew a wall of
          them down the page, and the sentence was two hundred pixels from the claim it was about.
          It belongs here — one line, on the card, where the thing it describes is. */}
      {owes.length ? (
        <ul className="md-claim__owes">
          {owes.map((o, i) => (
            <li key={i} className={`is-${o.kind}`}>
              {o.text}
            </li>
          ))}
        </ul>
      ) : null}
      {/* THE PROOF'S OWN HEADER — a section label at the bottom-left, directly above the fold it
          opens, so pressing it expands in place rather than a chip on the far right opening
          content on the far left. */}
      {hasProof ? (
        <button
          type="button"
          className={`md-claim__proofhead${proofOpen ? " is-on" : ""}`}
          title={proofOpen ? "Fold the proof away" : "The check, pressable — expand it"}
          onClick={() => setProofOpen((v) => !v)}
        >
          {proofOpen ? "▾" : "▸"} proof
        </button>
      ) : null}
      {/* THE FOLD HIDES, IT NEVER UNMOUNTS (his, in the c2 thread: a run's result vanished on
          collapse while its process kept going). The children stay mounted so a :::cmd keeps its
          exit, output and in-flight run across folds — collapse is a curtain, not a teardown. */}
      {hasProof ? (
        <div className="md-claim__proof" style={proofOpen ? undefined : { display: "none" }}>
          {children}
        </div>
      ) : null}
    </div>
  );
};

export default Claim;
