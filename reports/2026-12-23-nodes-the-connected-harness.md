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
| **Organization** | **BLANK — zero occurrences in `electron/`.** Not thin: absent |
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

## What is still open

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
- **G6 decides the POLICY SOURCE and leaves the ENFORCEMENT open.** Permission deriving from
  organizational position, applied by the destination, is settled by him. HOW a node enforces it
  is not: the notes' §10 recommends a restricted OS user, and this harness already has capability
  grants — three tables, absence proved by construction — which I think is the better primitive
  here. I raised that and he has not answered it, so it stays open rather than being read as
  agreed.
