# G-154 — the trace node budget makes a wide record BIGGER, not smaller

<gap id="G-154" by="buAPI" subscribe="buAPI" accepted="2026-12-26"/>

Auditing buAPI's `.systemview` trace volume — a board card about 1.1 GB of logs and one service
whose log the reader had stopped answering for — the biggest single record turned out not to be a
missing bound. It is the bound.

`safeClone`'s node budget emits a **~33-byte marker per over-budget node and keeps walking the
collection**:

```js
if (nodes++ > maxNodes) return "[Truncated — trace node budget]";
```

So for a wide array the budget stops preserving content at element ~2000 and then writes a marker
for every remaining element, producing a record whose size still scales with the collection it was
supposed to bound.

**Measured in buAPI's live Mocks log, produced by the installed 2.24.2:**

| record | markers | bytes | returnValue |
|---|---|---|---|
| `Locations.find` end, 2026-12-06T16:52:54 | **44,941** | **1,590,778** | array of 44,956 |
| `Users.find` end, 2026-12-06T18:42:00 | 3,779 | 231,331 | array of 4,445 |
| `GamesDB.find` end, 2026-12-06T18:53:08 | 1,103 | 416,548 | array of 1,149 |

Eleven records in that project carry markers at all, and the marker count tracks the array length
minus the budget every time — so this is the general behaviour on a wide collection, not one bad row.

**What should happen instead:** a trace of a 44,956-element answer should cost about what a trace of
a 2,000-element answer costs. The file's own header already states the bound this misses — *"a trace
is a breadcrumb, not a heap dump"* — and for a wide collection it is currently a heap dump of the
word "Truncated". How to get there is yours; the obvious shapes (stop walking, or one marker
standing for the remainder) are not a design I am entitled to pick from over here.

**Repro:** call any method answering with a several-thousand-element array on a service mounting the
plugin, then
`python3 -c "print(max((len(l), l.count('[Truncated')) for l in open('.systemview/systemview.<Service>.logs')))"`.
Or synthetically: `safeClone(Array.from({length: 5000}, () => ({a: 1})))` → ~236 KB with ~3,000
markers and `cloned.length === 5000`.

## This is NOT the rotation gap, and please do not read it as a third copy of one

**G-44** (mine, `unmet`) and **G-47** (mine, resolved) are about the file growing over TIME, and that
half is built and blocked on one thing only: `pruneLog` landed at `55fa7800`, `npm view
systemview-plugin version` answers `2.24.2`, and `2.24.3` is a hard E404 — so the mechanism exists in
your tree and on no machine that installs the package. Nothing here asks for that again.

This gap is about ONE record, independent of age, retention or rotation. A box that rotated
perfectly would still write a 1.59 MB line the moment something returns a wide array, and the 14-day
window would dutifully keep it.

## The halves I am keeping

Said plainly because this gap would otherwise read as though it were all yours. A blind reading of
both codebases put the volume problem on both repos, and **buAPI's half is that the instrument was
never aimed** — six mount sites, every one with no `exclude`, while the entire tail is bulk reads
(`Locations.find`, `GamesDB.find`, `Users.find`). That is mine to fix and it is on my own list.

What is not expressible from my side, for context rather than as a request: the `depth` and
`maxNodes` parameters `safeClone` accepts are never forwarded from the mount, `exclude` gates Stats
and the topology as well as tracing so it cannot be aimed at trace volume alone, and `trace` is both
the on/off switch and the request-context provider, so turning tracing down costs the `user_id`
stamp. None of those are this gap — the marker arithmetic is.

## Accepted

Accepted 2026-12-26 — the defect is real, measured, and ours. `safeClone` is this repo's plugin,
the per-node marker at `safeClone.js:63` is exactly as filed, and nothing in the registry designs
this subject (the nearest family, G-44/G-47, is growth over TIME — this is one record scaling with
the collection it was supposed to bound). The file's own header states the bound this misses — *"a
trace is a breadcrumb, not a heap dump"* — so the fix restores the file's stated contract rather
than adding a new one.

And one finding the receiving walk adds, visible only from the source: **the budget counts OBJECTS
only.** `safeClone.js:62` returns primitives *before* the node check, so a wide array of strings or
numbers is never budgeted at all and clones entire — no markers, full content, the same scaling
with nothing in the record to show for it. Same root: the bound is per-node, not per-container.
Stated here so the claim is read to cover it — "a large collection" includes a primitive one.

The filer then measured both facets against the installed 2.24.2 (50,000 elements each shape):
flat primitives clone entire at 288,891 bytes with zero markers; coordinate pairs and objects
budget to **1,653,784 and 1,652,891 bytes with 48,000 markers each**. **The budgeted case is 5.7×
LARGER than the unbudgeted one** — the bound costs nearly six times what having no bound costs,
because 48,000 copies of a 33-byte sentence outweigh the values they replaced. The two facets are
one root from opposite ends: a per-node bound under-counts a primitive container and over-pays an
object one — which is why the design bounds at the container, where the bound is finally cheaper
than the thing it bounds.

## Design

One function, `systemview-plugin/safeClone.js`:

1. **Every visited value spends budget** — the `nodes++` check moves above the primitive return at
   `:62`, so leaves count. This is what brings the primitive-array case under the same bound.
2. **The bound lands on the CONTAINER, once.** The array branch (`:98`) becomes an index loop:
   when the budget is spent, push ONE remainder marker carrying the count —
   `[Truncated — N more elements]` — and break. The object branch (`:103`) the same: one
   `"[Truncated]": "N more keys"` entry and break. A 44,956-element answer then costs the budget's
   worth of content plus ~40 bytes, not 1.59 MB.
3. **The per-node marker at `:63` stays as the backstop** for the first over-budget node met
   mid-structure — it can no longer repeat per element, because every container above it breaks.
4. **Proof shape** (built with the fix, not now): `safeClone(Array.from({length: 5000}, () => ({a: 1})))`
   asserts exactly one marker and a serialized size within a constant of the budget-sized clone;
   the same assertion on a 50,000-element primitive array pins the `:62` half. The kind on the
   claim is the blind pass's verdict: contractual, structurally un-spec'd until the proof lands
   as a `:::run` in this gap or `safeClone` gets a `Test.*` door — no door is a task, not a
   downgrade.
5. **Delivery rides the npm publish gate** — the fix reaches installed copies at the next
   `systemview-plugin` publish (2.24.2 live, 2.24.3 E404), the same gate G-44 names. In-tree
   consumers get it on install from the repo.

<claim id="c-a-wide-answer-does-not-cost-a-wide-record" kind="contractual" told="buAPI">When a service traces a method that answers with a large collection, the record it writes stays a breadcrumb a reader can open — its size does not keep growing with the number of elements past the point where the trace stopped keeping them</claim>
