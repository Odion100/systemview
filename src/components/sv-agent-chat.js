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
  const inner =
    projectCode === "*"
      ? React.createElement(mod.default)
      : React.createElement(mod.BotBubble, { projectCode, index: 0, embedded, seedPos, startOpen, noDock: true, autoAttachLive: true, hosted });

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
      options: ["", "translucent"],
      default: "",
      label: "Backdrop",
      description: "translucent = the host page's own background reads through the chat (token-level glass) — the Stellar page's sky, a themed host, anything the page paints.",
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
