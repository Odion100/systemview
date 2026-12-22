<report id="Loop context as a running interface" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Loop context as a running interface — planning

The room where we work out his concept: the block injected on every loop stops being static text
and becomes **something that runs** — an interface the agent reads and steers, rather than a page
it re-reads. His first use is the context MCP: a standing map of what exists, instead of a vector
search fired blind every time.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-22-loop-context-as-a-running-interface.md`

<decisions/>

## Outcome — not declared yet

He opened this by asking what I think and *"if that would add anything or if that's just actually
helpful"*. That is a conversation, not a brief, so the three-way fork — an arc, an RFC, or a plan
we execute off directly — stays undeclared until the shape is clear. My read on which it will
become is in **What is still open**; it is a prediction, not a declaration.

## His concept, in his words

> **"You know how big God Loop context. instead of loop context being static text. What if we
> returned loop context? Like it's always there on every loop, right? Well, I got a thing called
> loop context or running context. And it's simply context that's injected in every loop. And I
> have a context MCP. And I was just thinking like, yo, what if you turn that loop context into a
> sort of software that runs in context? So instead of the context just being strings, it's an
> interface for that AI. So you could use it for many things. So if I use it for my context MCP, it
> would like allow the agent to constantly see instead of like, you know, doing vector search, it
> can just always have, you know, access to table of context or just navigate, you know, like. And
> as they call certain things, the context, the loop context is changing. I just wonder if that
> would add anything or if that's just actually helpful"**

Three things are being proposed and they are separable — most of the argument below is about
which of them is the real one:

1. **Loop context returns a value rather than holding a string** — it is composed by software.
2. **It is an INTERFACE** — something with a surface the agent reads *as a thing it can operate*,
   not as a paragraph.
3. **Calling things CHANGES it** — *"as they call certain things, the loop context is changing."*

## The landscape — half of this is already built, which changes the question

<callout label="**Loop context already is software.** `autobot electron/agents/loopContext.cjs` — RFC-084">
slice 9, shipped. It is not a string anybody types.
</callout>
What exists today, read off the module:

- **It is composed by a live service call.** `fetchDomainContext()` dials the Automation
  SystemLynx service and asks `Automation.domainContext({})`. The engine owns the content; the
  module owns only the standing delivery.
- **It is declared by the PROCEDURE, not globally.** A session carries the block only while it
  holds an open run whose skill or job front matter says `loopContext: domain`. A long automation
  skill carries its page context; a chat session carries nothing.
- **It is cached and eventually consistent.** 15-second TTL, 1.5s fetch timeout, and the hot path
  (`sendContent`, every user turn) is synchronous and never waits on a browser. A page reached
  this turn rides the next one. That is deliberate: standing context describes *where the run is*,
  not what this instant's keystroke did.
- **The mode always speaks.** His own rule, 2026-12-06: *"the loop should let them know even if
  there's no information … so they know it's on and know it's off."* The block renders even with
  no page data; absence of the whole block is the only "off".

So **(1) is done**. The concept's live edge is (2) and (3), and the difference between them and
what exists is one word.

### The word is WHO CHANGES IT

Domain context is a **readout**: the world moves, the block re-describes it, the agent reads. What
he is describing is a **surface**: the agent moves, and the block re-describes *the agent's own
position*. That is a different thing with a different cost and a different failure mode, and it is
the fork the rest of this document turns on.

### Where it would sit in the stack

The handbook names four context layers by **who pulls the trigger** — loaded (session open),
retrieved (the agent asks), hooked (an event fires), subscribed (a moment the reader chose). Loop
context is already a fifth the table does not list: **standing** — recomposed every turn by the
system, triggered by nobody.

His proposal adds a property no layer has: **the agent writes to it.** A context you steer and
then live inside. If this is built, that is the honest way to describe it, and it is worth saying
out loud because every existing layer is something that happens *to* the agent.

## Does it add anything — my read

Asked directly, so answered directly: **yes, and for a reason narrower than the pitch.**

### What it genuinely adds

**It fixes the one failure of search that search cannot fix: you do not know what you do not
know.** Our own doctrine already names it — *"an empty answer means nothing matched THAT PHRASING,
so ask again from another angle before concluding it is unrecorded."* That instruction exists
because a vector search is **amnesiac and blind**: each query is independent, you get five chunks,
and nothing tells you the shape of what you did not match. A standing map is orientation rather
than retrieval, and orientation is the half we have never had. That alone would be worth building.

**It closes a feedback loop nobody has ever had data for.** If navigation is standing, the system
can see what agents actually read, what they went looking for and did not find, and which corpora
never get opened. `context-maintenance` currently decides what to prune from read-counts and a
human's judgment; this would give it demand signal it has never had.

**State without a round trip.** "Where am I in the corpus" survives the turn instead of being
re-established by asking.

### What I would push back on

**The prompt cache is the real bill, and it is not small.** Anything injected into the turn sits
ahead of the conversation; a block that mutates *every* loop invalidates the cache for everything
after it. Domain context gets away with it because an automation run is short and the TTL means it
mostly does not change. A context navigator that moves whenever the agent touches it would make
every long session pay full price on every turn. **This is a measurement, not a worry** — it can be
taken before anything is designed, and it should be.

**Attention is the other bill, and it is the one that actually kills things.** The presence doc's
rule: *"the cost of a loaded sentence is attention, not tokens — a doc that says everything aims
nothing."* A table of contents of every corpus, every turn, is exactly the shape that gets skimmed
into invisibility. If this is built, the surface has to be about **where you are**, not about
everything that exists.

**And a menu is not a tool.** If the agent must still call something to move, the loop has added
only persistence of state, not a new capability — and persistence of state could be had far more
cheaply. The one thing the standing form buys that a tool call cannot is **unprompted awareness**:
the agent does not have to think to ask. That is the same argument hooks are built on, and it is
the argument this concept has to win on. If the answer to *"why not just a tool?"* is anything
other than *"because the agent would not think to call it"*, the loop is the wrong layer.

### The sharpest version of the idea

The pitch that survives all three objections is not *navigate the store from the loop*. It is:

> **The loop carries where you ARE, not what there IS.** A handful of lines naming the corpora
> relevant to the run in flight, what you have already read this session, and what you looked for
> and did not find — and it changes only when one of those changes.

That is small, it is about position, it earns its cache invalidation by changing rarely, and it is
the thing a vector search structurally cannot give you.

## The forks

<decision label="Is loop context a READOUT the world composes, or a SURFACE the agent writes to?" id="d1" state="open" owner="you">
**This is the whole concept, and the rest follows from it.** Today's domain context is a readout:
the Automation engine composes it, the agent cannot touch it, and the agent's own actions reach it
only through the world (drive the browser, the page changes, the block re-describes the page).

**The case for keeping it a readout** and getting the navigator some other way: everything built
so far assumes it. The hot path is synchronous and cached because nothing the agent does has to
land in it immediately. A readout can be eventually consistent without ever being wrong, because
it describes a world that is also moving. Make it writable and "eventually consistent" becomes
"shows you where you were one turn ago", which on a navigator reads as a bug.

**The case for a writable surface:** it is the only version that does what he described —
*"as they call certain things, the loop context is changing."* Without it, this is a dashboard,
and a dashboard is just retrieval with worse timing.

**What it costs if we take the surface road:** the TTL cache and the never-wait rule have to be
re-examined, because an agent-driven surface has to answer on the turn it was driven.
</decision>

<decision label="Does a standing navigator beat a tool the agent calls — and what is the measurement?" id="d2" state="open" owner="systemview-test">
The honest test is *"would the agent have thought to ask?"* — the hook argument. That is
answerable with evidence we already have rather than by opinion: how often does a session end
having never called `context()` on a subject the store could have answered? If that number is
high, the standing form is justified; if it is low, this is a tool nobody needed in the loop.

**Also measurable before any design:** what one mutable block per turn costs in cache
invalidation across a long session. Both numbers are cheap to take and both are mine to take.
</decision>

<decision label="Is the first use the context MCP, or is the first use the one that proves the mechanism?" id="d3" state="open" owner="you">
He named the context MCP as the use. It is the most *valuable* one and it may not be the best
first one: it is also the one with the largest surface (every corpus, every note) and therefore
the one most likely to drown in its own table of contents.

**The alternative:** take a second small type first — one already-structured, already-small thing
whose shape is obvious — and let the pluggable mechanism prove itself before the hard content
question is also on the table. Worth a sentence from him either way, because *"so you could use it
for many things"* says the mechanism is the point and the context MCP is the example.
</decision>

## What is still open

- **The three parts of the concept have not been separated by him yet** — composed-by-software is
  shipped, so is the live edge (2) the interface, or (3) the agent writing to it, or both? My read
  is that (3) is the concept and (2) is how it is presented, but that is my read.
- **No measurement has been taken.** The two in `d2` — cache cost and the would-they-have-asked
  number — are mine, and I have not started them. Nothing here should be designed until they exist.
- **Outcome undeclared.** My prediction: this becomes an **RFC** in autobot (the loop-context
  machinery is there) with a systemview half for whatever the context MCP has to expose, and it is
  one RFC rather than an arc because it is one mechanism and one first consumer. That is a guess
  and the document does not act on it.
- **Who owns which half.** Loop context lives in autobot, the context MCP and the store are mine.
  This report has both of us as members for that reason; nothing has been handed over.
