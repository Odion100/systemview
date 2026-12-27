import { unfenced } from "./unfenced";
import { directiveLabelAndBag, directiveBag } from "./attrBag";
// THE KIND VOCABULARY IS NOT THIS FILE'S — it is shared with the HOST, which derives the registry
// row for the same document with no window open. It used to be mirrored here by hand, and the two
// drifted: this bar read `4/7 met` while the row honestly said `2`. One definition now, in a module
// that belongs to neither side.
import { normalizeKind as sharedNormalizeKind, kindOf, proofRe, CONTRACT_RE, KIND_NAMES } from "systemview-plugin/claimKinds";

// CLAIMS — a statement somebody can check, written so the checking can be written back.
//
// An RFC used to end in a numbered list of claims and a STATUS line somebody typed: "built, 11/12
// met". The list could be read and never marked, and the status was an assertion with nothing
// under it — the same lie the missing status sections told, with more confidence. So a claim is a
// BLOCK: `::claim[do this → this should happen]{id=c9}`, and a press writes the mark INTO the line:
//
//   ::claim[…]{id=c9 state=met by=you at=1792… note="ran the heredoc with no window; both got it"}
//
// THE ONE HARD RULE: NO MARK WITHOUT A STATEMENT. The mark cannot be derived — it is somebody's
// word — and the only thing that keeps a word honest is what it carries: `met` says what was done
// and seen, `unmet` says what happened instead. A press with an empty note is refused. What IS
// derived is the count: `::claims` recounts the blocks every render, so the number at the top of a
// document is never typed by anyone.
//
// A PLAIN MODULE, like `objectives.js`: no React, no renderer, a line scan — so it answers for a
// document being typed into and can be tested without mounting anything.

// A fenced example is a quotation, not a claim — `unfenced`, imported at the top.

// `::claim[the statement]{attrs}` — a leaf with a label — OR its container form (RFC-075): a claim
// that carries a proof is `:::claim[statement]{attrs}` with the proof as its body, and the fence
// grows with nesting (a claim holding a `:::cmd` is `::::claim`). Two or more colons, one claim;
// the mark lives on the opening line either way. The label may hold anything but a newline; the
// attributes are optional until the first mark writes them.
// THE OPENER IS READ WITH THE QUOTE-AWARE WALKER, NEVER A CHARACTER CLASS — see
// `directiveLabelAndBag`. A `[^}]*` bag cannot cross a `}`, so a claim whose note quoted one went
// invisible to this parser and the window drew `no spec` over a fold that held its `::test`.
//
// AND A CLAIM NEED NOT HAVE A LABEL AT ALL — the tag spelling has no bracket syntax, so
// `<claim id=…>` puts its sentence in the BODY's first paragraph and converts to `::::claim{…}`
// with nothing between the name and the bag. `directiveLabelAndBag` requires the `[`, so every
// one of those returned null and this scanner saw NO CLAIMS AT ALL.
//
// HIS REPORT, 2026-12-27, on RFC-101 reading "no claims in this document yet" over seven of them.
// Measured across the 19 RFCs in this repo carrying claim tags: **three documents read zero** —
// RFC-087 (11 claims), RFC-100 (21) and RFC-101 (7) — 39 claims invisible to the bar while the
// host's registry row derived all of them correctly from the same bytes. The split is total and
// it is the label: the documents that parsed had a label on every opener (RFC-075 29/29,
// RFC-099 27/27), the documents that read zero had one on none.
//
// THE RENDERER WAS ALREADY FIXED FOR THIS AND THE SCANNER WAS NOT — `directives.js` lifts a
// container claim's first paragraph onto `dlabel` (2026-12-26, his report on RFC-100's claims
// drawing "NO STATEMENT"). So the picture on screen was right and the count above it was zero:
// the same defect, fixed in one half. The lift below is deliberately the SAME rule as that one —
// claim only, first child only, and only a true paragraph — because a scanner that reads the
// document more cleverly than the renderer makes the bar disagree with the picture, which is the
// failure `jammed` exists to avoid repeating.
const BARE_CLAIM = /^\s*:{2,}claim\s*$/;
const claimOpener = (line) => {
  const labelled = directiveLabelAndBag(line, "claim");
  if (labelled) return labelled;
  // `::::claim{…}` — a bag and no label. The walker that reads the bag is the same quote-aware
  // one, so a note quoting a `}` is no more dangerous here than above.
  const bagged = directiveBag(line, "claim");
  if (bagged) return { fence: bagged.fence, statement: "", attrs: bagged.attrs };
  // `::::claim` with neither — a claim nobody has marked yet. It carries no id and no state, and
  // it is still a claim: counting it is what makes `unchecked` honest.
  const bare = BARE_CLAIM.exec(line);
  return bare ? { fence: (/^\s*(:+)/.exec(line) || ["", ""])[1], statement: "", attrs: "" } : null;
};

// THE STATEMENT A BODIED CLAIM CARRIES IN ITS FIRST PARAGRAPH, lifted exactly as `directives.js`
// lifts it for the renderer: the first thing in the body, only when it is a true paragraph. A
// claim whose body opens with a proof block still reads as having no statement — loudly, because
// it has none — and that is the renderer's behaviour too, not a shortfall of this scan.
const liftedStatement = (body) => {
  let i = 0;
  while (i < body.length && !body[i].trim()) i += 1;
  if (i >= body.length) return "";
  if (/^\s*:{2,}\s*[a-zA-Z]/.test(body[i])) return ""; // a block, not a sentence
  const para = [];
  for (let j = i; j < body.length && body[j].trim(); j += 1) {
    if (/^\s*:{2,}\s*[a-zA-Z]/.test(body[j])) break;
    para.push(body[j].trim());
  }
  return para.join(" ").trim();
};

export const STATES = ["met", "unmet"];

// TOKENIZED, NEVER REGEXED THROUGH — the same rule both attribute WRITERS learned the hard way
// (measured 2026-10-25: a naive `(^|\s)key=` scan matches inside a QUOTED VALUE, so a note saying
// `"state= stays"` reads as the state). The bag is split into real pairs, quotes respected.
const attrOf = (attrs, key) => {
  const re = /([A-Za-z_][\w-]*)=("[^"]*"|'[^']*'|[^\s}]*)/g;
  let m;
  while ((m = re.exec(attrs || ""))) {
    if (m[1] === key) return m[2].replace(/^["']|["']$/g, "");
  }
  return "";
};

export const normalizeState = (raw) => {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "met") return "met";
  if (s === "unmet" || s === "not-met" || s === "notmet") return "unmet";
  return "";
};

// WHAT KIND OF ASSERTION THIS IS — the three kinds, their proof and their reasoning all live in
// `systemview-plugin/claimKinds`, because the host answers the same question about the same
// document and two copies of this rule have already disagreed about it once.
//
// Re-exported, not re-implemented: callers in this folder keep importing it from here, and there is
// still exactly one place the rule is written.
export const normalizeKind = sharedNormalizeKind;
export { KIND_NAMES };

// THE SPEC BLOCKS, AND ONLY THEY — `CONTRACT_RE` is the shared module's, and it is the `test`/`run`
// pair with `cmd` deliberately out. The line is WHO RE-RUNS IT: a test or run is a defence the
// change loop re-runs with nobody remembering to; a cmd is the behavioural tier's own proof —
// pressed by a person, true while somebody runs it, defending nothing once the conversation ends.
// Every kind's proof satisfies its own tier; only this pair is a DEFENCE.
//
// So this says "carries a DEFENDED spec", never "is proved": whether a claim is proved depends on
// what its KIND owes, which is `proofRe` below and lives with the kinds.
const SPEC_BLOCK = CONTRACT_RE;

/**
 * Every `::claim` in a document, in the order written — which IS its number — with the line it sits
 * on so a press knows where to write back.
 */
export function parseClaims(source) {
  const lines = unfenced(source).split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = claimOpener(lines[i]);
    if (!m) continue;
    const attrs = m.attrs || "";
    const by = attrOf(attrs, "by");
    const reviewers = attrOf(attrs, "reviewers");
    // WHO OWES THIS CLAIM THE WORK — and it is a different question from who co-signs it. The owner
    // builds the thing, writes the proof into the fold, and makes the mark; a REVIEWER is a second
    // mind on a mark that will be doubted. An owner who also authored the claim still earns a
    // reviewer; an owner in another repo is already the independent party, by construction.
    //
    // SILENCE MEANS THE DOCUMENT'S OWN PROJECT, which is why there is no third `unowned` state to
    // count anywhere. A claim written in an RFC with nothing said is the authoring repo's own, and
    // that is nearly always true — naming an owner is how a claim crosses a repo boundary, not a
    // field every claim has to carry.
    const owner = attrOf(attrs, "owner");
    const names = (raw) => String(raw || "").split(/[|,]/).map((x) => x.trim()).filter(Boolean);
    const state = normalizeState(attrOf(attrs, "state"));
    // THE BODY'S EXTENT, for a container claim. The fence length is on the opening line, and
    // normalizeFences guarantees an outer fence is LONGER than every inner one — so a line of
    // exactly these colons and nothing else is unambiguously this claim's close, with no nesting
    // ambiguity to resolve. A leaf (`::claim`) has no body and carries no spec by construction.
    const fence = ((/^\s*(:+)/.exec(lines[i]) || ["", ""])[1] || "").length;
    let hasSpec = false;
    // The body lines, kept because whether they PROVE anything depends on the kind, and the kind is
    // read off the attributes below. Collecting first and judging after is what lets one rule in one
    // module answer for three kinds.
    const body = [];
    // JAMMED — this claim's body was closed early by a container opened at its OWN fence depth.
    //
    // The rule of container directives is that an outer fence must be LONGER than every fence
    // inside it, and `normalizeFences` keeps that true on every write. A document hand-written in
    // a text editor never goes through that path, so a `:::claim` holding a `:::cmd` is genuinely
    // ambiguous — and remark-directive resolves it by ending the CLAIM at the cmd's closing fence.
    // Anything after it, the `::test` that was meant to be the proof included, falls outside the
    // fold. `specd: 0, owed: 1` where the identical correctly-nested document reads `1, 0`.
    //
    // THE FAULT IS REPORTED, NOT REPAIRED, and that is the whole decision here. Re-reading the
    // document more cleverly than the renderer does would make this bar disagree with the picture
    // on screen — the renderer ends the claim at that fence and draws the test chip OUTSIDE the
    // box, so a count that claimed the spec was in the fold would be the window contradicting
    // itself. The platform's own normalizer says the same thing in as many words: "two parses that
    // differ in a pre-pass are two parses." So the author is told, the reader is shown, and the
    // repair is one character in the document — where every parser and the renderer all agree.
    let jammed = false;
    if (fence >= 3) {
      const close = new RegExp(`^\\s*:{${fence}}\\s*$`);
      const sameDepthOpen = new RegExp(`^\\s*:{${fence}}\\s*[a-zA-Z]`);
      for (let j = i + 1; j < lines.length; j += 1) {
        if (close.test(lines[j])) break;
        // An opening fence of exactly this width WILL steal this claim's close: its own closing
        // line is indistinguishable from the claim's. Seen before the break, so a claim that is
        // correctly nested never reaches this.
        if (sameDepthOpen.test(lines[j])) jammed = true;
        if (SPEC_BLOCK.test(lines[j])) hasSpec = true;
        body.push(lines[j]);
      }
    }
    const kind = normalizeKind(attrOf(attrs, "kind"));
    // PROVED, by the claim's own declaration — and each of the three kinds owes something different:
    // a CONTRACTUAL claim owes a test or run the system itself re-runs, a PROGRAMMATIC one owes at
    // least a command somebody presses, an EXPERIENTIAL one owes anything shown. The rule is the
    // shared module's, so the registry row cannot disagree with this bar about the same document.
    //
    // A leaf claim has no body, so it can never be proved — there is nowhere in it for evidence to
    // live, which is the point.
    const accepts = proofRe(kind);
    const proved = body.some((l, idx) => accepts.test(l) && paysFrom(body, idx));
    out.push({
      n: out.length + 1,
      line: i + 1,
      // The bracketed label when there is one; otherwise the body's first paragraph, lifted the
      // same way the renderer lifts it — so the row and the card never disagree about the sentence.
      statement: m.statement.trim() || liftedStatement(body),
      id: attrOf(attrs, "id"),
      state,
      kind,
      // CARRIES A SPEC — the living-spec half is present in the fold. Not "proved": see SPEC_BLOCK.
      hasSpec,
      // PROVED — the proof its kind owes is embedded. MARKED IS NOT MET: `met` below requires this,
      // because the window once said 4/7 met over a row that honestly said 2.
      proved,
      // OWED is the honest gap: a CONTRACTUAL claim someone marked met with no defended spec behind
      // it. It reads met today and is defended by nobody once the conversation ends. Only this kind
      // can be owed — a behavioural claim never promised the change loop would defend it, and an
      // experiential one never promised a spec at all, so holding either to one would be a demand
      // nobody made.
      owed: kindOf(kind).defended && !!state && !hasSpec,
      // JAMMED is a fact about the DOCUMENT, not about the claim's work: its fold closes early, so
      // every count taken off this claim is answering about a shorter body than the author wrote.
      // It travels beside `owed` rather than replacing it, because both are true and they ask for
      // different things — `owed` wants a proof, `jammed` wants one character of fence.
      jammed,
      by,
      // THE STASHED SIGNERS, carried because the `::claims` roll-up presses the same claim from a
      // row rather than from the card, and `pressClaim` needs them to put a flipped state's
      // signatures back. The card reads them straight off its own attrs; a row has only this.
      metBy: attrOf(attrs, "metBy"),
      unmetBy: attrOf(attrs, "unmetBy"),
      at: Number(attrOf(attrs, "at")) || 0,
      note: attrOf(attrs, "note"),
      reviewers,
      owner,
      // REVIEWED is the second axis (RFC-075 round two, his: "green is all met, but I didn't check
      // off everything"): marked is the builder's word; reviewed means the human signed AND every
      // declared reviewer did. A mark alone must never read as done.
      reviewed: !!state && names(by).includes("you") && names(reviewers).every((r) => names(by).includes(r)),
    });
  }
  return out;
}

/**
 * DOES THE PROOF DIRECTIVE ON THIS LINE ACTUALLY CARRY ANYTHING?
 *
 * `proofRe` answers "is there a proof-shaped directive here" — a question about the NAME. That is
 * the right question for the registry's index and the wrong one for a verdict: an EMPTY block
 * satisfies it, so `:::run` with nothing inside proved a claim. Found by autobot 2026-12-25 in
 * their own `claimProved` (`blocks.cjs:368`), where it was in three places rather than one, and
 * mirrored here because the hole is identical and this bar must never disagree with that row.
 *
 * IT IS THE RULE THAT IS SHARED, NOT THE IMPLEMENTATION — their host holds parsed blocks and this
 * reads raw lines, which is exactly why `claimKinds` carries DATA and not predicates. In words:
 *
 *   **a LEAF pays from a non-empty label or a non-empty attribute; a CONTAINER pays from a
 *   non-empty body; METADATA IS NOT CONTENT.**
 *
 * THE OBVIOUS FIX WOULD HAVE BEEN CATASTROPHIC, and this is autobot's measurement, not a guess: a
 * blanket "the body must be non-empty" marks EVERY LEAF PROOF IN THE SYSTEM unproved, because a
 * leaf has no body by construction — it carries its content in a bracket label (`::cmd[...]`), an
 * attribute bag (`::test{ns=...}`), or a tag's label (`<file>path</file>`). So the rule has to
 * split by form before it asks about emptiness, and the leaf cases are the ones a careless version
 * ships broken.
 *
 * And `project=` on a run is metadata: naming a project does not make an empty run into evidence.
 */
export function paysFrom(lines, idx) {
  const line = String(lines[idx] || "");

  // A CONTAINER — three or more colons opening a fence. It pays from its BODY, so look ahead to
  // the closing fence of the same width and require one line with something on it. `project=` and
  // friends ride the opener and are deliberately not consulted: metadata is not content.
  const open = /^\s*(:{3,})([a-zA-Z][\w-]*)/.exec(line);
  if (open) {
    const close = new RegExp(`^\\s*:{${open[1].length}}\\s*$`);
    for (let j = idx + 1; j < lines.length; j += 1) {
      if (close.test(lines[j])) return false; // reached the closer having seen nothing
      if (String(lines[j]).trim()) return true;
    }
    // NO CLOSER INSIDE THE CLAIM'S FOLD. The body ran out first, which means the claim is jammed
    // or the author forgot the fence — either way the content that is here counts, because
    // everything after the opener up to the end of the fold is inside it.
    return lines.slice(idx + 1).some((l) => String(l).trim());
  }

  // A TAG — `<run …>label</run>` or an opener whose label runs on. Pays from a non-empty label or
  // a non-empty attribute; `<run></run>` and a bare `<run/>` pay nothing.
  const tag = /<([a-zA-Z][\w-]*)([^>]*)>([\s\S]*?)(?:<\/\1>|$)/.exec(line);
  if (tag && /^\s*</.test(line.trim()) ) {
    if (String(tag[3] || "").trim()) return true;
    // An attribute with a value is content for a leaf — `<image src="shot.png"/>` IS the evidence.
    return /=\s*["'][^"']+["']/.test(tag[2] || "");
  }

  // A LEAF BLOCK (exactly two colons) or an INLINE CHIP (one colon + bracket). Both carry their
  // content on the line: a bracket label, an attribute bag, or trailing text after the name.
  const leaf = /^\s*(:{1,2})([a-zA-Z][\w-]*)([\s\S]*)$/.exec(line.trim()) || /:([a-zA-Z][\w-]*)\[([\s\S]*)$/.exec(line);
  if (leaf) {
    const rest = String(leaf[3] !== undefined ? leaf[3] : leaf[2] || "");
    const bracket = /\[([\s\S]*?)\]/.exec(rest);
    if (bracket) return !!bracket[1].trim();
    const bag = /\{([\s\S]*?)\}/.exec(rest);
    if (bag) return !!bag[1].trim();
    return !!rest.trim();
  }

  // Something matched `proofRe` in a shape this does not recognise. Pay it rather than refuse it:
  // an unrecognised form reading UNPROVED would silently unmark real work, which is a worse
  // failure than the hole being closed. A shape that turns up here is a finding, not a verdict.
  return true;
}

/** The count a `::claims` block draws. Derived every time; stored nowhere. */
export function claimsOf(source) {
  const all = parseClaims(source);
  // MET IS MARKED **AND** PROVED — the same conjunction the registry row derives (`metClaims` in
  // autobot's blocks.cjs), so this bar can never again disagree with the row about the one number
  // both exist to report. An agent's mark with `by=` and no `note=` never counted as a mark
  // (RFC-075), so it is unchecked here too, not merely unproved.
  const names = (raw) => String(raw || "").split(/[|,]/).map((x) => x.trim()).filter(Boolean);
  const marked = all.filter(
    (c) => c.state === "met" && (names(c.by).includes("you") || !c.by || !!String(c.note || "").trim()),
  );
  const met = marked.filter((c) => c.proved).length;
  const unmet = all.filter((c) => c.state === "unmet").length;
  // THE GAP BETWEEN SAID AND SHOWN — how many marks are resting on nothing. This is the number
  // nobody could see: 24 of 41 marked met, 21 carrying nothing, while a green suite ran the whole
  // time. The evidence existed; it was never embedded, so every reader took one agent's word.
  const unproved = marked.length - met;
  const reviewed = all.filter((c) => c.reviewed).length;
  // THE THIRD AXIS. Marked is the builder's word; reviewed means it was signed; SPEC'D means a
  // defence stands that the change loop will run without anybody remembering to. A document whose
  // contractual claims carry no specs is a document of commitments nothing defends — which is what
  // `settled` has to mean something against.
  //
  // COUNTED PER KIND, EXPLICITLY, NEVER BY SUBTRACTION. Deriving one kind as "all the others"
  // (`all.length - behavioral.length`) is only correct while there are exactly two, and it fails
  // silently: the arithmetic absorbs every kind it has not heard of into the last one. Counts
  // driven off the kind list cannot miss a kind that is added to the list.
  const byKind = Object.fromEntries(KIND_NAMES.map((k) => [k, all.filter((c) => c.kind === k).length]));
  const contractual = all.filter((c) => c.kind === "contractual");
  return {
    total: all.length,
    met,
    unmet,
    unproved,
    unchecked: all.length - met - unproved - unmet,
    reviewed,
    byKind,
    // Named per kind as well, because callers read `.contractual` the way they read `.met`. This
    // spread is the ONLY source of the per-kind counts: a hand-written `behavioral:` line beside it
    // would shadow the real one, which is exactly what a compatibility alias did for one commit.
    ...byKind,
    // SPEC'D is asked of the contractual claims alone — they are the only ones that promised a
    // defence the change loop runs. Counting it over every claim would read as a shortfall against
    // a promise the other two kinds never made.
    specd: contractual.filter((c) => c.hasSpec).length,
    owed: all.filter((c) => c.owed).length,
    // JAMMED — claims whose fold closes early on a fence at their own depth. Counted at the
    // document level because it changes how every OTHER number on this line should be read: a
    // jammed claim's body is shorter than the author wrote, so its `specd` and `owed` are answers
    // about a truncated fold. A bar reporting `owed: 1` with no mention of this sends its reader
    // to write a proof that is already in the file, one character outside the fence.
    jammed: all.filter((c) => c.jammed).length,
    claims: all,
  };
}

/** This claim, by the line it opens on — null when the line holds no claim. */
export function claimAt(source, line) {
  return parseClaims(source).find((x) => x.line === Number(line)) || null;
}

/** This claim's number, by its line. 0 when the line holds no claim. */
export function ordinalOf(source, line) {
  const c = parseClaims(source).find((x) => x.line === Number(line));
  return c ? c.n : 0;
}

// RFC-075 — THE RETROFIT: a leaf claim grows its container form so a proof can be written into it.
// Nobody retypes a statement to give it a proof — the leaf line is rewritten in place (`::` → `:::`)
// and the closing fence lands under an empty body line. Only a LEAF grows: a line that is already a
// container, or holds no claim, answers null — a no-op is not a change. The save path's fence
// normalizer re-widens outer containers if this claim sits inside one.
export function growProof(source, line) {
  const lines = String(source == null ? "" : source).split("\n");
  const i = Number(line) - 1;
  if (i < 0 || i >= lines.length) return null;
  const m = /^(\s*)(:{2,})claim\[/.exec(lines[i]);
  if (!m || m[2].length !== 2) return null; // not a claim, or already a container
  lines[i] = lines[i].replace("::claim[", ":::claim[");
  lines.splice(i + 1, 0, "", ":::");
  return lines.join("\n");
}

const claims = { parseClaims, claimsOf, ordinalOf, growProof, normalizeState, STATES };
export default claims;
