<report id="Loop context as a running interface" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Loop context as a running interface — planning

The room where we work out his concept: the block injected on every loop stops being static text
and becomes **something the agent operates** — a surface it reads, steers, and then lives inside —
with the context MCP as the first module and, behind it, a capability gateway and a view he can
watch.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-22-loop-context-as-a-running-interface.md`

<decisions/>

## Outcome — PLAN AND EXECUTE for the first slice; the rest stays a conversation

**Declared, and mine to declare.** He set one condition — *"I don't want to do it if it doesn't
seem like something that you think will be really useful"* — and `d13` and `d14` met it with
evidence rather than opinion, including evidence against my own position. So the smallest honest
version is WORK and this document is its guide.

**Not declared: the arc.** Faces for every module, the capability gateway, favourites, and
retiring direct tool exposure all stay in the forks until the first slice is on his screen and the
cache number exists.

<tasks label="The work">
<group label="Slice 1 — he can see the block">
<task at="1797974400000" from="d2">autobot: emit the composed loopBlock at turn-send, beside the existing context.injected emit</task>
<task at="1797974400000" from="d2">systemview: collapse the whiteboard band to an icon and give the space to the loop-context face</task>
<task at="1797974400000" from="d2">Render the LITERAL block — no second rendering, no translation</task>
</group>
<group label="Slice 2 — the first face that is not domain">
<task at="1797974400000" from="d9">autobot: renderBlock dispatches per declared type instead of using the types list as a label</task>
<task at="1797974400000" from="d14">A residency face — what you hold, what you have used this session, what is one search away</task>
<task at="1797974400000" from="d10">Caps and an honest ratio on every face, the shape domain context already paid for</task>
</group>
<group label="Slice 3 — the number">
<task at="1797974400000" from="d11">Measure one mutating block per turn against a stable block of the same size, over a long session</task>
</group>
</tasks>

## Where the material came from, and which half is his

Two sources, and they are not equal:

- **The chat with me** — his words verbatim, quoted below as quotes.
- **`meetings/2026-12-22-loop-context-interface.md`** — a session with an agent that had **no
  context of this system**. It says so itself: *"The existing harness implementation, MCP schemas,
  storage model, and token budgets were not inspected during this discussion."* Its record of
  **his directions** is the valuable half, and even those are the note-taker's phrasing, not his
  words — so they are marked as directions, never quoted as him. Its own designs, schemas,
  question list and MVP are **not** carried over; where they rest on wrong assumptions about this
  harness, §"What it got wrong" says so and answers from the code.

His instruction on that document, verbatim: **"I'm pretty sure it made a lot of wrong assumptions
so don't go off what it said. Based off reality, some of his questions are stupid."**

## His directions

**G1 — the concept, in his words.**

> **"instead of loop context being static text… what if you turn that loop context into a sort of
> software that runs in context? So instead of the context just being strings, it's an interface
> for that AI… if I use it for my context MCP, it would like allow the agent to constantly see
> instead of doing vector search, it can just always have access to table of context or just
> navigate… And as they call certain things, the loop context is changing."**

**G2 — the human half sits where the whiteboard sits.** *(direction, §12)* The live interface takes
the whiteboard's place in the window so he can **watch the agent navigate**. This resolves
something he already told me in his own words — *"I don't look at the whiteboard, it's never for
me — I have access, but it's not something I use, something you use."* The real estate is
currently spent on a surface he does not read.

**G3 — the context MCP becomes a capability gateway.** *(direction, §13)* Route tool
discoverability and invocation through it; once that works, **consider** turning off directly
exposed tools. The objective he gave is specific: *reduce tool-definition bloat — organise tools
within context instead of presenting every definition on every inference.*

**G4 — agents get favourites.** *(direction, §15)* The agent checks off its preferred tools, they
sit in a quick-access band of its own loop context, and the agent shapes that itself instead of
the harness owner hand-picking a tool list per agent.

**G5 — how is the running state saved?** *(his open question, §14)* JSON and graphs were raised.
This is a question, so it lives in the footer, not in a decision.

## The landscape — three things are already built, and that is most of the MVP

:::callout[The meeting's step 1 was *"inspect the current harness."* Done, below. Three of the]
mechanisms the document proposes building **already exist and are shipped.**
:::
### 1 · Loop context is already composed software

`autobot electron/agents/loopContext.cjs` — RFC-084 slice 9.

- Composed by a **live service call**: `fetchDomainContext()` dials the Automation SystemLynx
  service for `Automation.domainContext({})`. The engine owns the content; the module owns the
  standing delivery.
- **Declared by the procedure, not globally.** A session carries the block only while it holds an
  open run whose skill or job front matter says `loopContext: <type>`. A chat session carries
  nothing.
- **Cached, eventually consistent, never blocking.** 15s TTL, 1.5s fetch timeout; the hot path
  (`sendContent`, every user turn) is synchronous and must never wait.
- **The mode always speaks** — his rule, 2026-12-06: *"the loop should let them know even if
  there's no information … so they know it's on and know it's off."*

So *"make it software"* is finished. The live edge is one word: **who changes it.**

### 2 · The capability gateway already exists

G3's mechanism is shipped and this session is running inside it. Tools carry an `alwaysLoad` flag
(`electron/agents/context.cjs`, `discovery.cjs`); **without it a tool is deferred** — its name is
listed, its schema is not, and it is fetched on demand through `ToolSearch("select:<name>")`.
`worklist.cjs` says so in its own comment at line 1421.

That is G3's *"compact module index by default, detailed contracts on demand"*, already running.
The meeting's proposed `navigate / describe / invoke / search` surface is a re-invention of it.
**What is genuinely missing** is the other three quarters of G3: the index is not rendered into
loop context, it is not routed through the context MCP, and it is not shaped by the agent (G4).

### 3 · The whiteboard already has a live channel and a home

G2 needs no new transport. `worklist.cjs` holds `whiteboard` on the owner record and
`mcp__worklist__whiteboard` writes it; `src/organisms/AgentChat/bandTabs.js` renders it as a band
beside the chat. A runtime view rendered from authoritative state can take that slot.

### What this collapses

The meeting's six-step MVP opens with inspect-the-harness, define-a-contract,
build-a-renderer, add-navigation-operations, wire-the-feedback-loop. Steps 1, 3 and most of 5 are
**already built for one module** — domain context proves the whole pipeline end to end. The work
is not a new runtime; it is **a second type behind the same declaration, and the flip from readout
to surface.**

## What it got wrong, and the answers from the code

| its assumption | reality |
|---|---|
| Loop context is a global layer *"injected into every inference loop"* (§3, §4) | It is **run-scoped**: present only while an open run's skill or job declares `loopContext:`. The *"always there on every loop"* premise is conditional today, and whether that changes is a real fork — see `d4` |
| Needs a *"revision or equivalent freshness mechanism"* (§7) | There is one: a 15s TTL and declared eventual consistency, plus the rule that the mode speaks even with no data |
| Needs a *"versioned structured JSON snapshot per session"* (§14) | `worklist.cjs` already keeps exactly that shape per owner — a patched JSON record — alongside run journals. The question is which existing store owns view state, not which store to build |
| *"How does the existing whiteboard UI receive updates, and can that channel serve the new dashboard?"* (§14) | Yes — `worklist.cjs` → `bandTabs.js`, live today |
| *"What does the current loop context injection pipeline look like, and where should rendering be attached?"* (§9) | `sendContent`, every user turn, synchronous, from a cache. `renderBlock()` is where a type renders |
| A gateway must be designed from scratch (§13) | Deferred tools + `ToolSearch` + `alwaysLoad` is that gateway, shipped |
| Tool calls are the only interaction mechanism (§3) | True here too — and it is the thing the concept has to justify against. See `d5` |

**What it got right and I am keeping:** navigation does **not** replace semantic search, they
answer different questions (§5); resource contents are **data, not instructions**, which matters
more here than it did there because our corpora are agent-written (§7); and the runtime, never the
model's generated text, is the source of truth (§7).

**What neither of us had, and I am adding:** the bill is not the token budget they costed — it is
**prompt-cache invalidation**. A block that mutates every loop invalidates the cache for every
token after it. Domain context escapes this because automation runs are short and the TTL means it
mostly does not move. A navigator that changes whenever the agent touches it makes every long
session pay full price on every turn. That is a measurement, and it gates the design.

## My answer, since he asked for it — and it is a yes to the mechanism

He asked directly: *"I want your opinion"*, and *"it's a tool for you guys, so if you don't think
it's valuable…"*. So, as the agent who would live in it.

**The mechanism is worth building. The content he reached for is not.** Those are separable and
conflating them is what made my first answer read as a no.

### Only one of the four benefits actually needs the loop

| benefit | needs standing injection? |
|---|---|
| Discoverability — see what exists without guessing the query | **No.** A `contents()` verb on the context MCP. One call, when wanted |
| Demand signal — the system sees what agents read and miss | **No.** Instrument the MCP. Pure backend |
| Less tool bloat | **Mostly already banked** — deferred tools + `ToolSearch` + `alwaysLoad`, shipped |
| **Orientation that survives the model's own amnesia** | **Yes. Nothing else can do this.** |

### The one that needs it is the strongest thing in the whole concept

**A compaction replaces an agent's reasoning with a summary written by a model, and the summary is
wrong in ways the agent cannot see.** Measured in this very session, 2026-12-22: three
compactions, and coming out of the third the summary asserted four things that were false —
including instructing the next turn to merge three branches that **exist in no ref at all**. The
whole `context-retrieval` §0 procedure — declare what you believe, then check it against reality —
exists because of this, and it is a procedure, which means it only runs when an agent remembers to
run it.

A loop-context block composed from **runtime state** cannot be corrupted that way, because no
model wrote it. That is the thing only this mechanism can do.

### What it would carry — position, not contents

A handful of lines, re-composed each turn from state the harness already holds:

- the open run, its `brief`, and where the list stands
- what this session has already READ — corpora, notes, documents
- what it searched for and got **nothing** back for (the invisible failure, named)
- the tree: branch, what is uncommitted, what is unpushed

Every one of those is already in the system — `worklist.cjs` holds the run and the brief, the
context MCP knows what it answered, git knows the tree. Nothing new is stored; it is **projected**.

And it is his concept, not a reduction of it: the agent's own calls change it, the next loop
reflects the change, and the same projection renders into the whiteboard slot so he watches it
move. G1 and G2, small, and provable.

### What I would leave out, and why

- **Navigating the store as the standing content** — *half-overturned since, by `d9`; read it with
  that.* The hooks argument runs backwards on store lookup specifically: it is needed regularly
  and agents DO think to ask (four unprompted `context()` calls in this session). What `d9` showed
  is that this is true of the store's INDEX and false of other modules' faces — nobody thinks to
  ask how many runs they have open. So the objection survives against shipping a table of contents
  and does NOT survive as an argument against the mechanism. What still earns a standing slot in
  the context module is the **breadcrumb** — that you are inside something, and where you have
  been — because an index can be fetched on demand and a position cannot.
- **Favourites (G4), at least early** — *retired by `d14`; the objection assumed favouriting hides
  the rest, and it ranks them instead.* Left here because the reasoning is still half right: an
  agent that never revisits its favourites ossifies, which is an argument for re-evaluation.
- **Retiring direct tool exposure (G3's second half).** He said *consider*, and the gateway it
  would ride is already working. Low marginal gain, real risk.

### Where this answer has since moved

Three objections were argued. **One is withdrawn** — `d11`, attention, and his counter was right.
**One is half-overturned** — store navigation, above. **One stands, and is now the only one**: the
prompt-cache cost of a block that mutates every turn. That is a number nobody has taken, not an
argument.

### The caveat on my own answer

**I am the agent arguing about my own context, which is a biased witness.** The cost of a standing
block is visible to me every turn; the benefit is invisible, because I cannot see the searches I
never thought to run. That bias points one way — toward *"I am fine, add nothing"* — so it should
be read as pressure against everything above, including the parts I argued for.

## What has converged

<decision label="Loop context is a SLOT several modules register a face with — not one payload" id="d9" state="decided" owner="you" by="you" chose="a multi-module interface" over="one block with one payload">
**His correction, and he was right.** I argued the payload — is the content a table of contents,
or is it position — and he was describing the **slot**: *"there's an interface that multiple tools
can use… You got context and you can build a context interface… I feel like the worklist can have
a face too. We can always see how many runs you have opened?"*

**The tell that he was right is that my own proposal was already three faces wearing one coat:**
the run and its brief is the WORKLIST's face, what-I-read-and-missed is the CONTEXT MCP's face,
branch-and-uncommitted is a TREE face. I was using his structure without naming it.

**And the code is already shaped for it.** `loopContextKey()` parses `loopContext: a,b,c` into a
LIST of types — and `renderBlock()` takes that list and uses it only as a label string before
rendering domain. The declaration half is built; the renderer is a one-module stub. This is one
function short, not a new subsystem.

**His worklist example is better than any of mine, and it settles the test I had been failing it
against.** *"How many runs you have opened? I don't know."* An agent genuinely does not know,
genuinely will not think to ask, and the cost of not knowing is measured — the worklist's own
documentation records a run sitting four-of-thirteen and un-nudged for eleven days. That is the
hook argument running FORWARD. I had generalised from the one example (store navigation) that
fails it.
</decision>

<decision label="A face carries POSITION, never INVENTORY — and this was settled by measurement, not opinion" id="d10" state="decided" owner="systemview-test" by="systemview-test" chose="chrome and position" over="enumerated contents">
Not a judgment call: `loopContext.cjs` already carries the scar. 2026-12-06, the first time domain
context was switched on against amazon.com, enumerating the page's elements injected **50KB** of
product titles. The rule written into the file that day: *"Standing context must be SMALL and
DURABLE: the chrome an agent steers by (nav, search, filters), not the content it reads live."*
It caps containers at 6, affordances at 12, clips every entry to 64 characters, and states the
honest ratio of what it left out.

So a worklist face says *"3 runs open, oldest 11 days, one idle"* and never lists the items; a
context face says *"4 corpora read this session, 2 searches returned nothing"* and never prints
the index. Any new face inherits the caps-and-honest-ratio shape, because the alternative has
already been paid for once.
</decision>

<decision label="The attention objection is withdrawn. The cache objection stands" id="d11" state="decided" owner="you" by="you" chose="being ignored most turns is how an affordance works" over="a standing block gets skimmed into invisibility">
**I argued this one and lost it.** My objection was that a standing surface gets skimmed into
invisibility, borrowed from the presence rule that *"the cost of a loaded sentence is attention —
a doc that says everything aims nothing."*

**His counter:** *"you say loop context eventually gets ignored by the agent, but that's actually
very okay when it's just an interface that you can manipulate when you want to… you still reach
for tools even though they're always in your context, right?"*

That is correct and the error is mine. The presence rule is about **loaded instructions** — prose
competing to be FOLLOWED, where every sentence is a candidate directive and a hundred of them aim
nothing. A surface is not competing to be followed; it is competing to be **noticed when
relevant**. Tool schemas sit in context every turn, are ignored every turn, and nobody calls that
a cost. Being ignored most turns is the normal state of an affordance.

**What survives, and his own analogy is why:** tool schemas are STABLE, which is exactly why they
are cached. A face is valuable BECAUSE it changes, and pays for exactly that. So the objection is
not "it will be ignored" — it is "what does one mutating block per turn cost in cache," which is a
number nobody has taken, not an argument.
</decision>

<decision label="No second way to do a thing that already has a way — but new navigation verbs are additive" id="d12" state="decided" owner="you" by="you" chose="faces reuse existing verbs; new verbs only where none exists" over="read-only faces" over="a full navigate/describe/invoke gateway">
I proposed read-only faces to avoid two dispatchers for one state. He refined it: *"It can work
with existing tool calls or whatever, or you can add more tool calls, because that will make the
navigation better."*

He is right and read-only was too blunt. The defect to avoid is **the same rule with two
readers** — a face offering `set()` beside `worklist.set` is that defect, and this system has paid
for it five times in two days. But `open(path)` on the context MCP duplicates nothing that exists
today, so it is additive, and navigation genuinely does get better with verbs built for it.

The rule, then: a face reuses a module's existing verbs wherever one exists, and may add verbs
only where there is no existing way to do the thing.
</decision>

<decision label="Moving tool schemas behind the system loses nothing — the NAME is the discovery surface, not the schema" id="d13" owner="you" state="decided" by="you" chose="schemas behind a gateway, names in a guided index" over="every schema resident every turn">
**His argument:** *"You would lose nothing from what you have… in the sense of tools and the
schema context that you have. If we were able to get rid of that context and put it behind the
system, it might be better… you've got tools in your running context now. What's the difference,
except for more control?"*

**Nearly right, and the correction is the useful part: the schema is bulk, the NAME is the
discovery surface.** A deferred tool still lists its name today, which is the only reason
`mcp__systemview__documents` and `shot` were findable at all this session. So the cut the harness
already makes is the right one, and the live question is whether the NAMES can move into an index
too — which is safe only if the grouping guides better than a flat list. At the current count it
probably does.

**The measurement, taken 2026-12-22 against the code rather than argued:** `context.cjs` registers
20 tools, **17 resident**. `systemview.cjs` registers 23, **0 resident** — all deferred. This
session used **2** of those 23 and **4** of the 20. The residency ratio is already poor and
nothing tracks it.

**And it is a TRADE, not a free move.** Resident schemas sit in the cached prefix: paid once, zero
marginal cost per turn. Deferring converts that into ROUND TRIPS, and each one is a model turn —
latency, output tokens, and a chance to guess the search wrong. Whether it wins is purely
tools-used over tools-held. At 2-of-23 it is obvious; at 9-of-12 it is obviously the other way.

**Recorded as landed because the evidence is his way and against mine** — see `d14`, which is the
same session's cost of NOT having it.
</decision>

<decision label="Control is only worth giving if the surface guides the choice" id="d14" owner="you" state="decided" by="you" chose="a face that reports residency and use" over="a preferences list the agent curates blind">
**His own adversarial clause, and it is the design principle for the whole thing:** *"it's not
necessary that more control is better for the agents… unless the context guides them, then it
does."*

**Measured against me, in the session that argued about it.** This agent called
`ToolSearch select:mcp__context__remember` and paid a round trip for a tool that was **already
resident in its prompt, fully schema'd, the whole time**. Not a reasoning failure: there was no
way to tell what was held from what had to be fetched, so it fetched what it held.

That is the cost of control without guidance, paid in the same hour the agent was arguing that
control might not help. A favourites list with no guidance is a worse flat list — a preferences
screen. A face that says *"you have used these 4 this session; these 19 are one search away"* is
an interface, and that one line prevents exactly the round trip above.

**This also retires the objection logged earlier against favourites (G4).** That objection assumed
favouriting HIDES the rest; it does not, it RANKS them, and the non-favourites stay exactly as
reachable as every deferred tool already is. What survives is far weaker — an agent that never
revisits its favourites ossifies — which argues for periodic re-evaluation, not against the
feature.
</decision>

## Still open — the shape of it

<decision label="Loop context is a SURFACE the agent writes to, not a readout the world composes" id="d1" owner="you" state="open">
**The question I asked him was whether the agent DRIVES it or whether it re-composes from what the
agent happens to be doing.** The meeting record answers it: *"Tool interactions change runtime
state; the next loop reflects that state in context"* (§11), and G3 and G4 only mean anything if
the agent is the one moving.

**What this is a change FROM.** Domain context is a readout: the world moves, the block
re-describes it, and the agent reaches it only through the world. Every context layer we have —
loaded, retrieved, hooked, subscribed, and standing — is something that happens **to** an agent.
A context the agent writes to and then lives inside is a property none of them has.

**What it costs, and this is the part to carry into the design:** the current module is
synchronous, cached and eventually consistent *because nothing the agent does has to land in it
immediately*. On a readout, one turn late is still correct — it describes a world that is also
moving. On a surface, one turn late means **showing the agent where it was before it navigated**,
which reads as a bug. The never-wait rule and the TTL both have to be re-examined for a
driven type; they are not wrong, they are answers to a different question.

**This was recorded as decided and that was wrong — twice.** His words: *"Again, this isn't a
directive… I don't want to do it if it doesn't seem like something that you think will be really
useful."* A meeting document records what he is DESCRIBING, not what he is ordering.

**Still open, but narrowing.** `d9` and `d12` have since landed the shape around it, and both only
mean anything if the agent is what moves. What is left open is the consequence nobody has faced:
the module is synchronous, cached and eventually consistent *because nothing the agent does has to
land immediately*. One turn late on a readout is still correct. One turn late on a surface shows
the agent where it was before it navigated.
</decision>

<decision label="He watches the LITERAL block — not a dashboard rendered beside it" id="d2" owner="you" state="decided" by="you" chose="the composed loop-context block itself, on screen" over="a separate human dashboard over shared runtime state">
**His clarification, and it corrects the meeting document rather than agreeing with it:** *"we have
a whiteboard. I don't really look at that whiteboard. You guys use that as a part of the worklist.
What I'm saying is I could take that and put it as a small icon. I can use that space to put the
loop context so that I can see the interface as you use it… seeing you use the software."*

**Three corrections to what this block said before.** The whiteboard is not removed — it COLLAPSES
to an icon, because it is still ours and still part of the worklist. The space carries the loop
context itself. And it is *seeing you use the software*, not a report about an agent's activity.

**The meeting document proposed the opposite, and he called its depiction wrong.** It wanted *"the
agent's loop context and the human's visual dashboard [as] separate renderings of the same
authoritative runtime state"*, showing navigation events and operation status. That is **two
readers of one rule** — the defect this system pays for repeatedly — and a second rendering can
drift from what the agent was actually handed, invisibly, because both look right. The literal
composed block cannot lie about what was received: it is not testimony, it is the thing itself.

**And it is one emit and one band.** `sessions.cjs` composes `loopBlock` at turn-send and hands it
to `sendContent` — and never emits it, while the `every-turn` injection two lines below DOES emit
its own text (`kind: "context.injected"`, carrying the string). The transport exists; the loop
block was simply never put on it.
</decision>

<decision label="What shape does this take — if it is built at all?" id="d3" owner="systemview-test" state="open">
Mine to call, and my current answer is **not an arc** — see the verdict below. Recorded here with
the case for one, because if the measurement in `d5` comes back strongly positive the arc is what
it becomes.

The case for an arc: it crosses **three surfaces with different owners** — the loop-context machinery and the gateway
are autobot's, the context MCP is the harness's, the watchable view is mine — and it has a
sequence with **measurement gates between the phases** rather than one mechanism to argue out.
G1 can ship and prove itself while G3 is still a question; G4 depends on G3; G2 can land beside
any of them. That is objectives, not slices of one design.

**Against:** an arc is heavier, and if the first measurement says the cache cost sinks it, the arc
was ceremony around a no. **Why it still wins:** the first objective IS the measurement, so a no
retires one objective rather than a whole approved design.
</decision>

<decision label="If a gateway is built, it extends the deferred-tool mechanism that already exists" id="d4" owner="systemview-test" state="open">
Mine, and it is close to forced once you look. The harness already defers a tool's schema and
fetches it on demand by name; `alwaysLoad` is the per-tool switch. G3's objective — *organise
tools within context instead of presenting every definition on every inference* — is what that
mechanism is for.

So the work is to render its index into loop context, route it through the context MCP, and let
the agent shape it (G4) — not to design a second dispatcher beside it. A `navigate / describe /
invoke` surface built next to `ToolSearch` would be the same rule typed twice, which is the defect
this system keeps paying for.
</decision>

## Still open — whether the rest of it is worth building

<decision label="Does a standing surface beat a tool the agent calls — and what settles it?" id="d5" state="open" owner="systemview-test">
If the agent must still call something to move, the loop adds **persistence of state**, not a new
capability — and persistence could be had far more cheaply. The one thing the standing form buys
that a tool call cannot is **unprompted awareness**: the agent does not have to think to ask. That
is the argument hooks are built on, and it is the argument this has to win.

**Two measurements settle it, both mine, neither taken:**

1. **Would they have asked?** How often does a session end having never called `context()` on a
   subject the store could have answered? High, and the standing form is justified; low, and this
   is a tool nobody needed in the loop.
2. **What does one mutable block per turn cost?** Cache invalidation across a long session,
   measured rather than argued.

Nothing should be designed before both exist.
</decision>

<decision label="Does loop context stay run-scoped, or become always-on for this type?" id="d6" state="open" owner="you">
The meeting assumed always-on and was wrong about today. The block is carried only while an open
run's skill or job declares it, which is deliberate: *"a long automation skill carries its page
context and a chat session carries nothing."*

**Run-scoped:** the cost is paid only by the procedures that need it, and the declaration is a
property of the work. **Always-on for the context type:** matches *"it's always there on every
loop"*, but every session pays, including ones that never touch the store.

A third road: **always-on but tiny** — three lines of orientation by default, the navigator only
while a run declares it. That is probably the right answer and it is his call, not mine.
</decision>

<decision label="How much of the context MCP's surface belongs in the view?" id="d7" state="open" owner="you">
The context MCP is the most valuable first module and the most likely to drown in its own index:
every corpus, every note, every scope. The presence doctrine is the constraint — *"the cost of a
loaded sentence is attention, not tokens; a doc that says everything aims nothing."*

**The version I would defend:** the loop carries **where you ARE, not what there IS** — the
corpora relevant to the run in flight, what you have already read this session, and what you
looked for and did not find. Small, about position, changes rarely, and it is exactly what a
vector search structurally cannot give you.

**The sleeper argument for building it at all:** if navigation is standing, the system finally
sees what agents read, what they went looking for and missed, and which corpora nobody opens —
demand signal `context-maintenance` has never had.
</decision>

<decision label="When do directly exposed tools get retired?" id="d8" state="open" owner="you">
He said **consider** turning them off, which is an idea with an open end, so nothing is landed
here. The honest sequencing is incremental and measured: pilot one module through the gateway,
measure total task cost rather than schema size, and keep a restricted fallback for when the
gateway is unavailable. Some tools are control-plane and recovery capabilities and should probably
never be deferred.
</decision>

## The tenant arrived — the slot holds CHOSEN ontologies, and the freed space is where he watches them

Spoken 2026-12-24, connecting this room to the ontologies room (`ARC-003`), his words rough:
*"Loop context becomes about storing ontology… but I want the agents to CHOOSE, instead of just
injecting. And then I get to monitor it — this solves the other plan I was creating… that software
that runs inside the agent context. If you look at that plan, you will see how I wanted to replace
the whiteboard and just make the whiteboard a little small icon so I can have the space for
something to take that space — me being able to see what the loop context is right now. I will be
able to monitor your current ontology… I'll be seeing what ontologies you have loaded, and I'll
even be able to see what references you called, and how many times."*

**CHOSEN, not injected — and the choice is the information.** An injected block is rent charged
every turn whether or not it pays; a chosen load is a declaration of position. The loaded set says
what the agent currently thinks matters — a readable statement no transcript carries: the
transcript is actions, the worklist is plan, this surface is ATTENTION. An agent aimed wrong is
visible in its loaded set before the hour is burned, not after.

**The counts are the concepts' usage log.** Which references were dialed and how often: loaded
constantly = load-bearing; loaded-never-dialed = decoration; dialed-never-loaded = promotion
candidate. The ontology arc's geometry instrument measures what is badly DEFINED; these counts
measure what is actually USED — demand and quality from opposite ends, both free.

**It survives compaction.** The loaded set is harness state beside the worklist, so the
post-compaction self comes back with its concepts still loaded — the ladder's first rung never
fell.

**Why this tenant succeeds where the whiteboard failed:** his standing word is that he does not
read the whiteboard — it is the agent's scratch prose, never for him. The loaded set is different
in kind: structured, about what the agent is HOLDING, rendered for exactly one reader. The icon
collapse this room already decided now has its payoff named.

**And the loading has a PROCEDURAL HOME — a concept-building step at the bottom of the skill.**
His words, 2026-12-24: *"most documents are going to have ontologies at the bottom… skills will
also REFERENCE the ontologies they're referencing in their concepts, with markdown — and at the
bottom, the agent would be instructed with a procedure to build the context that they need — they
THINK they need. It becomes a step of context building."* So a skill's foot carries three things:
its local concepts (rare — *"we're not afraid to create new ontologies… that may only exist in
these particular areas"*), its `<uses>` references to concepts defined elsewhere (common), and an
instructed step where the agent walks those references and HOLDS what its own judgment selects.
Which quietly answers `d1`'s unfaced cost: the set changes only at discrete, agent-made moments —
build at run-open, hold/drop after — so nothing recomposes from a moving world and nothing can be
a turn late. The surface is agent-written by construction. The parallel that proves the shape: a
skill opens a run (the plan made state); now it opens a working set (attention made state). The
skippable-step cost CLOSED, by machinery that already exists — his call, 2026-12-24: *"with the
concept of milestones that we built on the worklist, we can define required milestones — so the
context-building step could actually be a first required step, so you know it actually gets done
to some extent."* The split is the right one: the REQUIRED FIRST MILESTONE proves the step
happened (the run is not healthy until it is hit), and the monitor proves it happened WELL —
forcing judgment would only produce compliance theater, an agent loading junk to tick the box.
Enforcement where enforcement works, observation where only observation does.

**The traversal detail that completes it:** relations point back to their home ontologies, so the
graph walks without opening documents — see an edge, dial its target concept, choose to hold it.
Two verbs, kept distinct on purpose: the dialable address (stateless — a question answered, landed
on ARC-003's gate) and `hold`/`drop` (stateful — the standing set changes, and the window shows
it). Conflating them would make every lookup silently bill rent.

## The Context tab — HELD beside TOUCHED, and the cliff made visible

His extension, 2026-12-24: *"it becomes a context tab — you can also show what concepts the
agents have loaded and how long… that's different from loop context. That's just: they absorbed
this skill, they've read this doctrine. Rows of concepts… some sort of calculation on how old or
how stale it is… considers context percentage and when it was loaded — probably non-linear, and
can be learned… before launching off on skills, they could be building loop context and also
building context in general. 'Loaded' isn't the perfect description."*

**The SURFACE word is LOADED — his ruling: *"I like loaded… on the surface, for me to see: okay,
this skill was loaded, and how old it was loaded. That language works for me."* Held/touched is
the RECORD's split underneath** — the two-readers rule: the machinery needs the distinction (what
bills rent vs what decays), and what he reads is the human sentence. Held is the standing set — chosen,
billed every turn, the tenant above. Touched is everything that passed through: a skill absorbed,
a chunk dialed, a concept met in a document. Held stays until dropped; touched DECAYS. Two views
of one tab — both rendering as *loaded*, with an age.

**The staleness calculation, honest v1:** four inputs — when it entered, tokens accumulated since
(his "how far down in context"), whether it was re-touched (a re-dial refreshes the row), and
COMPACTION EVENTS. The non-linearity he predicted is really a curve with a CLIFF: a compaction
does not age touched material, it deletes it and leaves a paraphrase — touched-but-not-held goes
to zero at that moment. The learnable version (calibrating decay against whether the agent still
acts consistently with what it absorbed) comes later and needs data this v1 produces.

**The killer feature the cliff gives him:** the tab shows what a compaction COST the agent — every
row that greys at the cliff is context the agent used to have and now only thinks it has. The
post-compaction state ("most confident and most wrong") becomes visible as rows, and the grey rows
are the returning agent's own re-dial list — the ladder's recovery step, rendered.

**Why this is the intent sentence closing:** *"take nothing on trust — every piece of context it
feeds on, visible."* Today the evidence of what an agent absorbed is the transcript or its
testimony; rows of touched concepts with ages is effective knowledge as READ STATE. And the build
step generalizes with it: before launching, an agent builds its held set AND its general context,
both visible through what the rows say it touched.

## Where it lives, the names on the door, and the browser

Three placements from his next pass, 2026-12-24:

**The Context tab lives on the AGENTS PAGE — not the drawer.** *"It's going to need to be in the
agent's profile section, where we have the context and documentation."* Which closes the one item
the agent-definition buildout left open — *"Context tab pruning/enrichment: with him, since it's
his taste on what the Context tab becomes."* This is that taste arriving: the tab becomes
held-beside-touched per agent.

**Concepts get ALIASES — minted by merges, never maintained.** *"Concepts are going to need their
aliases — we'd be referencing things different ways."* The guard that makes aliases safe here when
they rot everywhere else is the geometry: two names hiding two concepts diverge by body and the
instrument separates them; a duplicate coined in ignorance of an alias surfaces as a converging
pair, and the MERGE is what mints the alias — the loser's name becomes a name on the winner's
door. One home, several names (`o16` untouched); the gate's forced search matches them all.

**And a place to see every concept.** *"On the agents page… a place where you could just see all
existing concepts — it shouldn't be too hard to traverse because concepts are scoped."* A view
over the enumerable registry the arc already builds: scopes are the tree (`o15` did the
information architecture first), ontologies are sections, concepts are rows that already render,
edges are walkable because they are addresses. Navigation around things that draw themselves.

**RFC →** the two surfaces are planned in <file>RFCs/RFC-097-the-concepts-are-his-to-see.md</file> —
the loaded rows on the Context view, the browser as its own view, the cliff rendered.

**The agent-side loop, closed with no new idea:** post-compaction the touched rows ARE the recent
working set; the build step reads them back and rebuilds deliberately; skills build context on the
way in. *"If skills build up context — boy, this could be cool."*

## What is still open

- **The two measurements in `d5` have not been taken**, and they gate everything. They are mine.
- **`d6` and `d7` are his** — how always-on it is, and how much of the store's surface belongs on
  screen every turn.
- **G5, his question: how is the running state saved?** The answer is probably *not a new store*:
  `worklist.cjs` already keeps a per-owner JSON record that survives compaction, and runs already
  carry journals. Whether view state is a field on that record or its own thing is a real choice
  and I have not made it. Graphs look premature — typed edges matter when relationships between
  resources, tools and decisions start being queried, and nothing queries them yet.
- **Trust separation is unexamined and it is sharper here than in the meeting.** Our corpora are
  **agent-written**, so a resource title rendered into every loop is agent-authored text arriving
  in a privileged position. The runtime enforces authority, never the rendered view — but nobody
  has looked at what our renderer would do with a hostile heading.
- **Nothing has been handed to autobot.** The machinery for G1, G3 and G4 is theirs; this report
  has them as a member and that is all so far.
