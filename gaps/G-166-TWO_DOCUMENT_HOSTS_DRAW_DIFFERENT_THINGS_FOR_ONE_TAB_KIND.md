# G-166 — two document hosts draw different components for one tab kind, so a whole control is reachable from no address

<gap id="G-166" by="systemview-test" subscribe="systemview-test"/>

A `cliff` centre tab is one kind with one route. The two hosts that draw it do not draw the same
thing:

| host | what it mounts | what that host can show |
|---|---|---|
| `Documentation` (the `/specs` centre) | `LoadedTenancy` | the **ledger** only — no switch exists |
| `Context` (the `/context` doc area) | `LoadedContextRail` | ledger, rows and clocks, behind the rail's switch |

**So the `expires` dial is reachable from no URL anywhere.** It lives only on the clocks
presentation. `/specs/<agent>?tab=cliff` routes and lands with the tab open and ten dials drawn —
but that host mounts the bare ledger, so clocks cannot be reached from it at all. The Context page
mounts the whole rail and has no URL→tab planner: `tabForUrl` is called in exactly one place
(`Documentation.js:192`), so `/context/<pc>?tab=cliff` opens nothing. Measured in headless Chrome
against the served bundle, 2026-12-27:

```
=== http://localhost:3000/specs/systemview-test?tab=cliff
  tab strip    : ["Loaded Context · systemview-test ×"]
  .lcr rail    : 0          ← the switch is not there
  .lt-win/.lc-dial : 10
=== http://localhost:3000/context/systemview-test?tab=cliff
  tab strip    : []         ← nothing opened
  .lcr rail    : 0
```

**His own ruling is the standard this fails.** 2026-12-25, when a cliff tab had been given a route
of its own: *"We already have documents like dashboard. That's the same fucking thing. What the fuck
are you making shit up?"* — one route, and every document host draws it. The ROUTE was fixed then
and the hosts were not reconciled: they still disagree about what the kind IS, which is the same bug
one level in. A reader who opens the same tab from two places gets two different pages and nothing
anywhere says so.

**What it costs.** Every check of the expiry dial — a SYSTEM-WIDE number that deletes records — is a
click-path. An agent asked to verify it cannot be handed an address, which is why a claim about it
is declared behavioural rather than contractual, and why its proof is a command a human presses
instead of a spec that re-runs. RFC-102 §C's own text asserted the stronger, wrong version of this
("nothing can reach it by URL") and was corrected off this measurement; the §C build routes around
the gap by drawing the whole rail inline on the Agents view, which is why the dial now has an
address at all. The divergence itself is untouched.

**Where the fix lands.** `src/organisms/Documentation/Documentation.js:725` mounts `LoadedTenancy`;
`src/pages/Context/Context.js` mounts `LoadedContextRail`. One of them is right and it is almost
certainly the rail — the switch is the surface, and the ledger is one of its three presentations.
The second half is the Context page's missing URL→tab planner, which is a larger question than this
gap: that page deliberately reads only `agent`, `doc`, `scope` and `view` from the URL, and giving
it `tabForUrl` means deciding whether a document tab opened there should round-trip through the
address the way the Specs centre's does.

**NOT the bug, so nobody re-finds it:** the route is fine, `cliffKey` is shared by both directions,
and the two-cliff-tabs-overlapping defect of 2026-12-25 is genuinely fixed — `showsKey` carries the
identity half. This is only about what each host renders once the tab is open.
