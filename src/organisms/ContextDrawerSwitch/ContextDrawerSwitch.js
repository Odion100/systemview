// THE CONVERGENCE SWITCH FOR THE CONTEXT DRAWER — rfc-execution §2.5, his standing procedure: a UI
// surface is built three ways by three subagents off minimal briefs, brought in SWITCHABLE so he
// converges by eye in the live window, and the losers are DELETED after the pick.
//
// TEMPORARY BY DESIGN, exactly like `LoadedSwitch` beside it. When he picks, the winner is mounted
// directly where this is and this folder goes with the two that lost.
//
// ALL THREE ARE HANDED THE SAME TWO LAYERS, and that is the whole discipline of a convergence
// switch: if one looks better because it had better data, the comparison is measuring the wrong
// thing. Both layers are READ HERE and passed down, rather than each variation fetching — three
// fetchers would mean three polling cadences and three chances for one of them to be showing a
// different moment than the others while he is comparing them.
import React, { useState, useEffect, useRef, useMemo } from "react";
import ContextDrawerLiteral from "../ContextDrawerLiteral/ContextDrawerLiteral";
import ContextDrawerComposition from "../ContextDrawerComposition/ContextDrawerComposition";
import ContextDrawerDiff from "../ContextDrawerDiff/ContextDrawerDiff";
import LoadedSwitch from "../LoadedSwitch/LoadedSwitch";
import { standingBlock, loopBlockFromEvents } from "../AgentChat/contextDrawer";
import { getAgent } from "../../utils/hub";
import "./styles.scss";

const KEY = "sv-drawer-variant";
const LAYER_KEY = "sv-drawer-layer";

// STANDING AND LOADED ARE TABS, NOT A SPLIT — his correction 2026-12-25, watching it live: *"you
// should just put them in tabs because it's hard… they both need their own space. And then once I
// can see them, then I can make a decision."*
//
// They were side by side because each variation mounts `LoadedSwitch` inside itself, which made one
// pane into two columns inside a drawer that is already the short edge of the chat — two scrollbars
// in a box a few hundred pixels tall ("there's two scroll balls down here"). The rows are STILL one
// implementation mounted in two places; what changed is that the drawer shows one layer at a time
// and gives it the whole width, instead of halving both.
export const LAYERS = [
  ["standing", "Standing"],
  ["loaded", "Loaded"],
];

export function readLayer() {
  try {
    const saved = window.localStorage.getItem(LAYER_KEY);
    return LAYERS.some(([k]) => k === saved) ? saved : "standing";
  } catch {
    return "standing";
  }
}

// Labelled by what each one DOES with the block, not by which agent built it — "D1" would make him
// press one to find out what it is, which is a look he pays for and learns nothing from.
export const VARIANTS = [
  ["literal", "Literal", ContextDrawerLiteral],
  ["composition", "Composition", ContextDrawerComposition],
  ["diff", "Changes", ContextDrawerDiff],
];

export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return VARIANTS.some(([k]) => k === saved) ? saved : "literal";
  } catch {
    return "literal";
  }
}

// How often the loop block is re-read while the drawer is OPEN. It is recomposed every turn, so a
// drawer that read once would answer "what he was running on when he opened this", which is the
// same staleness the scrollback receipt already has and the whole reason this surface exists.
const POLL_MS = 4000;

// `session` AND `agent` ARE BOTH TAKEN, AND THEY ARE NOT THE SAME QUESTION. The door is asked by
// SESSION when one is known, because the drawer is about the conversation on screen and an agent
// whose slot and projectCode differ would otherwise answer about the wrong row (autobot G-56 is
// exactly that case). `agent` still rides down to the views, because the loaded rows beside the
// block are a per-AGENT record and have no session dimension at all — the dial log carries no
// session (autobot G-121), which is a bound this surface inherits rather than one it invents.
const ContextDrawerSwitch = ({ agent = null, session = null, events = null, open = false, onClose }) => {
  const [pick, setPick] = useState(readPick);
  const [layer, setLayer] = useState(readLayer);
  const [loop, setLoop] = useState(null);
  // THE ANNOUNCED BLOCK, AND IT IS PREFERRED OVER THE DOOR — autobot G-120 came back resolved, so
  // the composed block arrives on the feed we are already holding (`moment: "loop-context"`). It
  // costs nothing: no call, no poll, no 4MB tail-read, and it answers for a session that closed
  // hours ago. The door stays for the half an event cannot reach — turns recorded BEFORE the fix
  // armed, which is every turn until the shell next restarts.
  const announced = useMemo(() => loopBlockFromEvents(events), [events]);
  // A PRIMITIVE, BECAUSE `announced` IS AN OBJECT AND AN OBJECT IS A NEW DEP EVERY RENDER. Depending
  // on the object itself would tear down and rebuild the poll interval on every single render —
  // green in every test (the effect still runs) and a timer churn in his live window.
  const hasAnnounced = !!announced;
  // A ref, not state: it guards against a late answer from a previous agent landing after the
  // selection moved, which would show one agent's loop context under another's name.
  const want = useRef(null);

  useEffect(() => {
    // CLOSED MEANS CLOSED — no poll, no door call. A summoned surface that keeps reading while shut
    // is an always-on surface wearing a close button, and `d6`/`d7` are explicitly still his.
    if (!open) return undefined;
    // AND AN ANNOUNCED BLOCK CLOSES THE DOOR TOO. If the feed already carries the characters the
    // agent was handed, a transcript read can only agree with it or be older than it — so the call
    // is not made at all. That is the point of consuming G-120 rather than merely noting it.
    if (hasAnnounced) return undefined;
    let live = true;
    const key = session || agent;
    want.current = key;
    const read = () => {
      const hub = getAgent();
      if (!hub || typeof hub.loopBlock !== "function") {
        // THE DOOR IS ABSENT, WHICH IS NOT THE SAME AS NO BLOCK. The variations distinguish
        // `loop === null` (not told) from `state: "none"` (told, and the answer is none), so a hub
        // too old to carry this door must land as the first and never as the second.
        if (live) setLoop(null);
        return;
      }
      Promise.resolve(hub.loopBlock(session ? { session } : { agent: agent || undefined }))
        .then((r) => {
          if (live && want.current === key) setLoop(r || null);
        })
        .catch(() => {
          // An error is its own state and must not read as "none" — the door's own vocabulary has
          // `unreadable` for exactly this, so the failure is reported in the door's words.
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

  const choose = (k) => {
    setPick(k);
    try {
      window.localStorage.setItem(KEY, k);
    } catch {
      /* storage off — the in-memory pick still holds for this visit */
    }
  };
  const chooseLayer = (k) => {
    setLayer(k);
    try {
      window.localStorage.setItem(LAYER_KEY, k);
    } catch {
      /* storage off — the in-memory layer still holds for this visit */
    }
  };
  const entry = VARIANTS.find(([k]) => k === pick) || VARIANTS[0];
  const View = entry[2];
  const onStanding = layer === "standing";

  return (
    <div className="ctx-drawer-switch">
      <div className="ctx-drawer-switch__head">
        {/* THE LAYER TABS COME FIRST AND THE VARIATION SWITCH SECOND, because they answer different
            questions: which layer am I looking at, and — only while that layer is STANDING — which
            of the three candidate renderings. Showing the A|B|C beside the Loaded rows would offer
            a control that does nothing to what is on screen, which is the kind of dead affordance
            this drawer exists to stop shipping. */}
        <div className="ctx-drawer-switch__tabs" role="tablist" aria-label="Context layer">
          {LAYERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              className={`ctx-drawer-switch__tab${layer === k ? " ctx-drawer-switch__tab--on" : ""}`}
              aria-selected={layer === k}
              onClick={() => chooseLayer(k)}
            >
              {label}
            </button>
          ))}
        </div>
        {onStanding && (
          <div className="ctx-page__views" role="group" aria-label="Context-drawer variation">
            {VARIANTS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`ctx-page__view${pick === k ? " ctx-page__view--on" : ""}`}
                aria-pressed={pick === k}
                onClick={() => choose(k)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="ctx-drawer-switch__x" aria-label="Close context drawer" onClick={onClose}>
          ✕
        </button>
      </div>
      {/* THE BODY IS THE POSITIONED ANCESTOR. Each variation is `position:absolute; inset:0` — they
          were written as full-pane surfaces for the Context PAGE — so without a positioned box here
          their `inset: 0` resolved against some far ancestor and they painted across the band and
          the conversation. That is the overlap he photographed, and it is why the fix is a
          container rather than a colour. */}
      <div className="ctx-drawer-switch__body">
        {onStanding ? (
          <View
            agent={agent}
            block={standingBlock(events)}
            loop={announced || loop}
            open
            onClose={onClose}
            showRows={false}
            showClose={false}
          />
        ) : (
          <div className="ctx-drawer-switch__loaded">
            <LoadedSwitch agent={agent} />
          </div>
        )}
      </div>
    </div>
  );
};

export default ContextDrawerSwitch;
