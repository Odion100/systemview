# Cross-service historical logs aren't time-sorted

<gap id="G-145" by="systemview-test" resolved="2026-10-19"/>

**REGISTERED 2026-12-25**, filed 2026-07-09 and unregistered for five months.

A project's logs **already aggregate across all its services** — this is not the gap. SystemLynx
projects scale by cloning services out (possibly onto different machines), but they keep the **same
`projectCode`**, and:

- `getProjects` groups connections by `projectCode`, so same-code services — wherever they run — show
  as **one project**.
- The CLI (and UI) don't read a shared file from the consumer side; they call `SystemView.getLog()` /
  subscribe to `SystemView.on("log")` **per service, over the socket**. So the fetch is
  topology-independent — it works across machines already.

The single real gap: **the historical merge isn't ordered by time.**

## Where

`cli/logs.js` — the `--current` path (~L350–365):

```js
for (const { svc } of connected) {
  let entries = await svc.SystemView.getLog({ limit });
  // ...filters...
  allEntries.push(...entries);   // <-- concatenates service A's block, then B's
}
// allEntries printed as-is — never sorted by timestamp
```

So with 2+ services in a project, `--current` reads as **service-A's block, then service-B's block**,
not one interleaved timeline. (The UI `/logs` page likely has the same shape — verify before fixing.)

Live streaming does **not** have this problem: entries print as they arrive, so they interleave by
arrival time naturally.

## Why it bites

The whole point of a project view is one timeline. The moment a project has more than one service
(a monolith split into services, or a scaled service cloned to another box), the historical view stops
reading chronologically — you get grouped-by-service blocks and have to mentally re-interleave them.
This is exactly the distributed case the feature exists for.

## Not the gap (deliberately out of scope)

- **Aggregation across services** — already works (above).
- **Single `"log"` event** — fine. The plugin emits one `this.emit("log", record)` carrying a `level`
  field; subscribers filter on `level`. No need for per-level events.
- **Per-service `limit`** — acceptable. `getLog({ limit })` pulls the tail from each service; the merge
  can be up to `limit × services`. A true project-level limit would be "merge, sort, take last N" — a
  refinement, not a gap.
- **Fancy/production log handling** — already solved by the escape hatch: `SystemView.emit("log", …)`
  is live, so anyone can `.on("log")` and ship entries to a DB / external sink themselves. When it gets
  to that level, that's production — out of SystemView's lane.

## Fix direction

Sort the merged set by `timestamp` before rendering — either **always**, or behind a flag (one or the
other):

```js
allEntries.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
```

Clock skew across machines is the only wrinkle, and that's a production concern — real deployments are
NTP-synced, so trusting wall-clock is fine. No sequence/ingest-clock design needed here. If a true
project-level `limit` is wanted, apply it after the sort (`.slice(-limit)`).

---

## FIXED — 2026-10-19, and the hub was worse than the CLI

The filed gap is right and narrower than it looks: of the three readers, only `cli/logs.js` was
unsorted. `src/organisms/InlineLogs` was already correct (it parses with `new Date`, sorts, slices,
reverses) — verified before touching anything, as the gap asked.

**But `api/index.js getLogs` — the door agents read through `mcp__systemview__logs` — carried the
same bug wearing a sort.** It ran:

```js
all.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
return { entries: all.slice(-limit) };
```

The plugin writes `timestamp: new Date().toISOString()`, and subtracting two strings is `NaN`, which
a comparator treats as "equal" — so nothing ever moved. Then `.slice(-limit)` took the tail of a
per-service concatenation. Measured:

| | |
|---|---|
| service A | `01:00`, `05:00` |
| service B | `03:00`, `04:00` |
| asked for the newest **2** | answered `03:00`, `04:00` |
| the actual newest 2 | `04:00`, **`05:00`** |

So the project's newest entry was silently absent from the answer. A sort that cannot work is worse
than no sort: unsorted at least *reads* as grouped blocks, while this read as a timeline and was not
one.

**The fix is one tested function, shared.** `api/logMerge.js` — flatten, place by `Date.parse` (ISO
strings and legacy numeric ms both land), stable for equal stamps, entries with no usable timestamp
KEPT at the end rather than filed as the oldest thing that ever happened, and the limit applied
**after** the merge so it means "the newest N in the project" instead of "N per service, whichever
survive". `cli/logs.js` and `api/index.js` both call it. 8 claims in `api/logMerge.test.js`.

**Not verified live.** This project has three services and only `Test` is up, so a
multi-service read here returns one batch and the symptom cannot be reproduced on this machine. It
bites where it was filed — buAPI, five services. The claims carry the arithmetic; a buAPI `logs`
read after this lands is what retires this file.

**lane** systemview `lane/one-timeline-across-services`. `api/` + `cli/` — needs the hub restart.

## Resolved — 2026-10-19, the fix's own date, and the fix cites this document by filename

**Fixed at `513ab42d`, three days after filing — and the document could never say so because it had
no leaf until 2026-12-25.** The merge now lives once, in `api/logMerge.js`, and **both** faces call
it (`cli/logs.js:356`, `api/index.js:3439`). The fix found a second, worse defect the filing did not
know about: the hub's existing sort was a NO-OP — it subtracted ISO-string timestamps, NaN reads as
"equal" — and then `.slice(-limit)` took the tail of an unsorted concatenation, so the agent-facing
door was silently DROPPING the project's newest entries. A sort that cannot work is worse than no
sort: the unsorted version reads as grouped blocks, that one read as a timeline and was not one.

<claim label="When somebody reads a project's historical logs across its services, they get one interleaved timeline — and asking for the newest N never drops the newest thing that happened" id="c-one-timeline-across-services" kind="contractual" state="met" by="systemview-test" at="1798234300000" note="KIND CLASSIFIED CONTRACTUAL BY A BLIND PASS, not by the acceptor: Agent.getLogs is a dialable door on the running hub and the Test.Api wrapper pattern already existed, so a cmd over the pure-function suite was a descent below an addressable tier. The spec addresses the door agents actually dial: Test.Api.logsTimeline asserts PROPERTIES rather than content (sorted on whatever the services really logged; the newest entry of the full read still present when asking for 2 — the exact drop the NaN sort fed slice(-limit)), and it reports dropCaseExercised so a thin project cannot pass vacuously. Driven live before being written down (50 entries, sorted true, newest kept), then GREEN THROUGH THE SAVED RUNNER at 18s against the real fixtures — and the green is from a runner OBSERVED TO RED on this exact spec minutes earlier (a non-empty args engine fault, carded separately), so it is a pass from an instrument that demonstrably fails. The unit suite stays as supporting evidence: node --test api/logMerge.test.js — 8 passing, 0 failing, covering the CLI's never-sorted case, the hub's NaN no-op comparator on ISO strings, the newest-entry drop under slice(-limit), and mixed string/number timestamps placing correctly in one timeline. Both callers verified wired by grep at cli/logs.js:356 and api/index.js:3439.">

<test>Test.Api.logsTimeline</test>
<file>systemview-test/specs/tests/Api.logsTimeline.json</file>

And the unit suite under it, the fix's own:

<cmd>
node --test api/logMerge.test.js
</cmd>
</claim>

<ontology label="the cross-service log merge is unsorted" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — resolved 2026-10-19 by a fix whose commit cited this file while the file had no leaf, the closed loop that could not close until registration"/>

<uses ref="concept:system:claim" relationship="the resolution's contract — c-one-timeline-across-services is contractual at a real door: Test.Api.logsTimeline dials Agent.getLogs live and asserts order on whatever data is there"/>

</ontology>
