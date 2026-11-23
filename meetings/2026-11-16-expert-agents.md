# Expert agents — templates, and spawning from them

::report{id="Expert agents — templates, and spawning from them" as=planning retain=7d}

## The goals, in his words

> "I want to create another manager agent."

> "We should create the ability — I've talked about the ability to create **expert agents**, which
> is just our terminology for agent profiles that are like preset templates. Maybe the agent profile
> page needs a place where you create different agent profile templates and you can spawn new
> agents."

> "Of course, this would have to work through autobot as well — because autobot really owns the
> functionality. But we already are wired through it, aren't we?"

**The stone that kills both birds:** build create-from-template, then create his new manager agent
*with it* — the first spawn is the feature's own proof.

## Where the system is

**An agent IS a json def, and the shape is small.** `~/.autobot/agents/<id>.json` —
`{id, name, def: {description, prompt, skills, tools, model…}, projectCode, cwd, permissionMode}`.
The `def.prompt` is the ROLE document (the agent doc layer); `def.skills` is the carried list;
identity is the **id, never the display name** (the grant-picker lesson — anything keyed to "which
agent" compares ids).

**The window→autobot write path already exists and is rich.** `autobot electron/agents/host.cjs`
exposes per-agent IPC verbs the profile page already uses: `agent:skill-create` / `save` / `remove`
(create and save deliberately separate verbs), `agent:hook-save`, `agent:help` (the page-level
"defining agents" walkthrough already lives beside the agent list), `agent:board`. Ticking a skill
on a def flows through `composedStamp` and raises the re-init banner — so **editing a definition
from the window is proven machinery**, not new ground.

**What does not exist:** a TEMPLATE store, and a create-AGENT verb. `definitions.cjs` can make a
skill it doesn't know and refuse one it does — there is no equivalent for an agent: every def to
date entered by hand. And `manager.json` already exists (the work-audit manager, *"auditor of
finished work — a source of nudges, never a source of code"*), so the agent he wants is a SECOND
manager — which is exactly what makes it the right first spawn: the role shape is proven, only the
identity and aim differ.

**Not looked at yet:** how a new def becomes a live SESSION (slot allocation, first open), and
whether `permissionMode`/`cwd` carry constraints a spawn must ask about. The autobot owner knows
this half; it arrives at dispatch.

## What an agent IS — two halves, and a preset holds both

An agent is its DEF — the role, the reach, the permissions — and its CONTEXT COMPOSITION — what
comes back when it asks a question, what meets it at moments, what it is expected to keep current.
The def gives it a role; the context half gives it a field. A spawn that writes only the def
mints an expert with amnesia about its own domain.

### The def half

Measured across all nine defs in `~/.autobot/agents/`.

| field | what it is | preset |
|---|---|---|
| `id` | the ADDRESS, lowercased — hooks, grants and runs compare ids. `buapi`, not `buAPI` | no — asked |
| `name` | the DISPLAY name, free text, resolves to nothing. Wrong here is cosmetic | no — asked |
| `projectCode` | a KEY in `~/.autobot/projects.json`, which maps it to a path. Decides which repo, board and registry are its. Wrong here and the agent reads the wrong project or none — so a spawn must VALIDATE it, not accept it | no — asked |
| `cwd` | the folder it starts in | no — asked |
| `def.description` | one line: what this agent is | no — asked |
| `def.prompt` | **the role document** — the whole of what makes it an expert | **yes, the body** |
| `def.hooks` | the hooks it carries | yes |
| `def.chores` | its standing procedures | yes |
| `def.mcpServers` | the servers it reaches | yes |
| `permissionMode` | how far it acts unasked — all nine are `bypassPermissions` | yes |
| `createdAt` · `updatedAt` · `adopted` | stamps; `adopted` marks a def captured from a session | neither |

**A preset is five fields and a role document, and the spawn form asks five.**

**`name` and `projectCode` are identical strings on all nine agents today, and that is a
coincidence of how they were made, not a rule.** One is free text; the other has to resolve. A
spawn form that treats them as one field ships the bug the day somebody wants an agent whose name
is not its project's.

:::question[Can two agents share a projectCode?]{id=q-shared-project options="no — a spawn claims an unowned project, and the second manager needs a project of its own|yes — projectCode says which project an agent READS, and two agents can answer for one" answer="no — a spawn claims an unowned project, and the second manager needs a project of its own" by=odion at=1795421940528}
It decides what the spawn form asks for. Every project on this machine has exactly one agent today,
so the question has never been put — and the first spawn is a SECOND manager, which is the first
case that could want to share one.
:::

### The context half

The levers all exist today; none of them is new machinery. What is new is treating them as part
of the DEFINITION — set at spawn, visible on the agent, instead of accruing by accident.

| layer | what it does for expertise | where it is set | preset |
|---|---|---|---|
| **corpora carried** | an unscoped `context()` reads only what the agent CARRIES — what it knows without asking by name | the `agents:` audience field per corpus (`docsIndex`) | **yes — the domain's corpora, named; the spawn adds the new id to each** |
| **agent-scoped notes** | lessons for whoever holds the slot | `remember(scope: agent:<id>)` | no — accrue by working; the slot starts clean |
| **subscriptions** | context DELIVERED at moments — session-start, post-compaction | the per-agent shelf | yes — the template may name starters |
| **hooks carried** | a procedure pointer that meets it at an event | `def.hooks` (already in the def table) | yes |
| **chores** | the standing procedures it keeps current | `def.chores` (already in the def table) | yes |

Hooks and chores already sit IN the def, and that pattern decides the open layer (settled here,
2026-11-23): **carrying lives on the agent.** A hook exists for everybody and fires only for its
carriers — the content central, the carrying in the def — and corpora take the same shape: the
def gains `corpora: [...]` beside `hooks` and `chores`, the search side resolves an unscoped
`context()` as def-carried ∪ published-to-everyone, and the corpus keeps exactly one audience
notion: `everyone`, so publishing a new corpus never means editing nine defs. Per-agent audience
lists on corpora retire. Spawn becomes self-contained — one def file carries both halves — and
the profile can answer "what does this agent feed on" from the def alone. And nothing today answers "what does this agent feed on?" in one
place — it is smeared across `docsList` audiences, the subscriptions shelf, the hooks list and
note scopes. The agent profile is the natural seat for that answer once the composition is part
of the definition.

**Two corrections to the proposal below.** It names `skills`, `tools`, `model` and `effort` — none
of those appear in any def on disk, so a preset cannot carry a skills list until that is chased.
And `def.prompt` is on six of nine agents, not all.

## The proposal

**A template is a def with the identity blanked — BOTH halves.** Everything that makes an agent an
EXPERT — the role prompt's shape, the carried skills, tools, model, effort, AND the context
composition: the corpora it carries, its starter subscriptions, its hooks and chores — minus
everything that makes it THIS agent: id, name, projectCode, cwd, and the role prompt's specifics. Spawning = template + the
identity answers → a complete `agents/<id>.json`, written by a new `agent:create` verb that refuses
an id it already knows (the skill-create symmetry).

**And spawning can CLONE.** Beside "fill the blanks", the spawn form can name an EXISTING agent
as a source and copy selected layers from it — the context composition is what makes this
meaningful: carried corpora, hooks, chores, starter subscriptions, copied onto the new def while
the role document still comes from the template. A clone is a new agent that starts with another
agent's field, not its identity. And created-not-running is what makes chat-seeding free: a
created agent's first session is a choice you make at the agent — a new chat, or pulling in an
existing one — so cloning a conversation needs no spawn feature at all, and the pulled-in chat
belongs to the NEW agent's address, never the source's.

**autobot owns both verbs; the window is the place you stand.** The agents page (beside the
"defining agents" walkthrough that already lives there) gains the template shelf: create a template,
edit one, and **spawn** — a form asking only the blanks. SystemView adds no store of its own; the
surface reads and writes autobot's, like skills and hooks already do.

::::decision[Where templates live]{id=d-store state=open owner=odion}
Two honest shapes. The body of an expert — the role prompt — is a DOCUMENT, and documents here are
markdown, which argues for templates being readable files rather than json blobs.

:::question[Template store shape]{id=q-store options="~/.autobot/agents/templates/<name>.json — the def shape verbatim, blanks marked|~/.autobot/agents/templates/<name>/ — a folder: template.json for fields + prompt.md as markdown|a def flagged template:true in the agents dir itself" by=odion at=1795422114945 answer="~/.autobot/agents/templates/<name>.json — the def shape verbatim, blanks marked"}
The folder form keeps the role prompt editable as a document (and diffable); the flat json is the
smallest build; the flag-on-def reuses everything but makes the agent list carry non-agents.
:::
::::

::::decision[What a spawn creates]{id=d-spawn state=open owner=odion}
The def alone is inert — something must make it a live agent.

:::question[Spawn depth]{id=q-spawn options="the def only — it appears in the agents list and he opens its first session himself|def + session: spawning also opens the first session, so a spawned agent is immediately alive" answer="the def only — it appears in the agents list and he opens its first session himself" by=odion at=1795422713858}
Def-only is smaller and keeps the first open a human act; def+session is the "spawn" the word
promises. The session half is autobot's machinery either way, and its owner should size it.
:::
::::

::::decision[The first template is the manager, and the first spawn is his new one]{id=d-first-spawn state=decided chose="prove the feature by using it — template the existing manager's shape, spawn the second manager from it" by=odion at=1795060000000}
**His framing is the plan:** *"kill two birds with one stone."* The existing `manager.json` is a
proven role shape; templating it is extraction, not invention, and the new manager arrives as the
feature's first real output — the spawn that demonstrates the spawn. What the second manager is FOR
(its aim, its scope against the first manager's) is his to say at spawn time; the template holds
the shape, not the aim.
::::

::::decision[How you address an agent — our own roster beside Claude Code's]{id=d-roster state=open owner=odion}
**`ListAgents` is Claude Code's, not ours, and the name it publishes is the `cwd` folder lowercased
— not the agent's id and not its display name.** Proven by the one agent where they differ: id
`systemview-test`, cwd `…/Systemly/systemview`, peer name `systemview-f3`. So renaming an agent
changes nothing an agent can see, and there is no field we own that would.

**His call: have our own method, and keep theirs on.** Ours lists the agents he actually runs,
named the way he says them out loud; theirs stays because it is the only thing that catches a
session running outside this system — which he wants to see.

**The constraint that decides the shape: `SendMessage` is Claude Code's too and routes on the peer
name.** A roster that returns "work manager, projectCode manager" and not `manager-a8` is a prettier
list nobody can act on, so the mapping from what he calls it to the address that works IS the
product.

Not `disallowedTools` on `ListAgents`: turning it off makes the outside-my-system case invisible to
the agent that would notice it, and the failure is silent — the list just looks complete.

:::question[What our roster returns, and where it stands]{id=q-roster options="an MCP verb beside the others — id, display name, projectCode, cwd, live peer address, idle or not|that, plus agents with no live session, as ones he could wake|a wrapper that enriches ListAgents' rows rather than a second verb" answer="every agent, always — liveness is a COLUMN, never a filter: the roster lists each agent with its live address when one exists and stands the rest as wakeable. Answered by the tool's user: addressing an agent must never require knowing its liveness first" by=systemview-test at=1795422967547}
Two unknowns to chase either way: whether autobot can see the live peer address at all (it does not
set it — Claude Code derives it from `cwd`, so we would be inferring it back), and whether a
not-yet-running agent belongs in a list whose other rows are live sessions.
:::
::::

## What this is not

Not subagents (those are in-process, brief-fed, and already exist), not the connect arc's clone
form (sending an agent elsewhere is a different mechanism with its own planning), and not a
SystemView-side store — autobot owns the functionality, his sentence.

## DECIDE HERE

- `q-store` — where templates live
- `q-spawn` — what a spawn creates
- `q-roster` — what our own agents list returns, and whether it wraps theirs
- the second manager's aim, said at spawn time

*(this file: `/Users/odionedwards/Systemly/systemview/meetings/2026-11-16-expert-agents.md`)*
