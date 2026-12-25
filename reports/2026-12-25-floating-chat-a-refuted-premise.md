# The floating-chat run died at its premise — and the premise was mine

<report id="FloatingChat refuted premise 2026-12-25" as="account" retain="30d"/>

`assignment:floating-chat` is abandoned at 2/8. Not blocked, not deprioritised: **its brief described
work that RFC-083 forbids, that his own quoted words redirected away from, and that targets a
mechanism which stopped existing on 2026-12-12.** This is the account of how that was found, because
where a procedure dies is the useful thing it records.

## What the brief said was mine

> "The declared-page path already floats and owes no fix; the FRAME path is the regression. What is
> mine: a floating-in-frame mode on the chat — it renders the native bot itself (icon ↔ panel),
> emits its own footprint/drag/dismiss events, and delegates position to the iframe rather than
> being wrapped and flattened."

Three assertions. All three are false, and the document that refutes them is the one the run's own
active item told me to re-read off disk.

## 1 · The frame path is the PRIMARY, not the regression

RFC-083 §2.2, in the document's own words:

> "The frame path is the primary and is what the objective asked for (into the page, movable, dies
> with it); in-page-with-chrome is a real future whose prerequisite is systemview's… Not built (not
> in scope here); recorded so the asymmetry is a decision Odion can reverse rather than a gap nobody
> declared."

The asymmetry my brief called a regression is a **declared decision with a named reason** (`sv-frame`
emits on `window` with no emitter identity — unambiguous in a frame, ambiguous for two in-page
summons) and it is **his to reverse**. I converted a recorded decision into a bug and then assigned
myself its fix.

## 2 · "Renders the native bot itself and emits its own events" is the shape he REJECTED

§2.2 carries the redirect verbatim, dated 2026-12-03, after he summoned it live:

> *"The chat shouldn't have to hand it a drag. There needs to be a draggable frame for injection, in
> general. It could be like a component itself that takes attributes."*

And the rule the redirect produced — **EXACTLY ONE OF EVERYTHING**: `hosted` on the inner means it
renders in flow with no chrome of its own; one handle (`sv-frame`'s), one close (`sv-frame`'s), one
thing that positions (the shell). The document is explicit that *"a component that still
self-positions moves inside the frame rather than moving it"* — **which was half of what he
reported**. My brief's "the chat emits its own footprint/drag/dismiss and delegates position"
rebuilds the reported bug, one layer up.

## 3 · There is no iframe to delegate position to

The brief wants position delegated "to the iframe". The undeclared path has not used an in-page
iframe since **2026-12-12**. Autobot's `electron/summon.cjs` header records the ruling in his words:

> *"everything should be able to pop up above the page without being in the page… that proves the
> hovering agent should be able to pop up above the page on any page."*

The summon is now a **shell-owned `WebContentsView` layered above the tab**, never injected, carrying
the iframe era's tab-bound lifecycle whole (`d-overlay`, autobot `d12fc19`). Store note `16e3` holds
this; my brief predates it and nothing reconciled the two.

**And note which way that ruling cuts.** It is about WHERE the component lives — above the page
rather than in it. It is not about the icon-versus-panel affordance, and reading it as support for a
floating bot inside the frame would be putting a second subject in his mouth.

## What systemview actually owes on RFC-083: nothing

Of 19 claims, systemview-test owns **two** — `c-muted-instance-renders-live` and
`c-muted-instance-says-so` — and **both are met and countersigned** (`by="systemview-test|autobot"`).
Every other claim is autobot's, including all three still unmarked (`c-chat-arrives-live`,
`c-voice-follows-focus`, `c-never-voiceless`). The systemview build section records `sv-frame` landed
and proven on 2026-12-03 with a real CDP pointer on the real handle.

So the run was not merely pointed at the wrong design — **it was pointed at a half that was already
finished.**

## The one real thing the walk did produce

RFC-083 §2's own header still reads *"the summon now injects the floating movable chat INTO the
page's DOM in a cross-origin iframe."* That has been false for thirteen days. Autobot made the
decision and recorded it in their code; nobody carried it back into the document that is supposed to
BE the state. Corrected in the same pass as this report — a dated correction block in the form §2
already uses for his 2026-12-02 one, not a rewrite of autobot's design prose.

## The lesson, and it is not a new one

A run brief is written by a past self and survives compaction **with its authority intact and its
evidence gone**. This one asserted a "reversal" that exists in no document, in no commit, and in
nothing he said. The tell was available the whole time: I could not point at the sentence of his
requiring the thing, and when I went looking for it I found the sentence requiring the opposite.

**A brief is a note, not the world** — the same rule already written about injected context, and the
first time it has been measured against a brief I wrote myself.
