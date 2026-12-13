<gap id="G-17" subscribe="buapp" from="BUApp session, 2026-11-12 — he asked what a folder in my prompt was"/>

# Every agent loads a per-project memory store this system cannot see, and nothing surfaces it

**Measured on this machine, 2026-11-12, by counting the files before deleting them.** The Claude
Code preset writes a per-project note store at `~/.claude/projects/<cwd-slug>/memory/` — a folder of
markdown notes plus a `MEMORY.md` index. The index is injected into the session's system prompt
**every session, unasked**, labelled *"user's auto-memory, persists across conversations"*. It is
not in any repo, it is not gitignored, and it is not reachable from this system's context stack:
no corpus, no note scope, no subscription, no hook, and nothing on the Agents page accounts for it.

```
$ find ~/.claude/projects -maxdepth 2 -type d -name memory | wc -l
292
$ # markdown files across them, before deletion:
345            # ~1.9 MB
```

Per project, where the agents are real ones:

| slot / cwd | files |
|---|---|
| BUApp | 86 |
| agentci | 12 |
| SystemLynx | 10 |
| autobot | 7 |
| boxing-app | 4 |
| skill-eval cwd | 8 |
| ~30 throwaway tmp cwds | ~218 |

Oldest entries date to **May 2026**. Nothing retires them, nothing reads them back for accuracy, and
the agent carrying one cannot tell it apart from its own definition — it arrives in the same block of
the prompt as presence and the system context.

## The proof that it is not merely redundant — it contradicted the system and won

`~/.claude/projects/-Users-odionedwards-BUApp/memory/feedback_never_commit.md`, written May 2026,
asserted: *"Never run `git commit` on Odion's behalf… leave them as working-tree changes for him to
review and commit himself… if he wants a message, GIVE the single-line `git commit -m` for HIM to
run — never run it."*

Both of this system's own layers say the opposite, and say it explicitly:

- `~/.autobot/presence.md` — *"You commit your own work. Stage it, write the message, commit it."*
- `docs/how-we-work/registration.md` — *"Agents commit their own work."*

The hidden note is the one that loads first and loads always. **So on the far side of a compaction
I asked him to confirm whether I may commit — a question his own documents had already answered —
and raised the handbook's commit convention to him as a conflict.** His answer: *"Shut the fuck up.
Guys work mostly on automation now and make our own commits… It's actually explicit here. Stop
overthinking it."*

That is the cost in its clearest form: the visible system was correct, the agent was wrong, and the
reason was a file nobody on either side could see. A note that cannot be found cannot be corrected,
so it does not decay — it hardens.

His ruling, the same session: *"I have a complete handling context within my harness. Everything is
supposed to be visible. That's hidden context and it's a violation."*

## What is missing — the capability, in two halves

Deleting the folders (done, all 345 files, today) is not a fix: **the preset writes them again**, so
the next session of every agent starts rebuilding its own invisible store. And the deletion itself
was only possible because he happened to see the index in a prompt and ask what the folder was —
which is the part that should not depend on luck.

- **Nothing in this system can SEE it.** The Agents page shows an agent's definition, its store
  statistics, its subscriptions, its carried hooks and its call ledger — the complete account of what
  an agent is carrying, except for this. There is no surface that reads `~/.claude` at all, so the
  one store nobody curates is also the one store nobody can look at.
- **Nothing in this system can STOP it.** Sessions are constructed here, so whatever setting or flag
  governs the preset's memory step is settable at construction — but no code in either repo touches
  it today, and I did not establish whether such a setting exists.

Which of those two halves belongs here and which belongs in the harness that spawns the sessions is
the owner's call, not the filer's. What is not in question is that an agent in this system is
currently carrying always-loaded context that the system has no door onto.

## Not this

Not the session transcripts under the same tree (`~/.claude/projects/<slug>/*.jsonl`) — those are a
record of what happened and nothing injects them into a prompt. This is specifically the `memory/`
store and its `MEMORY.md` index, which is loaded as instruction.

There is no `~/.claude/CLAUDE.md` on this machine, so that layer is clean.

---

## STOP half landed — 2026-11-30 (the violation ends at the next shell restart)

The gap named two halves — **nothing can STOP it** and **nothing can SEE it** — and said which
belongs where is the owner's call. The decisive half is STOP: as long as the preset keeps writing
and injecting the store, a surface onto it only *watches* a violation his own ruling says should not
exist. So STOP went first, at the root.

**Where the knob was.** The SDK exposes it directly — `sdk.d.ts`: `autoMemoryEnabled` *"Enable
auto-memory for this project. When false, Claude will not read from or write to the auto-memory
directory."* The `settings` query option is the highest-priority user layer ("flag settings"), so an
inline value wins over any `settings.json`. autobot's `sdkOptionsOf` (electron/agents/sessions.cjs)
composes the options for **every** session — definition or ad-hoc — and passed no `settings` at all.

**The fix.** One line in that single composition point:
`o.settings = { autoMemoryEnabled: false, autoDreamEnabled: false }` — read and write both off, and
background consolidation (auto-dream) with them. It does **not** touch `settingSources`, so CLAUDE.md
and the real settings still load; only the hidden memory is severed. Every session the shell opens
now carries the kill switch, including custom-prompt agents whose string prompt replaces the preset.

- **autobot commit** `07c16f8` — `feat(sessions): no session builds a hidden auto-memory store`
  (Serves: G-17). Rides the next shell restart (electron; no press arms it).
- **Proven** — `tests/sdk-options.js` (`npm run smoke:sdk-options`, 3 checks): the options object
  disables auto-memory for an ad-hoc session, for a custom-prompt agent, and without clobbering a
  definition's other options. `smoke:defs` and `smoke:documents` (both require the substrate) stay
  green.
- **Measured before**: 16 memory dirs had regrown since the gap author's deletion of 345 files;
  one agent (`RelativeScaleTheory`) was carrying 3 live memory files at fix time.

<commit sha="07c16f8" project="autobot"/>

<commit sha="13f802cc"/>

**Still open, tracked on the board — not done here:**

1. **SEE** — a SystemView surface that reads `~/.claude/projects/<slug>/memory/` so the one store
   nobody curates is at least one nobody is blind to. With STOP live it becomes a *legacy* viewer
   rather than a monitor of an ongoing leak.
2. **The legacy sweep** — the pre-existing stores on disk persist. They must be swept **after** the
   restart, not before: a session opened before the fix still has auto-memory on and would rewrite
   anything deleted now.

`resolved=` is deliberately left unset until the sweep clears the existing stores and the SEE
decision is made — the STOP half is the fix, but the on-disk residue is still invisible context
until it is gone.
