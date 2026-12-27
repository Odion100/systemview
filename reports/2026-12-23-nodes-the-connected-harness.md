<report id="Stellar OS — the organization operating system" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Stellar OS — the organization operating system

**Stellar OS** is an **organization operating system (OOS)**: where a traditional OS manages the
resources of one computer, Stellar OS manages the distributed resources of a whole organization —
every install is a node, nodes reach each other over ordinary secure infrastructure, applications
become capabilities, humans become participants with roles, agents are the mobile execution layer
(**an agent can move its presence OR its computation** — reach any screen without moving, hand the
session off to run on another node, or split; three verbs, his design, costed separately in the
placement section), and organizational knowledge is shared, persistent context. Spoken to a deployment it is the **Stellar Business Operating System
(BOS)** or the **Stellar Home Operating System (HOS)** — one mechanism, said in the register of
the room it runs.

This is the plan for it — the room for the direction that replaced the mesh. It is not only about
agents: it is how an organization runs, develops and distributes its own software.

*(This room converged under the working title "Nodes — the connected harness" until the name
landed, 2026-12-27 — `n19`. The vision itself was built bottom-up: nodes came first, as practical
engineering, and the OOS frame was recognized in what had already taken shape — not imposed on it.)*

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-23-nodes-the-connected-harness.md`

<decisions/>

**Outcome: an ARC, with RFCs under it.** His call, 2026-12-23: *"you know this is going to go into
an arc and RFC, right?"* So this room converges the argument and hands off — the objectives come
out of the decisions below, and the mechanisms get designed in RFCs, not here.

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

:::callout[His question — *"is it tool calls, or do I literally end up in a shell?"* — has no single answer, because it is two questions.]
**Acting** is answered **yes, a shell** — and he had to point out that the agent was running one
while arguing otherwise. **Talking** is answered **a chat with a person**. Both already exist here.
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

**AND NOTHING GATES THAT SEAM — which is the same sentence read as a security finding.** "No
harness change" means no harness check either: a remote node's tools reach an agent through a
definition entry, and once they are in the list they are indistinguishable from the agent's own.
The ACTING channel is wide open by construction, and the TALKING channel being separate is exactly
what makes that survivable — a visitor may talk to an agent while the agent is forbidden to act on
what it was told.

**Enforcing that split is the worklist's job, and it is being planned** in
<file project="autobot">reports/2026-12-27-the-worklist-as-control-and-security-planning.md</file>:
an agent that cannot make a gated call without a run it did not authorize for itself. The two
channels above are what that document's scope is drawn around — talking is free, acting is
credentialed — so the finding here is where the mechanism gets its shape.

**AND IT IS A SHELL — his point, argued against while sitting in one.** 2026-12-23: *"I think
you're running a shell right now."* He is right. `Bash` is a persistent shell session, the working
directory carries between calls, and this agent runs commands in it continuously. So a shell on
another node is not an exotic model needing a nicer one; **it is the tool already in hand, with a
different host.** That is the simplification he has been pointing at since SSH came up, and the
first version of this section talked its way around it.

### Talking — WITH A HUMAN, and the precedent is this chat

**His correction, and it moved the answer:** *"I think you misunderstand when I say conversation.
It's with other humans. It's like you talking to me now. And I say, 'Yo, go get approval from my
managers.' And then you go and you… You don't just send them a message. You go, you work with
them. You might show them something."*

The first version of this section answered with agent-to-agent messaging — ten live peers,
addressable by name. Real, and **the wrong instrument**: a peer agent holds context about the
system, answers in seconds, and needs nothing shown to it. A manager holds none of that, takes a
day, and is the party being persuaded.

**The precedent is this conversation.** An agent in a chat band with a human who is not holding
its context, SHOWING things — a document, a diff, a commit record, an ask with controls — in
interactive markdown. That is the richest surface this system has, and it is exactly what *"you
work with them, you might show them something"* needs. A visitor conversation is this, in somebody
else's window, with their person.

And a shell cannot be it, for the same reason it is right for acting: it is a command channel. It
does not wait a day, it does not show a document, and it has no second party.

### Why "they'd have to have the same thing over there" is the CHEAP half

His own worry, and it resolves in the design's favour. Node B runs the same harness, so it already
has sessions, a chat band and a window. A visitor needs node B to **render a conversation**, not
to **run a model** — no API key there, no second agent, no context copied. The model stays where
the agent lives, which is also what keeps billing and context simple.

<decision label="Visiting is two channels — a SHELL to act, a CHAT to talk — and the chat carries what you LOOK at" id="n1" owner="you" state="decided" by="you" chose="the shell and tool channel for acting, a human chat surface for talking" over="one SSH channel carrying both">
**His question is what produced this, and the answer is that the question had two halves.** The
meeting notes describe the tool half in §4 (*"the agent processes those observations in its
existing context"*) and the conversation half in §5, and never say they are different machinery —
which is why it reads as unresolved.

**Acting is a shell, and the agent is already in one** — `Bash` is a persistent session and SSH
is that tool with a different host. It rides `mcpServers` with a stdio transport, a seam
`sessions.cjs` deliberately refuses to interpret, so a new transport needs no change there.

**Talking is with a HUMAN**, and the precedent is this chat — an agent in a band with somebody who
does not hold its context, showing them documents and diffs and asks. Not agent-to-agent
messaging; that was the first answer here and it was the wrong instrument.

**Two corrections of his are baked into this block, and both were mine to get wrong:** I argued
that acting was not a shell while running one, and I answered "conversation" with peer messaging
when he meant people.

**What this buys:** the awkwardness he named disappears, because the conversation is a
conversation and not a command line. **What it costs:** two things to build rather than one, and
they fail differently — a dead tool transport is an error on a call, a dead presence is a person
waiting for a reply that is not coming. The second needs a story the first does not.

**AND THE CHAT HALF IS NOT THIN — it is how a person SEES a node, not only how they talk to it.**
His words, 2026-12-23: *"It has its codebase with it. It has to show documents, everything. I
might be on one computer and that agent, when I look at his codebase in the floating chat, I'm
looking at another computer. I can look through the files. I can not have access to them."* And
the form: *"floating above whatever you're on is another computer, is a folder in another
computer."*

So the split still holds — the shell is how you ACT and the chat is how you TALK — but the chat
surface carries its companions with it (codebase, documents, board, commands), which makes it the
LOOKING channel too, and the only one a person uses without a terminal. **The mechanism is
decided in the Stellar room, not here** (`d-chat-carries-its-world`, which reversed that room's
one deferral on his own word) — and the thing it needs from THIS room is the transport: the
companions' data comes from a hub service, so carrying them across a node boundary and carrying
the chat across one are the same problem, to be designed here once rather than twice.

**It also adds a rung to what a grant has to answer.** Looking at a node's tree has three states,
not two: talk to the agent and see no tree at all, see the tree with its contents refused, or
have real access. Whatever answers *"may this identity use this door"* has to be able to say the
middle one, because a refusal that renders as emptiness is the dishonesty this system refuses
everywhere else.
</decision>

## What crosses a node boundary — and it is not "data"

<decision label="The platform does not solve data storage — each application owns its own, and what CROSSES is a change" id="n2" owner="you" state="decided" by="you" chose="each app owns its data; the three scopes carry what crosses" over="git as the carrier for all organisational data" over="a platform storage or sync layer">
**He thought this one out loud and landed it himself:** *"I don't know where the accounting data
and all this data is supposed to really stay… the data's not git shaped, they live in databases…
as an organization people need access to the same data, like documents and shit. **But I guess
that's just really up to each application at the end of the day. And maybe not something we need
to solve.** Just rely on the common sense part of git. Maybe just an each-application thing. Maybe
some applications will run completely on git… So I guess when I say data, maybe it's really about
the three organizational levels we already laid down."*

**It is also already true here, which is the strongest argument for it.** No app in this system
has ever asked the harness to hold its data: SystemView's hub keeps `api/connections.json`, the
worklist keeps a JSON record per owner, the context store keeps notes and vectors, buAPI keeps its
own database. The harness has never been a storage layer and nothing has wanted it to be.

**And the alternative is a trap with a known shape.** A platform that solves data storage becomes
a database vendor: it must invent a sync protocol, a conflict model and a schema registry, and
then every application has to be rewritten onto it. That is the direct opposite of *"it needs to
be easy to just boom up"* and of applications being independently registered.

**THE DISTINCTION THAT MAKES IT CLEAN: what an organization SHARES is not what it STORES.**
Sharing is a change crossing a boundary — a document, a skill, a procedure, a release. Storage is
an application's internal problem. The three scopes are exactly the taxonomy of changes that
cross, which is why his collapse is right: when he says *"data has to be transferable"*, the thing
that transfers is a **change**, and the three scopes already name all three kinds of one.

**So the question has three answers and none of them needs new platform machinery:**

| what | how it crosses |
|---|---|
| **changes** — platform, application, organizational | git, in the three scopes |
| **documents** — plans, decisions, skills, procedures | also git; they are already documents, and they are the organizational scope |
| **live application data** — a ledger, a record, a queue | the application's own service, called from the other node |

**That last row is already how this system works.** buAPI exposes Profiles over SystemLynx and
SystemView's hub calls it. Cross-node application data is not a new transport — it is the same
RPC with a different host, which is the same answer as `n1`'s acting channel arriving a second
time. A design that keeps producing the same answer from different directions is usually right.

**What this closes:** the question of whether git carries everything, which was mine and was a
false pair. **What it leaves:** nothing urgent. The case he actually named — *"people need access
to the same data, like documents"* — is documents, and documents are already covered.
</decision>

<decision label="The transport seam already has a name — SystemLynx IS the capability layer, and nodes extend its connection rather than inventing a protocol" id="n20" owner="you" state="decided" chose="SystemLynx is the OOS capability layer: every service method is already an address (Service.Module.method) independent of where the thing runs, so node-crossing is the connection layer underneath learning a new pipe — every service ever written rides across unchanged" over="a new node-to-node protocol beside SystemLynx|adopting transport-independence as a fresh principle from an outside meeting note" by="you">
His landing, 2026-12-27, reading an outside agent's recommendation to *"keep the application
protocol independent of the transport mechanism"*: **"that's the whole namesake of SystemLynx…
I started off small but my whole point was to abstract that away."** The recommendation is the
founding premise of a subsystem that already exists — the name is literally the links.

**What it makes literal:** `n19`'s "applications become capabilities" stops being a metaphor. A
SystemLynx service IS a capability with an address; the caller has never known where it runs.
The "OOS request router" an outside note diagrammed is a picture of what a SystemLynx client
already is — and the room had already noticed this once from the other direction (`n2`:
cross-node application data "is the same RPC with a different host").

**The layering, settled 2026-12-27 after his question "does SystemLynx need to take on different
protocols, or is SystemLynx-over-HTTP/WS the layer that does the connection?" — the second.**
SystemLynx CHANGES NOTHING: it keeps speaking HTTP/HTTPS/WS to URLs, exactly as built. The NODE
LAYER (Stellar OS — `n16`'s small thing of ours) owns reachability: identity, grants, topology,
and whichever pipe makes the other node's services appear as an ordinary reachable endpoint. The
same abstraction move made twice: SystemLynx freed application code from thinking about
client-server; the node layer frees SystemLynx from thinking about where machines are.

**And SSH re-enters correctly through that door.** What `n16`/`n17` rule out is SSH as MEMBERSHIP —
a unix credential deciding who is in the organization. SSH as a PIPE THE NODE LAYER OWNS — our
process holds the keys, opens the tunnel, binds loopback, and every door still checks its grant at
the application layer — is consistent with both, and is the cheapest first pipe because every
machine already runs sshd. His test question to an outside assistant ("can HTTP ride an SSH
tunnel?" — yes) is the layering proved: the tunnel makes the URL exist; SystemLynx rides through
without knowing it is there. See `OOS-SSH-Tunneling.md` for the mechanics.
</decision>

## The agent is not on a computer — placement, and what "the ether" costs

**His addition, and it is bigger than visiting:**

> *"it's not just SSH into another computer… we've seen it in sci-fi movies where I can talk to any
> screen in my house, any computer in my house, and speak to the agent… you wanted the agents to
> live in the ether, basically. Like, yeah, right now you're on my computer, but I could go to
> another one of my computers and you can connect. But if I want, I can say now, run from this
> computer mainly. Or split, and you have two running from — you know what I mean? Everyone has
> access, but also everyone can be coming from any source, or be moved."*

**There are three things in that and they cost wildly different amounts.** Designing them as one
is how this gets expensive.

| | what it is | what it costs |
|---|---|---|
| **reach** — talk to the same agent from any screen | the conversation rendered on another window | **nearly free.** It is `n1`'s talking channel pointed at his own nodes. Nothing moves |
| **placement** — *"run from this computer mainly"* | the session actually runs elsewhere | a real move, and it is a HANDOFF, not a teleport — see below |
| **split** — two running at once | a subagent with an address | **not the hard one.** Nothing merges — see `n3` |

<decision label="An agent is an IDENTITY, not a process — context belongs to a session, never to the agent" id="n3" owner="systemview-test" state="decided" by="systemview-test" chose="identity in the definition, context in the session, continuity through durable state" over="a movable agent process that carries its context between nodes">
Mine to call, recorded so it can be walked back — and it is what makes *"living in the ether"*
literal rather than mystical.

**The system already works this way and he has already seen it work.** An agent SLOT has a
definition — portable, a file. A SESSION is an instance of that slot, and ten of them were live on
this machine today. Context belongs to the session and to nothing else. What survives a session is
durable: the worklist, the store, the documents, the board. That is not an accident of
implementation, it is why those surfaces exist.

So: **the agent is a definition plus its durable state, and it can have a session anywhere.** The
ether is real and it is spelled "the identity is a file and the memory is on disk".

**WHICH MAKES "MOVE ME TO THAT COMPUTER" THE SAME PROBLEM AS A COMPACTION.** The session's
reasoning does not travel; the records do. We have met this exact moment many times, badly and
then well — it is why `context-retrieval` §0 exists, why the worklist is harness state rather than
conversation, and why a summary is the thing most likely to be confidently wrong on the far side.
A move is a compaction with a different cause, and it should reuse that machinery rather than
invent a context-transfer protocol: **land the durable state, open the session on the new node,
reorient from the records.**

**And the two cases feel identical to him while being completely different:** walking to the
laptop and seeing the same conversation is REACH (the session never moved, its chat is rendered
there), while "run from here now" is PLACEMENT (a new session, reorienting). The first must not be
implemented as the second, or every walk across the room costs a handoff.

**SPLIT IS NOT A MERGE PROBLEM — HE SAID SO AND HE IS RIGHT, AND THE HARD VERSION WAS MINE.** His
correction, 2026-12-23: *"there's no danger in this context thing because I don't expect you to
merge back with your clone literally. If you create a clone of yourself on another machine, it's
just another agent. At the end of the day, it may decide to hand off back all the information it
got back to you and shut down."*

The first version of this block argued that two sessions of one identity DIVERGE and have to be
reconciled. Nobody asked for reconciliation. **A clone is a subagent with an address** — its own
context, its own work, a report, an end. This system already does exactly that dozens of times a
day; the only new thing is the machine it runs on.

**Which collapses three features into one mechanism.** Reach is a conversation rendered
elsewhere. Placement is where you start a session. Split is a subagent. There is no fourth thing
and no merge anywhere, and the absence of the merge is what makes the whole picture cheap.

**WHAT SURVIVES OF THE WARNING, because it was never about context:** two processes WRITING THE
SAME FILES still contend. The measurement stands on its own terms — four concurrent subagents in
one worktree once swung suite results from 2/12 to 8/12 on identical code — but that is the
ordinary delegation hazard, and the answer is the one already in use: disjoint files, or a
worktree each. Nothing about nodes changes it and nothing about it argues against split.

**AND THE HAND-OFF HAS A KNOWN COST.** *"It may decide to hand off back all the information it
got"* — that hand-off is **testimony**, and an agent's testimony is the weakest evidence this
system recognises. What a remote clone actually leaves behind is stronger than what it says about
itself: commits, documents, board cards, a closed run. So a returning clone should be read the
way any finished lane is read — by what is on disk, not by its account of itself. That is not a
new rule for nodes; it is the existing one meeting a new distance.
</decision>

## How a change travels — the protocol he described, and it is per scope

**His words, and this was NOT captured when he first described it — it sat in the open list as a
pointer to somebody else's notes, which is not a capture:**

> *"Everyone can push changes onto different levels. Everyone have different protocols, but one of
> the protocols we could do for platform and for application changes is — you push to a few nodes.
> And if those nodes validate, then it goes to a central node that's only there for people to pull
> in updates. You go directly to the nodes."*

```text
         the candidate goes DIRECT — the central node is not in this path
    ┌──────────────────────────────────────────────────────┐
    │                                                      │
originating ──push──▶ validator A ─┐
   node     ──push──▶ validator B ─┼── all pass ──▶ distribution node ──pull──▶ everyone else
            ──push──▶ validator C ─┘                 (serves; never judges)
```

<decision label="The distribution node SERVES and never judges — the candidate goes direct to validators" id="n4" owner="you" state="decided" by="you" chose="direct candidate push to validators, promotion to a pull-only distribution node" over="submission through a central node" over="a hosted platform's pull-request workflow">
**The load-bearing detail is the one easiest to lose: *"you go directly to the nodes."*** The
candidate never touches the central node. It is pushed peer to peer to the validators, and the
central node only ever receives something that has ALREADY passed.

**That is what stops it being an authority, and it is a stronger guarantee than it looks.** It
cannot reject anything, because nothing is ever submitted to it. It cannot block anything, because
if it is down you push to nodes directly and they pull from each other. It is a **convenience** —
one well-known place to pull from — and convenience is the only power it has. This is how *"a
mandatory central server is not part of the concept"* survives while still getting the one thing
a central server is actually good for.

**It is also per SCOPE, not one procedure.** *"Everyone have different protocols, but one of the
protocols we could do for platform and for application changes is…"* — so this is the protocol for
code, and organizational changes get their own. That answers half of the question I had asked:
for platform and application changes a **validator is a machine running checks**, not a person
approving. Whether an organizational change's protocol is person-approval is his to say and he has
not said it, so it stays open.

**And "validate" is not abstract here — we already have it.** A validator is an install that holds
the repo and can run `yarn verify`: 249 suites, the hub, the CLI, and a production build. Every
development node in this system already is one. The role needs no new software, only a procedure
that says which nodes count and how many must pass.

**WHERE I WOULD HARDEN IT, and it is cheap.** Pull-only is good and still leaves the distribution
node as a single point of *trust* — a compromised one could serve something never validated,
because a puller has no way to tell. The fix is already implied by the notes' own advice to
*"promote the exact Git commit that passed validation"*: let the VALIDATORS attest to that commit,
and let a puller check those attestations rather than trusting the host it pulled from. Then the
distribution node serves bytes and vouches for nothing, which is exactly what the design already
says it is.
</decision>

## What the harness IS — his definition, and the inventory against it

**He asked it rhetorically and then answered it, and the answer is the spine of this whole room:**

> *"The platform — anything that's built into the platform is a part of the platform. Applications
> run locally and connect. Those applications can go in any direction, but they can share. So
> organizations might have their own applications… And the funny thing is, I've been designing
> SystemView, I've been designing all these other applications. Meanwhile — **what is the
> harness?** Well, that's the main thing about the harness. It's all about those connections,
> organizations. So that's what it manages. When you log in, it holds the identity, the
> credentials. **It also identifies everything, not just people.** Because not only does it
> control how the update policy goes, but it also controls **who can access which doors.**"*

<decision label="The harness is identity, connections and policy — the applications are everything else" id="n5" owner="you" state="decided" by="you" chose="a harness that manages identity, connections and access; apps run locally and connect" over="a harness that is the sum of its built-in applications">
**This is the definition the rest of the design was missing**, and it reframes what SystemView is:
not the platform, an application ON it. The same for the Workforce, the business apps, and
whatever an organization builds for itself. The harness is the thing none of them can be — who
you are, who else there is, and what you are allowed to touch.

**"It identifies everything, not just people" is the load-bearing clause.** Identity has to cover
a PERSON, an AGENT, a NODE, an APPLICATION and an ORGANIZATION, because every access question is
a pair — *this identity, that door* — and three of those five are not people.

**AND THAT MAKES THE UPDATE POLICY AND THE DOORS ONE MECHANISM, not two features.** He named them
in one breath and they are the same question asked about different objects:

| the question | the pair |
|---|---|
| may this app use the microphone? | app · capability |
| may this visitor read that folder? | agent · path |
| is this node eligible to validate? | node · role |
| may this node pull the release? | node · channel |
| may this member change the approval rule? | person · policy |

One primitive answers all five, and **this harness already has it for the first row.**
</decision>

### The inventory — what exists, and what the blanks actually are

Measured against `electron/` on 2026-12-23, not recalled:

| piece | state |
|---|---|
| **Doors** — `GRANTS`, capability → namespace, per app | **BUILT, and better than remembered.** Eighteen, already split by power: `context:read` / `context:write`, `files:read` / `files:write`, `jobs:read` / `jobs:write`, `terminal`, `auth`, `agents`, `systemlynx`. Absence is proved by construction — strip the word and `build()` does not hand the namespace over — and `tests/app-contract.js` guards all three tables |
| **Agent identity** | **BUILT** — a slot, a definition, a portable file |
| **Application identity** | **BUILT** — the registry, `BUILTINS`, a capability list per app |
| **Person identity** | **BLANK.** No login, no user, no "who is at this window" |
| **Node identity** | **BLANK.** Nothing names this machine to another |
| **Organization** | **BLANK — nothing in harness source.** Not thin: absent. (A bare grep is not zero — it finds the word in `ui/vendor/` and in built `ui/dist/` assets, never in code we write) |
| **Credentials / vault** | **BLANK.** No secret store; nothing to hold the keys the SSH model assumes |
| **Update policy** | **BLANK** |

**So the generalization is precise, and it is one change rather than four features: today a grant
answers *"may this APPLICATION use this namespace?"*. The harness he is describing needs it to
answer *"may this IDENTITY use this door?"* — same table, same proof-by-absence, wider subject.**

That is the single highest-leverage blank on the list, because the other four hang off it:
organizations are a set of identities, node access is an identity pair, the update policy is a
door, and the vault is what an identity unlocks.

<decision label="A change's protocol is picked by what can CHECK it, not by which scope it is in" id="n6" owner="systemview-test" state="decided" by="systemview-test" chose="checkability picks the protocol" over="documents get pressed, code gets validated">
**His correction killed my guess:** *"it's not like organizational changes are only documents."*
I had proposed that organizational changes travel as documents and get pressed. They do not —
an organization has **its own applications**, so an organizational change is frequently code.

**The scope names WHO it affects and WHO decides. It does not name how the change is verified.**
Those are different axes and conflating them is what produced the wrong guess:

| | platform | application | organizational |
|---|---|---|---|
| **who decides** | the platform's validators | the app's owners | the organization |
| **how it is checked** | whatever can check it — and that is the same question at every scope |

So the protocol follows the ARTIFACT: code gets machine validators running its suite; a procedure
or a policy gets a person's press, because nothing can run it; a change that is both gets both,
in that order. An organization's own application is code and takes the code path **while still
being an organizational change**, which is exactly the case my guess could not express.

Mine to call, recorded so it can be reversed. It also means `n4`'s procedure is not the
platform's alone — any scope whose artifact is code can use it.
</decision>

## The product has a name, and the new page is how you SEE the nodes

Three landings of his from 2026-12-23, and they belong here rather than in the browser-agent plan
they arrived next to: that document was a finished piece of work and is retired. What it held
that still matters is carried into the blocks below rather than pointed at.

<decision label="The application is STELLAR — the name is the product's, not just the agent's" id="n7" owner="you" state="decided" chose="Stellar names the application — the browser, the harness, the whole platform — and the agent and the project keep the name as their mark, not as owners of it" over="Stellar as the browser-level agent only, the product unnamed|a separate product name with Stellar kept for the agent" by="you">
His words: *"I realized that this application is stellar. There's a name that I've always had,
you know, like related to the stars. And I've been playing around with it, going back and forth,
but it's stellar."*

**It was never an arbitrary name, which is why it lands in THIS room.** *"Related to the stars"*
is the same figure the architecture arrived at independently — a centre with things in orbit — so
the logo he already uses is a picture of what this room is designing. An earlier decision had
made Stellar a real project with a real agent and made the centre icon its mark; neither said
what the PRODUCT was called, and this room has been writing "the harness", "the shell",
"autobot" for a thing with no name.

**And the mark has to be visible, which it measurably is not.** His words: *"that stellar icon
needs to replace the icon on the top of the browser that opens up the chat. It needs to be
stellar. And it also doesn't need to be covered by the fucking number of chats — like that shit
is being covered up. Stellar needs to be seen. We're still showing how many chats. Even though
that number doesn't mean anything at the moment for me. But it will."*

Measured in the shell: the chrome button renders a generic agents glyph, and the unread count is
positioned absolutely over it with a solid fill. The count is not deleted — he is explicit it
will mean something — it stops being painted across the identity it is attached to.
</decision>

<decision label="The product is STELLAR OS — an organization operating system (OOS), spoken per deployment as BOS or HOS" id="n19" owner="you" state="decided" chose="Stellar OS is the full product name; OOS names the category — the unit of computing moves from the individual machine to the organization; and the deployment registers are names too: Stellar Business Operating System (BOS) and Stellar Home Operating System (HOS), one mechanism in the room's own register" over="describing the thing by its parts (a connected harness, an AI-enabled IDE, a browser with agents) with no name for what the whole IS|Stellar bare, with the OS half implied" by="you">
Landed 2026-12-27, and the name passed the strongest test a name can: he said it to an AI assistant
**without explaining it**, and the listener reconstructed this room's design down to its details —
nodes, capabilities, participants, mobile agents, shared context, physical devices as extensions.
A name that lets a stranger re-derive the vision is carrying the design, not decorating it.

What came back, kept because it is the category stated cleanly: *"A traditional OS manages the
resources of a computer. An OOS manages the distributed resources of an entire environment…
Instead of the organization operating a collection of computers, the collection of computers
operates as one organizational system."* And the abstraction claim: not replacing any machine's
own operating system — **a layer above all of them**, whatever the device runs — which is `n11`'s
shape (the shell is the only download; everything it runs is content) said as positioning.

**Two of the reflection's clauses were already this room's decisions, which is the corroboration:**
*"an organization doesn't necessarily mean a corporation — a household is an organization too"* is
`n14` verbatim in spirit (one house and one business are the same mechanism), and *"the browser as
the starting point"* is `n5`'s inventory. The name did not add requirements; it compressed the
ones already pressed.

**How the names relate:** **Stellar OS** is the product — `n7`'s Stellar, completed with what it
is. **OOS** is the category — what kind of thing it is. **BOS** and **HOS** are the same name said
in a deployment's register — Stellar Business Operating System for the company, Stellar Home
Operating System for the house — which is `n14` carried into the naming: one house and one
business are the same mechanism, so they get one name with two accents, never two products.
"Stellar OS is an organization operating system" is the sentence all of them exist to make sayable.
</decision>

<decision label="The new-tab page is the NODE VIEW — the orbiting stars are real nodes, pressable, and they say whether you have access" id="n8" owner="you" state="decided" chose="the new-tab page becomes a navigable depiction of the business: Stellar at centre, its applications around it, other NODES orbiting in the distance — each pressable into its applications, each showing whether you have access before you ask" over="the orbiting nodes as background art only|a separate nodes screen elsewhere in the shell" by="you">
His words: *"look at the new tab page on the browser that I use. Stellar's like a star, two other
stars around it. And look how we have these connected nodes of these different applications
around stellar. And you hover around it and it shows the light. That represents a node. That's
why I want this new tab page to actually have other orbiting nodes in the distance in the
background as a part of the design."*

**And then the line that makes it a surface rather than wallpaper:** *"But it's not a part of the
design. You'll literally be able to click on the other nodes and see applications and stuff and
click into it — or if you have access, or see if you have access. That page will become like a
sliding, just like a three-dimensional depiction of the business with different nodes."*

**The visual exists; what it has never had is meaning.** The centre spark with its satellites is
the page he uses every day. This makes each satellite an address, the distance ring a node, and
pressing one a navigation into that node's applications.

**The access gradient is the load-bearing half — honesty over comfort, applied to a picture.** A
node you cannot reach still APPEARS and says so. Hiding what you cannot reach makes an absence
indistinguishable from a node that simply is not there, which is the dishonesty this system
refuses everywhere else; a surface showing a locked door is telling the truth.

**This page is `n5` rendered** — the harness as identity, connections and policy, seen as a shape
instead of read about. Which means it is a CONSUMER of this room's unfinished answer: it cannot
be drawn before a node's identity, and what a grant says about one, are settled here.
</decision>

<decision label="The chat carries its own world — codebase, documents, everything — and that world may be on another NODE" id="n9" owner="you" state="decided" chose="the hovering chat carries its companions — codebase, documents, board, commands — over any page AND across a node boundary, so a chat floating above what you are doing is a window onto another machine's folder; the transport this needs is this room's to design" over="the companions stay in SystemView's own window|companions locally only, never across a node" by="you">
His words: *"Imagine I'm at one of my computers. I go to another computer. When I'm seeing
SystemView chat, or whatever the agent might be — it's the floating chat. It has its codebase
with it. It has to show documents, everything. I might be on one computer and that agent, when I
look at his codebase in the floating chat, I'm looking at another computer. I can look through
the files. I can not have access to them."*

**And the form of it, plainly:** *"I could go on any computer — imagine talking with a floating
chat, or opening up a floating chat, looking at the chat, looking at the codebase and all the
documents, floating above whatever you're on is another computer, is a folder in another
computer. Come on now, let's fire."*

**Three rungs of access, not two.** *"I might pop up to somebody else's computer and they open
that codebase and it's like — it's only the agent, it's only the chat, and you can talk,
whatever. But imagine you do have access to it."* So: talk to the agent and see no tree at all ·
see the tree with its contents refused · real access. The same shape as `n8`'s locked node and
the same shape a grant will have to answer.

**What this does to `n1`.** The chat channel is not thin — it is how a person SEES a node, not
only how they talk to it. The shell is still how you ACT; the chat is now also how you LOOK, and
it is the only channel a person uses without a terminal.

**Why it is reachable now when it was not before.** The companions were previously parked because
they rendered inside a frame while their data came from a hub service only SystemView's own window
hands in. **That frame is gone** — the hovering chat was rebuilt as a transparent, frameless,
pass-through, tab-bound overlay window that hosts the component unchanged above any page, and the
chat itself is a library component that summons into any host with its full behaviour. So what
remains is purely the transport — and a transport that must cross a node boundary for this room
is the same transport, reached twice.

**Also his, and it is the side panel too:** *"codebases and all that should be able to pop up in
the side panel and in the floating chat."*
</decision>

<decision label="One direction between the shell and SystemView — autobot CONSUMES, SystemView PUBLISHES" id="n10" owner="systemview-test" state="decided" chose="autobot depends on SystemView and never the reverse: the chat, the codebase panel, the documents and every companion are SystemView library components that autobot hosts — one package, one direction, nothing defined in the shell and borrowed back" over="SystemView gets the chat from autobot because the shell is where it is mounted|both directions as today, each repo holding half a component" by="systemview-test">
He named the requirement and left the direction open: *"either autobot needs to use SystemView
directly because it's built in, or SystemView is supposed to get it from autobot — because, I
mean, it needs to be one direction. We need to stop doing this."*

**Made while building, recorded here so it can be walked back.** The answer comes from his own
requirement one sentence earlier: he wants the agent chat to show up in ANY window. A component
the window must ask the shell for can only exist where the shell is — so sourcing it from autobot
forecloses the thing the component library exists for. Published the other way round, the chat is
an artifact: SystemView builds it, the package carries it, and autobot is one host among the
component library, the Stellar page, the side panel, the overlay, and whatever node renders it
next.

**It matches what is already true, which makes this a discipline problem rather than a
migration.** The published package exists, the components grant exists, and the chat is already a
library component by design. What has not held is the discipline — pieces of the chat's chrome
have been defined shell-side and consumed back, which is the bidirectional habit he is calling
out.

**And it reduces to a rule that can be checked:** nothing in autobot's `electron/` defines a
component SystemView renders. A component used by both lives in SystemView and travels by the
package.
</decision>

## How the thing is built and distributed

`n4` already says how a CHANGE travels. This is the other half he asked about: what is actually
installed on a node in the first place.

<decision label="The harness is the only download — everything it runs is content that arrives by git" id="n11" owner="you" state="decided" chose="a notarized direct download for the shell, updating rarely and restarting to do it; everything it RUNS — apps, agents, skills, projects, documents, SystemView itself — arriving by git and n4's distribution node, continuously, with no restart" over="everything by git, no download, every user a developer|apps shipped only inside a platform version|an app-store distribution" by="you">
His question: *"Is the application built and downloaded off the app store, like the Electron
harness? Or does it need to remain open? … Can it also do both?"* And his own answer: *"platform
updates coming through the distributed system, the rest which is built by the application goes
through git — where you still get your ever-evolving software system… then as a company we'd be
using it more than anyone, so we would push out the changes that get pulled into a platform."*

**The line is the thing that RUNS versus the things it RUNS.** `n5` already made SystemView an
application ON the platform; the consequence had not been drawn: **a SystemView update is not a
platform release.** Most of this system is content the harness loads, so it never touches the
download channel at all — which is what makes one rare channel and one continuous channel
affordable rather than contradictory.

**It already does both, and the seam is drawn in code.** `electron/` needs a shell restart because
node caches the file; the window does not — it polls the served bundle and swaps itself, held
until the tab is hidden or ninety seconds idle. So "can it do both" is not a design to invent: a
downloaded shell that restarts rarely, hosting content that never has to.

**The app store is not a door.** A process that spawns agent sessions, opens shells and reads the
whole filesystem cannot be sandboxed to its rules. Notarized direct download is the ordinary road
and costs nothing here. Nothing to undo either: measured 2026-12-23, the harness has no packaging
at all — no builder, no updater, no notarize config, `npm start` is `node electron/launch.js`
against a git checkout.

**Who it is for does not change the build — `n5` already answered it.** He asked whether this is
for him, the people he works with, or everybody. The axis that matters is whether a node AUTHORS
or CONSUMES, and that is `n5`'s table, not a new mechanism: *"may this node pull the release"* is
one row of it. The company authors and is the release source; a customer consumes. Same code,
different grant.

**One push-back.** Promoting what the company runs cannot mean a snapshot of its git state — that
state is mid-sentence most of the time. A release needs a MARK saying *this commit is a platform*,
or it means shipping whatever was on disk at four in the morning.
</decision>

## One build, many roles

<decision label="A node is ONE build and its role is CONFIGURATION — every node carries every capability" id="n12" owner="you" state="decided" chose="one install carrying all the capabilities, with configuration deciding which a given node performs — validator, distributor, headless, authoring or consuming are flags, not editions" over="a separate headless build|a distinct server build for the central node|per-role packages" by="you">
His words: *"Configurable — think about that, it would make sense even if you look at our
document… it's not like any node could eventually be like any other node. Most likely it wouldn't
happen, but the capabilities did."*

**And the proof he points at is `n4`, which already needs this to work.** *"If you got a central
node for distributing updates after they've been verified… everyone has that central area they
can download from. Well, that central node can easily switch to another node. And it should be
simple, because everyone is mostly up to date at most times, right?"*

That switch is only trivial if the central node was never special software. One build means any
node can take the role tomorrow, and the reason it is cheap is his: everyone is mostly current, so
a node already holds the bytes the role needs.

**It hardens `n4` rather than restating it.** That decision argued the distribution node has no
POWER, because nothing is ever submitted to it. This adds that it has no special BUILD either — so
it cannot become an authority by being the only thing that can do the job. Two independent
reasons, which is what makes "a mandatory central server is not part of the concept" hold under
pressure.

**Reachable-while-the-application-is-closed is one of these flags.** That is the question this
answers: not a separate product and not a mandatory daemon — a capability every node carries and
each one turns on or leaves off.

**And it is already how this system is built, which is the strongest argument for it.** Agents are
slots and definitions over one harness; apps are registry rows with a capability list; a windowless
shell is a flag the smokes already use. Nothing here has ever shipped as an edition.
</decision>

<decision label="The headless node is a separate process we write — a second door over the same capability modules, not a second implementation" id="n13" owner="you" state="decided" chose="a script or process of our own, runnable anywhere, outside the electron shell, carrying the harness capabilities except the ones that need a human at a machine" over="a cut-down electron build running windowless|a reimplementation of the capabilities for servers" by="you">
His words: *"Headless nodes imply that there is some sort of script or process that we create that
we can run elsewhere, that's separate from the electron shell, right? Capabilities, except for
what would come with the actual harness, right?"*

**Yes — a door, not a second implementation.** A capability and the transport that exposes it are
different things, so a headless node opens another door onto the same functionality rather than
rewriting it for servers. That is what makes `n12` mean anything in practice: one build, and the
role is which doors you open.

**The current layout is a STARTING INVENTORY and nothing more — see `n15`.** Measured 2026-12-23
across `electron/apps/`: 25 modules, 8 requiring electron, 7 of those 8 being `-host.cjs`, the
preload or the launcher. That is a useful picture of where the code sits today and it is not a
verdict on where anything belongs — `dictation.cjs` requiring electron is a fact about how
dictation was written, not evidence that a microphone belongs to the GUI. Which modules are
genuinely door-and-capability versus wrongly fused is the catalogue's answer, not this
measurement's.

**What a node carries is decided by WHAT THE MACHINE IS, never by a fixed exclusion list.**
`context`, `files`, `jobs`, `vectors`, `terminal`, `projects`, `auth`, `agents` and `systemlynx`
travel untouched to anything. The rest are not platform-versus-headless — they are
has-a-screen-and-a-microphone: `launcher` is exactly what opens a page on a computer with a
display, `voice` needs speakers, `dictation` needs a mic, component hosting needs a page. A
machine with those carries them; a server does not. **So "headless" is not a tier — it is a
machine with no screen**, and the same build asks the machine what it has.

**And the hub is the precedent for the shape** — spawned to be the thing, not owned, outliving the
window (his call on RFC-001 q2). A headless node is that pattern applied to the whole capability
set instead of one service.
</decision>

<decision label="Configurable is the REQUIREMENT, not a convenience — one house and one business are the same mechanism" id="n14" owner="you" state="decided" chose="configuration is the architecture: the same build serves a multi-organization business and one person with five computers at home, because what a node offers is configured per node rather than designed per deployment" over="a business product with a personal mode bolted on|separate editions per deployment shape" by="you">
His words: *"This is not just connected nodes in an organization. It could be me by myself with my
five computers at home. If I say, yo, go put on the basketball game on computer five, go to that
website on computer four — it's the same fucking shit… it's all configurable, and it has to be
configurable, because these are different rooms and different organizations, or your personal
home."*

**This is why `n12` is load-bearing rather than tidy.** Configuration is not there to save
packaging effort; it is there because the deployments are genuinely unalike and the mechanism is
not. A company with rooms, a single room, and a house with five machines want different things
turned on and the same software underneath.

**AND THE HOME CASE IS A DIFFERENT KIND OF NODE THAN THIS ROOM HAD BEEN IMAGINING.** Every node
pictured here so far was a development machine — it holds a repo, it can run `yarn verify`, it
validates. Computer five holds nothing and validates nothing; it has a screen and speakers, and
what you reach it FOR is to put something on it. That is `G5`'s second clause arriving as an
ordinary case rather than an advanced one, and it is also the reason the capability set has to be
asked of the machine (`n13`) instead of declared by a tier.

**It also dissolves a split I had made.** I had the open question as three things — reach an agent,
reach for an update, reach to visit — and his answer is that it is one: *"who gives a fuck about
talking to an agent… yeah, all those things matter, but again, that's all configurable."* What a
node can be reached FOR is whatever it has turned on. Not three features; one grant question.

**Which puts configuration and permission on the same table from two sides.** Configuration says
what this node OFFERS; `G6`'s rule — permission deriving from organizational position, applied by
the destination — says who may USE it. One is the door's existence, the other is the key. That is
the same primitive `n5` already named, arriving from a third direction.
</decision>

<decision label="FIRST you catalogue the functionality and put it where it belongs — today's layout is an artifact, not a design" id="n15" owner="you" state="decided" chose="a catalogue of every application and every piece of functionality, deciding where each one BELONGS and what is genuinely part of what, resolved before anything is bundled — so that when the parts are bundled, the parts that go together go together" over="reading today's separation as the design and building the bundles around it" by="you">
**His correction, and it lands on the method rather than on any one answer:** *"One of the first
things you do is you look at all the applications and look at all the functionality and you see
which ones are supposed to be bundled where, which are supposed to be actually really part of the
application. The first thing you do is you get the functionality in the right place, so that when
you do bundle the different parts, the parts that's supposed to go, go with it. You don't look at
it and assume that — oh, this is how we work today, because this is separate from this and that is
separate from that. Well, that's something we would have to catalogue and resolve in this
process."*

**What it corrects, concretely, is reasoning that appears above in this very room.** `n13` measured
`electron/apps/` and found 8 of 25 modules requiring electron, 7 of them `-host` doors — and then
used that as the shape of the thing. But that split is **where the code happened to land**, not a
value decision anybody made. `dictation.cjs` requiring electron is a fact about how dictation was
written; it is not evidence that a microphone capability belongs to the GUI. Same for the agent
session living in the electron main process: that is a placement to resolve, not a constraint to
design around.

**The measurement still stands as a measurement — it is the INFERENCE that was wrong.** 8 of 25 is
the current state and useful as a starting inventory. What it cannot tell you is where anything
SHOULD be, and reading it that way quietly makes today's accidents into tomorrow's architecture.

**So the catalogue is a real piece of work and it comes before the bundling.** For every
application and every capability: what is it, what does it genuinely belong to, which bundle does
it ship in, and what has to move. The output is the thing `n11`, `n12` and `n13` all assume and
none of them has — a defensible answer to what is in the download, what is in a headless node, and
what is an application on top.

**And it is the natural first objective when this room is cut into an arc**, because every other
objective inherits its answer.
</decision>

<decision label="Headless is MEMBERSHIP without an agent — and plain SSH is access, not membership" id="n16" owner="you" state="decided" chose="a headless node is a computer that is part of the system without running an agent: it runs the small thing of ours that carries a node identity and follows the connection procedure, abstracted away — so membership comes from our key and the organization behind it, never from whoever holds an SSH credential" over="headless as an agent host with no window|plain SSH as the membership mechanism" by="you">
**His definition, arrived at in the conversation:** *"What headless really is, in our case, is a
computer that doesn't run an agent but is connected to our node. But it would probably have to run
some sort of something from us to follow our procedures for connecting, which should be abstracted
away."*

**And the argument that makes it precise — SSH is access, not membership:** *"Yeah, I can SSH, I
can get into a computer, and then I can sit there and tell the agents here connect to SSH. But
that's just you connecting to SSH. That's not a room with a key. I mean, it does have a key, but
the key's not tied to our system and what organization you're a part of."*

**That is the whole distinction, and `n1` is where it bites.** `n1` settled that acting on another
node is a shell, and that `ssh host command` already rides the open `mcpServers` seam with no
harness change. True, and it makes a box REACHABLE. It does not make it a MEMBER: nothing in that
path says which node this is, which organization it belongs to, or what position decides its
permissions. The SSH key authorises the connection and carries none of the things `n5` says the
harness exists to hold.

**So a headless node is smaller than an agent host, and that was my misreading.** I had answered
the previous question assuming headless meant running agents without a window, which led to
extracting a whole capability host. A TV or an object-storage box runs no agent at all. What it
runs is the minimum that makes it one of ours — a node identity, and the connection procedure —
and that is a far smaller object than SystemView, which is exactly what `G4` said from the start.

**It also separates two things `n12` had treated as one dial.** Running an agent and being a member
are different configurations, not degrees of the same one: every node is a member, and only some
host agents. The TV is a member that hosts nothing.

**And "abstracted away" is a requirement, not a nicety.** If joining means hand-rolling SSH
credentials, the key is the operator's and membership is whatever the filesystem happens to allow —
which is the opposite of permission deriving from organizational position (`G6`).
</decision>

<decision label="Going THROUGH the system is what controls which rooms — the unit of access is a door, not a machine" id="n17" owner="you" state="decided" chose="access is facilitated by the thing a node runs, so every reach is a grant check the destination makes per door; getting into the building and getting into a room are separate decisions" over="an SSH connection plus OS-level restriction (a confined user, a chroot)" by="you">
**His words, completing `n16`:** *"It facilitates the access, identity, join procedure. And when
you say facilitate the access — yes, that's why you're not just SSHing normally, you're going
through the system. The plan already spoke about it, but that's how you control, once you do get
into that building, what rooms you can get into."*

**THE UNIT IS THE WHOLE ARGUMENT.** SSH's unit of access is the MACHINE: you are in or you are not,
and everything after that is the operating system's opinion. The unit here is the DOOR. Because
the reach is facilitated by something of ours, every access is a pair the destination evaluates —
*this identity, that door* — which is `n5`'s primitive, not a new mechanism. Getting into the
building and getting into a room become separate decisions, which is precisely what a raw shell
cannot express.

**This answers the half of `G6` that was open.** His rule was always that permission derives from
organizational position and is applied by the DESTINATION; what was unsettled was how a node
enforces it. The outside notes recommended a restricted OS user. That is the wrong layer: a
confined user still hands out machine-shaped access and knows nothing about organizations, so the
destination would be enforcing with a tool that cannot see what it is enforcing. The facilitator
can, because it is the thing that knows the identity.

**A CONSEQUENCE, and it is mine rather than his — recorded here to be walked back.** If a raw SSH
key still opens the same box directly, the facilitator is decorative: the room control only holds
on the path that goes through it. So either membership is the only way in for nodes the
organization vouches for, or the system's guarantee has to be stated narrowly — *these doors are
controlled, the machine itself is whoever holds a credential.* I think the first is what he means
by a room with a key tied to the system, but he has not said it and it has real operational cost.
</decision>

## SystemView graduates into its own name

<decision label="SystemView is the VIEW of the system, not the IDE — one page in two states, nodes and documents as its two subjects" id="n18" owner="you" state="decided" chose="SystemView IS that page — the same application in a stripped state, chrome hidden by state rather than cut as a second route, as mundane as the new tab page and what you land on when you are nowhere in the system; and the new-tab variants collapse to the one that becomes the node view" over="the document interface getting its own browser-level page|the document interface staying only a tab inside the IDE, reachable no other way" by="you">
**His words:** *"Now SystemView can graduate further into what its namesake says it is… there's a
page that only has it — without the chat and the tests and stuff. Because look at that: document
interface, searching, navigating… So now SystemView really serves the entire application. It
becomes as mundane as a page as the new tab page for the browser."*

**And the line that makes it architecture rather than a page split:** *"When you think about it
with the whole connection vision across organizations, it becomes a similar interface. I could be
looking at this new tab page accessing other machines. That search page could be on a different
machine. I could navigate the machines — becomes a similar interface. SystemView. For its
namesake."*

**IT IS A STATE, NOT A ROUTE — and that is the whole of how it gets built.** *"This whole different
route is not necessary… we'll just make the system view that page. The chat will be hidden, panel
will be hidden… we don't have to cut a different page and duplicate that."* So the mundane page and
the IDE are one application at two settings of its own chrome: nothing is duplicated, nothing has
to be kept in step, and every door the stripped state offers is already in the page it is standing
in. What he is after is the arrival: *"that page that I really like was just that blank page…
This can still be that page that everyone gets used to for when you're nowhere in the system."*
Being nowhere in the system is the condition that selects the state.

**ONE INTERFACE, TWO ENUMERATIONS.** The node view enumerates NODES (`n8`); the stripped state
enumerates DOCUMENTS AND FILES. Both answer a single question — what is out there, and can I get
at it — and both carry the same access gradient: visible · visible and refused · open. That is
`n8`'s locked node and `n9`'s three rungs turning out to be one shape with the subject swapped,
which is why it reads as "a similar interface" rather than as an analogy.

**It takes `n5` one step further.** `n5` settled that SystemView is an application ON the platform.
This settles what the application is FOR: viewing the system. The editor, the tests, the chat are
doors off a view, not the thing itself — which is the sense in which the name was always ahead of
the product.

**The new-tab variants collapse.** Measured: `home-a`, `home-b` and `home-c` all exist and
`main.cjs:2526` rolls randomly between them. His call — *"those other variations are going to go
away"* — leaves `home-c`, the centre spark with its satellites, as the one page, which is then what
grows the orbiting nodes of `n8`. The depiction is not decoration and he has now said what it
depicts twice: *"how Stellar is connected to all of these applications that run your business."*

**WHAT MUNDANE COSTS, and it is a constraint rather than a preference — mine, recorded to be
walked back.** A page at new-tab grade has to paint instantly, so the stripped state cannot boot
the IDE's machinery to list anything. Today these surfaces read the hub's document registry and the
window's own state; if the landing state needs the hub awake before it can show a thing, it is not
mundane, it is the IDE with a narrow door. Being one application rather than two routes does not
soften this — it sharpens it, because the same code now has to come up cheap in one state and
fully-armed in the other. That is `n9`'s unresolved transport arriving with a harder deadline, and
it is the thing most likely to decide whether this state is real.

**A door he offered and I would keep narrow.** *"If dashboard and stuff is there, it just navigates
the page into SystemView. How we work is there, it navigates the page into SystemView, but it
could optionally not show depending on the state of the system."* Conditional visibility is right
and is the honesty rule again. The risk is only that doors accumulate: a mundane state that is
mostly launcher has stopped being a view. His call, left as he said it.
</decision>

<decision label="The proving slice is the SMALLEST DEMONSTRATION that the OOS is more than its parts — and he already named it" id="n21" owner="systemview-test" state="decided" chose="the arc cuts its first slices against one demonstration: from the new-tab node view, reach another node and act on it — his own sentence, 'go put the basketball game on computer five' — one gesture crossing both surfaces (the node view to navigate, the reached node's own doors to act)" over="shipping node mechanisms piecemeal with no single moment that shows the organization-as-computer thesis working" by="systemview-test">
Folded from the 2026-12-27 OOS meeting notes (`meetings/`), whose best question was *"what is the
smallest demonstration that communicates why the OOS is more than the sum of its subsystems?"* The
room had eighteen decisions and no proving criterion; his household example was already the demo,
unnamed. Recorded by me as capture, walkable back if the arc wants a different first proof.
</decision>

<decision label="Outbound-only nodes are REAL and need a rendezvous — a node behind a router must still be reachable" id="n22" owner="systemview-test" state="decided" chose="the node layer must serve machines that can dial OUT but cannot receive: such a node keeps an outbound connection standing to a reachable point (a rendezvous — adjacent to n4's distribution node but a distinct requirement), and reaches arriving at it ride that standing connection back" over="assuming every node is addressable (false for most home machines behind NAT)|treating reachability per node as a deployment chore rather than a designed mechanism" by="systemview-test">
Folded from the SSH tunneling notes (`meetings/`), whose reverse-forwarding section surfaced what
the room was silent on. The transport that implements it is the node layer's choice per topology
(`n20`); the REQUIREMENT is what this records: a node that cannot be dialed is still a member, or
half the household's machines are not in the household.
</decision>

<decision label="A node's ORBITS are its applications, a locked node hides the count and shows the node — and the orbited mark is the second Stellar logo" id="n23" owner="you" state="decided" chose="the depiction rule for a node anywhere it is drawn: its orbits literally represent its applications (a pip per application riding them), and the access gradient is drawn in that geometry — a locked node keeps its orbits with NOTHING on them, so you see the node and never its count; and the IDENTITY: there are two Stellar logos — the bare mark, and the node icon (the mark wearing orbits with pips), with the distance miniatures kept as graphics for the websites" over="nodes as bare glints with text labels carrying the meaning|hiding a locked node outright|one logo" by="you">
His words, judging the first candidates (2026-12-27): *"I like how the nodes have orbits, and
the orbits can literally represent the applications — running on it, or that want to be
unlocked, so you don't see how many applications I have [when it's] locked to you, but you're
gonna see it."* And on the mark: *"the icon with the orbits around it, that whole thing — that's
a full stellar logo, because it has the middle, but it also shows the nodes… the one that's
already the logo and the corner icon — those are the two logos. But the distance ones can be
nice graphics as well, captured alone to eventually put on the websites."*

This is `n8`'s access gradient given its drawing: access is read off geometry before any word —
orbits populated, orbits thinned, orbits empty — and the emptiness is the honesty, because a
locked node's application count is exactly what access would have bought. The logos and the
site graphics live in autobot `brand/` (`stellar-logos.html` is the geometry, `capture.cjs`
regenerates the PNGs on transparent, dark and light grounds).
</decision>

## What is still open

- **Where an agent SESSION belongs** — one entry on `n15`'s catalogue, named here because it is the
  sharpest. The SDK `query()` sits in the electron main process today, so a session dies with the
  window while the hub outlives it. That is a placement nobody chose, and the question is not how
  to work around it but where a session SHOULD live given that a node may be reachable with no
  window at all.
- **What MARKS a commit as a platform release.** `n11` promotes what already ran; nothing yet says
  which commit that is. A tag, a pressed decision in a document, a green gate — unargued.
- **The connection wears a color.** His note, flagged separate on 2026-12-27 while judging the
  node-view candidates: *"when we go into an application on a different node, the tab and the
  browser would probably be a different color — green and red and brown orange — depending on
  the connection or whatever."* The browser chrome tinted by whose node you are inside and what
  the connection is — unargued, parked here so it is not re-invented.
- **Write contention across nodes, which is all that survives of the split worry.** Not context —
  `n3` closed that. Two agents writing the same files is the ordinary delegation hazard, and the
  existing answer (disjoint files, or a worktree each) has never been tried across a node
  boundary. Worth one measurement before it is assumed to carry.
- **G3's remainder.** `n2` answered the data half — each application owns its storage, and what
  crosses is a change in one of the three scopes, `n4` captured the procedure that carries it, and
  `n6` answers which protocol a change takes. Still unargued: continuous development.
- **G4 — what the droppable headless node actually IS.** He is explicit that it may not be
  SystemView and may not even need a CLI. Nothing is decided; the requirement is that standing one
  up is trivial, and that requirement has killed architectures before (it is part of what killed
  the mesh).
- **G5's second clause, and it is now HALF answered.** *"See the application open in multiple
  windows, or one driving one without the application"* is a surface rendered from another node's
  state, and RFC-080 already says *"whatever channel connect settles on must be able to carry a
  transport the components sit on."* `n1` now names the first real instance — the chat's
  companions, rendering another node's codebase and documents — so the transport has a concrete
  consumer instead of a hypothetical one. What is still unargued is the transport itself, and it
  is this room's to design because both the chat and its companions ride it.
- **G6's enforcement has its LAYER but not its table.** `n17` settles that enforcement rides the
  facilitator rather than a confined OS user, so the unit is a door and the destination does the
  checking. What is still missing is the thing every one of these decisions now waits on: a grant
  that answers *"may this IDENTITY use this door"* rather than *"may this APPLICATION use this
  namespace"*. Five decisions in this room assume it exists.
