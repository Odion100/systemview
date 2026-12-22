import { hostFiles } from "../../utils/hostFiles";
import { isSystemModule } from "../../systemModules";
import { searchEverywhere } from "../../utils/searchEverywhere";

// What the document menu's DRAWERS offer. Inserting `::logs` and getting every log in the project,
// or `:::run` with a `Module.method` that doesn't exist, is not inserting — it's leaving you a
// chore. A drawer asks the one question the block actually needs (which namespace? which file?
// which saved test?) and writes a block that WORKS on the first render.
//
// Everything here is read off the live connection tree or the project's plugin — never a guess.

const modulesOf = (s) => ((s.system && s.system.connectionData && s.system.connectionData.modules) || []);
const hasPlugin = (s) => modulesOf(s).some((m) => m.name === "Plugin");

// service.module.method for every connected method in the project, plus the coarser levels above it.
// Used by the logs / run / test drawers, which all want "point me at a namespace".
export function namespaceOptions(services, { methods = true } = {}) {
  const out = [];
  services.forEach((s) => {
    out.push({ label: s.serviceId, value: s.serviceId, kind: "service" });
    modulesOf(s).forEach((m) => {
      if (isSystemModule(m.name)) return;
      out.push({ label: `${s.serviceId}.${m.name}`, value: `${s.serviceId}.${m.name}`, kind: "module" });
      if (!methods) return;
      (m.methods || []).forEach((fn) => {
        const name = fn.fn || fn.name;
        if (!name) return;
        out.push({
          label: `${s.serviceId}.${m.name}.${name}`,
          value: `${s.serviceId}.${m.name}.${name}`,
          kind: "method",
        });
      });
    });
  });
  return out;
}

// The saved tests in a project, as `Module.method` — from each service's spec list, which the nav
// already keeps current, so no extra round trip.
export function testOptions(services) {
  const out = [];
  services.forEach((s) => {
    ((s.specList && s.specList.tests) || []).forEach((t) => {
      const ns = [t.moduleName, t.methodName].filter(Boolean).join(".");
      if (ns) out.push({ label: `${s.serviceId}.${ns}`, value: ns, kind: "test" });
    });
  });
  return out;
}

// Files, from the project's plugin. `changed` asks for only what differs from HEAD — the right list
// for a diff, and a short one for a file too, since what you're documenting is usually what you just
// touched. Falls back to the full listing when nothing has changed.
export async function fileOptions(services, { changed = false } = {}) {
  const host = services.find(hasPlugin);
  if (!host) return [];
  // Addressed by project, served by the hub — a row menu must not depend on a service being up.
  const Plugin = hostFiles(host.projectCode);
  const pick = (res) => (res && (res.files || res)) || [];
  try {
    if (changed) {
      const list = pick(await Plugin.changedFiles({}));
      if (list.length) return list.map((f) => ({ label: f.path || f, value: f.path || f, kind: "file" }));
      return [];
    }
    const list = pick(await Plugin.listFiles({}));
    return list.slice(0, 300).map((f) => ({ label: f.path || f, value: f.path || f, kind: "file" }));
  } catch {
    return [];
  }
}

// SEARCHING FOR A FILE INSTEAD OF SCROLLING TO ONE. His ask: the code search we just put on the
// side panel and on the new tab's page, reachable from the right-click menu in a document —
// *"a file search option to click… similar in size to the right click menu. I can interact with it
// and choose a file."*
//
// IT ASKS THE SAME DOOR THE SEARCH PAGE ASKS, which is the whole reason this is five lines: one
// search verb fanned over every project (`searchEverywhere`), so the menu cannot drift from the
// page or answer a narrower question than the one the page answers.
//
// CONTENT, FOLDED BY FILE — and that is the division of labour with the drawer next to it. The
// existing "File" drawer lists what a file is CALLED (one project, `listFiles`, capped at 300 and
// filtered as you type); this one asks what a file CONTAINS, across every project on the machine.
// Two drawers that both searched names would be one drawer with two doors.
//
// EVERY ROW NAMES ITS PROJECT, because the answer spans projects and a bare path is ambiguous the
// moment two repos hold a `src/index.js`. The value carries the project with it (`code|path`) so
// the write cannot lose it between the press and the block.
//
// A PROJECT THAT COULD NOT BE SEARCHED IS SAID OUT LOUD, never folded into "no matches" — the
// search layer already separates `failed` from empty for exactly this reason, and a drawer that
// swallowed it would be the one surface in the chain telling a clean-looking lie.
export async function searchOptions(query, { max = 60, prefer = "" } = {}) {
  const q = String(query || "").trim();
  if (!q) return { options: [], failed: [] };
  try {
    const res = await searchEverywhere({ query: q, max, byFile: true });
    const options = (res.hits || []).map((h) => {
      const path = h.path || h.file || "";
      const code = h.projectCode || "";
      const n = Number(h.matches || h.count || 0); // `matches` is what groupByFile names it
      // THE FILENAME IS WHAT HE IS CHOOSING BY, so the row is split: the directory is context and
      // gets muted and truncated, the basename stays whole and bright. A 60-character path set as
      // one string in a menu this wide either wraps to three lines or ellipsises away the only part
      // that identifies the file.
      const cut = path.lastIndexOf("/");
      return {
        label: path,
        dir: cut < 0 ? "" : path.slice(0, cut + 1),
        base: cut < 0 ? path : path.slice(cut + 1),
        value: `${code}|${path}`,
        kind: n > 1 ? `${code} · ${n}` : code,
      };
    });
    // THE DOCUMENT'S OWN PROJECT LEADS, and nothing is dropped — a stable partition, not a sort, so
    // the order inside each half is still the search's own.
    const lead = prefer ? options.filter((o) => o.value.startsWith(`${prefer}|`)) : [];
    const rest = prefer ? options.filter((o) => !o.value.startsWith(`${prefer}|`)) : options;
    return { options: [...lead, ...rest], failed: res.failed || [] };
  } catch (e) {
    return { options: [], failed: [{ code: "search", error: String((e && e.message) || e) }] };
  }
}

// A picked value → the block that gets written. Kept beside the option lists so a new drawer is one
// entry, not a change in three files.
export const TEMPLATES = {
  // A limit rides along by default — an inserted log block should be a readable tail, not a wall.
  logs: (v) => (v ? `::logs[${v}]{limit=50}` : "::logs{limit=50}"),
  test: (v) => `::test[${v}]`,
  chart: (v) => `::chart{report=${v} range=1h}`,
  file: (v) => `::file[${v}]`,
  // THE PROJECT IS WRITTEN EVERY TIME, not only when it differs from the document's. `::file` reads
  // `attrs.project || scope.projectCode`, so an explicit one is always honoured — and a search that
  // spans every repo cannot be allowed to hand back a path whose project was inferred from whatever
  // document happened to be open. Explicit costs one attribute; inferred costs a chip pointing at
  // the wrong repo, which renders as "not found" and reads as a broken file.
  search: (v) => {
    const at = String(v || "").indexOf("|");
    const code = at < 0 ? "" : String(v).slice(0, at);
    const path = at < 0 ? String(v || "") : String(v).slice(at + 1);
    return code ? `::file[${path}]{project=${code}}` : `::file[${path}]`;
  },
  diff: (v) => `::diff[${v}]`,
  // A run block written against a REAL method, with the argument left for you to fill in. NO
  // placeholder assertion: a made-up `results.ok = true` would fail on the first run and teach you
  // to distrust the red. Add assertions as nested bullets when you know what you're checking.
  run: (v) => `:::run{title="${(v || "steps").split(".").pop()}"}\n- ${v}({ })\n:::`,
};

// ── WHAT THE RIGHT-CLICK MENU OFFERS ────────────────────────────────────────────────────────────
//
// THE GATING LIVED IN THE JSX AND SO NOTHING COULD ASSERT IT. `Markdown.js` cannot be mounted in a
// test — react-markdown is ESM and `transformIgnorePatterns` excludes node_modules — so every
// affordance gated inside it was unspec'able, and this menu is where the document's own verbs are
// decided. Found proving RFC-075's c4: "add a proof" is offered on a LEAF claim and withheld on a
// container one, and there was no way to assert either half.
//
// So the conditions are here and the rendering stays there. One function, six questions, no DOM —
// what you can do to a document depends only on WHAT YOU HIT, which is exactly the kind of thing a
// pure function should answer.
//
// `at` is the menu's own state as `openMenu` built it from the DOM: `{ start, end, label, thread,
// block }`, where `start` is 0 when the press landed off every block (the document itself) and
// `block.kind` is "container" | "leaf".
export function menuOffers(
  at = {},
  { canThread = false, canAddMember = false, canRegister = false, threadCount = 0, reviewedCount = 0 } = {},
) {
  const block = at.block || null;
  const onHost = !!at.start;
  const inThread = !!at.thread;
  return {
    // A WRAPPER comes off without taking anything with it, so it needs no confirmation; a LEAF block
    // IS its content, so removing one is armed first — a stray right-click must not take out the
    // chart you were reading.
    unwrapBlock: !!block && block.kind === "container",
    removeBlock: !!block && block.kind !== "container",
    // Membership is the DOCUMENT's, offered once: a second members line would be a second answer to
    // one question.
    addMember: !!canAddMember,
    clearThreads: threadCount > 0,
    // THE REVIEW MARK IS HIS, AND IT IS A PASS — `reviewed=` says a person read this objective, so
    // re-reading an arc means taking the marks off and going again. One press per card is the
    // single-objective door; an arc of 23 needs the whole pass cleared in one gesture, and it is
    // the DOCUMENT's verb (every objective in it) rather than a block's. Offered only when there
    // is something to clear, so the item never appears as a no-op.
    clearReviews: reviewedCount > 0,
    // RFC-075 c4 — ONLY A LEAF CLAIM GROWS A PROOF. A container claim already holds its fold, and
    // this gesture is the one way a statement gains one without being retyped.
    addProof: !!block && block.name === "claim" && block.kind === "leaf",
    // RFC-073 c10 — registering is a pick, and the door closes the moment the document says what it
    // is: a leaf is identity, and a document is one thing.
    register: !!canRegister,
    // Inside a thread the useful verbs are removing it and naming who it is for; on a plain block,
    // starting one.
    threadVerbs: inThread,
    startThread: !inThread && onHost && !!canThread,
    // WHY NOTHING IS OFFERED, which is a different sentence depending on where the press landed:
    // off every block there is nothing to wrap, and on a block the host cannot save replies for
    // there is nowhere for them to live.
    note: !inThread && !(onHost && canThread) ? (onHost ? "no-save" : "nothing-to-wrap") : null,

    // LISTENING NEEDS NO SAVE DOOR, which is why it is not gated the way everything else here is.
    // Every other verb in this menu is an EDIT to the markdown; this one reads what is already
    // there aloud and writes nothing — so it is offered on a read-only document, on somebody
    // else's repo, and on a block the host cannot save replies for. All it needs is something to
    // read, which is what `onHost` means: the press landed on a block.
    listen: onHost,
    // Wrapping needs something to wrap; inserting always lands somewhere — below the block you hit,
    // or at the end of the document when you hit none.
    wraps: onHost,
    insertAt: onHost ? "below" : "end",
  };
}
