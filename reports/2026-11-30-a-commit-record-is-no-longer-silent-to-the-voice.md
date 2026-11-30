::report{id="A commit record is no longer silent to the voice" as=account retain=24h}

# A commit record is no longer silent to the voice

**Found on the board** (card 1793566061351, declared `spec`). A commit RECORD was inaudible: the
voice reader (`spokenForm.js`) only knew the press form —

```
commit: ({label, attrs}) => message ? "A commit you can press, with the message: …" : ""
```

— and a record carries `sha=` with no label and no message, so it returned the empty string and the
reader skipped the block. Records are now the normal way a commit appears in a document, so the
whole class was silent, while the offer it replaced read aloud.

## The evaluation

The card framed the hard part as a fork: either the record's subject gets written into the document
at stamp time, or `spokenForm` grows the same hub lookup the block does. **Neither is needed to make
the class audible.** `spokenForm` is deliberately pure — no React, no engine, no hub, because "does
this reply sound right" has to be answerable in Jest. And a record *is* announceable from the
document alone: it is a commit that already happened, named by its sha. That is the honest floor,
and it keeps the function pure.

So the fix reads only what is in the block: a record (`attrs.sha`) announces as **"A commit that was
made, &lt;short-sha&gt;."**, and reads a subject when the document carries one — a hand-written label,
or a `subject=` were one ever stamped at press time. Writing the subject into the document at stamp
time stays a possible future enrichment (it would make press-written records read their message),
but it is not required for the class to stop being silent, and it only ever helps press-written
records — so it is left as a separate, optional follow-up rather than bundled here.

## What landed

- `src/utils/spokenForm.js`, the `commit` handler: a record branch that speaks the sha (and a
  label-subject when present) instead of returning `""`. The offer form is untouched.
- Two tests in `spokenForm.test.js`: the bare record (`::commit{sha=…}` → "A commit that was made,
  …") and a record carrying a subject label.

## Where the tests stand

| ran | result |
|---|---|
| `src/utils/spokenForm.test.js` (80 cases, 2 new) | green |
| `yarn verify` (window + hub + cli, eslint/ratchet, production build) | green |

:::cmd[arms the window — the bundle rebuild]
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && ls build.next/static/js/main.*.js && rm -rf build && mv build.next build
:::

To hear it: open a reply or report carrying a `::commit{sha=…}` record and press Listen — the record
now says it is a commit that was made, rather than being skipped in silence.

::commit{sha=943321ff}

The served bundle, rebuilt to carry it into the window:

::commit{sha=d70d6c15}
