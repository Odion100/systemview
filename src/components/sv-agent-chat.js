import React, { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import ServiceContext from "../ServiceContext";
import { defineReactComponent } from "./boundary";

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
//   - `project-code` (ATTRIBUTE) which agent this chat is for.
const STYLES = `
  :host { display: block; height: 100%; }
  .sv-agent-chat__empty {
    font: 13px/1.6 system-ui, -apple-system, sans-serif;
    color: #8b93a7; padding: 18px; text-align: center;
  }
`;

function SvAgentChat(props) {
  const service = props.service;
  const projectCode = props["project-code"];
  const [Chat, setChat] = useState(null);

  useEffect(() => {
    let live = true;
    if (service && !Chat) {
      // The heavy chat is split out — it only loads when there is a transport to drive it.
      import("../organisms/AgentChat/AgentChat").then((m) => {
        if (live) setChat(() => m.default);
      });
    }
    return () => {
      live = false;
    };
  }, [service, Chat]);

  if (!service) return <div className="sv-agent-chat__empty">Connect a transport to this chat.</div>;
  if (!Chat) return <div className="sv-agent-chat__empty">Loading chat…</div>;

  // The providers the chat reaches for, supplied HERE so the element is self-standing — this is the
  // whole of "wrapping": the boundary gives it a sealed root, this gives it the context it needs.
  return (
    <MemoryRouter>
      <ServiceContext.Provider value={service}>
        <Chat projectCode={projectCode} />
      </ServiceContext.Provider>
    </MemoryRouter>
  );
}

// Self-registers on import — importing the module IS adding it to the catalogue.
defineReactComponent("sv-agent-chat", SvAgentChat, {
  styles: STYLES,
  observed: ["project-code"],
});

export default SvAgentChat;
