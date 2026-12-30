# RFC-105 — the console: agent scripts run where the sessions live

<rfc id="RFC-105"/>

<claims/>

**Terms**

- **`partition`** — the shell's cookie/storage world. Every tab in one partition shares cookies; the hidden console context lives in the same partition as his windows, which is what makes a session portable into it.
- **`origin`** — the scheme+host+port a page is served from. Cookies attach by origin; "the console adjacent to a window" means a console context at that window's origin.
- **`the envelope`** — SystemLynx's wire shape for arguments, `{"__arguments":[…]}`. A hand-rolled call that misses it hands the method `undefined`, and the method answers plausibly about nothing (buAPI G-168).
- **`the grant`** — an app-registry capability. `systemlynx` injects the real client bundle into the page world (`window.systemlynx` IS the library — his ruling, note tc8d); the registry's capability list is the trust table this design reuses.
- **REPL state** — values that survive from one console call to the next, in the context's own scope.

## The objective

An agent exploring or diagnosing a service works in **one place** that has what the window has:

- **composition** — a script with intermediate values, loops and conditions, not one method per call;
- **a session that sticks** — sign in once in the console, and the next call is signed in;
- **parity with the window** — the same registered services answer, loaded on demand if absent;
- **an honest echo** — what actually ran (service, method, arguments as received) comes back beside the result, so a wrong call cannot read as a true answer.

Each of these could be built several ways; any build that delivers all four satisfies this document.

## The problem, as what it costs now

Every existing door is **one-shot and stateless**, and the costs are measured, not predicted:

- **`probe` cannot hold a session** (G-168, filed 2026-12-29). A `signIn` through it answers a real user document and a real `Set-Cookie`, and the next call goes out anonymous — so the entire authenticated surface of every registered service is unreachable through the door built for reaching services. On buAPI that is most of the API.
- **The workaround is the damage.** Agents fall back to hand-rolled curl, re-derive the wire format, and miss the envelope. Measured 2026-12-29, one sitting: `Users.exists → false` and `specUserFor → {found:false}` — both correct answers about `undefined` — produced two false conclusions in writing, and a malformed `createMockUsers` minted two random fixtures on a **deployed** droplet.
- **The store taught the workaround for sixteen days.** Note is7o recorded probe's session behaviour on 2026-12-13 and prescribed curl as the way through; nobody filed the gap. A missing door does not read as missing — it reads as "this is how you do it."
- **No composition means no verification loop.** `const user = await api.Users.get(…)` followed by a second call that uses `user` is impossible through any current door; every multi-step diagnosis is N disconnected calls with the state carried in the agent's head, which is where the wrong facts above came from.
- **The `cmd` path is not the escape.** A `:::cmd` body past ~200 characters is silently never run (G-111), and the one-line form truncates at a colon (G-84) — the pressable-shell road has two measured ceilings of its own.

This section arbitrates the design's weakest choice: wherever two builds disagree, the one that keeps **session + envelope + echo** in one context wins, because every measured cost above came from those three being split across tools.

## The design

### The console context — a hidden page in the shell's partition

The shell owns one hidden `WebContentsView` per console origin (created on first use, reused after, never visible, never in his tab strip). For the default origin it loads a minimal console page served by the hub (`localhost:3000/console.html` — static, no React build). Because the view lives in the shell's default partition, it holds the same cookies his windows hold: a sign-in made in the console persists for the context's life, and a session his window already holds is already present.

**Never his window.** Scripts evaluate only in the hidden context. His pages are read-only to this design, exactly as they are to CDP reads today.

<claim id="c-never-his-window" owner="systemview-test">While an agent runs console scripts, no console entry appears in the user's tab strip, no console view becomes visible, and nothing evaluates in any page he has open.</claim>
<claim id="c-a-session-sticks" owner="systemview-test" reviewers="BUApp">When an agent signs in through the console and calls an authenticated method in a later call, the service answers it signed-in — never anonymous.</claim>

**Do these claims add up to the intent?** The section promises a context with the window's sessions and none of the window's exposure. c-a-session-sticks is the session half — the exact inversion of G-168, which is why its reviewer is the agent that filed it. c-never-his-window covers the exposure half by the three shell-observable facts; what it deliberately does not cover is the perceptual residue — a momentary flash at view creation, a focus steal — which no door can transcribe and his eye settles if it ever occurs. That residue is named here rather than claimed.

### The runtime — `use()`, REPL scope, and the echo

The console page carries a small runtime (one file, served beside it):

- **`use(name)`** — resolves a service by name through the hub's registry of connected services (the same list `probe` resolves against), then `Client.loadService(url)` from the injected `window.systemlynx` — the real client, so **the envelope is enforced by the framework** and a bare-body call cannot exist. Already-loaded services are cached per name; `use(name, {fresh:true})` evicts first. Every `loadService` is raced against a timeout, because `loadService` can hang forever awaiting a socket connect (systemlynx G-31) and a hang in a console reads as a broken service.
- **`withCredentials` on** for every client the runtime builds, so a `Set-Cookie` from any origin sticks to the context and rides every later call — the G-168 behaviour, inverted into the default.
- **REPL scope.** Scripts run as `AsyncFunction` bodies over one persistent `scope` object per context. `scope.user = await api.Users.get(…)` in one call is `scope.user` in the next. `{fresh:true}` on the MCP call discards the scope (and recreates the context).
- **The echo.** The modules `use()` hands back are wrapped so every method call is logged — service, module, method, the arguments **as the wire received them**, and the duration. The echo returns beside the result on every call. This is not telemetry; it is the discriminator that catches a wrong call wearing a right answer — the class measured four times in one day (G-168's curls, and the probe curl whose echoed inputs exposed dropped arguments on 2026-12-29).
- **Captured whole:** `console.*` output, the script's return value (serialized with a size cap, truncation stated), and thrown errors with stacks. An error is a result, never an empty reply.

<decision id="d-cors-is-a-shell-decision" state="decided" by="systemview-test" at="1798640731713">
Decided in execution, 2026-12-30. Stock SystemLynx services answer `Access-Control-Allow-Origin: *` with no credentials header (ServerManager's Server.js), and a browser refuses credentialed CORS against a wildcard — so "withCredentials on" could never have reached a cross-origin service from the console page, and every hosted service sits on its own port, which is its own origin. The shell disables `webSecurity` in the hidden console contexts ONLY. This widens nothing an agent cannot already reach from bash against the same localhost services, and his pages keep full web security untouched. The alternative — teaching every SystemLynx service credentialed CORS — changes every service's exposure and is not this document's call to make.
</decision>

<claim id="c-state-survives-calls" owner="systemview-test">When an agent sets a value on the scope in one console call, the next call reads it back — and a fresh start empties it.</claim>
<claim id="c-use-answers-or-refuses" owner="systemview-test">When an agent asks use() for a registered service, it gets the loaded client — loaded on demand if absent, reused if present — and when the service cannot connect, it gets back a stated refusal within the timeout, never a hang.</claim>
<claim id="c-the-echo-names-what-ran" owner="systemview-test">When a script calls a service method, the agent gets back, beside the result, what actually went out — service, method, and the arguments as the wire received them.</claim>
<claim id="c-failures-speak" owner="systemview-test">When a script throws, runs past its timeout, or returns more than the cap, the agent is told so in words — the error with its stack, the timeout named, the truncation stated — never an empty reply.</claim>

**Do these claims add up to the intent?** The runtime's intent is composition without the confident-wrong-answer failure class. c-state-survives-calls is the composition (and the fresh escape); c-use-answers-or-refuses is parity with the window's services plus the G-31 hang inverted into a refusal; c-the-echo-names-what-ran is the discriminator the whole design exists for; c-failures-speak bundles three failure shapes into one claim deliberately — they are one behaviour (failure speaks) checked in one sitting with three small scripts. The envelope being enforced is not claimed separately: it is unreachable as a misuse once use() is the only client the runtime hands out, which the echo claim evidences from the other side.

### The wire — a module on the shell's own service, a verb on systemview's MCP

The console host crosses a wire (MCP process → shell), so it is a service module, not a hand-rolled channel: **`AutobotShell.Console.run({script, origin, fresh, timeout})`** on the shell's in-process service (`electron/agents/shellService.cjs`), beside `Window` and `Automation`. The systemview MCP gains a **`console`** verb that is a thin client to it and formats the reply (result, echo, console output, errors — in that order). Anything else in the system that wants the console — a window surface later, a job — calls the same module.

<decision id="d-the-host-is-the-shell-service" state="decided" by="systemview-test" at="1798640731713">
Corrected in execution, 2026-12-30. The approved text placed this module "on autobot's existing SystemLynx service, beside `Autobot.Test`" — but that service (`systemview/service.js`, :6100) is a plain node process, and a `WebContentsView` exists only in the Electron main process. The shell's own in-process service exists for exactly this reason (its header's words: "a separate node has no BrowserWindow and no webContents"), so the module lands there as `AutobotShell.Console.run`. Everything else about the wire stands unchanged — one service module, the MCP verb a thin client, both halves calling one door. The method is served on the service face and deliberately NOT exposed on the shell-mcp tool face, whose no-evaluation rule protects his window.
</decision>

<claim id="c-one-call-one-door" owner="systemview-test">Upon an agent calling the console verb with a script, the script runs and the reply carries the result, the echo, the console output and any error — one call, no other setup.</claim>

**Do these claims add up to the intent?** The wire's intent is one module both halves call. The claim checks the agent-facing door cold; that the MCP verb goes through the service client rather than hand-rolled HTTP is checked by reading the caller (the systemlynx chapter's own rule), said here because a claim cannot assert an absence of a second wire. "No other setup" is evidenced by a cold-context run — the claim is checkable as written and its universal reads stronger than any single proof, which the proof's note will say plainly.

### The origin parameter

`origin` names a **registered app** (the app registry is the trust list — never an arbitrary URL; an origin's session is a credential). Default `systemview`. For another registered app, the shell keys a separate hidden view to that app's URL in the same partition — that app's cookies, that app's session — and evaluates the same runtime into it via the view's own `executeJavaScript` (a shell-owned context navigated to the origin; the app's real windows untouched). Where the app holds the `systemlynx` grant the client bundle is already injected; where it does not, the runtime evaluates the browser bundle itself — a shell decision about a shell-owned view, bounded by registry membership.

<claim id="c-origin-adjacency" owner="systemview-test">When an agent names a registered app as the origin, the script runs with that app's own session and services in that origin's own scope — and when the origin is not in the registry, the call is refused with the registry named as the bound.</claim>

**Do these claims add up to the intent?** One claim, three looks in one sitting: adjacency (the named app's session answers), separation (another origin's scope is not visible), and the bound (unregistered refuses by name). The grantless-runtime evaluation the approval block flagged as most worth rejecting is not separately claimed — it is the mechanism behind adjacency for grantless apps, and the adjacency claim holds or fails identically either way the shell delivers it.

### Bounds

Script timeout (default 30s, caller-settable, hard max 120s); result cap ~64KB with truncation stated in the reply; one evaluation per context at a time (a second call queues — two scripts interleaving in one scope is a race nobody asked for); a run that outlives its timeout has its **context reset** — the evaluation cannot be aborted, only abandoned, and abandoning it into the shared scope would hand the next queued script a context with a zombie still writing, so the reply names the timeout and states the discarded scope (decided in execution, with the queue claim as the reason); the context dies with the shell and is rebuilt on demand, scope empty — REPL state is working state, never a store.

<claim id="c-calls-queue-never-interleave" owner="systemview-test">When two scripts arrive at one context at once, the second waits — both complete, and neither reads the other's half-run state.</claim>

**Do these claims add up to the intent?** The bounds' timeout and cap halves are already claimed under the runtime (c-failures-speak); the queue is the one bound with its own observable, and it was the gap this walk found — nothing else claimed what two agents hitting one context see. The shell-death/empty-scope bound is c-state-survives-calls' fresh case arriving by another road and is not claimed twice.

## Slices, in landing order

1. **The host and the default context** — `Autobot.Console.run` with the hidden systemview-origin view, AsyncFunction runtime, persistent scope, timeout, output capture. First because everything else is a consumer of it, and it is provable alone through the service door.
2. **`use()` + the echo** — registry resolution, injected-client loading with the G-31 timeout, credentialed transports, the call-logging wrap. Second because the runtime's value is the client, and the echo must exist before anyone is taught to trust a result.
3. **The MCP verb** — `console` on systemview's MCP surface, formatted reply. Third because the verb without 1–2 is a door to nothing.
4. **The origin parameter** — per-origin contexts, registry-bounded, runtime evaluation for grantless apps, `fresh` semantics. Fourth because it multiplies contexts and should multiply something already proven.
5. **Teach the reach** — rewrite the notes that prescribe curl (is7o's descendants) to point at the console; a line into G-168 naming the door that dissolves its exploration half; the markdown/docs chapter entry. Last and not optional: the sixteen-day lesson is that an untaught door does not exist.

## What this does NOT add

- **Not a proof door.** `run`/`test` blocks remain the pressable record; the console is where a proof is *found*, and a working console script is distilled into a `<run>` block, not linked.
- **No arbitrary origins or URLs** — registered apps only.
- **No visible surface** — no console panel in the window in this RFC; the module is the capability, a surface can consume it later.
- **Does not replace `probe`** — one method, one call, no state stays the cheaper tool for exactly that.
- **No scheduling, no persistence of scripts** — a script worth keeping becomes a run block or a saved test.

<approval ask="Approve RFC-105 — agent scripts run in a shell-owned context that holds real sessions and loaded services?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the **origin parameter's grantless case** (slice 4): evaluating the client bundle into a shell-owned view at another app's origin is a capability decision — a registered app that never asked for `systemlynx` gets a console speaking it anyway, inside the shell's own context. If that is too much, slice 4 narrows to grant-holding apps only, and everything above it stands unchanged.
</approval>

His go, in conversation 2026-12-30, before this file existed: *"Go ahead and write RFC. You can do RFC execution. You seem to got the plan down… I like it."* — recorded here as the authorization the execution gate reads; the block above stays his to press.

## Claims

Nine claims, beside the design they check. The walk, section by section: **Terms** — definitions, nothing to check. **The objective** — covered by the set as a whole, no claim of its own. **The problem** — evidence, not contract. **The console context** — two claims (exposure, session). **The runtime** — four (state, use, echo, failures). **The wire** — one (the cold call). **The origin** — one (adjacency, separation, the bound). **Bounds** — one (the queue; timeout and cap ride c-failures-speak). **Slices and NOT-adds** — ordering and absences, not behaviours. A blind pass classified all nine CONTRACTUAL (every subject is addressable through the door the design itself builds), so no `kind=` is written — silence already reads contractual, the strictest. Its one residue finding is recorded in the context group's evaluation: the perceptual flash/focus edge no door can transcribe, left to his eye.

<approval ask="Is this the complete list of claims for RFC-105?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

<ontology label="RFC-105 — the console: agent scripts run where the sessions live" scope="project:systemview-test" at="1798600000000">

<concept label="the console" id="console" home="RFC-105" from="systemview-test:RFC-105">
The exploration door: agent-written scripts run in a shell-owned hidden page context that holds real sessions (the shell's own partition) and the same registered SystemLynx services the window reads, with REPL state surviving between calls and every method call echoed back as the wire received it. The composition-and-session door the one-shot tools (probe, systemlynx-call) deliberately are not.

**Why:** because every measured wrong-fact incident in service diagnosis came from session, envelope and echo being split across tools — and a console is the one shape that holds all three in one context.

<relation verb="relates-to" to="concept:system:second-opinion" relationship="what the echo is for: the result alone is testimony, the echo is the evidence a reader can disagree with"/>
</concept>

<uses ref="concept:system:rfc" relationship="this document is one — the design argued before the code, reduced to claims after the verdict"/>

</ontology>
