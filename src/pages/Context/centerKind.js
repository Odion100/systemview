// WHICH `sv:openCenterKind` OFFERS THIS PAGE TAKES, AND UNDER WHAT TAB KEY — the decision, out of
// the render so it can be tested. The same reason `openAs.js` beside it exists: this page reaches
// the markdown renderer, which is ESM, so it cannot be mounted in jest and a rule left inline in
// the effect is a rule nothing can check.
//
// IT WAS LEFT INLINE, AND IT WAS WRONG, AND NOTHING SAW IT. His report 2026-12-25: *"The cliff page
// opens and the cliff page is empty."* The whole defect was one clause — a single guard comparing
// `detail.projectCode` against this page's project for every kind alike:
//
//   · the ◎ that opens the cliff lives in a CHAT BAND, and a band carries whatever project its
//     conversation is for, so the detail arrives naming `buAPI` while the page is `systemview-test`;
//   · the guard returned early, `handled` stayed false, and the opener's own fallback pushed him to
//     `/specs/buAPI?tab=cliff` — off the page he pressed from, which is the exact complaint the
//     offer-first contract exists to answer;
//   · and onto an agent whose records really are empty (`Agent.loadedRows({agent:"buAPI"})` → held
//     0, touched 0, no compaction mark), so the arrival read as a BROKEN page rather than a
//     different one. That is why the bug survived: the symptom pointed at the surface, not the door.
//
// SO THE TWO KINDS OF KIND ARE NAMED HERE RATHER THAN BEING ONE LIST WITH AN EXCEPTION IN IT.
//
//   PROJECT KINDS — one per project. `board`, `how`, `dash`. A detail naming another project is for
//     another page, and declining it is correct.
//   AGENT KINDS — one per AGENT. `cliff` only, so far. Its `projectCode` is an agent slot, never a
//     project, so comparing it against this page's project is a category error: it will mismatch
//     whenever the band is showing anybody else, which is most of the time.
export const PROJECT_KINDS = ["board", "how", "dash"];
export const AGENT_KINDS = ["cliff"];

/**
 * @param detail the `sv:openCenterKind` detail — `{ kind, projectCode }`
 * @param page   `{ projectCode, tabsPc }` — the page's own project, and the project its tab store is under
 * @returns `{ key, kind }` for a tab this page should open and bring to front, or `null` to decline
 *
 * DECLINING IS A REAL ANSWER and the caller must leave `handled` false for it — a page that claims a
 * kind it does not draw opens a tab showing nothing, which reads as a broken door rather than an
 * absent one.
 */
export function centerKindTab(detail, page) {
  const d = detail || {};
  const kind = String(d.kind || "");
  const { projectCode = "", tabsPc = "" } = page || {};
  if (AGENT_KINDS.includes(kind)) {
    // THE AGENT IS THE KEY, so two agents are two tabs rather than one tab that silently re-points
    // when the band underneath it changes. With no agent named, the page's own tab project is the
    // only honest fallback — it is what `tabPc` would answer anyway.
    const agent = String(d.projectCode || "") || tabsPc;
    return agent ? { key: `${kind}:${agent}`, kind } : null;
  }
  if (!PROJECT_KINDS.includes(kind)) return null;
  if (d.projectCode && d.projectCode !== projectCode) return null;
  return { key: `${kind}:${tabsPc}`, kind };
}
