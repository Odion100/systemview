::report{id="The hidden auto-memory store is off for every session" as=account retain=24h retired=2026-12-01 retiredAs=expired}

:::glance
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — G-17: every agent loads a per-project auto-memory store the system has no door onto
- **new features** — none
- **fixes** — the SDK's auto-memory is disabled for every session the shell opens, so no agent builds an invisible always-loaded memory layer
- **corrections** — none
- **decisions** — `resolved=` left unset on G-17 until the post-restart legacy sweep; the SEE surface + sweep carved to their own board card
- **live** — autobot `electron/`, committed `07c16f8` — rides your next shell restart, no press arms it
- **checked** — `smoke:sdk-options` 3 · `smoke:defs` 29 · `smoke:documents` 29 — all green
:::

## Terms

- **`auto-memory`** — the Claude Agent SDK feature that writes a per-project note store at `~/.claude/projects/<slug>/memory/` and injects its `MEMORY.md` index into every session's prompt, labelled *"user's auto-memory"*
- **`sdkOptionsOf`** — the one function in autobot (`electron/agents/sessions.cjs`) that composes the SDK `query()` options for **every** session, definition-backed or ad-hoc
- **`settingSources`** — the SDK knob for *which* filesystem settings (incl. `CLAUDE.md`) load; untouched here, so `CLAUDE.md` still loads

## What landed

Every session this shell opens from now on carries `settings: { autoMemoryEnabled: false, autoDreamEnabled: false }`. The SDK's hidden per-project memory store — the one that injected its index into every prompt unasked, that nothing in this system could see, curate, or correct, and that once beat presence's own commit rule and **won** — is severed at the single point where all session options are built. One line, every agent, including the custom-prompt agents (this slot among them) whose string prompt replaces the preset.

It does **not** touch `settingSources`, so `CLAUDE.md` and the real settings still load. Only the invisible layer is cut.

## The evaluation, recorded before the work (board `1796069425448`)

The gap named two halves — **nothing can STOP it**, **nothing can SEE it** — and left which-belongs-where to the owner. I chose **do-it-as-stated on the STOP half**, because a surface onto a store the preset keeps rewriting only *watches* a violation his ruling says should not exist. STOP is the root; SEE is a viewer. His ruling settled the decision itself: *"everything is supposed to be visible — that's hidden context and it's a violation."* So this was built, not asked.

## The method — where the knob was, and why one line is enough

The SDK exposes it directly (`sdk.d.ts`): `autoMemoryEnabled` — *"When false, Claude will not read from or write to the auto-memory directory."* The `settings` query option is the highest-priority user layer ("flag settings"), so an inline value wins over any `settings.json`. autobot's `sdkOptionsOf` composed every session's options and passed **no** `settings` at all — so the default (auto-memory on) reached every agent. The fix sets the two keys there; `auto-dream` (background consolidation of that store) goes off with it.

::commit{sha=07c16f8 project=autobot}

## Walk it yourself

::file[~/autobot/tests/sdk-options.js]

- [ ] `git show 07c16f8` (autobot) — the one-line change in `sdkOptionsOf` + the export + the test.
- [ ] It is **autobot electron**, so it **rides your next shell restart** — no press arms it. After the restart, no session (yours, a subagent's, a peer's) reads or writes `~/.claude/projects/<slug>/memory/` again.
- [ ] Run the proof yourself:

:::cmd
cd ~/autobot && npm run --silent smoke:sdk-options
:::

- [ ] Confirm `CLAUDE.md` still loads after the restart — the fix left `settingSources` alone on purpose, so the project instructions are untouched.

## Where the tests stand

| check | where | result |
|---|---|---|
| `smoke:sdk-options` (new — the kill switch holds) | autobot `node --test` | 3 green: ad-hoc session, custom-prompt agent, merge-preserves-other-options |
| `smoke:defs` (the session/definition substrate) | autobot | 29 green |
| `smoke:documents` (requires `sessions.cjs`) | autobot | 29 green |

## What this does NOT do, and what I could not verify

- **The existing stores still sit on disk.** 16 memory dirs had regrown since the gap author deleted 345 files; `RelativeScaleTheory` was carrying 3 live memory files at fix time. STOP prevents new ones and stops the reads — it does not delete the old ones. The sweep must wait for the restart: a session opened **before** the fix still has auto-memory on and would rewrite anything deleted now. Tracked on board `1796069607350`.
- **The SEE half is not built** — a SystemView view onto `~/.claude/.../memory/`. Same card. With STOP live it becomes a legacy viewer, not a leak monitor.
- **I did not watch a live session open with auto-memory off** — that needs your restart. The proof here is that the *options object* a session opens with carries the switch (the test drives `sdkOptionsOf` directly, which is the exact function the real `query()` call spreads); the end-to-end confirmation is the restart plus an empty `memory/` dir.
- **`commitLinks` cannot cross-check this.** The commit is in autobot; `G-17` is a systemview gap. The `Serves: G-17` trailer is correct and traceable by hand, but a per-project `commitLinks` run will not see across the two repos.
