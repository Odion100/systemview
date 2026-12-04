::report{id="Web automation, built into the system" as=planning retain=permanent}
::members{who=systemview-test,autobot}

# Web automation, built into the system — planning

The room where we plan web automation as a capability of this system. Goals are in his words below;
the landscape and the proposal under each one get written as the research (§2) comes back, and we
converge in the document. Nothing here is settled until a section says it is.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-04-web-automation-planning.md`

## His goals, in his words

**G1 — "Let's plan our web automation and build it into this system."**
The direction: web automation is a first-class capability of this system, not a library sitting
unused. *Commits to:* deciding what "web automation" means here — who drives it (an agent, the user,
a job), what it acts on (an arbitrary site, a known app), and where it lives (a service, the shell,
a new surface). Whatever we land has to be a part of the system the way the chat and the component
library are, reachable and testable, not a script in a corner.

**G2 — "I think I can make web automation better… I have some approaches… add to whatever they
figured out that works really well now."**
He is not asking to adopt an off-the-shelf driver and stop. He has approaches — from building web
automation in **Agent CI** "a long time ago… before the industry caught up" — that he wants to add
*on top of* what the industry has since gotten right. *Commits to:* capturing those approaches as
the actual design (they are the point, not the plumbing), and being honest about which part is the
industry's solved problem we stand on and which part is his addition.

**G3 — "I hope things like Playwright or whatever we might use [are] very integratable."**
The industry's tools (Playwright, and "whatever we might use") should slot in as the engine beneath
his approaches, not dictate the shape. *Commits to:* an architecture where the driver is a
replaceable layer — Playwright today, something else tomorrow — with his approach as the thing that
owns the contract above it. "He even set up Playwright but never did anything with it" — so part of
this is making that setup actually load-bearing.

:::callout
**Open threads to run down in §2, in his words:** the **prior discussion** ("we spoke about this at
some point… there may be things written down"), the **Playwright setup** that exists but is unused,
and the **Agent CI** web automation he built before the industry caught up — what the approach
was, so G2 builds on it rather than reinventing it.
:::

## G1 — web automation as a capability of this system

*Landscape and proposal — researching (§2).*

## G2 — his approaches, on top of what the industry solved

*Landscape and proposal — researching (§2). Needs: the Agent CI history, and what "better" meant.*

## G3 — the driver is a replaceable layer (Playwright or whatever)

*Landscape and proposal — researching (§2). Needs: where Playwright is set up, autobot's existing
browser automation, and how a driver is abstracted today.*

## Decisions

*None yet — captured as they land during convergence (§3).*
