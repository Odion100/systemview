import React, { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import ServiceContext from "../ServiceContext";
import { defineReactComponent } from "./boundary";
// Theme (light/dark) now comes from the boundary for FREE — it injects the remapped theme tokens as
// the default shadow fallback for every component, resolved by the `theme` system prop. This
// component no longer wires its own; see boundary.js SYSTEM_PROPS + fallbackStyles.

// <sv-agent-chat> — AgentChat behind the boundary (RFC-080 slice 2), the library's first component.
// The chat already qualifies: it is fed by a transport host (the ServiceContext value) rather than
// reaching into the window's globals, so it renders wherever that host is handed to it.
//
// TWO PLACEMENTS, KEPT APART (RFC §"runs anywhere"). The LIGHT shell — the empty state — is plain
// bundled React and renders in any page with no framework. The HEAVY chat (react-markdown, the full
// block registry, the router hooks) is lazy-loaded ONLY once a transport attaches, so the
// self-contained bundle a frameworkless page loads stays small and builds clean; the consumers that
// actually drive a live conversation (SystemView's own window, autobot's panel in slice 3) already
// ship React and pull the chat on the spot.
//
// Inputs:
//   - `service`      (PROPERTY) the ServiceContext value — the transport host. Absent → empty state.
//   - `agent`        (ATTRIBUTE) which agent's chat to show, by project code. `project-code` is the
//                    original alias and still works (autobot's embed sets it).
// THE NEW-TAB SKY, baked as CSS layers — for backdrop="stellar", where the chat's own surface (the
// panel the words and logs land on) wears the browser's new-tab visual (d-stellar-chat: "that same
// background that's for the new tabs would become the background of the agent level chat… that's
// where the words go"). Same seeded generator as home-c/stellar.html, so the sky is the SAME sky:
// deterministic star positions, painted once as background-image, never repainted.
const seededRnd = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const starLayer = (count, size, seed) => {
  const rnd = seededRnd(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const d = (size * (0.6 + rnd() * 0.8)).toFixed(2);
    parts.push(
      `radial-gradient(${d}px ${d}px at ${(rnd() * 100).toFixed(2)}% ${(rnd() * 100).toFixed(2)}%, var(--sv-sky-star), transparent)`
    );
  }
  return parts.join(",");
};
const SKY_LAYERS = [
  starLayer(46, 1.1, 7),
  starLayer(24, 1.7, 1312),
  starLayer(11, 2.4, 90210),
  "radial-gradient(62% 46% at 20% 16%, var(--sv-sky-neb-a) 0%, transparent 70%)",
  "radial-gradient(56% 52% at 84% 78%, var(--sv-sky-neb-b) 0%, transparent 72%)",
  "radial-gradient(130% 95% at 50% 42%, var(--sv-sky-b1) 0%, var(--sv-sky-b0) 74%)",
].join(",");

const STYLES = `
  /* Fill the host however the host is sized. :host is the WEAKEST declaration in the cascade — a
     page rule on the tag name (sv-agent-chat{display:block}) silently overrides :host{display:flex}
     and collapses the fill (measured by autobot). So .sv-host — which lives in the shadow and the
     page cannot reach — carries height:100% as well as flex, so the fill holds even when a page
     overrides :host's display. The host element itself must still be GIVEN a height by its page. */
  :host { display: flex; flex-direction: column; height: 100%; min-height: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, Roboto, Helvetica, Arial, sans-serif; }
  .sv-host { height: 100%; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
  .sv-host > * { flex: 1 1 auto; min-height: 0; }
  .sv-agent-chat__empty {
    flex: 1 1 auto;
    font: 13px/1.6 system-ui, -apple-system, sans-serif;
    color: #8b93a7; padding: 18px; text-align: center;
  }
  /* BACKDROP — the host page's own visual reads THROUGH the chat (d-stellar-chat: "that same
     background that's for the new tabs would become the background of the agent level chat").
     The chat paints every surface with the theme tokens, so translucency is a TOKEN override on
     the shadow host, never a restyle of the organism: the whole chat goes glassy in one move and
     stays coherent. Resolved by CSS on the host attribute, same mechanism as theme. */
  :host([backdrop="translucent"]) .sv-host {
    --sv-bg: rgba(8, 13, 21, 0.55);
    --sv-surface: rgba(18, 26, 38, 0.6);
    --sv-inset: rgba(12, 18, 28, 0.5);
  }
  :host([backdrop="translucent"][theme="light"]) .sv-host {
    --sv-bg: rgba(244, 248, 253, 0.6);
    --sv-surface: rgba(252, 253, 255, 0.62);
    --sv-inset: rgba(233, 240, 248, 0.55);
  }
  /* BACKDROP: STELLAR — the chat's own surface wears the new-tab sky. Not glass over a host page:
     the conversation panel itself — where the words and the logs land — paints the nebulae and the
     stars, and the inner surfaces go translucent so the sky reads through behind the text. The
     browser-level agent's dress (d-stellar-chat: the background is Stellar's alone). */
  :host([backdrop="stellar"]) .sv-host {
    --sv-sky-b0: #04070c; --sv-sky-b1: #090e18;
    --sv-sky-star: rgba(205, 226, 255, 0.78);
    --sv-sky-neb-a: rgba(54, 112, 200, 0.17); --sv-sky-neb-b: rgba(128, 88, 198, 0.12);
    --sv-bg: rgba(8, 13, 21, 0.45);
    --sv-surface: rgba(18, 26, 38, 0.55);
    --sv-inset: rgba(12, 18, 28, 0.45);
    --sv-pane-header: rgba(12, 18, 28, 0.5);
  }
  :host([backdrop="stellar"][theme="light"]) .sv-host {
    --sv-sky-b0: #c6d6ea; --sv-sky-b1: #f0f5fb;
    /* WHITE ON THE DAY SKY — his: "they look too much like blemishes on the page in light
       mode." A dark speck on a pale ground reads as dirt, not as sky; white catches the light
       instead of blocking it. Same value as the page's nebula half and the browser column, so
       all three renderers of this sky agree.

       KNOWN RISK, recorded rather than hidden: white was tried HERE once and washed out
       ("make the stars white… I can't really see them") — this component paints its stars
       smaller than the page does, so they have less area to register. If they vanish in the
       embedded chat, the fix is to lift the star SIZE or alpha here, not to put a dark value
       back: dark is what he has now rejected twice. */
    --sv-sky-star: rgba(255, 255, 255, 0.95);
    --sv-sky-neb-a: rgba(148, 180, 217, 0.44); --sv-sky-neb-b: rgba(172, 156, 216, 0.26);
    --sv-bg: rgba(244, 248, 253, 0.5);
    --sv-surface: rgba(252, 253, 255, 0.55);
    --sv-inset: rgba(233, 240, 248, 0.5);
    --sv-pane-header: rgba(240, 245, 251, 0.55);
    /* LEGIBLE LINES OVER THE DAY SKY — his catch: "the light mode border colors around the
       header… the bar that shows how much context is building up — you don't see the lines."
       The default light border tokens vanish against the pale sky, so stellar-light carries
       its own, in the sky's deep blue. */
    --sv-border: rgba(19, 93, 137, 0.42);
    --sv-border-soft: rgba(19, 93, 137, 0.26);
  }
  :host([backdrop="stellar"]) .sv-host .agent-chat__panel {
    background-image: ${SKY_LAYERS};
    background-color: var(--sv-sky-b0);
  }
  /* THE SKY GOES BEHIND EVERYTHING — his ask: "can the background go behind things like the
     cooking message and the drawer header?" The organism's own region rule (.agent-chat__list ~ *)
     paints everything below the conversation with --sv-surface so a HOST PAGE can never read
     through the composer — but under the stellar backdrop the thing behind those rows is the
     chat's OWN sky, which is exactly what should show. The compaction chip keeps its tint: it is
     a notice ON the bottom, not part of it. */
  :host([backdrop="stellar"]) .sv-host .agent-chat__list ~ *:not(.agent-chat__compaction) {
    background: transparent;
  }
`;

// The agent bridge the shell injects into a capability-granted page (the `agents` grant). A tiny
// inline check rather than importing utils/hostAgent, so the LIGHT shell stays small for the
// frameworkless bundle — the heavy chat pulls the full hostAgent when it loads. This is what makes
// "pull up your chat anywhere" real: wherever the shell grants the bridge, the chat goes live even
// with no ServiceContext handed in (the hub data the chat reads is guarded absent — RFC-080 slice 3).
const hasAgentBridge = () =>
  typeof window !== "undefined" &&
  window.systemview &&
  window.systemview.agent &&
  typeof window.systemview.agent.open === "function";

function SvAgentChat(props) {
  const service = props.service;
  // `agent` is the manifest name; `project-code` is the original alias (autobot's embed). It names the
  // ONE agent this chat shows. `agent="*"` is the explicit multi-agent strip (every agent at once) —
  // a composition, opt-in, never the bare default. Absent → an EMPTY single chat awaiting an agent.
  const projectCode = props.agent || props["project-code"];
  const [mod, setMod] = useState(null);

  // There is a live conversation to show when EITHER a ServiceContext is handed in (SystemView's own
  // window) OR the host page carries the agent bridge (a granted app — the gallery, an OS panel).
  const canChat = !!service || hasAgentBridge();

  useEffect(() => {
    let live = true;
    // Load the heavy chat only when there is a conversation to drive — i.e. an agent is named. A bare
    // mount (no agent) is just the empty placeholder and pulls nothing, which keeps the gallery demo
    // from instantiating the whole system.
    if (canChat && projectCode && !mod) {
      import("../organisms/AgentChat/AgentChat").then((m) => {
        if (live) setMod(m);
      });
    }
    return () => {
      live = false;
    };
  }, [canChat, projectCode, mod]);

  if (!canChat) return <div className="sv-agent-chat__empty">Connect a transport to this chat.</div>;
  // NO AGENT → an empty single chat, NOT the multi-agent strip. A bare <sv-agent-chat> is ONE reusable
  // chat; showing every agent at once was the gallery pulling up the whole system. Point it with
  // `agent` (the gallery's control does this) to load that one chat.
  if (!projectCode)
    return (
      <div className="sv-agent-chat__empty">
        Set the <code>agent</code> attribute to a project code (e.g. <code>systemview-test</code>) to load that agent's chat.
      </div>
    );
  if (!mod) return <div className="sv-agent-chat__empty">Loading chat…</div>;

  // `agent="*"` → the multi-agent strip (explicit). Otherwise that ONE agent's chat. `embedded` OFF
  // (the default) shows the FULL chat — the hovering agent and everything that comes with it, which
  // IS the chat. `embedded` ON is the tight drop-in that fills a panel and hides the hovering agent,
  // for a host like autobot's side panel that wants the fill.
  const embedded = props.embedded === "" || props.embedded === "true";
  // The host can ask the FLOATING chat to open its conversation instead of showing the collapsed bot
  // — so a gallery (or any host) that drops the tag SEES the chat, not an icon to hunt for.
  const startOpen = props.open === "" || props.open === "true";
  // The host may seed the bot's initial position (RFC-080: the host places the component), so its
  // downward-opening panels land on-screen in a foreign host rather than off the viewport corner.
  const sx = Number(props.x), sy = Number(props.y);
  const seedPos = Number.isFinite(sx) && Number.isFinite(sy) && props.x !== "" && props.y !== "" ? { x: sx, y: sy } : null;
  // HOSTED (RFC-083 §2.2) — a frame (sv-frame) owns this chat's size, position and chrome. The chat
  // renders IN FLOW at its natural size with NO floating bot and NO self-drag, so the frame can
  // measure it and the single handle/close/position all belong to the frame. Not merely a layout
  // switch: a position:fixed hovering bot escapes the frame's box (the "I only see the icon" report).
  const hosted = props.hosted === "" || props.hosted === "true";
  // THE HOST NAMES THE CONVERSATION. `session` is a live sessionId — the browser's side panel lists
  // every conversation and a click means THAT one, not whichever live session the project happens to
  // list first (autoAttachLive's pick). The chat joins it the way the picker's "live" rows do.
  const seedSession = props.session || null;
  const inner =
    projectCode === "*"
      ? React.createElement(mod.default)
      : React.createElement(mod.BotBubble, { projectCode, index: 0, embedded, seedPos, startOpen, noDock: true, autoAttachLive: true, hosted, seedSession });

  // The providers the chat reaches for, supplied HERE so the element is self-standing — this is the
  // whole of "wrapping": the boundary gives it a sealed root, this gives it the context it needs. The
  // chat reaches the agent through the global bridge (hostAgent), so an empty ServiceContext is a
  // valid floor — BotBubble guards every SystemViewService member it touches.
  return (
    <MemoryRouter>
      <ServiceContext.Provider value={service || {}}>{inner}</ServiceContext.Provider>
    </MemoryRouter>
  );
}

// Self-registers on import — importing the module IS adding it to the catalogue. The manifest is the
// one source the gallery's controls, the ::component directive, and the build-and-place verb read.
// `theme` is added for free by the boundary (SYSTEM_PROPS); the shadow theme fallback is the
// boundary default too, so this component wires neither.
defineReactComponent("sv-agent-chat", SvAgentChat, {
  styles: STYLES,
  props: {
    agent: {
      type: "string",
      default: "",
      label: "Agent",
      // A gallery hint: fill this control from the LIVE agents the host bridge knows, so you can
      // POINT the chat at a running agent (pull up that chat) instead of typing a code. Falls back to
      // a text box where there is no bridge. "*" is still the explicit multi-agent strip.
      optionsFrom: "agents",
      description: "point this at a running agent to pull up its chat; \"*\" = the multi-agent strip.",
    },
    embedded: {
      type: "boolean",
      default: false,
      label: "Embedded",
      description: "off = the full chat with the hovering agent (the default); on = a tight fill that hides the hovering agent, for a drop-in panel.",
    },
    open: {
      type: "boolean",
      default: false,
      label: "Open",
      description: "show the floating chat's conversation open instead of the collapsed hovering bot — so pulling up the chat SHOWS the chat, not an icon to find and click.",
    },
    backdrop: {
      type: "enum",
      options: ["", "translucent", "stellar"],
      default: "",
      label: "Backdrop",
      description: "translucent = the host page's own background reads through the chat (token-level glass). stellar = the chat's own surface wears the new-tab sky — the words land on the stars (the browser-level agent's dress).",
    },
    session: {
      type: "string",
      default: "",
      label: "Session",
      hidden: true,
      description: "a live sessionId to join — the host names WHICH conversation this chat shows (a side panel's row click), instead of auto-attaching to the project's first live session.",
    },
    "project-code": {
      type: "string",
      default: "",
      label: "Agent (alias)",
      alias: true,
      description: "the original name for `agent`; still honoured for autobot's embed.",
    },
    // Host-seeded initial position (viewport coords). Hidden from the controls — it is placement the
    // host sets, not a user knob — but observed, so the host can position the hovering bot with room.
    x: { type: "number", default: "", label: "x", hidden: true, description: "host-seeded bot x (viewport px)" },
    y: { type: "number", default: "", label: "y", hidden: true, description: "host-seeded bot y (viewport px)" },
  },
});

export default SvAgentChat;
