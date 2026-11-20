import { useEffect, useState } from "react";
import { getAgent } from "../../utils/hub";
import { plansByObjective } from "./objectives";

// THE REGISTRY READ BEHIND AN ARC'S SURFACES — one reader per arc, however many blocks listen.
//
// `::progress` used to own this read. Then the per-objective detail moved onto the `::objective`
// cards themselves (his design: the card carries the state, the bar carries the count and the
// navigation), which put seven blocks in one document all needing the same answer. Seven mounted
// copies of a 10s interval is seven times the same registry call, so the read is shared: the first
// listener starts it, the last one out stops it, and everyone gets the same object.
//
// RE-READ ON AN INTERVAL while anything is mounted. The surfaces claim to show state; a mount-only
// read showed a photograph (measured 2026-10-28: a claim landing while the arc was open moved
// nothing until a tab flip remounted the block).
const REREAD_MS = 10000;
const EMPTY = { byObj: new Map(), arcRow: null };
const entries = new Map(); // `${arcId}|${projectCode}` -> { subs, data, timer }

export function useAttachedPlans(arcId, projectCode) {
  const key = `${arcId || ""}|${projectCode || ""}`;
  const [data, setData] = useState(() => {
    const e = entries.get(key);
    return e ? e.data : EMPTY;
  });

  useEffect(() => {
    const agent = getAgent();
    if (!arcId || !agent || !agent.documentsRegistry) return undefined;

    let e = entries.get(key);
    if (!e) {
      e = { subs: new Set(), data: EMPTY, timer: 0 };
      entries.set(key, e);
      // THE READ IS NOT SCOPED TO THE ARC'S PROJECT, and that is the whole point of an arc. An arc's
      // plans are deliberately cross-repo: a consumer's RFC in one repo, a child arc in another, a
      // gap filed INTO the repo that owns the obligation — all carrying `arc=<ARC>-O-<name>` and all
      // serving the same objective. Scoping this read to `projectCode` (the arc document's own repo)
      // threw every cross-repo plan away before `plansByObjective` saw it, so an objective planned
      // from another repo rendered as a hole — a surface accusing agents of skipping work they did.
      // Ids are globally unique, so an unscoped read cannot collide; `plansByObjective` filters by
      // the arc id, which is the only filter that belongs here.
      const read = () =>
        Promise.all([
          Promise.resolve(agent.documentsRegistry({ kind: "rfc" })).catch(() => []),
          Promise.resolve(agent.documentsRegistry({ kind: "arc" })).catch(() => []),
          // A GAP CAN SERVE AN OBJECTIVE TOO (2026-11-17) — some objectives are mostly a bug that
          // needs to die, so a gap carrying `arc=<ARC>-O-<name>` is a plan like the other two.
          Promise.resolve(agent.documentsRegistry({ kind: "gap" })).catch(() => []),
        ]).then(([rfcs, arcs, gaps]) => {
          if (!entries.has(key)) return;
          // ONE ANSWER TO "WHICH PLAN SERVES THIS OBJECTIVE", and it is `objectives.js`'s. A local
          // `startsWith(arcId + "-")` disagreed with it in both directions — it accepted
          // `ARC-001-notanobjective` and missed every cross-repo plan (`autobot/ARC-001-O2`).
          //
          // A CHILD ARC IS A PLAN TOO (his rebuttal, 2026-11-16): an arc carrying
          // `arc=<PARENT>-O-<name>` on its own leaf serves that objective exactly as an RFC does —
          // decomposition of one multi-piece objective, derived by the same rule one level up. The
          // arc's OWN row is excluded by id, because a leaf pointing at its own objective would
          // otherwise count the document as its own plan.
          const plans = (rfcs || []).concat((arcs || []).filter((r) => r.id !== arcId), gaps || []);
          const byObj = new Map(Object.entries(plansByObjective(plans, arcId)));
          const arcRow = (arcs || []).find((r) => r.id === arcId) || null;
          e.data = { byObj, arcRow };
          e.subs.forEach((fn) => fn(e.data));
        });
      read();
      e.timer = setInterval(read, REREAD_MS);
    }

    e.subs.add(setData);
    setData(e.data);
    return () => {
      e.subs.delete(setData);
      if (!e.subs.size) {
        clearInterval(e.timer);
        entries.delete(key);
      }
    };
  }, [key, arcId, projectCode]);

  return data;
}

const arcPlans = { useAttachedPlans };
export default arcPlans;
