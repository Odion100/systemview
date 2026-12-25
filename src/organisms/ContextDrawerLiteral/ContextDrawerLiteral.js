import React, { useEffect, useMemo, useRef, useState } from "react";
import LoadedTenancy from "../LoadedTenancy/LoadedTenancy";
import "./styles.scss";

// THE CONTEXT DRAWER, AS A LISTING — RFC-097 slice 4, `d4`, and the claim
// `c-the-drawer-is-the-literal-block`.
//
// TWO STANDING LAYERS, AND THE DRAWER NAMES EACH ONE. autobot composes two blocks into every user
// message (`sessions.cjs:4087-4107`), and they are not the same thing:
//
//   LOOP CONTEXT — `loopContext.cjs:current()`: held concepts, skill notes, the objective
//                  reminder, domain context. Composed per turn for a run that declared the mode.
//                  This is the block `c-the-drawer-is-the-literal-block` actually names. autobot
//                  emits it NOWHERE — G-120 asks for a first-class path — and until that exists the
//                  characters survive in one place only, the CLI's own transcript, which is what
//                  `Agent.loopBlock` (`api/loopBlock.js`) reads. Arrives here as `loop`.
//   INJECTED CONTEXT — the every-turn SHELF: subscribed notes, emitted as `context.injected` and
//                  already drawn as an openable receipt in the scrollback. Arrives here as `block`.
//
// BOTH ARE ON SCREEN AS THEIR OWN SECTION, stacked, each wearing its own name, its own facts and its
// own absence. Neither is behind a press. An earlier pass of this file had only the shelf and called
// it "injected context" to avoid claiming to be the loop block; now that both are reachable, each
// section says which one it is and the drawer's own word is the honest umbrella for the pair.
//
// WHY IT LOOKS LIKE A SOURCE LISTING AND NOT LIKE A PANEL OF CARDS. Room 1's `d2`: he watches the
// LITERAL block, not a dashboard rendered beside it. The strongest way to keep a surface honest
// about that is to make it look like the thing it is showing — characters, in a gutter-numbered
// monospace listing, the way you read a file you are about to argue with. A reader who sees
// `<loop-context type="skill">` printed as those characters knows nothing was re-rendered; a reader
// who sees a styled heading has to take the surface's word for it.
//
// THE FOUR THINGS THAT MAKE THESE THE LITERAL BLOCKS AND NOT A TRANSLATION:
//
// 1. THE TEXT IS PRINTED AS CHARACTERS. `white-space: pre` (see styles.scss) — markdown is not
//    parsed, the block's own XML-ish opening tag is not parsed, nothing is syntax-highlighted, no
//    token is coloured by what it MEANS. The block's own newlines are the only breaks on screen.
// 2. NO REFLOW BY DEFAULT. The wrap control starts OFF, so a long line is one long line and the
//    pane scrolls sideways — which is what the characters actually are. Soft-wrap is offered
//    because a 400-character line is unreadable in a drawer, and pressing it reflows nothing in the
//    text: it only changes where this box chooses to break a line for the eye. One control for both
//    listings, stating which state you are in, so a line ending is never ambiguous between the
//    block's and the box's.
// 3. THE GUTTER IS NOT PART OF THE TEXT. Line numbers are a count of the block's own newlines — a
//    fact about it, like the character count — and they are `user-select: none`, so selecting a
//    listing to copy it yields the block and not the block with numbers sprayed through it.
// 4. THE FACTS BARS CARRY FACTS AND NOT A SUMMARY. The moment or the mode, the character count, the
//    line count, when it was composed, and — for the loop block — WHERE THE CHARACTERS WERE READ
//    FROM. Nothing on this surface says what a block MEANS, what is in it, how much of it is worth
//    it, or how stale it is. There is no score here and no room for one.
//
// IT WRITES NOTHING. There is no door call in this file at all: both blocks arrive as props and the
// rows come from `LoadedTenancy`, whose own single read-only call (`Agent.loadedRows`) is covered by
// its folder. The rows are not reimplemented here — RFC-097 wants one implementation in two places,
// so the Context view's component is mounted verbatim.

const CN = "ctxlit";

// The composed block always SOMEWHERE has a moment; if the event arrived without one, say that
// rather than printing an empty chip that reads like a moment called "".
const momentWord = (m) => (m ? String(m) : "moment not stated");

const stamp = (ts) => {
  const n = Number(ts);
  if (!n || Number.isNaN(n)) return "";
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return "";
  const t = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} ${t}`;
};

// Decimal units, matching how the transcript was measured when the tail bound was set (2.85 GB).
const bytesWord = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0) return "";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)} GB`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)} MB`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)} kB`;
  return `${v} B`;
};

// HOW MUCH OF THE FILE WAS ACTUALLY OPENED. Not a derived score — a proportion of bytes read, which
// is the single fact that stops `none-in-tail` being misread as "there is no loop context".
const pctWord = (part, whole) => {
  const a = Number(part);
  const b = Number(whole);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) return "";
  const p = (a / b) * 100;
  if (p >= 100) return "100%";
  return p < 0.01 ? "<0.01%" : `${p.toFixed(2)}%`;
};

// THE LISTING — the gutter and the characters. Used by both layers, so neither can drift into a
// different idea of what "verbatim" means.
const Listing = ({ text, wrap, testid }) => {
  const lines = useMemo(() => text.split("\n"), [text]);
  return (
    <div className={`${CN}__listing${wrap ? ` ${CN}__listing--wrap` : ""}`} data-testid={`${testid}-listing`}>
      {/* THE GUTTER IS A COUNT, NOT CONTENT. Aria-hidden and unselectable so neither a screen
          reader nor a copy of the listing picks the numbers up as part of the block. */}
      <div className={`${CN}__gutter`} aria-hidden="true">
        {lines.map((_, i) => (
          <span key={i} className={`${CN}__ln`}>
            {i + 1}
          </span>
        ))}
      </div>
      {/* ONE <pre>, THE WHOLE TEXT, UNPARSED. Not split into per-line nodes: joining it back
          together is then not something a reader has to trust, and a trailing newline or a run of
          blank lines survives exactly as the block wrote it. */}
      <pre className={`${CN}__text`} data-testid={`${testid}-text`}>
        {text}
      </pre>
    </div>
  );
};

// A SCREEN FOR AN ABSENCE. Every one of these says which absence it is in the surface's own words,
// and then prints the door's `why` verbatim where there is one — the door said it in plain words
// already and paraphrasing it here would be a second rendering of one answer.
const Screen = ({ testid, head, why, children }) => (
  <div className={`${CN}__nothing`} data-testid={testid}>
    <b>{head}</b>
    {why ? <p className={`${CN}__why`}>{why}</p> : null}
    {children}
  </div>
);

// ── the loop block's five non-found states, as five screens ───────────────────────────────────
//
// They mean genuinely different things, and a surface that drew them the same way would be lying
// about at least four of them. `none-in-tail` is the one that must never read as "there is no loop
// context": the door reads a 4MB tail and a live transcript measured 2.85 GB, so a tail can be
// well under a thousandth of the file. It is an answer about what was READ, not about what exists.
const LoopAbsence = ({ loop }) => {
  const src = (loop && loop.sources) || {};
  const why = loop && loop.why ? String(loop.why) : "";

  if (loop.state === "none-in-tail") {
    const pct = pctWord(src.tailBytes, src.size);
    return (
      <Screen testid="ctxlit-loop-none-in-tail" head="Not in the part of the transcript that was read." why={why}>
        <p>
          The door read the last <b>{bytesWord(src.tailBytes) || "tail"}</b> of a{" "}
          <b>{bytesWord(src.size) || "large"}</b> transcript
          {pct ? (
            <>
              {" "}
              — <b>{pct}</b> of the file
            </>
          ) : null}
          . The other {pct ? "99%-plus" : "part"} was never opened.
        </p>
        <p className={`${CN}__nothing-tail`}>
          So this is <b>not</b> &ldquo;this agent has no loop context&rdquo;, and it is not a fault
          either. An older block is simply not reachable from a tail.
        </p>
      </Screen>
    );
  }

  if (loop.state === "none") {
    return (
      <Screen testid="ctxlit-loop-none" head="The whole transcript was read, and it carries no loop-context block." why={why}>
        <p>
          This is the <b>common and correct</b> answer, not a breakage: the block rides only while an
          open run declares the mode, so an agent with no such run genuinely receives none.
        </p>
      </Screen>
    );
  }

  if (loop.state === "no-session") {
    return (
      <Screen testid="ctxlit-loop-no-session" head="No session record names this agent." why={why}>
        <p>
          There is no transcript to read, so this is a fact about the <b>agent</b> and not about its
          context. Nothing here says the agent is running on nothing.
        </p>
      </Screen>
    );
  }

  if (loop.state === "no-transcript") {
    return (
      <Screen testid="ctxlit-loop-no-transcript" head="The session is recorded and its transcript is not on disk." why={why}>
        <p>A session that never ran, or whose file has gone. The record and the file disagree, and that is the finding.</p>
      </Screen>
    );
  }

  if (loop.state === "unreadable") {
    return (
      <Screen testid="ctxlit-loop-unreadable" head="Something answered with an error." why={why}>
        <p>
          <b>Unreadable is never the same as none.</b> This says the state is unknown — the door
          failed — rather than that there is no block.
        </p>
      </Screen>
    );
  }

  // THE DOOR SAID `found` AND THERE ARE NO CHARACTERS. That is not an absence — it is the answer
  // contradicting itself, and it gets its own words rather than being filed under one of the five
  // states it is not, or under "a state we do not know" when the state is perfectly well known.
  if (loop.state === "found") {
    return (
      <Screen
        testid="ctxlit-loop-empty"
        head="The door reported a block and there are no characters in it."
        why={why}
      >
        <p>
          <code>state: &quot;found&quot;</code> with empty text is a contradiction in the answer, not
          a block that happens to be blank — so it is shown as one rather than drawn as an empty
          pane that would read as &ldquo;the loop context is nothing&rdquo;.
        </p>
      </Screen>
    );
  }

  // A state this window has never heard of. Printing it by name beats drawing a blank box or
  // guessing which of the five it resembles.
  return (
    <Screen
      testid="ctxlit-loop-unknown"
      head={`The door answered with a state this drawer does not know: ${String(loop.state || "(none given)")}.`}
      why={why}
    >
      <p>Shown by name rather than folded into one of the states it is not.</p>
    </Screen>
  );
};

// ── the loop-context layer ─────────────────────────────────────────────────────────────────────
const LoopLayer = ({ loop, wrap }) => {
  // `loop === null` IS NOT `state: "none"`. The first is this drawer never having been handed the
  // answer; the second is the door having read a whole transcript and found no block. Collapsing
  // them would turn "nobody asked" into "there is none", which is exactly the lie this surface
  // exists to not tell.
  if (!loop) {
    return (
      <Screen
        testid="ctxlit-loop-untold"
        head="This drawer was not handed a loop-context answer."
        why=""
      >
        <p>
          No answer from <code>Agent.loopBlock</code> reached it, so there is nothing it could be
          showing. That is this drawer&apos;s own state — it is <b>not</b> the door reporting that
          no block exists, which is a different answer and looks different here.
        </p>
      </Screen>
    );
  }

  if (loop.state !== "found" || !loop.block || typeof loop.block.text !== "string" || loop.block.text === "") {
    // A `found` whose text is empty is still not a listing — it falls through to the absence
    // screens by name rather than drawing an empty pane that reads as "the block is blank".
    return <LoopAbsence loop={loop} />;
  }

  const b = loop.block;
  const text = b.text;
  const lines = text.split("\n");
  const declared = Number.isFinite(Number(b.chars)) ? Number(b.chars) : null;
  const mismatch = declared !== null && declared !== text.length;
  // THE TWO LAYERS NAME THEIR TIMESTAMP DIFFERENTLY, AND THAT IS CORRECT RATHER THAN SLOPPY — they
  // come from different records with different conventions, so each is read under its OWN name and
  // neither is normalised into the other:
  //
  //   `loop.block.at` — the DOOR's convention (`api/loopBlock.js`'s `newestLoopBlock` returns
  //                     `{text, chars, at, type, source}`), matching `loadedRows`'s `at`/`heldAt`/
  //                     `firstAt`.
  //   `block.ts`      — the FEED's convention, which is what the every-turn shelf arrives on.
  //
  // `at` is this layer's name and is read first. The `ts` fallback is tolerance for the door, not a
  // merging of the two contracts: the shelf is never read under `at` and the loop block is never
  // read under `ts` alone in preference to it.
  //
  // AND A MISSING TIMESTAMP PRINTS NOTHING. The chip is simply omitted — there is no "no composition
  // time recorded" line anywhere on this surface, because a block whose time arrived under a name
  // this window did not look up is OUR fault and rendering it as the record's absence would be the
  // surface reporting a fault that is not the agent's.
  const when = stamp(b.at != null ? b.at : b.ts);
  const src = loop.sources || {};

  return (
    <>
      <div className={`${CN}__facts`}>
        {b.type ? <span className={`${CN}__moment`}>{b.type}</span> : null}
        {b.source ? <span className={`${CN}__moment`}>{b.source}</span> : null}
        <span className={`${CN}__fact`}>
          {text.length} chars
          {mismatch ? <b className={`${CN}__torn`}> · door declared {declared}</b> : null}
        </span>
        <span className={`${CN}__fact`}>
          {lines.length} line{lines.length === 1 ? "" : "s"}
        </span>
        {when ? <span className={`${CN}__fact`}>composed {when}</span> : null}
      </div>
      {/* WHERE THESE CHARACTERS CAME FROM, ON SCREEN. A surface claiming to show the literal block
          should be able to say what it read, and he should not have to take the window's word for
          the provenance — so the door's own `via` and the transcript path it opened both print. */}
      {loop.via || src.transcript ? (
        <div className={`${CN}__via`} data-testid="ctxlit-loop-via">
          {loop.via ? <span>{loop.via}</span> : null}
          {src.transcript ? <code>{src.transcript}</code> : null}
          {src.whole === false && src.tailBytes && src.size ? (
            <span className={`${CN}__via-tail`}>
              read from the last {bytesWord(src.tailBytes)} of {bytesWord(src.size)}
              {pctWord(src.tailBytes, src.size) ? ` — ${pctWord(src.tailBytes, src.size)} of the file` : ""}
            </span>
          ) : null}
        </div>
      ) : null}
      <Listing text={text} wrap={wrap} testid="ctxlit-loop" />
    </>
  );
};

// ── the every-turn injected layer ──────────────────────────────────────────────────────────────
//
// THE TWO MEANINGS OF NOTHING, kept apart. `block === null` is two different facts wearing one
// shape, and only one of them is knowable from in here. If the drawer was never told which session
// it is watching, the missing `agent` prop proves it. If an agent IS named and the block is still
// null, this component genuinely cannot tell "this session has composed nothing yet" from "nobody
// handed me the one it composed" — so it states BOTH readings and lets him tell them apart by what
// he knows, instead of picking one and sounding certain. What it must never do is draw an empty
// box, which reads as "the agent runs on nothing".
const ShelfLayer = ({ agent, block, wrap }) => {
  if (block === null) {
    return !agent ? (
      <Screen testid="ctxlit-untold" head="This drawer has not been told which session to watch." why="">
        <p>
          No agent slot reached it, so there is nothing it could be showing. This is the
          drawer&apos;s own state and not a statement about any agent&apos;s context — nobody&apos;s
          context is empty here, because nobody&apos;s was asked for.
        </p>
      </Screen>
    ) : (
      <Screen testid="ctxlit-noblock" head={`No injected block has reached this drawer for ${agent}.`} why="">
        <p>That is two different facts and this surface cannot tell them apart, so it will not pretend to:</p>
        <ol>
          <li>
            <b>Nothing has been composed yet.</b> A session that has not taken an every-turn
            injection composes no shelf — a genuinely fresh session has none, and that is correct
            rather than broken.
          </li>
          <li>
            <b>One exists and this drawer was not handed it.</b> The block arrives as a prop; if the
            chat has not passed the latest one down, the drawer looks exactly like the line above.
          </li>
        </ol>
        <p className={`${CN}__nothing-tail`}>
          Either way this is <b>not</b> &ldquo;the agent is running on nothing&rdquo;. The next
          every-turn injection settles it: when one lands, it prints here verbatim.
        </p>
      </Screen>
    );
  }

  const text = typeof block.text === "string" ? block.text : "";
  const lines = text ? text.split("\n") : [];
  // The count the event DECLARED, beside the characters actually here. They should agree. When they
  // do not, something truncated the text on the way and the surface is showing less than the agent
  // received — the one failure a literal-block reader must never swallow, so both numbers print.
  const declared = Number.isFinite(Number(block.chars)) ? Number(block.chars) : null;
  const mismatch = declared !== null && declared !== text.length;

  return (
    <>
      <div className={`${CN}__facts`}>
        <span className={`${CN}__moment`}>{momentWord(block.moment)}</span>
        <span className={`${CN}__fact`}>
          {text.length} chars
          {mismatch ? <b className={`${CN}__torn`}> · event declared {declared}</b> : null}
        </span>
        <span className={`${CN}__fact`}>
          {lines.length} line{lines.length === 1 ? "" : "s"}
        </span>
        {stamp(block.ts) ? <span className={`${CN}__fact`}>composed {stamp(block.ts)}</span> : null}
      </div>
      {text === "" ? (
        // A BLOCK ARRIVED AND ITS TEXT IS EMPTY — not the same as no block. The composition ran and
        // produced nothing. Folding this into the null screen would hide a real event behind
        // "nothing reached us".
        <Screen testid="ctxlit-emptytext" head="A block was delivered and its text is empty." why="">
          <p>
            Zero characters, at the moment above — the composition ran and had nothing to put in it.
            That is a different fact from no block having arrived, and it is printed as itself.
          </p>
        </Screen>
      ) : (
        <Listing text={text} wrap={wrap} testid="ctxlit" />
      )}
    </>
  );
};

const ContextDrawerLiteral = ({
  agent = "",
  block = null,
  loop = null,
  open = false,
  onClose = () => {},
  // THE DRAWER OWNS THE ROWS WHEN IT TABS THEM (his 2026-12-25 correction: "they both need their
  // own space"). Default TRUE so the Context page, which has room for both at once, is untouched.
  showRows = true,
  // THE HOST OWNS THE CHROME WHEN IT HAS ITS OWN. The drawer grew a head with the layer tabs in
  // it, and a close there plus a close here is two controls doing one thing — the same
  // exactly-one-of-everything rule the summon frame is built on. Default TRUE: standalone, this
  // surface still closes itself.
  showClose = true,
}) => {
  // NO REFLOW UNTIL ASKED — see note 2 above. The literal state is the default state, and one
  // control governs both listings so the pane is never half-wrapped.
  const [wrap, setWrap] = useState(false);
  const closeRef = useRef(null);

  // IT IS SUMMONED, SO CLOSING IT IS A REAL ACTION AND ESCAPE IS ONE OF THE WAYS. The listener is on
  // the document rather than the panel so it fires wherever the focus went, and it is removed the
  // moment the drawer is not open, because a closed drawer must not eat Escape from the chat
  // composer underneath it.
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);

  // OPENING IT PUTS THE KEYBOARD INSIDE IT. Without this, summoning the drawer leaves focus in the
  // composer and the only way out of the drawer is the mouse.
  useEffect(() => {
    if (open && closeRef.current) closeRef.current.focus();
  }, [open]);

  if (!open) return null;

  // A LAYER WITH CHARACTERS TAKES THE ROOM; A LAYER WITH A MESSAGE TAKES THE MESSAGE'S HEIGHT. Two
  // equal halves would give a paragraph of "no block in the tail" the same space as 300 lines of
  // composed context, which reads as the absence being half the story.
  const loopHasText = !!(loop && loop.state === "found" && loop.block && loop.block.text);
  const shelfHasText = !!(block && typeof block.text === "string" && block.text !== "");

  return (
    <aside
      className={`${CN}`}
      role="dialog"
      aria-label="Standing context — the literal composed blocks"
      data-testid="ctxlit"
    >
      <header className={`${CN}__head`}>
        <div className={`${CN}__title`}>
          {/* THE UMBRELLA WORD NAMES THE PAIR; each section below names its own layer. Calling the
              whole drawer "loop context" would make the shelf look like part of it, and calling it
              "injected context" (as an earlier pass did, when the shelf was all this could reach)
              now undersells the layer the claim is actually about. */}
          <span className={`${CN}__word`}>standing context</span>
          {/* STANDING, NOT A RECEIPT. The scrollback already carries "what was delivered then"; the
              one sentence that makes this drawer a different surface is this one. */}
          <span className={`${CN}__sub`}>
            the blocks standing now{agent ? ` for ${agent}` : ""} — verbatim, as the agent receives
            them
          </span>
        </div>
        <button
          type="button"
          className={`${CN}__wrap${wrap ? ` ${CN}__wrap--on` : ""}`}
          aria-pressed={wrap}
          onClick={() => setWrap(!wrap)}
          title="Soft-wrap long lines for reading. The text is unchanged either way; this only moves where this box breaks a line."
        >
          {wrap ? "soft-wrapped" : "no wrap"}
        </button>
        {showClose && (
          <button
            type="button"
            ref={closeRef}
            className={`${CN}__close`}
            aria-label="Close the standing-context drawer"
            onClick={onClose}
          >
            ✕
          </button>
        )}
      </header>

      <div className={`${CN}__body`}>
        <div className={`${CN}__blocks`}>
          {/* THE LOOP BLOCK FIRST — it is the one `c-the-drawer-is-the-literal-block` names. */}
          <section
            className={`${CN}__layer${loopHasText ? ` ${CN}__layer--text` : ` ${CN}__layer--msg`}`}
            aria-label="The composed loop-context block"
          >
            <h3 className={`${CN}__layer-word`}>
              loop context
              <span className={`${CN}__layer-hint`}>
                held concepts, skill notes, the objective reminder — composed per turn for a run that
                declared the mode
              </span>
            </h3>
            <LoopLayer loop={loop} wrap={wrap} />
          </section>

          <section
            className={`${CN}__layer${shelfHasText ? ` ${CN}__layer--text` : ` ${CN}__layer--msg`}`}
            aria-label="The every-turn injected block"
          >
            <h3 className={`${CN}__layer-word`}>
              injected context
              <span className={`${CN}__layer-hint`}>
                the every-turn shelf — subscribed notes, delivered unasked
              </span>
            </h3>
            <ShelfLayer agent={agent} block={block} wrap={wrap} />
          </section>

          {/* WHERE THE CHARACTERS COME FROM, AS A STANDING BOUND ON THE SURFACE. The loop block is
              real and verbatim and it is NOT read from a first-class autobot channel, because there
              is not one yet. Leaving that unsaid would let a reader assume a provenance this window
              does not have — which is the surface testifying, the one thing none of these may do. */}
          <p className={`${CN}__note`} data-testid="ctxlit-note">
            <b>Where these come from.</b> The <b>injected</b> shelf is emitted by autobot as an
            event. The <b>loop-context</b> block is emitted <b>nowhere</b> — G-120 asks for a
            first-class path — so this window reads its exact characters out of the{" "}
            <b>CLI transcript</b>, where the composed block survives. Nothing here is recomposed: a
            fresh composition would answer what the block <i>would</i> say now rather than what the
            agent received.
          </p>
        </div>

        {/* THE SAME ROWS, BESIDE IT — not a second implementation of them. RFC-097: one
            implementation in two places, so the Context view's rows are what shows up here.

            IT IS `LoadedTenancy` DIRECTLY NOW, not a switch over three readings: the convergence was
            cancelled on 2026-12-25, not decided, and the two readings that lost are deleted. The
            claim's requirement is that this is not a SECOND copy of the rows, and that survives the
            switch's death — what mounts is still the Context view's own component.

            AND THE ONLY CALLER PASSES `showRows={false}`: the drawer's glance IS the rows now
            (ConceptTable, agent-scoped, every row carrying its cliff), so this section is off where
            it ships. It stays because the prop is the claim's seam and a caller may want it. */}
        {showRows && (
          <section className={`${CN}__rows`} aria-label="What this agent has loaded">
            <LoadedTenancy agent={agent} />
          </section>
        )}
      </div>
    </aside>
  );
};

export default ContextDrawerLiteral;
