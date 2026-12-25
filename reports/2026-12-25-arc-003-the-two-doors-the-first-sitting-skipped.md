# ARC-003: the two doors the first sitting skipped

<report id="ARC-003 the two skipped doors 2026-12-25" as="account" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:arc-development`, second firing on idle, no inputs
- **agenda** — not the objectives. The two doors §3.2 ranks FIRST that the previous sitting only eyeballed
- **new features** — none
- **fixes** — none. Nothing was broken; two doors were unopened
- **corrections** — my own query, twice: `registry({arc:"ARC-003"})` returned empty because the filter matches an exact objective address, not an arc prefix, and I nearly read that as "no documents serve this arc"
- **decisions** — the project-ontology hole is recorded ON the objective and left as a board card, not turned into a new objective, because writing one is `arc-authoring`
- **live** — documents only. No code touched, nothing to rebuild
- **checked** — all 9 RFCs serving ARC-003 re-read for approval verdicts; every run on disk queried for an arc attachment (9 of them, 1 not closed); the board file grepped for the arc and its objectives
</glance>

## The answer

**Nothing on ARC-003 became actionable, and this sitting was not about the objectives.** The previous one closed 11/11 twenty minutes earlier having driven the arc to §3.6's middle answer. The honest risk of a re-fire is restating that from memory, so this run did the opposite: re-checked whether a press had landed, then opened the two doors the first sitting skipped.

**Nothing had landed.** All nine RFCs serving an ARC-003 objective are approved on both presses except RFC-099, whose two approval blocks still carry no verdict. Tree clean, nothing arrived from outside.

Both doors returned something worth having, which is the finding: **they were skipped, and they rank first on cost by construction.**

<commit sha="705c8b3c"/>

## Door 1 — dead runs carrying an arc attachment

Never actually queried before; the previous sitting read the run list by eye. Asked properly, nine runs across the machine carry a `{kind: "arc"}` attachment and **one is not closed**: `assignment:the-infrastructure-walk`, 13/14, abandoned, serving `ARC-001-O-website`.

That pointed at an arc the member query never returned, which looked for a moment like either a broken filter or two past runs working out of bounds. **Neither.** ARC-001 lives in BUApp, its members line reads `BUApp|buAPI|BUStudio`, and no objective is owned by systemview-test — so the member answer was right. The run is also properly closed the declared second way: an account attached (`Two walks stop on a height`), a card filed, and a status naming what is left — `#record` is 2067px where every other section is one screen, which is his call.

**Not actionable, and correctly so.** Leaving it is not a bounds breach; picking it up would be one.

## Door 2 — board cards naming this arc

The board is a file, not a hub call, and a card carries no arc field — so this door is a grep of `.systemview/boards/board.md`, not a tool filter. One card names the arc head-on and it is the arc's own subject turned back on itself:

> *"The product this whole arc is built in has no ontology of its own."*

`project:systemview-test` compares **zero** concept bodies. `system` carries 20, `project:systemlynx` 26 — written by its owner as this arc's proving ground — `agent:systemview-test` 9, `project:autobot` 1. So SystemView, the one codebase this arc was built inside, is the only subject in the system with a registered ontology nowhere.

**It is recorded on `O-seed-system` rather than against it.** That objective's requirements ask for the system scope and at least one agent scope; both shipped. A project scope was never among them, which makes this a hole in the **arc** — a missing objective — and writing one is `arc-authoring`, not this job's.

It is on the objective at all because of his ruling to BUApp, which the store had and I did not: *"Fuck a board… you don't seem to be thinking in the arc way."* Work found inside an arc goes to the arc.

## What I could not do or verify

- **I did not design the project ontology, and deliberately did not.** The card already names the seeding source (`agents/`, 12 files, already chunked). Turning that into an objective is a different procedure with its own approval.
- **I did not read ARC-001 through the registry's own path.** The registry gives a project-relative path and BUApp is checked out at `~/BUApp`, not under `~/Systemly`, so I found it with `find`. The row was right; my assumption about where projects live was not.
- **`owner` on the run files reads as the run id**, not an agent slot, so door 1 cannot tell me *which* agent owned a historical run. I treated every one as mine, which is the standing rule here anyway, but it means "was this out of bounds" had to be answered from the arc's members line rather than from the run.
- **No suite was run.** Nothing this sitting changed is code, and the numbers in the glance are counts from reads, not tests.
- **Door 2 is a grep, so it finds cards that NAME the arc in prose.** A card about this arc that never spells its id would not have been found, and nothing in the board format would reveal that.
