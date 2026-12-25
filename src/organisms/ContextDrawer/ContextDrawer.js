// THE CONTEXT DRAWER — one surface, no tabs, no variations.
//
// His ruling 2026-12-25, which cancelled two live convergences at once: *"when it comes to the agent
// page, we have the table and the graph. So this is the table of concepts. And I'm going with that
// table… all of them should be instances of the table that's currently in the concepts on the
// agent's profile page. So that outweighs everything I said before because it's just annoying trying
// to choose."* Literal | Composition | Changes and the Standing | Loaded tabs are both gone.
//
// ── THE TWO LAYERS, IN HIS WORDS ─────────────────────────────────────────────────────────────────
//
// *"we're just talking about loaded concepts versus loaded contexts."* `Standing | Loaded` was the
// wrong axis entirely — it named WHERE THE DATA CAME FROM (a feed event, a hub door) rather than
// what the reader is looking at, and both layers are standing, which is why the tab labels could not
// be told apart. The axis is the LAYER:
//
//   LOADED CONCEPTS — the held set: definitions standing for an open run, each one pressable to its
//     whole record, each row carrying whether it survives a compaction.
//   LOADED CONTEXT — the prose: the every-turn shelf of subscribed notes, plus the composed
//     loop-context block (skill notes, the objective reminder, domain context).
//
// ── IT IS A GLANCE, NOT A BOOK ───────────────────────────────────────────────────────────────────
//
// *"This is something to glance, not read… I'm not here to read a book."* So the concepts are ROWS
// and the context is a MEASUREMENT with the literal text one press away rather than printed into a
// pane a few hundred pixels tall. The characters are not hidden — they are not the glance.
//
// ── THE LABELS SAY WHAT A MOMENT IS, NOT WHAT IT IS TAGGED ───────────────────────────────────────
//
// He caught the old one: *"It says injected every turn. I thought that was loop context… It says
// injected. It's showing the tag."* There are two real moments in the code and they genuinely share
// an adjective — `moment: "every-turn"` is the notes shelf and `moment: "loop-context"` is the
// composed block, both standing on every turn (contextDrawer.js's header records the name-match
// mistake that produced the first version of this). Printing either tag tells a reader nothing, so
// each layer is named for WHAT IT IS and the tag appears nowhere.
//
// AND THE NAMES DESCRIBE TODAY'S CODE, NOT RFC-099's DESIGN. That RFC moves the concepts tenant off
// per-turn delivery onto moments, and it is a DRAFT. Until it is pressed, "standing for the run" is
// what the code does, and a surface that described the design would be the same tag-shaped lie in a
// nicer font.
import React, { useEffect, useMemo, useRef, useState } from "react";
import ContextDrawerLiteral from "../ContextDrawerLiteral/ContextDrawerLiteral";
import { standingBlock, loopBlockFromEvents } from "../AgentChat/contextDrawer";
import { getAgent } from "../../utils/hub";
import "./styles.scss";

// How often the loop block is re-read while the drawer is OPEN, for the door path only.
const POLL_MS = 4000;

const charsOf = (v) => (v && typeof v.text === "string" ? v.text.length : v && typeof v.block === "string" ? v.block.length : 0);

/** One layer's headline — a count and what it means, never a tag. */
const Layer = ({ name, says, figure, tone = "" }) => (
  <div className={`ctxd__layer${tone ? ` ctxd__layer--${tone}` : ""}`}>
    <div className="ctxd__layer-name">{name}</div>
    <div className="ctxd__layer-figure">{figure}</div>
    <div className="ctxd__layer-says">{says}</div>
  </div>
);

const ContextDrawer = ({ agent = null, session = null, events = null, open = false, onClose }) => {
  const [loop, setLoop] = useState(null);

  // ── the data layer, lifted VERBATIM from the switch this replaces ────────────────────────────
  // It was right and it is well covered; what his instruction changed is the PRESENTATION. Carrying
  // it across unaltered is what makes the switch's data tests still mean something here.
  const announced = useMemo(() => loopBlockFromEvents(events), [events]);
  const hasAnnounced = !!announced;
  const want = useRef(null);

  useEffect(() => {
    // CLOSED MEANS CLOSED — no poll, no door call.
    if (!open) return undefined;
    // AN ANNOUNCED BLOCK CLOSES THE DOOR: the feed already carries the characters the agent was
    // handed, so a transcript read can only agree with it or be older than it.
    if (hasAnnounced) return undefined;
    let live = true;
    const key = session || agent;
    want.current = key;
    const read = () => {
      const hub = getAgent();
      if (!hub || typeof hub.loopBlock !== "function") {
        // THE DOOR IS ABSENT, WHICH IS NOT THE SAME AS NO BLOCK — `null` is "not told" and
        // `state: "none"` is "told, and the answer is none".
        if (live) setLoop(null);
        return;
      }
      Promise.resolve(hub.loopBlock(session ? { session } : { agent: agent || undefined }))
        .then((r) => {
          if (live && want.current === key) setLoop(r || null);
        })
        .catch(() => {
          if (live && want.current === key) {
            setLoop({ state: "unreadable", block: null, why: "the call to Agent.loopBlock failed" });
          }
        });
    };
    read();
    const t = setInterval(read, POLL_MS);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [agent, session, open, hasAnnounced]);

  if (!open) return null;

  const shelf = standingBlock(events);
  const block = announced || loop;
  const shelfChars = charsOf(shelf);
  const blockChars = charsOf(block);
  // THE FOUR ANSWERS THE DOOR CAN GIVE STAY FOUR DIFFERENT THINGS, here as they are in the table.
  const blockSays =
    block && block.state === "unreadable"
      ? "the call failed — this is an error, not an absence"
      : !block
      ? "no door on this hub to ask"
      : blockChars
      ? "skill notes, the objective reminder, domain context"
      : "the door answered, and the answer is none";

  return (
    <div className="ctxd">
      <div className="ctxd__head">
        <div className="ctxd__layers">
          <Layer
            name="Loaded concepts"
            figure={<span className="ctxd__count">standing for this run</span>}
            says="definitions the work put in front of the agent — the cliff page above has the rows"
          />
          <Layer
            name="Loaded context"
            figure={<span className="ctxd__count">{(shelfChars + blockChars).toLocaleString()} chars</span>}
            says={blockSays}
            tone={block && block.state === "unreadable" ? "bad" : ""}
          />
        </div>
        {/* THE ICON THAT OPENS THE CLIFF PAGE — his design 2026-12-25, and it is the whole reason
            the table could leave: *"what opens in the tabs in the documents, this cliff page… you
            can keep the whole page."*

            OFFER FIRST, NAVIGATE ONLY ON SILENCE — the same contract the board and the handbook
            icons use, and for a reason already paid for: these controls used to navigate the Agents
            page away to /specs even though its own document display could host them. The drawer
            lives in the chat on that page, so taking his screen to show a tab he opened from here
            would be the sharpest version of that complaint. */}
        <button
          type="button"
          className="ctxd__read"
          title="Open the cliff page — every tenancy against one age axis, with the compaction drawn through it"
          aria-label="Open the cliff page as a document tab"
          onClick={() => {
            const d = { kind: "cliff", projectCode: agent || "" };
            window.dispatchEvent(new CustomEvent("sv:openCenterKind", { detail: d }));
            if (d.handled) return;
            // NOTHING HOSTED IT — say so rather than failing silently. A control that looks pressed
            // and does nothing is worse than one that is absent, and this window never reloads
            // itself out from under him, so the fallback is a route the host page can take.
            const p = new URLSearchParams(window.location.search);
            ["file", "fproj", "fsvc", "flang", "flines", "fside", "fnav", "ftab", "help", "rdoc", "fmachine"].forEach((k) => p.delete(k));
            p.set("tab", "cliff");
            window.history.pushState({}, "", `/specs/${agent || ""}?${p.toString()}`);
            window.dispatchEvent(new PopStateEvent("popstate"));
          }}
        >
          the cliff page ↗
        </button>
        {/* EXACTLY ONE CLOSE IN THE WHOLE DRAWER — the head owns it, and whatever the body is
            showing is told not to draw its own. */}
        <button type="button" className="ctxd__x" aria-label="Close context drawer" onClick={onClose}>
          ✕
        </button>
      </div>

      {/* THE DRAWER IS THE BLOCKS, AND NOTHING ELSE. His instruction 2026-12-25: *"There's no need
          for that table that's currently in the drawer"* — because the reading it was offering now
          has a page of its own, opened by the icon above. What was here was a `reading` toggle
          between a verbatim view and a compact ConceptTable; with the table gone there is no second
          thing to toggle to, so the toggle went with it rather than being left as a control with one
          position.

          AND THE TABLE WAS THE WRONG OBJECT HERE TWICE OVER. It carried its own head, a
          `type="search"` input and a `<thead>` into a drawer that had been asked for ROWS, and it
          carried a per-agent CLIFF column on a table of concepts — a category error, because the
          cliff is a property of one agent's hold, never of a concept. Both are undone by moving the
          reading out rather than by trimming chrome off a table that did not belong. */}
      <div className="ctxd__body">
        <ContextDrawerLiteral
          agent={agent}
          block={shelf}
          loop={block}
          open
          onClose={onClose}
          showRows={false}
          showClose={false}
        />
      </div>
    </div>
  );
};

export default ContextDrawer;
