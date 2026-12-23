<report id="Nodes — the connected harness" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Nodes — the connected harness

The room for the direction that replaced the mesh: every install is a node, nodes reach each other
over ordinary secure infrastructure, and **an agent moves its presence rather than its
computation**. It is not only about agents — it is how an organization runs, develops and
distributes its own software.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-23-nodes-the-connected-harness.md`

<decisions/>

## Where this came from, and which half is his

- **The chat with me** — his words verbatim, quoted as quotes.
- **`meetings/2026-12-22-connected-harness-architecture.md`** — a session with an agent outside
  this system. Much better disciplined than the last one: it flags its own assumptions and tells
  implementers to read the codebase first. Its record of **his direction** is the valuable half;
  its recommendations are weighed here against the code, not adopted.
- **`meetings/2026-11-10-the-platform-connects.md`** — the mesh room. **Not retired.** `d-mesh` is
  `reversed` with its reason; `d-ownremote`, `d-forkpolicy` and `d-relationships` still stand, and
  §4's core-versus-packages split is his own frame, reused below.

## His direction

**G1 — the simplification, in his words.**

> **"I've been thinking lately that I want to go for a completely different design. That the whole
> mesh thing is probably more for computation. And actually, I just been using SSH lately, and
> it's just been hitting me. That damn, this could be actually simpler, much simpler."**

**G2 — talking must not be awkward, and he is unsure which machinery it is.**

> **"How do you talk to me in the chat? … you got to be able to talk as if you're in a chat
> without it being awkward. So is it a matter of tool calls or you literally ended up in a shell
> just like if I ssh into another computer? … I'm just trying to reconcile."**

**G3 — it is an ORGANIZATION's system, not an agent feature.**

> **"it's not only about agents, you didn't even touch on the organizational part… this is a tool
> business organizations way, not just you got updates. You got a system that's continually
> developing. And you also have collaboration, so data [has] to be transferable."**

**G4 — standing a node up has to be trivial, and a headless one need not be SystemView.**

> **"It needs to be easy to just boom up. If anyone has this application, they'll know. And they
> have the keys they can take in… you could just have we can make one of our CLIs like SystemView
> or something into a headless, but maybe not SystemView, maybe something else. It doesn't need a
> CLI, maybe it's much simpler, but something you easily drop on a node, boom."**

**G5 — his own machines, as one workspace, is a first-class case.**

> **"I need to be able to have my multiple computers here, talk to you right here and see work go
> on on the other computer if I want, like see the application open in multiple windows or one
> that's driving one without the application."**

**G6 — permission is a function of organizational position, decided by the destination.**

> **"Whatever on each node the permissions is depends on position in the organization that the
> node is… decide what rules, what are tools or what access is allowed."**

## The finding — VISITING IS TWO CHANNELS, and conflating them is what made G2 feel unresolved

:::callout[His question — *"is it tool calls, or do I literally end up in a shell?"* — has no single]
answer because **acting** and **talking** are two different problems wearing one word. Both already
have machinery here. Neither of them is a shell.
:::
### Acting on another node — TOOL CALLS, and the seam is already open

An agent in this harness already does everything through calls to things it does not own.
`mcp__systemview__*` is HTTP to the hub, `mcp__context__*` reaches autobot, `Bash` runs in a shell
owned by somebody else. **Where a tool executes has never once been visible to the agent**, which
is exactly the property the new direction needs.

And the seam was left open on purpose. `sessions.cjs`, on an agent definition's `mcpServers`:

> *"A spec is `{ name, ...connection }` — whatever the SDK's own server config takes (type/url for
> http, **command/args for stdio**). **We do not interpret the connection half**: unknown
> transports are the SDK's business, and inventing validation here would mean a new transport
> needs a change in this file to be usable."*

`command/args` over stdio is literally `ssh host command`. **A remote node's tools can reach an
agent today with no harness change** — it is an entry in a definition.

**And "ending up in a shell" is the wrong mental model.** A shell is a thing reached THROUGH a
tool, not a place an agent arrives in. An agent no more ends up in a shell than it ends up inside
`Bash`.

### Talking to a person on another node — A SESSION, and SSH is the wrong instrument

A shell is a COMMAND channel. A conversation needs turn-taking at human pace: it waits hours,
resumes later, and there are several at once with different people. Down a terminal that is
exactly as awkward as he suspects.

**The harness already does this, across sessions, by name.** Measured 2026-12-23 from this
session: ten live peers, each addressable — `buapi-a9`, `autobot-68`, `work-manager-e7` and seven
more — and a message to one is answered by an agent with its own context, its own project, no
shared memory and no migration. **Visiting is that, with the session on another machine**, and the
SDK's own addressing already contemplates it: its agent list includes *"Remote Control sessions on
other machines."*

### Why "they'd have to have the same thing over there" is the CHEAP half

His own worry, and it resolves in the design's favour. Node B runs the same harness, so it already
has sessions, a chat band and a window. A visitor needs node B to **render a conversation**, not
to **run a model** — no API key there, no second agent, no context copied. The model stays where
the agent lives, which is also what keeps billing and context simple.

<decision label="Visiting is two channels — tools to act, sessions to talk — and neither is a shell" id="n1" owner="you" state="decided" by="you" chose="MCP-over-ssh for acting, a remote-participant session for talking" over="one SSH channel carrying both">
**His question is what produced this, and the answer is that the question had two halves.** The
meeting notes describe the tool half in §4 (*"the agent processes those observations in its
existing context"*) and the conversation half in §5, and never say they are different machinery —
which is why it reads as unresolved.

**Acting** rides `mcpServers` with a stdio transport, a seam `sessions.cjs` deliberately refuses
to interpret so a new transport needs no change there. **Talking** rides a session with a remote
participant, the mechanism ten peers already use on this machine today.

**What this buys:** the awkwardness he named disappears, because the conversation is a
conversation and not a command line. **What it costs:** two things to build rather than one, and
they fail differently — a dead tool transport is an error on a call, a dead presence is a person
waiting for a reply that is not coming. The second needs a story the first does not.
</decision>

## What is still open

- **G3, the organizational half, is barely touched and it is the larger half.** Collaboration and
  transferable data, continuous development, the three scopes of change, and the validator →
  distribution-node procedure from §9.1 of the notes. None of it is argued here yet.
- **G4 — what the droppable headless node actually IS.** He is explicit that it may not be
  SystemView and may not even need a CLI. Nothing is decided; the requirement is that standing one
  up is trivial, and that requirement has killed architectures before (it is part of what killed
  the mesh).
- **G5's second clause has a design constraint already written for it.** *"See the application
  open in multiple windows, or one driving one without the application"* is not tools and not
  chat — it is a surface rendered from another node's state, and RFC-080 already says *"whatever
  channel connect settles on must be able to carry a transport the components sit on."* Worth
  reading before this is designed twice.
- **G6 decides the POLICY SOURCE and leaves the ENFORCEMENT open.** Permission deriving from
  organizational position, applied by the destination, is settled by him. HOW a node enforces it
  is not: the notes' §10 recommends a restricted OS user, and this harness already has capability
  grants — three tables, absence proved by construction — which I think is the better primitive
  here. I raised that and he has not answered it, so it stays open rather than being read as
  agreed.
