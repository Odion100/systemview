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

## What an agent IS, field by field — and what a preset holds of it

Measured across all nine defs in `~/.autobot/agents/`. The left two columns define an agent; the
right column is the preset.

| field | what it is | in the preset |
|---|---|---|
| `id` | the agent's ADDRESS. Every hook, grant, run and worklist compares ids, never display names — so this is the one field a rename must never touch | **no** — asked at spawn, and refused if it already exists |
| `name` | what the window calls it | **no** — asked |
| `projectCode` | the project this agent owns and answers for; decides which board, which registry, which documents are "its" | **no** — asked |
| `cwd` | the folder its shell and its reads start in | **no** — asked |
| `permissionMode` | how far it may act without being asked. All nine on this machine are `bypassPermissions` | **yes**, verbatim |
| `def.description` | one line naming what THIS agent is — read in the agent list | **no** — asked, because it names the agent and not the shape |
| `def.prompt` | **the role document**: who it is, what it owns, what it owes, who it works with. The whole of what makes an expert an expert, and the only field whose value is prose | **yes** — this is the preset's body |
| `def.hooks` | the hooks it carries, by name. A hook exists for everybody and fires for nobody until an agent carries it, so this list is a standing behaviour | **yes** |
| `def.chores` | its standing procedures — what it is expected to keep current, due again each period | **yes** |
| `def.mcpServers` | the MCP servers it can reach | **yes** |
| `createdAt` · `updatedAt` | stamps | **neither** — the create verb writes them |
| `adopted` | marks a def captured from a running session rather than authored, so the panel can say "adopted, not yet configured" | **neither** |

**So a preset is five fields and a role document, and the spawn form asks five.** That is the whole
mechanism — which is why this stays a planning report and never becomes an RFC.

**Two corrections to the proposal below.** It names `skills`, `tools`, `model` and `effort` as part
of a def — **none of those appear in any def on disk**, so the carried-skills list is not stored
here and a preset cannot carry one until that is chased. And `def.prompt` is on six of nine agents
rather than all: a def with no prompt is a real shape, so a preset whose whole value is the prompt
is a preset of the six.

## The proposal

**A template is a def with the identity blanked.** Everything that makes an agent an EXPERT — the
role prompt's shape, the carried skills, tools, model, effort — minus everything that makes it THIS
agent: id, name, projectCode, cwd, and the role prompt's specifics. Spawning = template + the
identity answers → a complete `agents/<id>.json`, written by a new `agent:create` verb that refuses
an id it already knows (the skill-create symmetry).

**autobot owns both verbs; the window is the place you stand.** The agents page (beside the
"defining agents" walkthrough that already lives there) gains the template shelf: create a template,
edit one, and **spawn** — a form asking only the blanks. SystemView adds no store of its own; the
surface reads and writes autobot's, like skills and hooks already do.

::::decision[Where templates live]{id=d-store state=open owner=odion}
Two honest shapes. The body of an expert — the role prompt — is a DOCUMENT, and documents here are
markdown, which argues for templates being readable files rather than json blobs.

:::question[Template store shape]{id=q-store options="~/.autobot/agents/templates/<name>.json — the def shape verbatim, blanks marked|~/.autobot/agents/templates/<name>/ — a folder: template.json for fields + prompt.md as markdown|a def flagged template:true in the agents dir itself"}
The folder form keeps the role prompt editable as a document (and diffable); the flat json is the
smallest build; the flag-on-def reuses everything but makes the agent list carry non-agents.
:::
::::

::::decision[What a spawn creates]{id=d-spawn state=open owner=odion}
The def alone is inert — something must make it a live agent.

:::question[Spawn depth]{id=q-spawn options="the def only — it appears in the agents list and he opens its first session himself|def + session: spawning also opens the first session, so a spawned agent is immediately alive"}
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

## What this is not

Not subagents (those are in-process, brief-fed, and already exist), not the connect arc's clone
form (sending an agent elsewhere is a different mechanism with its own planning), and not a
SystemView-side store — autobot owns the functionality, his sentence.

## DECIDE HERE

- `q-store` — where templates live
- `q-spawn` — what a spawn creates
- the second manager's aim, said at spawn time

*(this file: `/Users/odionedwards/Systemly/systemview/meetings/2026-11-16-expert-agents.md`)*
