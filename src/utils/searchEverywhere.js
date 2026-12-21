import { getHub } from "./hub";
import { hostFiles } from "./hostFiles";

// Same accessor shape the file layer uses — a utility module cannot read React context, so the
// boot parks the service here and every plain module asks for it the same way.
const hub = () => {
  const h = getHub();
  if (!h) throw new Error("the hub is not connected yet");
  return h;
};

// SEARCH THAT HAS NOT BEEN TOLD WHICH PROJECT YET.
//
// His correction, 2026-12-21, on the page the `+` opens: *"the new tabs are resolving to one
// project immediately and you're just searching through that project… and [you haven't] choose a
// project yet, or who said you even want to choose a project."*
//
// He is right and the mistake was mine: I keyed the new tab per project and defended it in a
// commit, reasoning that it walks ONE tree so two of them differ. That is an argument about the
// IMPLEMENTATION reaching up and deciding the product. A tab you have just opened knows nothing
// yet — least of all which project you meant — and the dashboard already settled what that means
// here: a surface that spans projects belongs to nobody.
//
// So the project stops being a PRECONDITION and becomes a fact about each answer: every hit says
// which project it is in, and narrowing to one is something you may do, not something you must do
// before you may type.
//
// WHAT THIS IS NOT: a new hub door. `projectRoots()` is the widest list of projects there is (the
// dashboard reads the same one, and it includes the folder-only ones), and `searchFiles` is the
// same verb both existing searches already use. This fans the one over the other.

/** How many projects may be asked at once. Bounded because each is a `git grep`, and twelve of
 *  them unleashed on every keystroke is the shape that took his machine down in December. */
const LANES = 4;

const inLanes = async (items, lanes, run) => {
  const out = [];
  let at = 0;
  const worker = async () => {
    for (let i = at++; i < items.length; i = at++) out[i] = await run(items[i]);
  };
  await Promise.all(Array.from({ length: Math.min(lanes, items.length) }, worker));
  return out;
};

/**
 * `searchEverywhere({query, max, matchCase, regex, wholeWord})`
 *
 * Answers `{ hits, searched, failed, dropped, truncated }`.
 *
 * `failed` IS NOT AN IMPLEMENTATION DETAIL AND MUST REACH THE PAGE. A project whose folder is gone
 * or whose read threw has NOT been searched, and folding it into "no matches there" is the surface
 * telling a lie with a straight face — the exact failure the hub's own search was fixed for in
 * December, where a blown buffer reported NOTHING FOUND for 84 real matches. Absence stated beats
 * a clean-looking zero.
 */
export const projectCodes = async () => {
  try {
    const roots = (await hub().projectRoots()) || {};
    return Object.keys(roots).filter(Boolean).sort();
  } catch {
    return [];
  }
};

export const searchEverywhere = async ({ query, max = 200, names = false, byFile = false, project = "", matchCase, regex, wholeWord } = {}) => {
  const q = String(query || "").trim();
  if (!q) return { hits: [], searched: [], failed: [], dropped: 0, truncated: false, total: 0 };

  let roots = {};
  try {
    roots = (await hub().projectRoots()) || {};
  } catch (e) {
    // The LIST itself failing is different from a project failing, and reads differently: nothing
    // was searched at all, rather than some of it.
    return { hits: [], searched: [], failed: [], dropped: 0, truncated: false, total: 0, error: String((e && e.message) || e) };
  }
  const everyCode = Object.keys(roots).filter(Boolean).sort();
  // NAMING A PROJECT NARROWS THE QUESTION. Without this, "project search" was a LABEL with nothing
  // behind it: the new tab put a project in its band, called the card Project search, and then asked
  // every repo on the machine anyway. Two names for one scope is worse than one name, because the
  // second one is a promise the answer does not keep.
  //
  // A NAMED PROJECT THAT IS NOT REGISTERED IS A REFUSAL, NOT A SILENT WIDENING. Falling back to "all
  // of them" would answer a question nobody asked and look like a working search while doing it.
  const codes = project ? everyCode.filter((c) => c === project) : everyCode;
  if (project && !codes.length) {
    return { hits: [], searched: [], failed: [{ code: project, error: "not a project on this machine" }], dropped: 0, truncated: false, total: 0 };
  }
  if (!codes.length) return { hits: [], searched: [], failed: [], dropped: 0, truncated: false, total: 0 };

  // EACH PROJECT GETS THE WHOLE BUDGET, AND THE TRIM HAPPENS AFTER. Dividing `max` between twelve
  // projects sounds fair and starves the one project the answer is actually in — seventeen hits in
  // the repo you are working in would be cut to the first sixteen so that eleven repos with none
  // could each be offered a slot they do not use.
  const answers = await inLanes(codes, LANES, async (code) => {
    try {
      // `names` is the same verb again, asking the other question — what a file is CALLED rather
      // than what it contains. Both halves of a search-first page therefore span projects by the
      // same route, instead of one of them quietly staying local.
      const res = await hub().searchFiles(code, { query: q, max, names, byFile, matchCase, regex, wholeWord });
      if (res && res.ok === false) return { code, error: res.error || "search did not run" };
      return {
        code,
        truncated: !!res.truncated,
        total: Number(res.total) || 0,
        hits: (res.results || []).map((h) => ({ ...h, projectCode: code })),
      };
    } catch (e) {
      return { code, error: String((e && e.message) || e) };
    }
  });

  const failed = answers.filter((a) => a && a.error).map(({ code, error }) => ({ code, error }));
  const ok = answers.filter((a) => a && !a.error);
  const all = ok.flatMap((a) => a.hits);
  const hits = all.slice(0, max);
  return {
    hits,
    searched: ok.map((a) => a.code),
    failed,
    // WHAT THE CEILING ATE, OUT LOUD. A silent trim reads as "that is all of them", which is the
    // one sentence a search must never say when it is not true.
    dropped: Math.max(0, all.length - hits.length),
    // `total` only means anything for the by-file shape, where the hub counts the LINES behind the
    // files it folded. Summed across projects, it is the same sentence one project wide.
    total: ok.reduce((n, a) => n + (a.total || 0), 0),
    truncated: all.length > hits.length || ok.some((a) => a.truncated),
  };
};

/**
 * `walkEverywhere({ path })` — THE PATHS HALF, when no project has been named.
 *
 * HIS QUESTION, 2026-12-21: *"why doesn't all the searches return paths as well? You got file by
 * name, file by container. When you see path, come up. I only see paths come up sometimes when I was
 * in a project."*
 *
 * AND THE CAUSE WAS REAL. The Paths section is the shared door's DIRECTORY LISTING, and the door is
 * built on one project root (`useOpenByPath(code)`) — so a relative path had nothing to resolve
 * against until a project was chosen, and the section was simply empty. Both search halves already
 * spanned every repo; navigation never did, and the page said nothing about why.
 *
 * So this is `listFiles` fanned over every project the same way `searchEverywhere` fans `searchFiles`
 * — same lane bound, same honesty about what could not be read. A folder that is gone comes back in
 * `failed` rather than being counted as a folder with nothing in it.
 *
 * WHAT A ROW DOES IS DECIDED HERE AND IT IS A DECISION, not something anybody asked for: a FILE row
 * opens in its own project, and a DIRECTORY row RESOLVES THE TAB to that project and walks into it.
 * The alternative was to leave folders unpressable across projects, which would make half the rows
 * dead. Resolving-and-descending is the same move the project-search card makes, so the page has one
 * answer about what naming a project means rather than two.
 */
export const walkEverywhere = async ({ path, max = 24 } = {}) => {
  const raw = String(path || "");
  // AN ADDRESS IS THE DOOR'S JOB, not this one. `/` and `~` are already absolute — the door resolves
  // and lists them without needing a project, which is exactly why they were the only paths that ever
  // worked on a project-less page.
  if (!raw.trim() || raw.startsWith("/") || raw.startsWith("~")) return { rows: [], searched: [], failed: [], truncated: false };

  const cut = raw.lastIndexOf("/");
  const at = cut < 0 ? "." : raw.slice(0, cut) || ".";
  const frag = (cut < 0 ? raw : raw.slice(cut + 1)).toLowerCase();

  let roots = {};
  try {
    roots = (await hub().projectRoots()) || {};
  } catch (e) {
    return { rows: [], searched: [], failed: [], truncated: false, error: String((e && e.message) || e) };
  }
  const codes = Object.keys(roots).filter(Boolean).sort();
  if (!codes.length) return { rows: [], searched: [], failed: [], truncated: false };

  const answers = await inLanes(codes, LANES, async (code) => {
    try {
      const res = await hostFiles(code).listFiles({ dir: at, shallow: true });
      const entries = (res && res.entries) || [];
      return {
        code,
        rows: entries
          .filter((e) => e && e.name && (!frag || String(e.name).toLowerCase().includes(frag)))
          .map((e) => ({
            projectCode: code,
            name: e.name,
            isDir: !!e.dir,
            at,
            path: at === "." ? e.name : `${at}/${e.name}`,
          })),
      };
    } catch (e) {
      // A DIRECTORY THAT IS NOT THERE IS NOT A FAILURE WORTH REPORTING — `src/` existing in one repo
      // and not another is the normal case across twelve projects, and listing eleven refusals for it
      // would bury the one answer. A refusal is only worth naming when the project could not be read
      // AT ALL, which is what an empty `dir` tells us.
      return { code, error: String((e && e.message) || e), soft: at !== "." };
    }
  });

  const failed = answers.filter((a) => a && a.error && !a.soft).map(({ code, error }) => ({ code, error }));
  const ok = answers.filter((a) => a && !a.error);
  const all = ok.flatMap((a) => a.rows);
  // FOLDERS BEFORE FILES, then by name — the same order the door's own listing uses, so a row does
  // not move when a project is named and the listing becomes one repo's.
  all.sort((x, y) => (x.isDir === y.isDir ? 0 : x.isDir ? -1 : 1) || x.name.localeCompare(y.name) || x.projectCode.localeCompare(y.projectCode));
  const rows = all.slice(0, max);
  return { rows, searched: ok.map((a) => a.code), failed, dropped: Math.max(0, all.length - rows.length), truncated: all.length > rows.length };
};

export default searchEverywhere;