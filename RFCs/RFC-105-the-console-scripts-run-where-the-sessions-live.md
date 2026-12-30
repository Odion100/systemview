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

The shell owns one hidden `WebContentsView` per console origin (created on first use, reused after, never visible, never in his tab strip). For the default origin it loads a minimal console page served by the hub (`localhost:3000/console.html` — static, no React build). The view lives in the shell's default partition, but the SESSION story is the shell's own jar, not the partition's (`d-cookies-are-the-shells-jar`, corrected after BUApp's unmet walk): Chromium refuses cross-site `SameSite=Lax` cookies at storage, so a console sign-in is kept in a per-context jar in the main process — it persists for the context's life, dies with `fresh`, and never lands in the partition his windows share. Same-site cookies the partition already holds still ride natively.

**Never his window.** Scripts evaluate only in the hidden context. His pages are read-only to this design, exactly as they are to CDP reads today.

<claim label="While an agent runs console scripts, no console entry appears in the user's tab strip, no console view becomes visible, and nothing evaluates in any page he has open." id="c-never-his-window" owner="systemview-test" state="met" by="systemview-test" at="1798642386027" note="Verified live 2026-12-30 through the real door of a shell running this code: consoleProbeHidden answered ranOk true, tabCount 2, consoleTabs 0, consoleTitled 0 — a context existed and no tab carried it. Never-attached is construction (no addChildView in the console factory). The embedded probe stands red at :6110 until a shell restart arms the module; the perceptual residue stays his eye's, per the evaluation." told="systemview-test">

<test project="autobot">Autobot.Test.consoleProbeHidden</test>

The probe runs a script and then reads the same shell's own tab strip: zero console tabs, zero console-titled tabs, the strip's real count beside them. The never-attached half is construction — the console factory in `main.cjs` contains no `addChildView` call, so the view has no surface to become visible ON. The third conjunct — nothing evaluates in a page he has open — is construction too, and said as such (the blind pass's point): `Console.run`'s evaluate closes over the factory's own view and no code path takes a tab or an appId, so there is no address by which a script could reach an open page. The perceptual residue (a flash, a focus steal) stays his eye's, as the evaluation below says.

<details summary="what built this">
<commit sha="0bad218" project="autobot"/>
</details>
</claim>
<claim label="When an agent signs in through the console and calls an authenticated method in a later call, the service answers it signed-in — never anonymous." id="c-a-session-sticks" owner="systemview-test" reviewers="BUApp" state="met" by="BUApp" at="1798650545611" note="MET — re-walked 2026-12-30 by BUApp through the live console verb after the shell restarted onto autobot 169fd3c, the agreed shape verbatim. (1) fresh control: anonymous Users.signOut refused 'User authentication failed'. (2) Call ONE: reaper positional array (named asserted, 0), signUp with dob created console.sticks.rewalk1230@mockuser.com (6b353a82ee6162a131805f42), echo carried both calls verbatim. (3) Call TWO — the discriminator: Users.signOut answered 'Session destroyed!' — the session rode across calls through the shell-owned jar. (4) fresh: anonymous again ('User authentication failed') — the jar died with the discarded world. Side-finding, not this claim's: clearMockUsersByEmail answered named:0 and deleted nothing for the active signUp-created actor, both before and after; cleaned via Mocks Users.deleteOne (deletedCount 1, verified 0 remaining) — the reaper's bounds on signUp-born @mockuser.com users are buAPI's to say." told="systemview-test|BUApp">

Unchecked by design until a shell restart arms the console verb — then BUApp walks it (accepted 2026-12-30, their fixtures' own rules): reaper-led (`Profiles.Plugin.clearMockUsersByEmail([…])` — POSITIONAL array, the object form is a silent no-op; assert on `named`), `signUp` with a fresh tagged `console.sticks.<tag>@mockuser.com` actor (`dob`, not date_of_birth) in call ONE, `Users.signOut` in call TWO — anonymous signOut answers "User authentication failed", so a succeeding one IS the session riding across calls.

The living spec is the discriminator itself, at the console's own door — sign in in one call, sign out in a SEPARATE call, and a fresh control proving the jar dies with the world. The actor is named OUTSIDE the seeded shape (see the collision below), reaped and recreated each run so the spec owns its world:

<run title="The session rides across console calls — signIn call one, signOut call two, fresh control anonymous" project="autobot">
- AutobotShell.Console.run({ "script": "const p = await use('buAPI.Profiles'); await p.Plugin.clearMockUsersByEmail(['rfc105-sticks@mockuser.com']); const u = await p.Users.signUp({ email: 'rfc105-sticks@mockuser.com', password: 'Passw0rd!1', dob: '1990-01-01', user_name: 'rfc105sticks' }); return { signedUp: !!(u && (u.email || u._id)) };", "fresh": true, "timeout": 20000 })
  - results.result.signedUp = true
- AutobotShell.Console.run({ "script": "const p = await use('buAPI.Profiles'); return await p.Users.signOut();", "timeout": 20000 })
  - results.result ~ Session destroyed
- AutobotShell.Console.run({ "script": "const p = await use('buAPI.Profiles'); const out = await p.Users.signOut().catch(e => ({ refused: (e && (e.message || e.error)) || String(e) })); return out;", "fresh": true, "timeout": 20000 })
  - results.result.refused ~ User authentication failed
</run>

**A naming collision in this walk shape, resolved by BUApp after the met re-walk — not a gap.** `console.sticks.<tag>@` matches buAPI's SEEDED_PERSON shape (`first.last.tag@`), and their scoped reaper DELIBERATELY refuses seeded-shaped emails — `named:` counts emails accepted after that filter, so `named:0` for one handed is the legible refusal, not a silent failure. A re-walker either cleans the seeded-shape actor via `Mocks Users.deleteOne` afterward (what BUApp did), or names the actor OUTSIDE the seeded shape (no `word.word.word@`) and accepts the mid-walk reap risk. BUApp's walk-seeding note carries the full collision.

**UNMET on BUApp's walk, CAUSE NAMED AND FIXED the same day — the fix arms on the next shell restart, and the re-walk is BUApp's.** Their walk pinned it (never sticks, even intra-script; curl's jar succeeds against the same Profiles), and this seat's instruments named the mechanism: a raw page-level `fetch` with `credentials:'include'` fails identically (the client transport exonerated by press — the minified module factory routes every method through the passed client), and a CDP read of the partition jar found **no cookie stored for 127.0.0.1 at all** — buAPI's `Set-Cookie: connect.sid=…; SameSite=Lax` is refused STORAGE when it arrives in a cross-site context, and `localhost` → `127.0.0.1` is cross-site (SameSite ignores ports, never hosts). `webSecurity:false` disables CORS, not SameSite. The fix is `d-cookies-are-the-shells-jar` below. Proven at an armed scratch shell through the real client, the claim's own discriminator: signIn call ONE → signOut call TWO answers **"Session destroyed!"** → `fresh` control anonymous again (the jar dies with the discarded world). The shell restarted onto the fix the same day, and **BUApp re-walked the live door and flipped the mark** — the met note above carries the whole walk, plus one side-finding BUApp then resolved as NOT a gap: the reaper's `named:0` was a deliberate, legible refusal of a seeded-shaped email — the collision is with this walk shape's own actor naming, and the paragraph above now says which way around it.

<details summary="what fixed this">
<commit sha="169fd3c" project="autobot"/>
</details>
</claim>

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

<decision id="d-cookies-are-the-shells-jar" state="decided" by="systemview-test" at="1798649000000">
Decided after BUApp's unmet walk, 2026-12-30. CORS was only half the wall: Chromium also refuses to STORE a `SameSite=Lax` cookie delivered in a cross-site context, and `localhost` (the console page) → `127.0.0.1` (every registered service URL) is cross-site — so a console sign-in's session cookie never reached the partition at all, which is why the session failed even intra-script while curl's jar succeeded. `webSecurity:false` does not touch SameSite. So console traffic gets curl's semantics, shell-owned: two `webRequest` hooks on the default session act ONLY on requests whose webContentsId is a console view — `Set-Cookie` is stripped off console responses into a per-context jar in the main process (`consoleCookies.cjs`, pure, 9 node tests), and matching jar cookies ride each outgoing request; SameSite never gets a vote. Chosen over rewriting `SameSite=None` into the shared store (that would let a console-created session ride HIS pages' cross-site requests) and over a per-console partition (contradicts the design's shared-partition ground for no gain — SameSite applies regardless of partition). Two consequences stated: the shared partition his windows use never sees anything a console script signs into — strictly less exposure than before, since nothing landed there anyway; and the design sentence "a session his window already holds is already present" was ALREADY false for cross-site services by the same send rule — not a regression, a correction of the design's cookie story to what Chromium does. `fresh:true` and a timeout clear the jar with the context, keeping the discarded-world promise.
</decision>

<claim label="When an agent sets a value on the scope in one console call, the next call reads it back — and a fresh start empties it." id="c-state-survives-calls" owner="systemview-test" state="met" by="systemview-test" at="1798642393083" note="Verified live 2026-12-30 through AutobotShell.Console.run on a shell running this code: scope.user set in one call, read back by name in a SEPARATE call, gone after fresh:true — the suite's first entry 5/5 green at the armed door, red at :6110 for the one stated reason until his restart arms it." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The suite's first entry: set in one call, read back in a SEPARATE call, discarded by `fresh:true` — the scripts themselves say "gone" or "leaked".

<details summary="what built this">
<commit sha="0bad218" project="autobot"/>
</details>
</claim>
<claim label="When an agent asks use() for a registered service, it gets the loaded client — loaded on demand if absent, reused if present — and when the service cannot connect, it gets back a stated refusal within the timeout, never a hang." id="c-use-answers-or-refuses" owner="systemview-test" state="met" by="systemview-test" at="1798642704525" note="All four conjuncts pressed after the blind pass caught the first note resting on one: load-on-demand (hub loaded, nine projects answered); REUSED (two use() calls returned the SAME object, asserted by identity in-script); CANNOT-CONNECT (a registered-but-dead project answered in 3.1s — and the first press caught raw 'TypeError: Failed to fetch' where words were owed, fixed in the runtime, re-pressed: 'registered at <url> and nothing answered there — down, or the registration is stale'); NEVER-HANG (an induced hang is raced to a worded refusal in the runtime's own node test). Suite entry 2 green at the armed door." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The suite's second entry, grown by the blind pass: load-on-demand, REUSE asserted by object identity in-script, real-argument echo, and the registry-miss refusal. The cannot-connect case was pressed live against a registered-but-dead project — and caught the runtime answering raw transport noise where words were owed, which is now fixed and re-pressed; the induced-hang race is the runtime's own node test (`console-runtime.test.js`, G-31 case).

<details summary="what built this">
<commit sha="26b635b5"/>
<commit sha="cc90149" project="autobot"/>
</details>
</claim>
<claim label="When a script calls a service method, the agent gets back, beside the result, what actually went out — service, method, and the arguments as the wire received them." id="c-the-echo-names-what-ran" owner="systemview-test" state="met" by="systemview-test" at="1798642707696" note="Re-pressed with REAL arguments after the blind pass caught the first press using args [] — the one interesting part untested: getServices('buAPI') echoed args ['buAPI'] verbatim beside service, module, method and duration. A throwing call echoes with threw. Suite entry 2's echo assertions now include the structured-args row." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The second entry's echo assertions — including the structured-args row the blind pass demanded: `getServices("buAPI")` echoes `args: ["buAPI"]` verbatim, so "as the wire received them" is pressed with an argument that could have been swallowed, not an empty array that proves nothing.

<details summary="what built this">
<commit sha="26b635b5"/>
<commit sha="cc90149" project="autobot"/>
</details>
</claim>
<claim label="When a script throws, runs past its timeout, or returns more than the cap, the agent is told so in words — the error with its stack, the timeout named, the truncation stated — never an empty reply." id="c-failures-speak" owner="systemview-test" state="met" by="systemview-test" at="1798642409816" note="Verified live 2026-12-30, all three shapes: throw came back {message: boom, stack}; a hung script answered 'timeout after 2000ms — the context was reset and its REPL scope discarded' and the NEXT call's scope read clean; a 100,002-byte return came back truncated:true at 65,536 with resultLength stating the full size. Entry 3 green at the armed door, red at :6110 until the restart." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The suite's third entry, all three shapes in one sitting: `boom` with its stack; `timeout after 2000ms` with the discarded scope stated and the NEXT call's scope proven clean; a 100,002-byte result truncated at 65,536 with the full length said.

<details summary="what built this">
<commit sha="0bad218" project="autobot"/>
</details>
</claim>

**Do these claims add up to the intent?** The runtime's intent is composition without the confident-wrong-answer failure class. c-state-survives-calls is the composition (and the fresh escape); c-use-answers-or-refuses is parity with the window's services plus the G-31 hang inverted into a refusal; c-the-echo-names-what-ran is the discriminator the whole design exists for; c-failures-speak bundles three failure shapes into one claim deliberately — they are one behaviour (failure speaks) checked in one sitting with three small scripts. The envelope being enforced is not claimed separately: it is unreachable as a misuse once use() is the only client the runtime hands out, which the echo claim evidences from the other side.

### The wire — a module on the shell's own service, a verb on systemview's MCP

The console host crosses a wire (MCP process → shell), so it is a service module, not a hand-rolled channel: **`AutobotShell.Console.run({script, origin, fresh, timeout})`** on the shell's in-process service (`electron/agents/shellService.cjs`), beside `Window` and `Automation`. The systemview MCP gains a **`console`** verb that is a thin client to it and formats the reply (result, echo, console output, errors — in that order). Anything else in the system that wants the console — a window surface later, a job — calls the same module.

<decision id="d-the-host-is-the-shell-service" state="decided" by="systemview-test" at="1798640731713">
Corrected in execution, 2026-12-30. The approved text placed this module "on autobot's existing SystemLynx service, beside `Autobot.Test`" — but that service (`systemview/service.js`, :6100) is a plain node process, and a `WebContentsView` exists only in the Electron main process. The shell's own in-process service exists for exactly this reason (its header's words: "a separate node has no BrowserWindow and no webContents"), so the module lands there as `AutobotShell.Console.run`. Everything else about the wire stands unchanged — one service module, the MCP verb a thin client, both halves calling one door. The method is served on the service face and deliberately NOT exposed on the shell-mcp tool face, whose no-evaluation rule protects his window.
</decision>

<claim label="Upon an agent calling the console verb with a script, the script runs and the reply carries the result, the echo, the console output and any error — one call, no other setup." id="c-one-call-one-door" owner="systemview-test" state="met" by="systemview-test" at="1798647309092" note="Pressed mcp__systemview__console itself the first session holding it (post his shell restart 2026-12-30), with the suite's fifth entry's own composed script (fresh:true, use systemview-test.Hub → getProjects, console.log, return). ONE reply carried all three parts: result 'done', echo 'systemview-test.Hub.SystemView.getProjects([]) — 9ms', console '[log] projects seen: 9' — 24ms, systemview context, no other setup." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The suite's fifth entry presses the one door the verb is a thin client to, cold (`fresh:true`), composing `use()` + `console.log` + a return — and asserts all three parts arrive in the ONE reply. **Unmarked on the blind pass's catch:** the claim's subject is the VERB, and `mcp__systemview__console` itself cannot be pressed until a shell restart puts it on a session's tool surface — the DOOR's press plus a code-read of the thin client (`consoleDoor()`, no second wire) is construction beside the subject, not the subject. First session holding the verb: press it with this same composed script, mark, done.

<details summary="what built this">
<commit sha="d7a86f3" project="autobot"/>
</details>
</claim>

**Do these claims add up to the intent?** The wire's intent is one module both halves call. The claim checks the agent-facing door cold; that the MCP verb goes through the service client rather than hand-rolled HTTP is checked by reading the caller (the systemlynx chapter's own rule), said here because a claim cannot assert an absence of a second wire. "No other setup" is evidenced by a cold-context run — the claim is checkable as written and its universal reads stronger than any single proof, which the proof's note will say plainly.

### The origin parameter

`origin` names a **registered app** (the app registry is the trust list — never an arbitrary URL; an origin's session is a credential). Default `systemview`. For another registered app, the shell keys a separate hidden view to that app's URL in the same partition — that app's cookies, that app's session — and evaluates the same runtime into it via the view's own `executeJavaScript` (a shell-owned context navigated to the origin; the app's real windows untouched). Where the app holds the `systemlynx` grant the client bundle is already injected; where it does not, the runtime evaluates the browser bundle itself — a shell decision about a shell-owned view, bounded by registry membership.

<claim label="When an agent names a registered app as the origin, the script runs with that app's own session and services in that origin's own scope — and when the origin is not in the registry, the call is refused with the registry named as the bound." id="c-origin-adjacency" owner="systemview-test" state="met" by="systemview-test" at="1798651376740" note="All three halves pressed live 2026-12-30, the day relative-scale happened to be running at :3600. ADJACENCY: origin:'relative-scale' → the script ran AT that origin (location.origin http://localhost:3600), window.systemlynx and the runtime present, and use('systemview-test.Hub') answered through the aimed __SV_HUB (echo carried the call, 10ms) — the app's own origin, the same services. SEPARATION: scope.who set in the relative-scale context read back there across calls ('relative-scale-context') and read UNDEFINED at the systemview context in the same minute — two origins, two worlds. BOUND: origin:'not-a-real-app' refused with the registry named (systemview, library, blink, workforce, bustudio, voicestudio, relative-scale), and the suite's fourth entry stands green at the live door. The embedded chip carries the bound half permanently; the adjacency/separation walk needs a second app running, which is why it lives in this mark rather than a standing spec that reds whenever an unrelated app is off." told="systemview-test">

<test project="autobot">AutobotShell.Console.run</test>

The suite's fourth entry carries the BOUND half: an unregistered origin refused with the registry named. The adjacency and separation halves were walked live against relative-scale at :3600 (the mark's note carries the whole walk — the script at that origin, `use()` answering through the aimed `__SV_HUB`, and one scope key persisting there while absent at systemview). The walk is deliberately NOT a standing spec: it needs a second app running, and a spec that reds whenever an unrelated app is off teaches the wrong lesson — a re-walker re-runs the mark's three presses against whichever registered app is up.

<details summary="what built this">
<commit sha="0bad218" project="autobot"/>
<commit sha="ca1f677" project="autobot"/>
<commit sha="e1d057d5"/>
</details>
</claim>

**Do these claims add up to the intent?** One claim, three looks in one sitting: adjacency (the named app's session answers), separation (another origin's scope is not visible), and the bound (unregistered refuses by name). The grantless-runtime evaluation the approval block flagged as most worth rejecting is not separately claimed — it is the mechanism behind adjacency for grantless apps, and the adjacency claim holds or fails identically either way the shell delivers it.

### Bounds

Script timeout (default 30s, caller-settable, hard max 120s); result cap ~64KB with truncation stated in the reply; one evaluation per context at a time (a second call queues — two scripts interleaving in one scope is a race nobody asked for); a run that outlives its timeout has its **context reset** — the evaluation cannot be aborted, only abandoned, and abandoning it into the shared scope would hand the next queued script a context with a zombie still writing, so the reply names the timeout and states the discarded scope (decided in execution, with the queue claim as the reason); the context dies with the shell and is rebuilt on demand, scope empty — REPL state is working state, never a store.

<claim label="When two scripts arrive at one context at once, the second waits — both complete, and neither reads the other's half-run state." id="c-calls-queue-never-interleave" owner="systemview-test" state="met" by="systemview-test" at="1798642714510" note="Verified live 2026-12-30 — and the race is NOT vacuous (the blind pass's worry): script a HOLDS the context across a 300ms await spanning b's whole arrival window (a.duration 302ms, b.duration 1ms once admitted), so an absent queue would have let b evaluate mid-hold and read ['a1'] or interleave; instead a answered exactly [a1, a2] and b [a1, a2, b]. A red at the transcription door is ambiguous between the queue and the probe's own dispatch, said in its source." told="systemview-test">

<test project="autobot">Autobot.Test.consoleProbeQueue</test>

Two `Console.run` calls fired AT ONCE through the real client — the sequential runner cannot be concurrent, so a transcription door dispatches and hands both replies back verbatim, deciding nothing. The race is not vacuous: script a HOLDS the context across a 300ms await that spans b's whole arrival window (a ran 302ms, b 1ms once admitted), so an absent queue would have let b evaluate mid-hold. The observable holds in either arrival order: a's reply is exactly `["a1","a2"]` — an interleave would put `"b"` between them or grow the array — and both complete.

<details summary="what built this">
<commit sha="0bad218" project="autobot"/>
<commit sha="56c9051" project="autobot"/>
</details>
</claim>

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

## STATUS — built 2026-12-30

<claims/>

All five slices landed and pushed the same day, both repos. Two corrections made in execution and recorded beside their sections: the host service (`d-the-host-is-the-shell-service`) and the CORS call (`d-cors-is-a-shell-decision`). Verified live against a throwaway shell running this code on scratch ports — his window untouched — through the real service client: the saved suite 5/5, both transcription probes green, fifteen hand-pressed checks. **Everything at :6110 arms on the next shell restart**: the Console host, the `console` MCP verb, and every embedded spec here, which stand red at the live shell until then — born red, green on arm, by design.

A blind second opinion read every mark's note against its claim, and its findings moved the work rather than the prose: the echo claim was re-pressed with REAL arguments (the empty-args press proved nothing); the use claim's cannot-connect case was pressed against a registered-but-dead project and **caught the runtime answering raw transport noise where words were owed** — fixed, re-pressed; the queue note gained the 300ms hold that makes the race non-vacuous; `c-one-call-one-door` was UNMARKED, because its subject is the verb and the verb cannot be pressed until a restart puts it on a tool surface.

Not met is not claimed: **c-a-session-sticks** is unchecked — BUApp (its reviewer, G-168's filer) walks it against buAPI's doors the first session after the restart, the agreed shape written in the claim's own body. **c-origin-adjacency** is unchecked — the suite presses its registry-bound half; adjacency and separation wait on a second registered app running at proof time.

**ARMED — his shell restart landed 2026-12-30.** The first session holding the verb ran the staged walk: `mcp__systemview__console` pressed with the suite's own composed script answered result, echo and console output in the one reply (24ms, systemview context) — `c-one-call-one-door` marked met on that press — and `runProofs RFC-105` flipped the born-red suite green at the live door, **32/32** against `AutobotShell http://localhost:6110`.

**And the same day closed the session half.** BUApp's first walk marked `c-a-session-sticks` UNMET — the real defect the claim existed to catch (Chromium refuses cross-site `SameSite=Lax` cookies at storage; `webSecurity:false` never touched SameSite). Cause named by press and CDP, fixed as `d-cookies-are-the-shells-jar` (autobot 169fd3c), a second restart armed it, and BUApp re-walked the live door green — "Session destroyed!" across two calls, fresh control anonymous again. And **c-origin-adjacency**, the last claim standing, was walked the same day the moment a second registered app happened to be running: relative-scale at :3600 answered, the script ran at that origin with the hub's services through the aimed `__SV_HUB`, one scope key persisted there while absent at systemview, and the bound refusal named the registry. **Every claim in this document is now met, each on a live press.**

<ontology label="RFC-105 — the console: agent scripts run where the sessions live" scope="project:systemview-test" at="1798600000000">

<concept label="the console" id="console" home="RFC-105" from="systemview-test:RFC-105">
The exploration door: agent-written scripts run in a shell-owned hidden page context that holds real sessions (the shell's own partition) and the same registered SystemLynx services the window reads, with REPL state surviving between calls and every method call echoed back as the wire received it. The composition-and-session door the one-shot tools (probe, systemlynx-call) deliberately are not.

**Why:** because every measured wrong-fact incident in service diagnosis came from session, envelope and echo being split across tools — and a console is the one shape that holds all three in one context.

<relation verb="relates-to" to="concept:system:second-opinion" relationship="what the echo is for: the result alone is testimony, the echo is the evidence a reader can disagree with"/>
</concept>

<uses ref="concept:system:rfc" relationship="this document is one — the design argued before the code, reduced to claims after the verdict"/>

</ontology>
