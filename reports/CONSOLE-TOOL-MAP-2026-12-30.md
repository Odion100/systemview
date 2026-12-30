# The console tool map — what is and is not SystemLynx

<report id="The console tool map — what is and is not SystemLynx" by="systemview-test" as="audit" retain="7d"/>

**The question this answers:** of every MCP tool an agent holds in this harness, which ones are
SystemLynx underneath — and therefore already composable in the console (RFC-105) instead of one
call at a time — and which ones are something else, and what that something else is. Counted
2026-12-30 by reading every handler in the five server files; the regenerating read is named per
table. Deliberately beyond RFC-105's scope: this is the whole tool surface, not the console's.

**The headline: 56 tools across five servers. 23 are console-composable today** (22 pure service
passthroughs + the console verb itself), **3 more have partial read mirrors** on the shell's
service face, **and 30 have no service door at all** — they are the harness talking to its own
files, and that is mostly deliberate.

| server | tools | console today | partial | no door |
|---|---|---|---|---|
| `mcp__systemview__*` | 24 | 20 | 1 (`lanes`) | 3 (`mark`, `sendUpdate`, `shot`) |
| `mcp__systemlynx__*` | 3 | 1 (`call`, for hub-registered targets) | 2 (`services`, `loadService`) | — |
| `mcp__context__*` | 22 | — | 3 reads (`context`, `concepts`, `docsList`) | 19 |
| `mcp__worklist__*` | 6 | — | — | 6 |
| `mcp__discovery__*` | 1 | — | — | 1 (raw MCP JSON-RPC, not SystemLynx) |

## The systemview server — almost all of it is the hub

Regenerate: read `autobot electron/agents/systemview.cjs` — every `hub(module, fn)` call POSTs to
`http://localhost:3000/systemview/api/<Module>/<fn>`, which is the SystemView SystemLynx service.
**The console route for every row marked hub:** `const sv = await use('systemview-test.Hub')`, then
`sv.<Module>.<fn>(args)` — the exact same door the tool calls.

| tool | backing | console today |
|---|---|---|
| `runTests` | hub `Agent.runTests` | yes |
| `runProofs` | hub `Agent.runProofs` | yes |
| `probe` | hub `Agent.probe` | yes — though in the console you'd just `use()` the target directly |
| `console` | `AutobotShell.Console.run` on :6110 | it IS the door |
| `projects` | hub `SystemView.getProjects` | yes |
| `logs` | hub `Agent.getLogs` | yes |
| `stats` | hub `Agent.stats` | yes |
| `reply` | hub `Agent.reply` | yes |
| `board` | hub `Agent.board` — **but the status-needs-at refusal is MCP-layer-only** | yes, minus the guard |
| `comments` | hub `Agent.comments` | yes |
| `nav` | hub `Agent.nav` | yes |
| `refresh` | hub `Agent.refresh` | yes |
| `act` | hub `Agent.act` | yes |
| `connect` / `disconnect` | hub `Agent.connect` / `.disconnect` | yes |
| `terminal` / `terminals` | hub `Agent.terminalRun` / `.terminalGrants` | yes |
| `documents` | hub `Agent.documents` | yes |
| `registry` | hub `Agent.documentsRegistry` | yes |
| `commitLinks` | hub `Agent.commitLinks` | yes |
| `lanes` | **mixed** — six hub calls interleaved with three in-process doors (`laneRuns`, bring-in/remove records) | the git half only |
| `mark` | **no door** — in-process file write (`markdown/write.cjs`) + ambient announce, bypasses the hub entirely | no |
| `sendUpdate` | **no door** — in-process `announceUpdate` → ambient emit | no |
| `shot` | **no door** — Electron `BrowserWindow` capture in the shell process | no |

## The systemlynx server

| tool | backing | console today |
|---|---|---|
| `call` | direct fetch to a whitelisted service (`~/.autobot/services.json`), per-agent cookie jar | yes where the target is also hub-registered — `use()` it; the whitelist-only ones need `connect` first |
| `services` | local whitelist + in-memory attach state | no (it's a status read of shell state) |
| `loadService` | catalog fetch + MCP route probe + local vector index | no (the indexing half is shell-local) |

## The context server — in-process by design, with a read-only face

Regenerate: read `autobot electron/agents/context.cjs` (TOOL_NAMES, 22) — **no fetch, no HTTP
anywhere**. Everything is `~/.autobot/**` files plus the local vector store. The shell's service
face (`use('autobot.AutobotShell')`) mirrors the READ half of two subjects, **read-only by
construction — no write verb exists on the face, deliberately** (the no-evaluation posture's
sibling):

| tool | backing | console today |
|---|---|---|
| `context` | note files + two vector collections | **reads, split in two:** `Concepts.ask` + `Docs.search` on AutobotShell — no merged door |
| `concepts` | `concepts.json` + run files | **reads:** `Concepts.{exists,inScope,at,ask,findings,converging,resolve,space}`; `hold`/`drop`/`uses` have none |
| `docsList` | `corpora.json` | **subset:** `Docs.corpora` answers name/kind/root only — no counts, no drift, no audience |
| `remember`, `forget`, `fork`, `subscribe`, `unsubscribe`, `subscriptions`, `docsPlan`, `docsIndex`, `docsDrop`, `hooksList`, `hooksWrite`, `hooksCarry`, `hooksDrop`, `jobsList`, `jobsLoad`, `jobsWrite`, `chores`, `roster` | `~/.autobot` files, local vectors, agent defs | **none** — the writes deliberately, the reads because nobody has mirrored them |

## The worklist server — all harness state, no doors

All six (`set`, `get`, `status`, `attach`, `whiteboard`, `assign`) read and write
`~/.autobot/worklists/*.json` in-process. **None are service-backed.** This is the layer that
survives compaction precisely because it is harness state — putting it behind a service is a
design question, not an oversight to fix in passing.

`discovery findTool` is its own thing: raw MCP JSON-RPC (`tools/list`) against each wired server's
URL plus a local vector rank — not SystemLynx at any layer.

## The current two definitions, verbatim — the narrow door and the composing door

What agents read today when they reach for each (from `systemview.cjs`, the registered text):

> **probe** — "Call ONE method on a service SystemView has registered, and read the real response.
> Use it before asserting a shape, to check a service is alive, or to reproduce a bug by hand. The
> namespace can be fuzzy (`signIn`, `Users.signIn`, `Profiles.Users.signIn`); prefix `projectCode:`
> to scope it when the same service is connected twice. This is NOT mcp__systemlynx__call — that one
> reaches whitelisted services that publish MCP routes; this reaches anything registered here, no
> whitelist and no MCP needed."

> **console** — "RUN A SCRIPT WHERE THE SESSIONS LIVE (RFC-105) — a JavaScript program evaluated in
> a hidden page context that holds the shell's real cookies, so a signIn STICKS and the next call is
> signed in (the thing probe cannot do). The script is an async function body: `use(name)` loads a
> connected service through the real client (project code, or `project.Service` when it hosts
> several), `scope` persists between calls (`scope.user = await (await
> use('buAPI.Profiles')).Users.get(...)` reads back next call), console.* is captured, and every
> service call is ECHOED back — service, method, the arguments the wire received — so a wrong call
> cannot wear a right answer. `fresh: true` discards the scope and rebuilds the context. For ONE
> stateless call, probe stays the cheaper tool."

## The teaching edit — where the findings leave this audit

Every console-composable tool's definition gains one uniform sentence pointing at the console with
its own route spelled out, appended at registration from a single map in `systemview.cjs` (one code
block, not twenty hand edits — the map IS the documentation and this table regenerates from it):

> "COMPOSABLE IN THE CONSOLE: for multi-step work, `mcp__systemview__console` reaches this same
> door as `use('systemview-test.Hub').<Module>.<fn>(…)` — one script, loops and intermediate
> values, every call echoed — instead of one tool call at a time."

And the two context-server tools with read mirrors (`context`, `concepts`) gain a one-line note
naming `use('autobot.AutobotShell')`'s `Concepts`/`Docs` modules as their read-only console face.

**Findings that are questions rather than edits, left where their owners meet them:**

- **Doctrine does not travel through the console.** `board`'s status-needs-at refusal lives in the
  MCP layer; a console script hits the hub raw. `mark` is not reachable at all, which incidentally
  keeps its note-required rule safe. If the console becomes the default transport for writes, the
  refusals have to move INTO the services — that is the RFC-106-shaped design, not this audit's.
- **`Docs.corpora` is a subset of `docsList`** (no counts, no drift, no audience) — anything
  asserting "the corpora list" through the face asserts about a narrower object.
- **The read-only face is a decision, not a gap** — the no-write posture on :6110 protects the
  same boundary as the no-evaluation rule. Widening it is his call, argued in a document.
