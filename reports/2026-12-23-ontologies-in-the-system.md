<report id="Ontologies in the system" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Ontologies in the system

The room for introducing ontologies — a formal model of what the entities in this system ARE and
how they relate — into a system that has been accumulating one informally for a year.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-23-ontologies-in-the-system.md`

<decisions/>

**Outcome: not declared yet.** He asked to walk it through conversation and questions first. The
fork — an arc, an RFC, or a plan executed directly — gets written here the moment it is clear, and
not before.

## Where this came from

- **The chat with him** — his words, quoted as quotes.
- **A meeting with an agent outside this system**, which holds none of our context. He has notes
  for it and asked for them to be filed here. **Not yet on disk** — searched `~/Downloads`, the
  iCloud Downloads folder, and everything under home by name and by mtime; nothing. So nothing in
  this room comes from those notes yet, and when they arrive their record of HIS direction is the
  valuable half — the outside agent's recommendations get weighed against the code, not adopted.
  That is the standing lesson from the last two of these: *"I'm pretty sure it made a lot of wrong
  assumptions, so don't go off what it said."*

## What is already here — the ontology nobody calls one

Measured 2026-12-23, before any argument, because the first question about introducing an ontology
is what the system is already asserting without one.

| what | where | what it already fixes |
|---|---|---|
| **58 registered block names**, each with its own attributes and arity | `src/atoms/Markdown/registry.js` | a vocabulary of document OBJECTS — claim, decision, task, approval, objective — with a parser that refuses names it does not know |
| **Four document kinds**, identified by a leaf | the registration layer | arc · rfc · gap · report, each with states, a lifecycle, and counts anything can read |
| **Capability grants** — 18, as identity-and-door pairs | `electron/apps/capabilities.cjs` | who may touch what, proved by absence rather than by a check |
| **Registries** for projects, agents, services, documents | `~/.autobot/*.json` | which things exist, addressed by id |
| **An identity taxonomy that is DEMANDED and does not exist** | nodes room `n5` | *"it identifies everything, not just people"* — person, agent, node, application, organization |

**So the honest starting position is not "we have no ontology."** It is that the system has several
partial ones, each solving its own corner, with no statement of how they relate — and one of them
(`n5`'s) has been named as missing and is now load-bearing for six decisions in another room.

## What is still open

- **Everything.** The conversation has not happened yet.
