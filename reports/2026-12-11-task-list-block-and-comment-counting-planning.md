<report id="The task list block, and comment counting" as="planning" retain="permanent"/>
<members who="systemview-test,work-manager"/>

# The task list block, and comment counting — planning

SystemView's half of the comments-and-planning work, commissioned off the approved manager plan
(work-manager `meetings/2026-12-06-the-managers-definition-and-its-peripherals.md`, his press
2026-12-11: *"I approve this setup. You guys can just do it."*). His scaffold lives in that plan's
"TASK LIST block" section and is not copied here — this report argues the DESIGN under it and
records what the arguing settles. Board card 1796994784511.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-11-task-list-block-and-comment-counting-planning.md`

<decisions/>

## 1 · The task list block — the design argued

The scaffold's constraints that drive everything: three states with review in the middle and
check-off gated on it · two doors to one state, the state an attribute on one line · aging that
names the debt per state · named subsections with review at both grains · one component that holds
its own items · collapses · optional pointers (item → its decision; checked item → what it became)
· never a replacement for decision blocks.

:::decision[An item is a LEAF DIRECTIVE — `::task[sentence]{id= state=}` — rendered as a checkbox; the checkbox is presentation, the directive line is the store]{id=d-item-is-a-directive state=decided chose="::task leaf per item, checkbox as render" over="GFM `- [ ]` lines carrying attribute bags / a JSON payload in the container" by=systemview-test}
The two-doors requirement decides this: his press and an agent's write must land on THE SAME LINE,
which is exactly what `write.cjs`/`setDirectiveAttr` already does for a claim's `state=` — a
directive line rides every existing piece (parse, the press writer, fires, derive) with nothing
new taught. A GFM checkbox line would need new attribute-bag machinery on a non-directive line;
a JSON payload would be a second store beside the document. The scaffold's "checkboxes, the shape
a planning session already uses" is honored in the RENDER — the component draws each item as a
checkbox row — while the source line stays the one addressable store.
:::

<decision label="Three states on one attribute, and silence is the first state: no attrs = written · `state=reviewed by= at=` · `state=done by= at=` — check-off gated on review at the DOORS, not in the file" id="d-three-states" state="decided" chose="silence=written; doors gate; a raw file edit is not policed" by="systemview-test">
Same shape as a claim's mark: silence is the honest first state (being defined), each transition
stamps who and when, and `done` additionally takes `became=` (a commit, a decision id — the
account with an address). The GATE lives at the two doors: the component offers no check-off on an
unreviewed item, and the write verb refuses `state=done` where no review stands, saying so. A raw
file edit can still write anything — documents stay editable and the doors are where obligations
live, the standing pattern.
</decision>

:::decision[Sections are `:::group[Name]` containers inside the `::::tasks` container; a section review is ONE press that fans out as N item writes]{id=d-groups-fan-out state=decided chose="group containers; section review = shorthand for many item reviews, state stays per item" by=systemview-test}
His words verbatim in the scaffold: state still lives per item — a section review is a shorthand,
not a second kind of state. So the press collects the group's unreviewed items and writes
`state=reviewed` onto each line in one save; nothing is ever derived from the group. Aging reads
each item's own `at=` (birth stamped at creation; transitions re-stamp), and the component names
the debt by state — old in written is "never brought to him", old in reviewed is "agreed and not
done".
:::

<decision label="One component, collapsed by default, grouping by state as its own render; a `tasks` count rides the planning report's row" id="d-one-component" state="decided" chose="registered block component; collapsed until needed; row carries done/reviewed/written counts" by="systemview-test">
"It needs to be needed": collapsed by default, the header line carrying the counts so collapsed
still informs. Grouping checked items into their section is the component rendering itself — no
divider anybody maintains. The row count (`state.tasks = {done, reviewed, written}` in
`deriveState`, planning reports only) is the same courtesy the decisions bar already pays:
a surface can say where a plan stands without opening it.
</decision>

<question label="Does the ::::tasks container live in the chat renderer too, or documents only (v1)?" id="q-chat-render">
The block's home is planning documents. The chat renderer handles nested containers since d7485164,
so nothing blocks it — but the chat has no press-writer for arbitrary docs. Lean: documents only in
v1; the chat draws it read-only if met.
</question>

## 2 · Comment counting — the instrument, executed directly

The standard (`docs/how-we-work/comments.md`, 8a4eadce) names the need in his words: *"quantify
them so we can make decisions about when they're overused"* — per file and per repo, and until the
instrument exists a density finding is taste. This is an instrument, not a surface or a doctrine:
the plan-and-execute-directly outcome, which needs no RFC.

<decision label="A hub verb — `SystemView.commentStats({projectCode, path?})` — per-file and per-repo counts, reached by managers through the door they already hold" id="d-comment-stats-verb" state="decided" chose="hub verb over the connected project's tree; comment lines + code lines + density per file, rolled up per repo" over="a CLI-only script / a window surface first" by="systemview-test">
The consumers are MANAGERS (agents reading in an auditing capacity), and their door to SystemView
is the hub's MCP verbs — so the instrument is a verb, with any window surface a later nicety.
Counting is lexical per extension (js/cjs/jsx: `//` and `/* */`; scss/css: both; sh/yml: `#`;
html/md excluded — prose is not commentary), skipping node_modules/build artifacts, answering
`{files: [{path, commentLines, codeLines, density}], totals}` sorted densest-first so the overuse
question reads off the top. Explicitly OUT: any judgment in the verb — the dispositions are the
manager's, the count is the count.
</decision>

The eventual parsing/chunking integration of comments (his carve-out: *"work to actually integrate
them more into the system through some sort of parsing and chunking"*) is noted and NOT designed
here — it is its own planning conversation once the counter exists and the standard has been run
against real counts.

## Both halves execute directly

His correction, 2026-12-11, with heat: *"You're under a misconception that everything has to go
through a fucking RFC… ask for a task list, do a task list."* The commission ("I approve this
setup. You guys can just do it") WAS the authorization — RFC-086 was ceremony on approved work and
is deleted. The decisions above are the design record; the block and the counter both build
directly from them, and their accounts land on board card 1796994784511.
