// EVERY REGISTERED BLOCK HAS AN INLINE RENDERING. This module is the seam that makes that true,
// and it is read by three callers that must not disagree: the document renderer (`Markdown.js`
// SvBlock), the chat's own inline parser (`chatInline.js`), and the tag grammar's idea of what may
// be written mid-sentence.
//
// WHAT IT REPLACES. Fifty-eight names were registered and FOUR of them had an inline form, so a
// `<commit sha="…"/>` or a `<test>…</test>` written inside a sentence reached the page as literal
// source text — measured 2026-12-18, the probe is in the run's brief. The old refusal was
// deliberate and its reasoning was sound at the time (a jam stays visible: raw `<commit/>` tells
// the author what went wrong, `:commit{…}` tells them nothing), but it answered the wrong
// question. A jam only has to stay visible while there is nothing better to draw. A chip that says
// WHICH block it is and WHAT it points at is both visible and readable, so the block no longer
// has to break to be honest about itself.
//
// Two facts live here and nowhere else:
//   · which names already draw their own chip, so the generic one must not displace them
//   · how an arbitrary block names itself in one short span of prose

// NAMES WHOSE OWN COMPONENT IS ALREADY A CHIP when handed `kind="inline"`. Everything else in the
// registry renders at block weight — a diff, a commit record, a claim row — and inside a paragraph
// that is the thing that breaks: a block element nested in a `<p>` is invalid markup before it is
// bad layout, which is the shape of "that's how a lot of them just break too".
//
// `report` is NOT here on purpose. The registry's `report` is the registration LEAF (what makes a
// document a report); the chat's `ReportLink` chip reaches it through its own REF_BLOCKS override.
// In a document `:report[…]` drew the leaf's lifecycle UI inside a sentence, which is the exact
// failure this file exists to end.
export const INLINE_OWN = new Set(["ns", "ui", "file", "help"]);

// NAMES WHOSE CHIP MUST STAY INERT — it draws, it never opens.
//
// These four are REGISTRATION LEAVES: `::gap{id=G-12}`, `::rfc{id=RFC-073}`, `::arc{id=ARC-004}`,
// `::report{id=… as=…}` sit at the TOP of a document and declare what that document IS. They are
// not pointers to one. Opened from a chip somewhere else there is no document under them, so the
// panel draws an identity for nothing — measured: `<gap id="G-80"/>` opened a lifecycle reading
// "G-80 · filed by ? · open ◦ rejected ◦ accepted ◦ resolved ◦ retired", none of it true of G-80,
// all of it looking authoritative. His words on seeing it: *"naming a… what?"*
//
// That is the surface testifying to something that is not there, which is the one thing a chip may
// never do — and it is the same reason the chip was inert in the first place. Opening earned its
// place for blocks that CARRY their subject (a commit has its sha, a cmd its command); it does not
// extend to blocks whose subject is the file they live in.
//
// To POINT at one of these documents, the pointer is the file: `<file src="gaps/G-80-….md">G-80</file>`.
export const NEVER_OPENS = new Set(["arc", "rfc", "gap", "report"]);

/** Can this chip open its block? Needs a component AND a name whose block means something alone. */
export const canOpen = (name) => !NEVER_OPENS.has(name);

// The attributes an arbitrary block identifies itself BY, most identifying first. A chip with no
// label falls back down this list — `<commit sha="93b970e0"/>` mid-sentence has no label to carry,
// and "commit 93b970e0" is the honest short form of it.
const IDENT_KEYS = [
  "src", "path", "file", "sha", "branch", "id", "name", "report", "test", "ref",
  "namespace", "topic", "to", "who", "options", "message", "text",
];

/**
 * The one short span a block says itself in, inline. The bracketed label if it has one, else the
 * most identifying attribute it carries, else nothing — a chip with no ident still renders, as the
 * name alone, because a block that drew nothing would be the blank this whole seam replaces.
 */
export const identOf = ({ label, attrs } = {}) => {
  const lbl = String(label || "").trim();
  if (lbl) return lbl;
  const bag = attrs || {};
  for (const k of IDENT_KEYS) {
    const v = bag[k];
    if (v != null && String(v).trim()) return String(v).trim();
  }
  return "";
};

// THE FORCED READING — his ask, and the half position cannot answer. `render="link"` draws the
// chip wherever it is written; `render="embed"` draws the block. Anything else (including nothing)
// leaves position to decide, which is still the right default: a deliverable goes on its own line
// and a pointer goes in a sentence, and most authors mean exactly that.
//
// Why a new key rather than `as=`: `as=` is already the report's KIND (`<report as="planning">`),
// and one attribute meaning two things is how a reader ends up guessing.
export const renderAs = (attrs) => {
  const v = String((attrs || {}).render || "").trim().toLowerCase();
  return v === "link" || v === "embed" ? v : null;
};

/**
 * Does this directive draw as a chip? True when it is inline and the block has no chip of its
 * own, or when `render="link"` says so from any position.
 */
export const asChip = ({ name, kind, attrs } = {}) => {
  const forced = renderAs(attrs);
  if (forced === "embed") return false;
  if (forced === "link") return !INLINE_OWN.has(name);
  return kind === "inline" && !INLINE_OWN.has(name);
};
