# RFC-089 — the thin seed: the system scope from the handbooks, and the first agent ontology

<rfc id="RFC-089" arc="ARC-003-O-seed-system"/>

<claims/>

**Terms**

- **`seed`** — the first authored concepts a scope carries, thin on purpose: a name, a usable body, provenance
- **`thickened by use`** — attributes and edges arrive when writes collide with a concept, never by up-front design
- **`anchored`** — behavioural material filed as an observation on a concept, arriving when the concept is touched

## The objective

From `ARC-003-O-seed-system`: the system scope seeded THIN from the how-we-work handbooks, and the
agent layer seeded with it — authored documents first, usable the day they are written, loading into
the concept store without rework when it lands. Day one of the write gate needs concepts to
reference or every write wants a new one.

## The problem, as what it costs now

The gate without a seed is a gate that teaches coining: the first hundred writes each meet an empty
concept set, every echo comes back silent, and the store's convergence property never gets its first
collision. And the fifteen how-we-work chapters are already concept-shaped — run, claim, gap, arc,
report, press, lane, corpus — each defined in prose that answers `context()` but cannot be referenced
by address, which is exactly the one-hop the grammar exists to add.

## Design

**1 · The system seed — `docs/ontology/system.md`**, registered, one `<ontology scope="system">`.
Sourced from the how-we-work corpus: each chapter whose subject is a THING becomes a concept — a
name, a short body a stranger can use, `docs=` at the chapter (full dialable address), a **Why:**
where the chapter carries real intent, relations only where the chapters already state them (a run
is opened by a skill; a claim lives in an RFC). The bar per concept: something files against it,
points at it, or is delivered through it — or it is not seeded. No attribute design up front;
attributes arrive by collision. Expected size: on the order of the chapter count, not the heading
count — thin is the requirement, not a budget shortfall.
And the seed is the SOLE AUTHORITY on what `system` holds: the scope is a statement about SUBJECT —
the harness and the practice — so nothing inherits upward however widely imported; a framework's
concepts stay at their project and consumers reference them sideways, scope-qualified (RFC-085
`d-sibling-hop`; RFC-096 §1's retraction is the measured counter-case).

<claim id="c-the-seed-exists-thin" owner="systemview-test">When an agent asks the system scope what a run, a claim, a gap or an arc IS, a seeded concept answers — a usable body with a dialable docs= at its chapter — and the set stays on the order of the chapter count, each member referenced by something or not seeded</claim>

<claim id="c-every-seed-address-dials" owner="systemview-test">When anyone hands a seeded concept's docs= to the context tool exactly as written, the chapter it names comes back</claim>

**2 · The first agent ontology — `agents/ontology.md` in this repo**, `<ontology
scope="agent:systemview-test">`, authored by this slot: the o10 proof. Behavioural material appears
ONLY as observations anchored to concepts — *the window* carries the never-reload observation, *the
build* carries the pipeline-exit trap — never as free-floating law. It renders in the window, where
he can open and press it; it is the template the other slots copy shape from, not content.

<claim id="c-the-agent-layer-is-anchored" owner="systemview-test" kind="behavioural">When an agent reads this slot's own ontology, every behavioural item arrives as an observation anchored to a concept — a search for free-floating law in it finds nothing</claim>

<claim id="c-he-can-press-the-agent-ontology" owner="systemview-test">When he opens the agent ontology in the window, it renders as structured blocks he can read and press — never raw tag source</claim>

**3 · Store-compatibility by construction.** The seed uses only the grammar RFC-085 defines — the
four blocks, full addresses, `(id, scope)` keys — so `O-concept-store`'s indexing consumes it with
no rework: the claim is checked by running autobot's loader against the seed the day it lands.

<claim id="c-the-seed-loads-without-rework" owner="systemview-test" reviewers="autobot">When autobot's loader lands and indexes the seed documents, every seeded concept arrives in the concept store unchanged — no rewrite, no shim, collisions echoing from day one</claim>

## Slices, in order

1. **The system seed** — the gate's day-one dependency; `needs=O-concept-grammar` only.
2. **This slot's agent ontology** — the o10 proof, after the system seed so its anchors can
   reference upward.
3. **The load check** — when `O-concept-store` lands: the seed loads without rework, collisions
   echo, and the first thickening edits land where use demanded them.

## What this does NOT add

No project-scope seeds — each project's owner authors their own against the reference ontology's
standard (`O-systemlynx-reference` is the examplar). No retroactive note work (`O-cleanup-campaign`).
No store machinery. No attribute vocabulary beyond what the grammar defines — thickening is use's
job.

<approval ask="Approve RFC-089 — the system scope seeded thin, and this slot's own ontology as the o10 proof?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the SOURCE: seeding from the how-we-work chapters assumes the
handbook's partition is the right concept partition. If concepts should be seeded from the
MISTAKES instead — what agents actually collide with — the seed's membership changes, though its
thinness does not.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-089?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
