import React, { useContext, useEffect, useRef, useState } from "react";

// RFC-083 — the CONSUMER half of the presence lease. The hub (autobot) arbitrates which chat
// instance of an agent holds the lease and broadcasts the holder; this answers the one question the
// chat needs: is THIS instance the one that may SPEAK and announce presence? Everyone else renders
// the conversation live but silent, so the same agent open in two windows never doubles its voice.
//
// This side NEVER CLAIMS. Claims come only from the shell's focus/blur sensor (RFC-083 §3) — if a
// consumer ever wanted to claim, that is a change to the broadcast contract, not a method reached
// for here. We subscribe, we read once on mount, and we obey.
//
// The contract (autobot, 2026-12-02), keyed on the agent CODE — the stable slot, not a session id
// (a resume mints a new sdk id; the code survives resume, compaction and shell restart):
//   svc.Presence.on("holder", m) and svc.Presence.holder({ agentCode }) → m, where
//   m = { agentCode, holderInstanceId, generation, at, reason }
//   reason ∈ "claimed" | "transferred" | "promoted" | "resumed"  (wording only, never logic)

// The context SpeakReply reads so a muted instance stays silent. Default holder:true means a chat
// rendered with no lease provider (the workbench, any host before the hub ships Presence) speaks
// exactly as it does today — muting is strictly opt-in, switched on only by a live broadcast.
export const LeaseContext = React.createContext({ isHolder: true, reason: null });

export function useLease() {
  return useContext(LeaseContext);
}

// presence: the hub's Presence module (SystemViewService.Presence) — undefined until the hub ships
// it, in which case this degrades to holder:true. agentCode: the slot (BotBubble's projectCode).
// instanceId: a per-mount id, so "is this me?" is holderInstanceId === instanceId.
export default function usePresenceLease({ presence, agentCode, instanceId }) {
  const [state, setState] = useState({ isHolder: true, reason: null });
  const genRef = useRef(-Infinity); // highest generation applied, for the ordering guard
  const heardRef = useRef(false); // have we EVER heard a holder for this agentCode?

  // A different agent code is a different lease — forget everything and start fresh at holder:true.
  useEffect(() => {
    heardRef.current = false;
    genRef.current = -Infinity;
    setState({ isHolder: true, reason: null });
  }, [agentCode, instanceId]);

  useEffect(() => {
    // NO ARBITER. Two cases that look identical from here and want opposite answers (autobot):
    //   • never heard about this agentCode → fail OPEN (speak), so a world before the hub ships
    //     Presence behaves exactly as today and nothing mutes;
    //   • heard it, then lost the module (a hub blip, a reconnect) → STICKY: hold the last value,
    //     because flipping to speak would un-mute BOTH instances at once — the exact double voice
    //     the lease exists to prevent. The next broadcast re-establishes truth, and the generation
    //     guard makes that reconvergence safe.
    if (!presence || typeof presence.on !== "function" || !agentCode || !instanceId) {
      if (!heardRef.current) setState({ isHolder: true, reason: null });
      return undefined; // heard before → leave state untouched (sticky)
    }

    let dead = false;
    const apply = (m) => {
      if (dead || !m || m.agentCode !== agentCode) return;
      // ORDERING GUARD: a message no newer than the last one applied can never un-mute us, so
      // out-of-order delivery during a focus hand-off cannot resurrect a stale holder.
      if (typeof m.generation === "number" && m.generation <= genRef.current) return;
      if (typeof m.generation === "number") genRef.current = m.generation;
      heardRef.current = true;
      setState({ isHolder: m.holderInstanceId === instanceId, reason: m.reason || null });
    };

    // Read the current holder ONCE on mount, so a lone summoned instance speaks immediately rather
    // than sitting silent until the next broadcast moves (autobot's explicit call-out).
    try {
      Promise.resolve(presence.holder({ agentCode })).then(apply).catch(() => {});
    } catch {}

    const off = presence.on("holder", apply);
    return () => {
      dead = true;
      if (typeof off === "function") {
        try {
          off();
        } catch {}
      }
    };
  }, [presence, agentCode, instanceId]);

  return state;
}
