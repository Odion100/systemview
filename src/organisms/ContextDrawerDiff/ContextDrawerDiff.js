// THE CHAT'S DRAWER — the standing blocks, with what changed since the last one the drawer saw.
//
// RFC-097 slice 4, one of three variations built off the same prop contract so he converges by eye
// in the live window (rfc-execution §2.5). What this one takes most seriously is the half the RFC's
// `d4` says is actually missing: the receipt in the scrollback answers *what was delivered then*,
// N turns up, in chronological position. This drawer answers *what is standing NOW* — and because
// these blocks are composed again on every single turn, "now" has a history behind it. So the
// subject here is the CURRENT composition, verbatim, with the drawer's own reading of how it
// differs from the one before it available one press away and never mixed into it.
//
// ── TWO STANDING LAYERS, AND THEY ARE NOT THE SAME THING ─────────────────────────────────────────
//
// autobot composes two standing blocks into every user message, and this drawer shows both, each
// clearly as its own layer with its own provenance and its own absences:
//
//   1. THE EVERY-TURN SHELF (`block`) — subscribed notes, wrapped in
//      `<injected-context moment="every-turn">`. autobot emits it as `context.injected`, which is
//      what the openable receipt in the chat scrollback renders. The parent hands this drawer the
//      latest one.
//   2. THE COMPOSED LOOP-CONTEXT BLOCK (`loop`) — held concepts, skill notes, the objective
//      reminder, domain context. This is the layer RFC-097's `c-the-drawer-is-the-literal-block`
//      actually names. **autobot emits it nowhere and records it in no file of its own** — G-120
//      asks for a first-class path — but it SURVIVES VERBATIM in the CLI's own transcript, as a
//      text content block opening `<loop-context type="…" source="…">`, and `Agent.loopBlock`
//      (`api/loopBlock.js`) reads those exact characters out of the transcript's tail. The door
//      refuses to recompose: three of the four parts could be rebuilt from files the hub already
//      opens and the fourth is a 15-second cache, so a recomposition would answer *what it would
//      say now* rather than *what was delivered*.
//
// So the provenance differs per layer, and the drawer SAYS so on screen rather than leaving one
// looking like the other. Nothing here reconstructs either block, and nothing infers one from the
// other.
//
// ── THE RULES THIS SURFACE INHERITS, AND WHERE EACH ONE LIVES ─────────────────────────────────────
//
// 1. VERBATIM. The literal pane prints the layer's own `text` into a <pre> and does nothing else to
//    it: no reflow (`white-space: pre`, the pane scrolls sideways), no markdown rendering, no
//    syntax highlighting, no truncation, no trimming. The only things drawn beside the characters
//    are a line-number gutter and, in the changes pane, +/− marks — both `aria-hidden`, both
//    `user-select: none`, so a selection dragged across the pane yields the block and nothing but.
//    Wrapping is offered as a toggle and is OFF by default; when it is on the gutter is hidden,
//    because a wrapped line no longer corresponds one-to-one with a numbered one and a gutter that
//    has silently stopped lining up is worse than no gutter.
// 2. EVERY ABSENCE IS ITS OWN SCREEN. The shelf has three (not told, told-and-none, composed-empty);
//    the loop layer has seven (not handed the answer at all, plus the door's five non-found states,
//    plus an unrecognised sixth). NONE of them says the agent runs on nothing. The one most able to
//    mislead is `none-in-tail`: the door reads a 4MB tail and a measured live transcript is 2.85 GB,
//    so a tail is 0.14% of the file — that screen states the proportion and says in as many words
//    that it is not a claim about the conversation.
// 3. IT WRITES NOTHING. There is no hub import in this file and no handler that posts anything. The
//    only I/O under this subtree is LoadedSwitch's own read, which it owns.
// 4. IT IS SUMMONED. `open` false renders nothing; the panel takes focus when it opens, Escape
//    closes it, and the close control is a real button in the tab order.
// 5. EVERYTHING DERIVED IS MARKED MINE. Every number this file computes — the character delta, the
//    added/removed counts, the identical flag, the collapsed-gap counts, the composition count, the
//    tail proportion — renders inside an element carrying the `⟂` sigil and the `cdd-mine` class,
//    and the literal pane contains none of it. The default pane is the literal one, so the
//    unmodified characters are where a reader lands rather than where a reader has to navigate.
//
// ── THE RAIL READS ONE LAYER, AND SAYS WHICH ────────────────────────────────────────────────────
//
// The shelf arrives as an EVENT, so a drawer that watches it accumulates a real series. The loop
// door answers with ONE block — the newest — and hands over no series at all, so none is fabricated
// for it: what the rail shows for the loop layer is strictly the answers THIS DRAWER OBSERVED while
// it was open, which it says in those words. Two answers carrying the same timestamp and the same
// characters are one block seen twice by a poll, and they fold; two with different timestamps are
// two real compositions, and if their characters agree then "it was composed again and did not
// move" is the finding. Neither rail is ever labelled as the session's history, because neither is.
//
// ── ONE DELIBERATE OMISSION ──────────────────────────────────────────────────────────────────────
//
// Pressing a tick in the history rail sets which composition the diff is measured AGAINST; it never
// swaps what the literal pane shows. The literal pane is always the current composition, because the
// one thing this drawer exists to answer is "what is standing now", and a surface where an old
// composition can be on screen looking exactly like the current one would answer it wrongly on the
// day he most needs it. Reading an older shelf block verbatim is the scrollback receipt's job, where
// the chronological position is the label.
import React, { useEffect, useMemo, useRef, useState } from "react";
import LoadedSwitch from "../LoadedSwitch/LoadedSwitch";
import { diffLines, withContext, recordComposition, splitLines, charsOf } from "./diff";
import "./styles.scss";

const C = "cdd";

// The age beside the timestamp would otherwise sit frozen at whatever it was when the last
// composition landed, which is a derived number going quietly stale on a surface whose whole pitch
// is honesty. The absolute clock time is printed beside it either way, so the fact survives the tick.
const AGE_TICK_MS = 10000;

// The door writes the block's time as `at`; the prop contract calls it `ts`. Both are read rather
// than one being picked, because a timestamp silently rendering as "no timestamp" on a surface whose
// whole subject is *when* this was delivered is a worse outcome than two keys being tolerated.
const timeOf = (b) => (b && b.ts !== undefined && b.ts !== null ? b.ts : b && b.at !== undefined ? b.at : null);

function clockOf(ts) {
  if (!ts && ts !== 0) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function humanAge(ms) {
  if (!Number.isFinite(ms) || ms < 0) return "";
  const s = Math.floor(ms / 1000);
  if (s < 45) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const signed = (n) => (n > 0 ? `+${n}` : String(n));

const bytes = (n) => {
  if (!Number.isFinite(n)) return "";
  if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} bytes`;
};

// ── the stated screens ───────────────────────────────────────────────────────────────────────────
const Mine = ({ children, className = "" }) => (
  <div className={`${C}-mine ${className}`.trim()}>
    <span className={`${C}-mine__sigil`} aria-hidden="true">
      ⟂
    </span>
    <span>{children}</span>
  </div>
);

const Screen = ({ tone, head, children }) => (
  <div className={`${C}-say ${C}-say--${tone}`}>
    <b>{head}</b>
    {children}
  </div>
);

// ── the literal pane ─────────────────────────────────────────────────────────────────────────────
const Literal = ({ text, wrap }) => {
  const lines = useMemo(() => splitLines(text), [text]);
  return (
    <div className={`${C}-lit${wrap ? ` ${C}-lit--wrap` : ""}`}>
      {!wrap && (
        <div className={`${C}-lit__gutter`} aria-hidden="true">
          {lines.map((_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
      )}
      {/* THE BLOCK. Nothing is interpolated into this element but the characters themselves. */}
      <pre className={`${C}-lit__text`} data-testid="cdd-literal">
        {text}
      </pre>
    </div>
  );
};

// ── the changes pane — every pixel of it is this window's arithmetic ─────────────────────────────
const Changes = ({ base, current, baseLabel, note }) => {
  const d = useMemo(() => diffLines(base, current), [base, current]);
  const shown = useMemo(() => (d.tooLarge ? [] : withContext(d.rows, 3)), [d]);

  return (
    <div className={`${C}-dif`}>
      <Mine className={`${C}-dif__ribbon`}>
        Derived by this window — the agent received no part of this view. The characters it was
        handed are under <b>Literal</b>, unmodified.
      </Mine>
      <div className={`${C}-dif__against`}>
        against <b>{baseLabel}</b>
      </div>
      {note ? <Mine className={`${C}-dif__note`}>{note}</Mine> : null}

      {d.tooLarge ? (
        <Screen tone="plain" head="Too large to diff">
          <p>
            One of the two compositions is longer than this drawer will build a table for, so no
            comparison is offered rather than a wrong or a slow one. The literal pane is unaffected.
          </p>
        </Screen>
      ) : d.identical ? (
        <Screen tone="calm" head="Character-identical to that composition">
          <p>
            It was composed again and came out the same, to the character. Nothing in this layer
            moved between the two deliveries.
          </p>
        </Screen>
      ) : (
        <>
          <div className={`${C}-dif__count`}>
            <span className={`${C}-dif__tally ${C}-dif__tally--add`}>+{d.added}</span>
            <span className={`${C}-dif__tally ${C}-dif__tally--del`}>−{d.removed}</span>
            <span className={`${C}-dif__tally`}>{d.same} unchanged</span>
          </div>
          <div className={`${C}-dif__rows`} data-testid="cdd-diff-rows">
            {shown.map((r, i) =>
              r.type === "gap" ? (
                <div key={`g${i}`} className={`${C}-dif__gap`}>
                  ⋯ {r.count} unchanged {r.count === 1 ? "line" : "lines"}
                </div>
              ) : (
                <div key={`r${i}`} className={`${C}-dif__row ${C}-dif__row--${r.type}`}>
                  <span className={`${C}-dif__no`} aria-hidden="true">
                    {r.before || ""}
                  </span>
                  <span className={`${C}-dif__no`} aria-hidden="true">
                    {r.after || ""}
                  </span>
                  <span className={`${C}-dif__mark`} aria-hidden="true">
                    {r.type === "add" ? "+" : r.type === "del" ? "−" : " "}
                  </span>
                  {r.type !== "same" && (
                    <span className={`${C}-sr`}>{r.type === "add" ? "added" : "removed"}</span>
                  )}
                  <code className={`${C}-dif__text`}>{r.text}</code>
                </div>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
};

// ── the loop layer's absences ────────────────────────────────────────────────────────────────────
//
// Every non-found state carries the door's OWN `why`, printed rather than paraphrased: the door
// knows what it read and this window does not, so a reworded version would be the surface testifying.
// The heading names the state; the `why` says it in the door's words; anything else here is marked.
//
// TONE IS A RULE, not a mood. `none` is the ONLY calm one, because it is the only state in which a
// transcript was read end to end and genuinely carries no block. Every other state means something
// went UNREAD, and unread is not empty, so it gets the amber heading.
const LOOP_HEADS = {
  none: ["plain", "The transcript was read end to end and carries no loop-context block"],
  "none-in-tail": ["unknown", "Not in the part of the transcript that was read"],
  "no-transcript": ["unknown", "The session is recorded and its transcript is not on disk"],
  "no-session": ["unknown", "No session record names this agent"],
  unreadable: ["unknown", "The door answered with an error"],
};

const LoopAbsence = ({ loop }) => {
  const [tone, head] = LOOP_HEADS[loop.state] || [
    "unknown",
    `The door answered with a state this drawer does not recognise: ${loop.state}`,
  ];
  const s = loop.sources || {};
  const pct = Number.isFinite(s.tailBytes) && Number.isFinite(s.size) && s.size > 0 ? (s.tailBytes / s.size) * 100 : null;
  return (
    <Screen tone={tone} head={head}>
      {loop.why ? <p className={`${C}-say__why`}>{loop.why}</p> : null}
      {loop.state === "none-in-tail" && (
        <>
          <p>
            <b>This is not a statement that the session has no loop context.</b> It says the block is
            not in the stretch of transcript the door opened, and an older one is not reachable from
            a tail.
          </p>
          {pct !== null && (
            <Mine>
              {bytes(s.tailBytes)} of a {bytes(s.size)} transcript was read —{" "}
              {pct < 1 ? pct.toFixed(2) : pct.toFixed(1)}% of the file. The other{" "}
              {(100 - pct).toFixed(pct < 1 ? 2 : 1)}% is unread, not empty.
            </Mine>
          )}
        </>
      )}
      {loop.state === "none" && (
        <p>
          That is the ordinary answer and not a fault: the block rides only while an open run
          declares the mode, so an agent with no such run receives none. It does not mean the agent
          runs on nothing — the every-turn shelf, its doc and the conversation are not this layer.
        </p>
      )}
      {s.transcript ? (
        <p className={`${C}-say__path`}>
          read from <code>{s.transcript}</code>
        </p>
      ) : null}
    </Screen>
  );
};

const ContextDrawerDiff = ({ agent, block, loop, open, onClose, showRows = true, showClose = true }) => {
  const [pane, setPane] = useState("literal");
  const [wrap, setWrap] = useState(false);
  const [layer, setLayer] = useState(null);
  const [history, setHistory] = useState({ loop: [], shelf: [] });
  // Which earlier composition the diff measures against, per layer. -1 is "the one immediately
  // before this one", which is the question the surface is for; a pressed tick pins an index.
  const [baseAt, setBaseAt] = useState({ loop: -1, shelf: -1 });
  const [, setTick] = useState(0);
  const panelRef = useRef(null);

  // ── what each layer is, resolved once ──────────────────────────────────────────────────────────
  const shelfTold = block !== undefined;
  const shelfHas = shelfTold && block !== null && typeof block.text === "string";
  const shelfText = shelfHas ? block.text : "";

  // `loop === null` (or absent) means this drawer was never handed the loop answer — which is NOT
  // the door's `state: "none"`. One is "nobody asked"; the other is "it was read and there is none".
  const loopTold = loop !== undefined && loop !== null;
  const loopFound = loopTold && loop.state === "found" && loop.block && typeof loop.block.text === "string";
  const loopText = loopFound ? loop.block.text : "";

  // The histories are what this drawer OBSERVED, which is why the hooks run whether it is open or
  // shut: a drawer that only starts counting when he looks would show "1 composition" forever. They
  // still only know the deliveries made while it was mounted, and both rails say so in words.
  useEffect(() => {
    setHistory((prev) => {
      const next = recordComposition(prev.shelf, block);
      return next === prev.shelf ? prev : { ...prev, shelf: next };
    });
  }, [block]);

  useEffect(() => {
    const b = loop && loop.state === "found" && loop.block ? { ...loop.block, ts: timeOf(loop.block) } : null;
    setHistory((prev) => {
      const next = recordComposition(prev.loop, b);
      return next === prev.loop ? prev : { ...prev, loop: next };
    });
  }, [loop]);

  useEffect(() => {
    if (!open) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), AGE_TICK_MS);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (open && panelRef.current) panelRef.current.focus();
  }, [open]);

  if (!open) return null;

  // WHICH LAYER HE LANDS ON, in order, and the order is the argument:
  //
  //   1. the loop block when it is actually there — it is what the claim names
  //   2. otherwise a shelf with characters in it, because landing on an explanation while readable
  //      characters sit behind a press is the wrong trade
  //   3. otherwise whichever layer was TOLD something, loop first — a stated absence from a door
  //      that read a record beats "nobody asked this one"
  //
  // NEITHER layer is ever hidden by this: both buttons are always present and each carries what it
  // is currently saying, so the other layer is one press away and is never silently skipped.
  const active =
    layer ||
    (loopFound ? "loop" : shelfHas && shelfText.length > 0 ? "shelf" : loopTold ? "loop" : shelfTold ? "shelf" : "loop");
  const text = active === "loop" ? loopText : shelfText;
  const hist = history[active];
  const seen = hist.length;
  const baseIndex = seen >= 2 ? (baseAt[active] === -1 ? seen - 2 : Math.min(baseAt[active], seen - 2)) : -1;
  const baseEntry = baseIndex >= 0 ? hist[baseIndex] : null;
  const prevDelta = baseEntry ? charsOf(text) - baseEntry.received : null;
  const now = Date.now();

  const close = () => typeof onClose === "function" && onClose();

  const activeBlock = active === "loop" ? (loopFound ? loop.block : null) : shelfHas ? block : null;
  const activeTs = timeOf(activeBlock);
  const reported = activeBlock && typeof activeBlock.chars === "number" ? activeBlock.chars : null;
  const received = charsOf(text);

  // A layer button's state word, so he can see what the other layer is saying without pressing it.
  const shelfWord = !shelfTold ? "unread" : !shelfHas ? "no text" : block === null ? "none" : `${charsOf(shelfText)} chars`;
  const loopWord = !loopTold ? "unread" : loopFound ? `${charsOf(loopText)} chars` : loop.state;

  const railLabel =
    active === "loop"
      ? `${seen} loop ${seen === 1 ? "block" : "blocks"} observed since this drawer opened — the door answers with the newest only, so this is not the session's series`
      : `${seen} shelf ${seen === 1 ? "composition" : "compositions"} seen since this drawer mounted`;

  // The one derived line worth making on the loop layer that the shelf has no equivalent for: WHICH
  // RUN declared the mode. A block whose characters changed because a different run is driving it is
  // a different fact from one edited in place, and the answer carries `source` for exactly that.
  const sourceNote =
    active === "loop" && baseEntry && activeBlock && baseEntry.source && activeBlock.source && baseEntry.source !== activeBlock.source
      ? `The declaring run changed between these two: ${baseEntry.source} → ${activeBlock.source}.`
      : null;

  const paneBody = () =>
    pane === "literal" ? (
      <Literal text={text} wrap={wrap} />
    ) : seen < 2 ? (
      <Screen tone="plain" head="Nothing to compare it against yet">
        <p>
          This drawer only knows the deliveries it watched arrive, and so far that is{" "}
          {seen === 1 ? "one" : "none"}.{" "}
          {active === "loop"
            ? "The door hands over the newest block and no series, so a comparison exists only once a second answer has been observed here."
            : "On the next turn the shelf is composed again and this pane has a comparison."}
        </p>
        {active === "shelf" && (
          <p>
            Earlier compositions in this session are not lost — they are receipts in the scrollback,
            each in the chronological position it was delivered at.
          </p>
        )}
      </Screen>
    ) : (
      <Changes
        base={baseEntry ? baseEntry.text : ""}
        current={text}
        note={sourceNote}
        baseLabel={`${baseIndex === seen - 2 ? "the previous composition" : `composition ${baseIndex + 1}`}${
          baseEntry && baseEntry.ts ? `, ${clockOf(baseEntry.ts)}` : ""
        }`}
      />
    );

  const shelfBody = () =>
    !shelfTold ? (
      // NOT TOLD. The parent has handed nothing — no composition and no statement that there is
      // none. The distinction matters more than it looks: this screen must never be read as "the
      // agent is running on nothing", because this drawer has not learned anything about what the
      // agent is running on.
      <Screen tone="unknown" head="This drawer has not been handed a shelf composition">
        <p>
          No <code>block</code> reached it — not an empty one, not a stated absence. So nothing here
          is a fact about {agent || "this agent"}: what it is running on is unread, not empty.
        </p>
        <p>
          The every-turn shelf is delivered with each turn, so one arriving is the ordinary way out
          of this screen.
        </p>
      </Screen>
    ) : block === null ? (
      // TOLD, AND THERE IS NONE.
      <Screen tone="plain" head="No every-turn block has been composed in this session yet">
        <p>
          This is a stated absence, not a missing answer: nothing subscribed has been delivered on a
          turn yet, which is what a genuinely fresh session looks like.
        </p>
        <p>
          It does not mean the agent runs on nothing — the loop-context layer beside this one, its
          own doc, the project's instructions and the conversation itself are not this layer and are
          not counted here.
        </p>
        {history.shelf.length > 0 && (
          <Mine>
            This drawer did see {history.shelf.length} earlier{" "}
            {history.shelf.length === 1 ? "composition" : "compositions"} while it was mounted, so the
            absence is in what it is being handed now.
          </Mine>
        )}
      </Screen>
    ) : !shelfHas ? (
      <Screen tone="unknown" head="A shelf composition arrived without text">
        <p>
          The delivery is here but its <code>text</code> is not a string, so there are no characters
          to show verbatim. Nothing has been reconstructed in its place.
        </p>
      </Screen>
    ) : shelfText.length === 0 ? (
      <Screen tone="plain" head="Composed, and empty">
        <p>
          A block was delivered under <b>{block.moment || "this moment"}</b> carrying zero
          characters. That is a composition that came out empty, which is a different fact from no
          composition having happened.
        </p>
      </Screen>
    ) : (
      paneBody()
    );

  const loopBody = () =>
    !loopTold ? (
      <Screen tone="unknown" head="This drawer has not been handed the loop answer">
        <p>
          No <code>loop</code> reached it, so the door was never asked — which is a different thing
          from the door answering <code>none</code>. Nothing on this screen is a fact about{" "}
          {agent || "this agent"}'s loop context: it is unread, not empty.
        </p>
        <p>
          <code>Agent.loopBlock</code> is the read-only door that recovers these characters from the
          CLI transcript, where the composed block survives verbatim.
        </p>
      </Screen>
    ) : !loopFound ? (
      <LoopAbsence loop={loop} />
    ) : loopText.length === 0 ? (
      <Screen tone="plain" head="Found, and empty">
        <p>
          A loop-context block was found in the transcript carrying zero characters between its tags.
          That is a composition that came out empty, which is a different fact from no block having
          been composed.
        </p>
      </Screen>
    ) : (
      paneBody()
    );

  return (
    <aside
      className={C}
      role="dialog"
      aria-label={`Standing context${agent ? ` — ${agent}` : ""}`}
      tabIndex={-1}
      ref={panelRef}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <header className={`${C}__head`}>
        <div className={`${C}__title`}>
          <span className={`${C}__word`}>standing block</span>
          <span className={`${C}__agent`}>{agent || "no agent named"}</span>
        </div>
        <div className={`${C}__facts`}>
          {activeBlock && text.length > 0 ? (
            <>
              {active === "loop" ? (
                <>
                  <span className={`${C}__badge`}>{activeBlock.type || "type not stated"}</span>
                  <span className={`${C}__badge ${C}__badge--src`}>
                    {activeBlock.source || "source not stated"}
                  </span>
                </>
              ) : (
                <span className={`${C}__badge`}>{activeBlock.moment || "moment not stated"}</span>
              )}
              <span className={`${C}__fact`}>
                {received} chars
                {reported !== null && reported !== received ? (
                  <b className={`${C}__fact-warn`}> · record counted {reported}</b>
                ) : null}
              </span>
              <span className={`${C}__fact`}>
                {clockOf(activeTs) || "no timestamp"}
                {activeTs ? <span className={`${C}__dim`}> · {humanAge(now - activeTs)}</span> : null}
              </span>
            </>
          ) : (
            <span className={`${C}__fact ${C}__dim`}>no composition on screen</span>
          )}
        </div>
        {showClose && (
          <button type="button" className={`${C}__close`} onClick={close}>
            Close
          </button>
        )}
      </header>

      {/* TWO LAYERS, BOTH ALWAYS REACHABLE, each carrying what it is currently saying so the other
          one's state is readable without pressing it. */}
      <div className={`${C}__layers`} role="group" aria-label="Which standing layer">
        <button
          type="button"
          className={`${C}__layer${active === "loop" ? ` ${C}__layer--on` : ""}`}
          aria-pressed={active === "loop"}
          onClick={() => setLayer("loop")}
        >
          loop context <span className={`${C}__layer-state`}>{loopWord}</span>
        </button>
        <button
          type="button"
          className={`${C}__layer${active === "shelf" ? ` ${C}__layer--on` : ""}`}
          aria-pressed={active === "shelf"}
          onClick={() => setLayer("shelf")}
        >
          every-turn shelf <span className={`${C}__layer-state`}>{shelfWord}</span>
        </button>
        {/* PROVENANCE, ON SCREEN. The two layers are recovered from completely different places and
            a reader of a "verbatim" surface should not have to take the window's word for which. */}
        <span className={`${C}__via`} data-testid="cdd-via">
          {active === "loop"
            ? loopFound && loop.via
              ? loop.via
              : "read from the CLI transcript — autobot emits this block nowhere (G-120)"
            : "from autobot's own context.injected event — the same delivery the scrollback receipt shows"}
        </span>
      </div>

      <div className={`${C}__body`}>
        <section className={`${C}__block`} aria-label="The block">
          {/* THE RAIL — one tick per composition this drawer watched arrive on THE ACTIVE LAYER,
              oldest left, the current one at the right. A hollow tick came out identical to its
              predecessor; a filled one moved. It is entirely derived, so it sits in a marked strip,
              and pressing a tick changes only what the changes pane measures against. */}
          {seen > 0 && text.length > 0 && (
            <div className={`${C}-rail ${C}-mine`}>
              <span className={`${C}-mine__sigil`} aria-hidden="true">
                ⟂
              </span>
              <span className={`${C}-rail__label`}>{railLabel}</span>
              <span className={`${C}-rail__ticks`} role="group" aria-label="Compositions observed">
                {hist.map((h, i) => {
                  const moved = i > 0 && hist[i - 1].text !== h.text;
                  const isNow = i === seen - 1;
                  const isBase = i === baseIndex;
                  return (
                    <button
                      key={`${h.ts}-${i}`}
                      type="button"
                      className={[
                        `${C}-rail__tick`,
                        moved ? `${C}-rail__tick--moved` : "",
                        isNow ? `${C}-rail__tick--now` : "",
                        isBase ? `${C}-rail__tick--base` : "",
                      ]
                        .join(" ")
                        .trim()}
                      aria-pressed={isBase}
                      disabled={isNow}
                      onClick={() => setBaseAt((p) => ({ ...p, [active]: i }))}
                      title={`${clockOf(h.ts) || "no timestamp"} · ${h.received} chars${
                        h.source ? ` · ${h.source}` : ""
                      }${i > 0 ? ` · ${signed(h.received - hist[i - 1].received)}` : ""}${
                        moved ? "" : i > 0 ? " · identical to the one before" : ""
                      }`}
                    >
                      {isNow ? "now" : i + 1}
                    </button>
                  );
                })}
              </span>
              {prevDelta !== null && (
                <span className={`${C}-rail__delta`}>{signed(prevDelta)} chars vs that one</span>
              )}
            </div>
          )}

          <div className={`${C}__panes`} role="group" aria-label="How to read the block">
            <button
              type="button"
              className={`${C}__pane${pane === "literal" ? ` ${C}__pane--on` : ""}`}
              aria-pressed={pane === "literal"}
              onClick={() => setPane("literal")}
            >
              Literal
            </button>
            <button
              type="button"
              className={`${C}__pane${pane === "changes" ? ` ${C}__pane--on` : ""}`}
              aria-pressed={pane === "changes"}
              onClick={() => setPane("changes")}
            >
              ⟂ Changes
            </button>
            <label className={`${C}__wrap`}>
              <input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />
              wrap long lines
            </label>
          </div>

          <div className={`${C}__scroll`}>{active === "loop" ? loopBody() : shelfBody()}</div>
        </section>

        {/* THE LOADED ROWS — the Context view's own component, mounted here with this session's
            agent. RFC-097: one implementation in two places. Nothing is reimplemented, and its hub
            read is its own. */}
        {showRows && (
          <section className={`${C}__rows`} aria-label="Loaded rows">
            <LoadedSwitch agent={agent} />
          </section>
        )}
      </div>
    </aside>
  );
};

export default ContextDrawerDiff;
