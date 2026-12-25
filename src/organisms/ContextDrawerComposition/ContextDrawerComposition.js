// THE CHAT'S STANDING-CONTEXT DRAWER — RFC-097 slice 4, variation "Composition".
//
// WHAT IT IS FOR. `c-the-drawer-is-the-literal-block`: when he opens the chat's drawer he sees the
// composed loop-context block the agent actually receives — same composition, no translation — with
// the same loaded rows beside it. The scrollback already carries an openable receipt for what was
// injected (`InjectedRow` in AgentWorkbench/Feed.js), and that answers *what was delivered then*, at
// its chronological position N turns up. This drawer answers the other question — *what is he
// running on NOW* — and that difference is the whole of this surface.
//
// TWO STANDING LAYERS, DRAWN AS TWO THINGS. autobot's `sendContent` composes two blocks into every
// user message (`sessions.cjs:4087-4107`) and they are not one blended thing:
//
//   1. THE COMPOSED LOOP-CONTEXT BLOCK — `loopContext.cjs:current()`: held concepts, skill notes,
//      the objective reminder, domain context, composed per turn for a run that declared the mode.
//      This is the one RFC-097's claim names. autobot EMITS IT NOWHERE and records it in no file of
//      its own (G-120) — but the characters survive verbatim in the CLI's own transcript, as a text
//      content block opening with `<loop-context`, and `Agent.loopBlock` (`api/loopBlock.js`) reads
//      them from there and explicitly refuses to recompose. It arrives here on the `loop` prop.
//   2. THE EVERY-TURN SHELF — subscribed notes wrapped in `<injected-context moment="every-turn">`,
//      which IS emitted as `context.injected`. It arrives on the `block` prop.
//
// Both are standing context and both belong on screen, so each gets its own layer, labelled with the
// opening tag the composer itself wrote. Blending them into one pane would invent a block neither
// composer produced, and leaving the shelf out would hide a layer the agent really is carrying.
// THE PROVENANCE IS ON SCREEN, not only in this comment: the loop layer prints the door's own `via`,
// and every absence prints the door's own `why`.
//
// WHY IT LOOKS LIKE A TEXT FILE AND NOT A PANEL. Room 1's `d2`: *"he watches the LITERAL block, not
// a dashboard rendered beside it."* So each layer is mono text with a line gutter — the shape of a
// file you are reading, because that is what it is. No summary strip, no part-by-part index, no tag
// count. Both composers assemble their blocks from named parts, and in both the parts write
// themselves into the text as their own opening-tag lines; reading those insides and drawing them as
// an index would be this surface's MODEL of the block standing in front of the block. Nothing here
// parses a block's body. The parts are legible where the composer put them: in the text, in the
// gutter, where he can see them.
//
// WHAT IS NOT A TRANSLATION, AND WHY (honesty rule 2, answered explicitly):
//   · The text is split at the newlines THE BLOCK ITSELF CONTAINS, one row per line, so each line
//     can carry its number. Nothing inside a line is touched — not trimmed, not collapsed, not
//     re-wrapped, not escaped into something prettier. Joining the rows' text with "\n" gives back
//     the block, character for character, and the suite asserts exactly that, for both layers.
//   · No syntax highlighting and no markdown rendering. Both composers' output is full of literal
//     angle-bracket tags and literal markdown; both are shown as the characters they are. A
//     `<loop-context …>` or `<injected-context …>` tag renders as that text and never as an element
//     — React escapes it, and the suite checks the document contains no such node.
//   · "exact" vs "wrap" changes only whether long lines are scrolled to or folded by the browser.
//     Both are the same characters; neither edits a line. The gutter stays truthful under wrapping
//     because each LOGICAL line is its own grid row, so the number beside a folded line is still
//     that line's number.
//   · The moment, the type, the declaring source, the character count and the composition time are
//     FACTS ABOUT a block and are welcome beside it. The loop block's `type`/`source` are read off
//     its own opening tag by the door, which is a fact about the block and not a reading of it.
//     Where a composer's own `chars` disagrees with the characters that actually arrived, both
//     numbers are printed — the count is the composer's claim and the text is what is here, and a
//     surface that silently showed one would be hiding the discrepancy.
//
// IT WRITES NOTHING. No hub call of its own — the two blocks are handed in and the rows read their
// one door — no store, no clipboard, no download, deliberately including the copy button a reader of
// raw text obviously wants, because `c-the-surfaces-never-write` is worth more than the convenience.
// Its only state is whether lines fold and which layers are unfolded.
//
// IT IS SUMMONED. Closed is the normal condition: `open` false renders nothing at all. Closing is a
// real action — the ✕ is a real button, Escape closes, and the scrim closes. The panel takes focus
// when it opens so Escape and Tab land somewhere, and gives the chat back on close.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LoadedSwitch from "../LoadedSwitch/LoadedSwitch";
import "./styles.scss";

const CN = "cdc";

// The age ticks, because the whole premise of this surface is "now". A block composed eleven minutes
// ago is a block from before the last three turns, and he has to be able to see that without
// reopening the drawer.
const TICK_MS = 10_000;

const ago = (ts, now) => {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 10) return "just now";
  if (s < 90) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 90) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 36 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

const clockOf = (ts) => {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  try {
    return new Date(ts).toLocaleTimeString();
  } catch {
    return "";
  }
};

// THE DOOR STAMPS THE MOMENT AS `at`; the drawer's prop contract calls it `ts`. Both are read rather
// than one being declared correct here — a drawer that showed "no composition time recorded" over a
// block whose timestamp was simply under the other name would be reporting a fault that is ours.
export const stampOf = (b) => {
  const v = b && (Number.isFinite(b.ts) ? b.ts : Number.isFinite(b.at) ? b.at : null);
  return Number.isFinite(v) && v > 0 ? v : null;
};

// Decimal units, to read the way the measurements that produced this surface were written down
// (a 2.85 GB transcript, a 4 MB tail).
export const bytesSaid = (n) => {
  if (!Number.isFinite(n) || n < 0) return "";
  if (n < 1000) return `${n} B`;
  const units = ["kB", "MB", "GB", "TB"];
  let v = n / 1000;
  let i = 0;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i += 1;
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 1 : 2)} ${units[i]}`;
};

export const shareSaid = (part, whole) => {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return "";
  const p = (part / whole) * 100;
  if (p >= 100) return "100%";
  return p < 0.01 ? "<0.01%" : `${p.toFixed(2)}%`;
};

// WHICH SILENCE THE SHELF IS IN, named rather than inferred at the render site. `undefined` and
// `null` are two different silences and honesty rule 1 turns on telling them apart: nobody told this
// drawer anything, versus a session that has genuinely composed nothing. An object whose text is
// empty is a third: the drawer WAS told, and what it was handed had no characters in it. None of the
// three may be drawn as an empty box, because an empty box reads as "the agent runs on nothing".
export const blockState = (block) => {
  if (block === undefined) return "untold";
  if (block === null) return "none";
  if (typeof block !== "object") return "untold";
  if (typeof block.text !== "string" || block.text === "") return "empty";
  return "block";
};

// WHICH ANSWER THE LOOP LAYER HAS, and there are eight of them. The door distinguishes six states
// because they mean completely different things; this adds `untold` (the drawer was handed no loop
// answer at all, which is OUR absence and not the agent's) and `empty` (the door said found and the
// characters are not there, which is a fault rather than a silence). An unrecognised state is
// returned as-is so the surface prints the word the door used instead of guessing a screen for it.
const DOOR_STATES = ["found", "none", "none-in-tail", "no-transcript", "no-session", "unreadable"];
export const loopState = (loop) => {
  if (loop === undefined || loop === null) return "untold";
  if (typeof loop !== "object" || typeof loop.state !== "string") return "untold";
  if (loop.state === "found") {
    const b = loop.block;
    return b && typeof b.text === "string" && b.text !== "" ? "found" : "empty";
  }
  return DOOR_STATES.includes(loop.state) ? loop.state : `unknown:${loop.state}`;
};

// ── the literal text ────────────────────────────────────────────────────────────────────────────
// One grid row per logical line: the number, then the line exactly as composed.
const Literal = ({ text, wrap, testid }) => {
  const lines = useMemo(() => text.split("\n"), [text]);
  return (
    <pre className={`${CN}__raw ${wrap ? `${CN}__raw--wrap` : `${CN}__raw--exact`}`} data-testid={testid}>
      {lines.map((line, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div className={`${CN}__line`} key={i}>
          <span className={`${CN}__num`} aria-hidden="true">
            {i + 1}
          </span>
          {/* An empty line renders as the empty string and is given its height in CSS. Padding it
              with a space or a nbsp would put a character in the block that the agent never got. */}
          <span className={`${CN}__text`}>{line}</span>
        </div>
      ))}
    </pre>
  );
};

// The size facts both layers share. Facts ABOUT the block; never a reading OF it.
const SizeFacts = ({ block, now }) => {
  const actual = block.text.length;
  const claimed = Number.isFinite(block.chars) ? block.chars : null;
  const ts = stampOf(block);
  return (
    <>
      <span className={`${CN}__fact`}>{actual} characters</span>
      {claimed !== null && claimed !== actual ? (
        <span className={`${CN}__fact ${CN}__fact--odd`}>composer counted {claimed}</span>
      ) : null}
      <span className={`${CN}__fact`}>{block.text.split("\n").length} lines</span>
      {ts ? (
        <span className={`${CN}__fact`} title={new Date(ts).toString()}>
          composed {clockOf(ts)} · {ago(ts, now)}
        </span>
      ) : (
        <span className={`${CN}__fact ${CN}__fact--odd`}>no composition time recorded</span>
      )}
    </>
  );
};

// ── the layer shell ─────────────────────────────────────────────────────────────────────────────
// Every layer is labelled with the OPENING TAG ITS COMPOSER WROTE, in mono, rather than with a name
// I invented — that is what keeps the two distinguishable without either of them being re-described.
const Layer = ({ id, tag, word, aside, folded, onFold, children }) => (
  <section className={`${CN}__layer ${CN}__layer--${id}`} data-layer={id} aria-label={`${word} — ${tag}`}>
    <header className={`${CN}__layerhead`}>
      <button
        type="button"
        className={`${CN}__fold`}
        aria-expanded={!folded}
        aria-label={`${folded ? "Unfold" : "Fold"} the ${word} layer`}
        onClick={onFold}
      >
        <span aria-hidden="true">{folded ? "▸" : "▾"}</span>
      </button>
      <span className={`${CN}__layerword`}>{word}</span>
      <code className={`${CN}__layertag`}>{tag}</code>
      {aside ? <span className={`${CN}__layeraside`}>{aside}</span> : null}
    </header>
    {folded ? null : <div className={`${CN}__layerbody`}>{children}</div>}
  </section>
);

// ── the loop layer's seven non-found screens ────────────────────────────────────────────────────
// Each is its own screen with its own words, and each prints the door's `why` VERBATIM rather than a
// paraphrase of it — the door knows what it did; this surface knows only what it was told.
const WHY = ({ loop }) =>
  loop && typeof loop.why === "string" && loop.why ? <p className={`${CN}__why`}>{loop.why}</p> : null;

const SOURCE = ({ loop }) => {
  const s = (loop && loop.sources) || null;
  if (!s || !s.transcript) return null;
  return (
    <p className={`${CN}__provenance`}>
      read from <code>{s.transcript}</code>
    </p>
  );
};

const LoopSilence = ({ state, loop, agent }) => {
  if (state === "untold")
    return (
      <div className={`${CN}__silence ${CN}__silence--untold`} data-testid="cdc-loop-untold">
        <b>This drawer has not been told what the loop-context answer is.</b>
        <p>
          No answer from <code>Agent.loopBlock</code> was handed to it — which is a fact about the
          DRAWER, not about the agent. The session may well be carrying a composed block right now;
          nothing here has read it.
        </p>
      </div>
    );

  if (state === "none-in-tail") {
    // THE ONE MOST LIKELY TO BE MISREAD, so it is the one that says the proportion out loud. The
    // door reads a 4 MB tail; a live transcript measured 2.85 GB, which makes the tail 0.14% of the
    // file. Rendering this as "there is no loop context" would be the surface testifying about
    // 99.86% of a file it never opened. It does not say that, here or anywhere.
    const s = (loop && loop.sources) || {};
    const share = shareSaid(s.tailBytes, s.size);
    return (
      <div className={`${CN}__silence ${CN}__silence--tail`} data-testid="cdc-loop-none-in-tail">
        <b>Not in the part of the transcript that was read.</b>
        <WHY loop={loop} />
        {Number.isFinite(s.tailBytes) && Number.isFinite(s.size) ? (
          <p className={`${CN}__share`} data-testid="cdc-tail-share">
            the last <b>{bytesSaid(s.tailBytes)}</b> of a <b>{bytesSaid(s.size)}</b> transcript was
            read — <b>{share}</b> of the file. The other {shareSaid(s.size - s.tailBytes, s.size)} was
            not opened, so whether an older block is in there is unknown, not no.
          </p>
        ) : null}
        <p>
          This is NOT "the agent has no loop context". It is "no block in the bytes that were read",
          which is a different sentence and the only one the read supports.
        </p>
        <SOURCE loop={loop} />
      </div>
    );
  }

  if (state === "none")
    return (
      <div className={`${CN}__silence ${CN}__silence--none`} data-testid="cdc-loop-none">
        <b>The whole transcript was read, and it carries no loop-context block.</b>
        <WHY loop={loop} />
        <p>
          This is the common and correct answer rather than a fault: the block rides only while an
          open run declares the mode, so an agent with no such run genuinely receives none
          {agent ? `, and ${agent} is in that case` : ""}.
        </p>
        <SOURCE loop={loop} />
      </div>
    );

  if (state === "no-transcript")
    return (
      <div className={`${CN}__silence ${CN}__silence--notranscript`} data-testid="cdc-loop-no-transcript">
        <b>The session is recorded and its transcript is not on disk.</b>
        <WHY loop={loop} />
        <p>There is no file to read the characters out of, so nothing is claimed about them.</p>
        <SOURCE loop={loop} />
      </div>
    );

  if (state === "no-session")
    return (
      <div className={`${CN}__silence ${CN}__silence--nosession`} data-testid="cdc-loop-no-session">
        <b>No session record names this agent.</b>
        <WHY loop={loop} />
        <p>
          Without a record there is no transcript address to read — a fact about which sessions are
          on this machine, not about what the agent is carrying.
        </p>
      </div>
    );

  if (state === "unreadable")
    return (
      <div className={`${CN}__silence ${CN}__silence--unreadable`} data-testid="cdc-loop-unreadable">
        <b>The read failed.</b>
        <WHY loop={loop} />
        <p>
          Nothing was read, so this is not an empty context — it is an unknown one, and the two are
          never the same thing.
        </p>
        <SOURCE loop={loop} />
      </div>
    );

  if (state === "empty")
    return (
      <div className={`${CN}__silence ${CN}__silence--empty`} data-testid="cdc-loop-empty">
        <b>The door said it found a block, and the characters are not here.</b>
        <WHY loop={loop} />
        <p>
          Neither "none" nor "not told": found, and empty. Worth reading as a fault in the door or in
          what reached this window, rather than as a quiet session.
        </p>
      </div>
    );

  // AN ANSWER THIS SURFACE DOES NOT KNOW. The door may grow a state before the window does, and a
  // window that silently drew an unrecognised answer as "none" would be inventing the safest
  // reading of something it did not understand. So it says the word the door used.
  return (
    <div className={`${CN}__silence ${CN}__silence--unknown`} data-testid="cdc-loop-unknown">
      <b>The door answered with a state this drawer does not know: <code>{String(loop && loop.state)}</code>.</b>
      <WHY loop={loop} />
      <p>It is reported rather than interpreted. Nothing is being claimed about the block either way.</p>
      <SOURCE loop={loop} />
    </div>
  );
};

const ContextDrawerComposition = ({ agent, block, loop, open, onClose, showRows = true, showClose = true }) => {
  const panelRef = useRef(null);
  const [wrap, setWrap] = useState(true);
  const [folded, setFolded] = useState(() => ({ loop: false, shelf: false }));
  const [now, setNow] = useState(() => Date.now());
  const close = useCallback(() => {
    if (typeof onClose === "function") onClose();
  }, [onClose]);
  const fold = useCallback((k) => setFolded((f) => ({ ...f, [k]: !f[k] })), []);

  // ESCAPE CLOSES, wherever focus happens to be — he opens this over a chat he is typing in, and a
  // dialog that can only be dismissed by finding its ✕ with the mouse is one he has to aim at.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  // The panel takes focus on open so the first Tab is inside the drawer and not back in the chat.
  useEffect(() => {
    if (open && panelRef.current && typeof panelRef.current.focus === "function") panelRef.current.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(t);
  }, [open]);

  // SUMMONED. Not hidden with a class, not mounted-and-collapsed — absent. The rows below poll the
  // hub, and a closed drawer that kept reading would be a cost he never asked for.
  if (!open) return null;

  const lState = loopState(loop);
  const sState = blockState(block);
  const lBlock = lState === "found" ? loop.block : null;

  return (
    <div className={`${CN}`} data-testid="cdc">
      {/* The scrim closes, and is not a button: it is the rest of the window, which he can also just
          click back into. aria-hidden keeps it out of the reading order — the ✕ is the real door. */}
      <div className={`${CN}__scrim`} aria-hidden="true" data-testid="cdc-scrim" onClick={close} />
      <aside
        className={`${CN}__panel`}
        role="dialog"
        aria-modal="true"
        aria-label={`Standing context — the blocks ${agent ? `${agent} ` : ""}is running on`}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className={`${CN}__head`}>
          <div className={`${CN}__title`}>
            <span className={`${CN}__word`}>standing context</span>
            {/* The slot, said plainly. A drawer opened with no session named must not borrow the
                last one it saw. */}
            <span className={`${CN}__slot`}>{agent ? agent : "no session named"}</span>
          </div>
          <div className={`${CN}__tools`}>
            {lState === "found" || sState === "block" ? (
              <button
                type="button"
                className={`${CN}__wrap`}
                aria-pressed={wrap}
                onClick={() => setWrap((w) => !w)}
                title="Fold long lines, or scroll to them. Either way the characters are the block's."
              >
                {wrap ? "wrap" : "exact"}
              </button>
            ) : null}
            {showClose && (
              <button type="button" className={`${CN}__close`} onClick={close} aria-label="Close the standing-context drawer">
                <span aria-hidden="true">esc ✕</span>
              </button>
            )}
          </div>
        </header>

        <div className={`${CN}__body`}>
          <div className={`${CN}__layers`}>
            {/* LAYER 1 — the composed loop-context block, the one the claim names. First, because it
                is the thing this slice exists for; its characters come out of the CLI transcript,
                which is where they survive. */}
            <Layer
              id="loop"
              word="loop context"
              tag="<loop-context>"
              aside={
                lState === "found"
                  ? "the composed block the agent received, read verbatim"
                  : "composed per turn by a declaring run"
              }
              folded={folded.loop}
              onFold={() => fold("loop")}
            >
              {lState === "found" ? (
                <>
                  <div className={`${CN}__facts`}>
                    {lBlock.type ? (
                      <span className={`${CN}__fact ${CN}__fact--moment`}>type: {lBlock.type}</span>
                    ) : (
                      <span className={`${CN}__fact ${CN}__fact--odd`}>type: not named on the tag</span>
                    )}
                    {/* WHICH RUN PUT THE AGENT IN THIS MODE is half of what a reader came for, and
                        the door read it off the block's own opening tag. */}
                    {lBlock.source ? (
                      <span className={`${CN}__fact ${CN}__fact--moment`}>source: {lBlock.source}</span>
                    ) : null}
                    <SizeFacts block={lBlock} now={now} />
                  </div>
                  {/* THE PROVENANCE, IN THE DOOR'S OWN WORDS. A surface claiming to show the literal
                      block should be able to say what it read; a reader should not have to take the
                      window's word for it. */}
                  {loop.via ? (
                    <p className={`${CN}__provenance`} data-testid="cdc-loop-via">
                      {loop.via}
                    </p>
                  ) : null}
                  <Literal text={lBlock.text} wrap={wrap} testid="cdc-raw-loop" />
                </>
              ) : (
                <LoopSilence state={lState} loop={loop} agent={agent} />
              )}
            </Layer>

            {/* LAYER 2 — the every-turn shelf. A real second standing layer, kept as its own thing:
                a different composer, a different rule, a different record (it IS emitted, which is
                why the scrollback has a receipt for it and not for the one above). */}
            <Layer
              id="shelf"
              word="every-turn shelf"
              tag={'<injected-context moment="every-turn">'}
              aside={
                sState === "block"
                  ? "subscribed notes, delivered unasked each turn"
                  : "subscribed notes delivered each turn"
              }
              folded={folded.shelf}
              onFold={() => fold("shelf")}
            >
              {sState === "block" ? (
                <>
                  <div className={`${CN}__facts`}>
                    {/* THE MOMENT IS PRINTED, NEVER ASSUMED. This layer is for the every-turn
                        delivery; if it is handed a block delivered at some other moment, saying
                        "standing" would be the surface testifying to something it was not told. */}
                    <span className={`${CN}__fact ${CN}__fact--moment`} data-moment={block.moment || "unnamed"}>
                      {block.moment ? `moment: ${block.moment}` : "moment: not named"}
                    </span>
                    {block.moment === "every-turn" ? (
                      <span className={`${CN}__fact ${CN}__fact--standing`}>standing — delivered again every turn</span>
                    ) : (
                      <span className={`${CN}__fact ${CN}__fact--notstanding`}>
                        not an every-turn block — this is what arrived at that moment, not what stands now
                      </span>
                    )}
                    <SizeFacts block={block} now={now} />
                  </div>
                  <Literal text={block.text} wrap={wrap} testid="cdc-raw-shelf" />
                </>
              ) : sState === "untold" ? (
                <div className={`${CN}__silence ${CN}__silence--untold`} data-testid="cdc-shelf-untold">
                  <b>This drawer has not been told what the shelf delivered.</b>
                  <p>
                    No block was handed to it — a fact about the DRAWER, not about the agent. The
                    receipt in the scrollback (<code>injected context</code>) is still the record of
                    what was delivered, and it is the thing to read until this is wired.
                  </p>
                </div>
              ) : sState === "none" ? (
                <div className={`${CN}__silence ${CN}__silence--none`} data-testid="cdc-shelf-none">
                  <b>No every-turn block has been delivered in this session yet.</b>
                  <p>
                    This is the drawer being told, and the answer being none — not the drawer being
                    blank. A shelf delivers only what a subscription puts on it, so a session with
                    none legitimately stands on nothing here.
                  </p>
                </div>
              ) : (
                <div className={`${CN}__silence ${CN}__silence--empty`} data-testid="cdc-shelf-empty">
                  <b>A block was handed over, and it had no characters in it.</b>
                  <p>
                    That is neither "none delivered" nor "not told": something arrived and it was
                    empty. Worth reading as a fault in the composer rather than as a quiet session.
                  </p>
                </div>
              )}
            </Layer>
          </div>

          {/* THE SAME ROWS, from the same component the Context view mounts — one implementation in
              two places, so absorbed-and-stale is visible where he is working. Nothing about the
              rows is re-drawn here; they are given the session's slot and left alone. */}
          {showRows && (
            <section className={`${CN}__rowspane`} aria-label="What this session has loaded">
              <LoadedSwitch agent={agent} />
            </section>
          )}
        </div>
      </aside>
    </div>
  );
};

export default ContextDrawerComposition;
