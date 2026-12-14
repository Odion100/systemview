<report id="Loop context grows up — standing context the worklist controls" as="planning" retain="30d"/>

# Loop context grows up — standing context the worklist controls

His ask (2026-12-12, voice): *"You're supposed to be able to control loop context… while the
worklist is in this setting, while you open a run like this, just like system context, I can have
context that always reads. If you're in a planning skill, it could always remind you: you're in
planning mode, you do this and that. I can go right there to the worklist settings and we can put
it. Then we could also respond to certain steps being took — skills that require certain steps on
the list that can change the loop context, or even inject, something that can be reacted to."*

## What stands today (RFC-084 slice 9 — built, live)

`loopContext.cjs`: a session carries a `<loop-context>` block on every turn **while it holds an
open run whose skill/job declares `loopContext:` in its front matter**. Cached and synchronous on
the send path; the run closing retires it. One type exists: `domain` (the automated browser's
page). `remindAtObjectives` is the step-adjacent half: a reminder fires when the active item
advances — a reminder, not context.

So the CONTROL SURFACE he's describing already exists (the run's source decides), and the gap is
three missing capabilities on top of it.

<decision label="Type `skill` — standing text declared by the procedure" id="d-loop-note" state="decided" chose="a skill/job's front matter declares its own standing text; it rides as <loop-context type='skill'> every turn its run is open" by="odion">
The planning-mode example verbatim. The procedure owns its standing reminder the way it already
owns its loopContext types, its nudge cadence and its reminders — one more front-matter field read
by the same runConfig.cjs reader, composed by the same current(). No new control surface: opening
the run arms it, closing retires it.

<question label="Where does the text live?" id="q-loop-note-home" state="answered" answer="the document body's '## Loop context' section — the section existing is the declaration, and the Worklist panel edits it in place">
(a) front matter `loopNote: <one line>` — cheap, but one line only; (b) a `## Loop context`
section in the skill body — room to say something real; (c) a pointer. Built as (b): a standing
reminder is a paragraph, and the panel's own rule (the edit surface is the document) already
fit it.
</question>

**BUILT 2026-12-12** — autobot b7cde0d (runConfig loopNoteOf + loopContext skillNotes, arms at
restart) · systemview ca908442 (the editor back in the Worklist tab's per-skill settings).
</decision>

<decision label="A run can carry ad-hoc standing context — set from the drawer" id="d-run-note" state="open">
*"I can go right there to the worklist settings and we can put it."* Not every run comes from a
skill; an assignment opened in passing should be able to carry a standing note too. Mechanism:
the run RECORD gets a `loopNote` field (worklist.cjs), `current()` reads it beside the skill's
declaration, and the drawer's worklist tab edits it on the run's row — you and the agent both
write there.
</decision>

<decision label="Steps carry context — standing while active, or injected on arrival" id="d-step-context" state="open">
*"Respond to certain steps being took… change the loop context or even inject."* Two distinct
verbs, both wanted:

- **standing** — while item N is the active one, its context rides (`<loop-context type=step>`);
  moving to item N+1 swaps it. The worklist item grows an optional `context` field.
- **inject** — reaching item N fires one injection, once (the `<run-objective>` reminder already
  proves the trigger works; this hands it content).

<question label="Who writes a step's context?" id="q-step-author" state="open">
A skill whose procedure has named steps can ship them (step patterns → context in the skill doc);
a human or agent can put one on any item when writing the list. Both, probably — the skill's are
defaults, the list's own win.
</question>
</decision>

<decision label="Both layers keep the name — it IS one concept" id="d-loop-naming" state="decided" chose="no rename: the def editor's section and the run's standing text are the permanent and temporary layers of the SAME loop context" by="odion">
His correction of my split: *"it's a different thing because it's the same thing — it's a loop
context."* The def editor's section 03 is the agent's permanent loop; the run's is temporary;
one name for one concept is correct, and renaming either would have manufactured a second
concept where there is a layer.
</decision>

## Order that lands it

1. Type `skill` (d-loop-note) — smallest, proves the second type, answers the planning-mode case.
2. Run-level `loopNote` + drawer editing (d-run-note).
3. Step context, standing then inject (d-step-context).
4. Naming cleanup rides whichever UI change touches the def editor first.

<approval ask="Is this the shape of loop context worth building in this order?">
The piece most worth rejecting is d-step-context's standing half — per-step swapping context could
churn the loop every few minutes on a busy list; if that's noise, inject-on-arrival alone may be
the whole need.
</approval>
