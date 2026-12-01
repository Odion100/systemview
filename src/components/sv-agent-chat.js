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
  // `agent` is the manifest name; `project-code` is the original alias (autobot's embed). Either picks
  // the one agent's chat; absent → the multi-agent strip.
  const projectCode = props.agent || props["project-code"];
  const [mod, setMod] = useState(null);

  // There is a live conversation to show when EITHER a ServiceContext is handed in (SystemView's own
  // window) OR the host page carries the agent bridge (a granted app — the gallery, an OS panel).
  const canChat = !!service || hasAgentBridge();

  useEffect(() => {
    let live = true;
    if (canChat && !mod) {
      // The heavy chat is split out — it only loads when there is a way to drive a conversation.
      import("../organisms/AgentChat/AgentChat").then((m) => {
        if (live) setMod(m);
      });
    }
    return () => {
      live = false;
    };
  }, [canChat, mod]);

  if (!canChat) return <div className="sv-agent-chat__empty">Connect a transport to this chat.</div>;
  if (!mod) return <div className="sv-agent-chat__empty">Loading chat…</div>;

  // A `project-code`/`agent` → that ONE agent's chat, embedded so it fills the panel — the true
  // drop-in for another app's session-attached chat surface. Absent → the multi-agent strip (the
  // default export). The choice is read on every render, so re-pointing the element re-picks.
  const inner = projectCode
    ? React.createElement(mod.BotBubble, { projectCode, index: 0, embedded: true })
    : React.createElement(mod.default);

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
      description: "which agent's chat to show, by project code (e.g. systemview-test). Empty = the multi-agent strip.",
    },
    "project-code": {
      type: "string",
      default: "",
      label: "Agent (alias)",
      alias: true,
      description: "the original name for `agent`; still honoured for autobot's embed.",
    },
  },
});

export default SvAgentChat;
