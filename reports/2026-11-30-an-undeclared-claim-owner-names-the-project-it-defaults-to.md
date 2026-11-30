::report{id="An undeclared claim owner names the project it defaults to" as=account retain=24h}

# An undeclared claim owner names the project it defaults to

**From the board** (card 1795369141849, declared `spec`). A `::claim` with no `owner=` rendered the
literal word **`owner?`**. It should name the project it actually falls back to — **`buapi?`** —
because that is both the default and the flag, the way the kind badge reads `contractual?`. The
claim's own title already says the undeclared owner "reads as this document's own project"; the
badge just wasn't naming it.

## The evaluation

The card had already found the landmine: the project code lives on `useMarkdownScope`, which calls
`useLocation()` and so needs a Router that a `Claim` has no reason to mount under test — wiring it
that way broke 58 Claim tests. **But the plumbing already exists.** `Markdown.js` (line ~1167) puts
`projectCode` into the document-members context *specifically* so a block needs no router — the same
context `Claim` already reads `source` from (`useDocMembers`), carried there with a comment that
says why: *"the one surface in this app that cannot be tested is the markdown renderer, and a block
that drags a router in joins it."*

So the fix is to **read** `projectCode` from the context the block already uses — no new plumbing,
no router, no risk to the 58.

## What landed

- `Claim.js`: reads `projectCode` from `useDocMembers()` alongside `source`; the undeclared owner
  renders `` `${projectCode}?` `` (named default + flag), falling back to the bare `owner?` only
  off-scope, where no project is known. The title names the project too.
- `Claim.test.js`: a new case asserts `buapi?` when the members context carries a project; the
  existing no-project case keeps `owner?` (the honest off-scope fallback).

## Where the tests stand

| ran | result |
|---|---|
| all Claim suites (124 cases incl. the 58 the card flagged, + 1 new) | green |
| `yarn verify` (window + hub + cli, eslint/ratchet, production build) | green |

:::cmd[arms the window — the bundle rebuild]
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && ls build.next/static/js/main.*.js && rm -rf build && mv build.next build
:::

To see it: open any document with a `::claim` carrying no `owner=` — the badge now reads
`<project>?` instead of `owner?`, still amber, still flagged.

::commit{sha=000cec4b}

The served bundle, rebuilt to carry it into the window:

::commit{sha=08c5fa98}
