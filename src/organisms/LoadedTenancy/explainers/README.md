# The explainer row — three variations behind one switch

`records` used to reveal file paths. It now opens a row under the rail saying what the control it
came from IS and HOW FAR its setting reaches (RFC-102 §A, and the planning report's
`d-the-row-replaces-the-paths-toggle`).

Three variations are built so he converges by eye rather than from a description. Each one is a
MODULE in this folder exporting exactly two components, and `LoadedTenancy` renders whichever the
`A|B|C` control selects:

```js
export const Press = ({ id, open, onPress, className, title, children }) => …
export const Row   = ({ id, facts, caretX, onClose }) => …
```

- **`Press`** wraps a control's own WORD and turns it into the button that opens the row. The word
  is already what a reader points at when asking what something is, so nothing is bolted on beside
  it. A second press on the same word closes the row.
- **`Row`** is the row itself, rendered once, as the head's last child — full width, because the
  rail is right-aligned and dense and a sentence about reach needs a readable measure.
- **`id`** is one of the rail's control keys: `since` · `records` · `mdelta` · `lambda` ·
  `pnow` on the ROWS rail, and `since` · `records` · `lambda` · `expiry` · `pnow` on the CLOCKS rail. A variation that has nothing to say for an id returns `null` and the row does not open.
- **`facts`** is the live reading the row states. It is passed in rather than re-read, so a row can
  never disagree with the rail above it:

  | key | what it is |
  |---|---|
  | `slot` | the agent these rows are about — named INSIDE per-agent rows, because "this agent" means nothing to someone looking at four panels |
  | `windowLabel` | the `since` floor as it reads on the rail right now |
  | `paths` | whether the bands are currently showing the files they were drawn from |
  | `draw` | `curve` or `delta` — which drawing the rail is on |
  | `maxDelta` | Δ, the finish distance in window points |
  | `lambda` | λ, the cost curve's steepness |
  | `doorP`, `doorPAt`, `doorPFresh`, `doorPUsable` | the measured window position, its age, and whether the hand dial is locked |
  | `expiryWindow`, `windowKnown` | the store's clock in days, and whether the hub answered at all (clocks rail only) |
  | `now` | the render's own clock, for ages |

- **`caretX`** is a measured pixel offset from the ROW's left edge to the centre of the pressed
  control, or `null`. Null draws no caret: a pointer aimed at nothing is worse than no pointer.
- **`onClose`** dismisses the row. A variation may ignore it — pressing the word again always
  closes.

**BOTH RAILS, because the page has two views and his complaint was literally about being on the
wrong one.** `LoadedTenancy` draws the rows and `LoadedClocks` draws the clocks; they are siblings
behind a switch, each with its own rail, and a row that only exists on one of them answers "where is
my control" with the same silence that produced the question. The `expiry` dial — the one the
planning decision named — lives on the CLOCKS rail and nowhere else.

**`records` keeps its job.** The press that opens its row is the same press that reveals the paths,
so the toggle and its explanation are one press rather than two things to find.

## When he picks

The losers are DELETED and the switch goes with them. A variation left behind is dead code wearing
a feature's name.
