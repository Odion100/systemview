import { useCallback, useState } from "react";
import ExplainerA from "./ExplainerA";
import ExplainerB from "./ExplainerB";
import ExplainerC from "./ExplainerC";

// ── THE CONVERGENCE SWITCH ───────────────────────────────────────────────────────────────────────
//
// Three variations of the explainer row, built independently, brought in switchable so he looks at
// RUNNING variations rather than screenshots. His procedure, and the switch is temporary by
// design: on his pick the losers are DELETED and this file goes with them.
//
// REGISTERED, NOT DECLARED — a variation appears here when its module exists, so a key that is not
// in this object is a variation that has not landed yet rather than one that is broken. With one
// registered the switch does not render at all: a toggle with a single position is a control that
// teaches nothing.
export const EXPLAINERS = { A: ExplainerA, B: ExplainerB, C: ExplainerC };

export const VARIANT_KEY = "sv-lt-explainer-variant";

const read = () => {
  try {
    const v = window.localStorage.getItem(VARIANT_KEY);
    return v && EXPLAINERS[v] ? v : "A";
  } catch {
    return "A";
  }
};

// THE PRESS IS A PREVIEW, NOT A PICK (d-last-press-is-not-a-pick, RFC-085). This remembers where he
// stopped clicking so the panel does not snap back under him — it is NOT evidence of a verdict, and
// nothing may delete a variation on the strength of this key.
export const useExplainerVariant = () => {
  const [variant, setVariant] = useState(read);
  const turn = useCallback((v) => {
    if (!EXPLAINERS[v]) return;
    setVariant(v);
    try {
      window.localStorage.setItem(VARIANT_KEY, v);
    } catch {
      /* a browser that refuses storage still gets to switch for this session */
    }
  }, []);
  const keys = Object.keys(EXPLAINERS);
  return { variant, turn, keys, explainer: EXPLAINERS[variant] || ExplainerA, many: keys.length > 1 };
};

export default EXPLAINERS;
