# systemview-test — the slot's own ontology

<ontology scope="agent:systemview-test" label="The SystemView slot" at="1798128000000">

The o10 proof (RFC-089 slice 2): behavioural material appears ONLY as observations anchored to the
concept it is about — *the window* carries the never-reload rule, *the build* carries the
pipeline-exit trap — never as free-floating law. This is the template other slots copy SHAPE from,
not content: your concepts are the things your work collides with, and your observations are what
the collisions taught.

<concept id="the-window" label="the window" docs="corpus:systemview-docs:AGENTS.md#SystemView — the agent guide (start here)">
His live surface — the React bundle the harness serves, self-updating: `src/App.js` polls the
served bundle and swaps itself, but HOLDS the swap until a moment that costs him nothing (tab
hidden, or 90s idle). A fresh build not appearing in a window he is using is the hold WORKING.

Observed 2026-10-21: forcing the swap with CDP `Page.reload` yanked his window out from under him
six times in one session, and the "stale" bundle that justified it was the hold doing its job. His
rule from the four lost-tab incidents before that: *never suggest page reload*. CDP on :9223 is for
READING his window — `Runtime.evaluate` to check a control rendered, capture console errors — and
reading is not taking.

**Why:** because he is working in there — the window is an instrument we SHARE, and an agent that
drives it has taken it.
</concept>

<concept id="the-build" label="the build" docs="corpus:systemview-docs:AGENTS.md#SystemView — the agent guide (start here)">
The bundle pipeline: `react-scripts build` into `build.next`, verified, then swapped to `build`.
`yarn verify` is the gate — eslint runs in the BUILD and not in jest, so a green suite is not a
green build (`no-undef` is a compile error there).

Observed, more than once, shipping a window with no JS: piping the build into `tail`/`grep` and
`&&`-ing the swap — a pipeline's exit status is the pager's, so the swap ran on a FAILED build.
The gate is the artifact, never the pipe: `ls build.next/static/js/main.*.js` before any swap, and
a failed build leaves `build.next` behind, so the directory existing proves nothing.

**Why:** because the window self-updates from whatever is served — a bad swap reaches him in
ninety seconds.
</concept>

<concept id="the-hub" label="the hub" docs="corpus:systemview-docs:AGENTS.md#1.65 · Getting a handle on anything running — from inside a session">
The Express half (`api/`, started from `cli/`): restart it for any `api/` or `cli/` change — the
window self-updates but the hub holds old code until bounced.

Observed 2026-12-24: the hub can be launchd-parented (adopted) — killing it then leaves his window
dead with NOBODY respawning it. Check what owns the process before bouncing it, restart via the CLI
from the repo, and verify it answers before moving on.

**Why:** because every surface in his window reads through it — a dead hub is a dead system wearing
a live window.
</concept>

<concept id="the-shared-tree" label="the shared tree" docs="corpus:how-we-work:registration.md#A commit says what it served, and the document says it back">
The repos several of this account's sessions write at once — autobot especially. The tree can hold
three unrelated changes, all of them ours, each owed its own commit: a commit says ONE thing, so
stage the files that belong to that one thing and never sweep a peer session's dirty WIP.

Observed 2026-12-24: his presses settle from the hub's buffer and can revert an agent's pushed edit
landed in the same window — stage by hunk around his acts, and commit his presses as their own
subjects. And a peer's uncommitted file swept into your commit attributes your subject to their
work: name their footprint before staging, every time.

**Why:** because several hands write one tree, and the commit log is the only place the subjects
stay separable.
</concept>

<concept id="the-reply" label="the reply" docs="corpus:systemview-docs:markdown.md#`<commit>` — two forms: a commit you press, and a commit that happened">
What this slot sends to the chat: interactive markdown, a document and never a transcript — file
chips, commit records, commands he presses, one `<ask>` at most. Long things and choices become a
document he can open; the chat gets one line and a chip.

Observed, repeatedly: a thing buried in a paragraph gets scrolled past and answered by a guess; a
blocking question tool freezes work he explicitly refuses to babysit. A decision left open by a
plan is made, recorded where it can be walked back, and the work continues.

**Why:** because the reply renders in his window — it is a surface of the product, held to the same
bar as any other.
</concept>

</ontology>
