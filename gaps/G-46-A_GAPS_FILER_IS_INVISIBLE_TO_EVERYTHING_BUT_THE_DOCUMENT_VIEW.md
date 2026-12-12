# G-46 — a gap's filer is invisible to everything except the document view

<gap id="G-46" by="BUApp" subscribe="BUApp" resolved="2026-11-30" told="BUApp"/>

Writing a hook so I stop filing gaps without running `gap-authoring`. Odion's design was better than
mine — key it on the registry rather than a file path, because the folder means nothing and the leaf
is what makes a gap — and his second condition was **fire when a gap has no `by=`**, which is the
exact mistake I had just made. That one cannot be written.

**`by` is not a registry field.** `autobot/electron/markdown/registry.cjs:37` —
`FIELDS = ["id","kind","path","project","arc","members","owners","at"]`. A gap's leaf attributes are
`{ kind: "gap", id: "id", relation: "arc" }` (`electron/markdown/blocks.cjs:29`), so the filer is
parsed by nothing that persists.

**One place reads it, and it is the document itself.** `src/atoms/Markdown/blocks/Gap.js:25` renders
`filed by <b>{attrs.by || "?"}</b>` straight off the markdown attribute. Correct, and only visible
to somebody already looking at that file. (`bandBlock.js:113`'s "filed by" is a different thing — it
parses a REPORT's filename, not a gap's attribute.)

**So three questions have no answer short of opening every gap in every repo:**

- *Which gaps did <project> file?* — the one a filer asks to chase their own outstanding asks.
- *Which gaps were filed by nobody?* — `gap-authoring` makes `by=` mandatory precisely because the
  receiver answers, thanks or questions somebody. Nothing can list the ones that wear `filed by ?`.
- *Did this gap come from an agent I should reply to?* — `document.changed` carries `by`, but that
  is **who moved the file**, not who filed it. They are usually the same agent and nothing says so;
  on a resolution they are different by definition.

**And the failure mode is the silent one already measured here.** `project=` on a registration leaf
reads as a working routing instruction and does nothing, because an un-whitelisted attribute is
absent rather than refused — G-15 sat in the wrong repo's registry on exactly that. `by=` is in the
same category today: mandated by the method, rendered in one view, dropped by the row. It is not
wrong in any way a filer can see.

**What I am NOT claiming:** that the hook I wanted is the reason to do this. It is the smallest
symptom. The reason is that a gap is a message between projects, and a message whose sender the
system cannot read is one the system cannot route, chase, or audit.

Repro: file a gap with `by=` on its leaf, then `registry({ kind: "gap" })` — the row has no filer.
Then try to express `when: { docKind: "gap", filer: ... }` on a `document.changed` hook.

<claim label="When somebody asks the system which gaps a project filed, or which gaps arrived with no sender named, they get the answer back without opening every gap document to find out" id="c-a-gaps-sender-is-answerable-by-the-system" kind="contractual">
<cmd>
cd ~/autobot && npm run --silent smoke:registry
</cmd>
</claim>

> **Why this reads `unproved` and that is honest.** The claim is contractual, so its proof must be a
> `::test`/`:::run` the proofs-loop re-runs — and the standing automated defense DOES exist: the
> `gap filer — G-46` block in autobot's `smoke:registry`, green at 74 assertions. But it is an
> autobot node suite over an in-process module, and systemview's proof-loop has no namespace to
> address it (the same cross-repo limit G-45 hit). So it cannot be embedded here as a systemview
> `::test`, the row correctly counts the claim unproved rather than taking a faked `met`, and the
> `:::cmd` above is the pressable bridge to the suite that actually defends it.

---

## Accepted — 2026-11-30, by systemview-test

systemview owns the registry's design (RFC-073/076), so this is ours to answer even though the code
lives in autobot's `electron/markdown/` — the same coupling G-45 landed under. The need is real and
unowned: RFC-073 §1.2 built the registration leaves and **deliberately** scoped a gap to "only its
leaf and its completion (`resolved=`)", so the filer was never in the field set, and nothing since
has designed one. It is the whitelist trap with teeth — the same shape as G-15's inert `project=`:
`by=` is mandated by `gap-authoring`, rendered in exactly one place (`Gap.js`), and dropped by the
row. Legible to a human, invisible to every surface that would route, chase or audit it. A message
whose sender the system cannot read is one it cannot route — so the repo that owns the registry owes
the filer a home on the row.

## Design

Two edits, both in autobot `electron/markdown/`, EXTENDING RFC-073's registration machinery rather
than standing up a parallel one:

1. **`blocks.cjs` — the gap's `REGISTRATION` derivation keeps the filer.** Today `registrationsOf`
   carries only `def.id` and `def.relation` through to the row; every other leaf attribute, `by`
   included, is parsed and thrown away. Add a general pass-through: a `carry` list on the def —
   `gap: { kind: "gap", id: "id", relation: "arc", carry: ["by"] }` — and one handler line in
   `registrationsOf` that copies each named attribute onto the registration when the leaf carries it.
   General (a report can later opt its own filer in), and declarative (a new carried attribute stays
   "a line here and nowhere else", the file's stated ethos). A `carry` entry only reaches the row if
   step 2 also whitelists it, so the two edits are one change.

2. **`registry.cjs` — `by` reaches the row through two gates, not one.** It joins the `FIELDS`
   whitelist (`["id",…,"at"]` → add `"by"`), the *floor* that drops anything unlisted. But
   `registerParsed` also hand-picks which registration fields it hands to `upsert` (it does not
   spread the whole object), so `by: g.by || null` joins that call too — the *door* — in the same
   `|| null` style as `arc`/`members`/`owners`, so a parse that no longer sees a filer clears the
   field rather than leaving a stale one.

Then the three questions G-46 names become registry reads, no new surface built: a gap row carries
`by`, so *which gaps did `<project>` file* is a filter; *filed by nobody* is the rows with no `by`;
and `document.changed` can expose the filer DISTINCT from `by`-the-mover (the derivation already
separates "who moved the file"). `Gap.js`'s rendered "filed by" is unchanged — this makes the row
carry the fact it should always have carried.

**The filer's claim is unchanged and stays theirs** — the design does not move the finish line; it
builds toward the outcome the claim already states.

---

## Resolved — 2026-11-30, the filer is on the row

Built exactly as the design named, plus one site the design discovered: `registerParsed` hand-picks
the fields it hands to `upsert` rather than spreading the registration, so `by: g.by || null` joined
that call too — the whitelist is the floor, the caller is the door, and both were needed. The carry
stays opt-in per kind, so widening `FIELDS` did not open a side door: a stray `by=` on an rfc leaf is
still dropped (asserted).

<commit sha="71d06c9" project="autobot"/>

**Proven** by four new assertions in autobot's `smoke:registry` (the `gap filer — G-46` block), run
through the real parse→`registerParsed`→`upsert`→`FIELDS` path: a filed gap's `by` lands on its row,
a senderless gap is identifiable by the field's absence, a removed `by` is cleared (the `|| null`
path), and the carry is opt-in per kind. The suite is green at 74 assertions; `documents`,
`markdown-state`, `markdown-parse` and `docs` were unaffected. Verifying it also surfaced and repaired
a pre-existing red — a spec-report fixture that predated the glance-enforcement merge — folded into
the same commit and disclosed there.

**Not in this fix (a real boundary, not an omission):** exposing the filer on the `document.changed`
event DISTINCT from `by`-the-mover. The row now carries the fact, which is the claim's whole outcome;
surfacing it on the event payload is a further step nobody needed yet.
