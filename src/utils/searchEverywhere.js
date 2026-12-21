import { getHub } from "./hub";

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

export const searchEverywhere = async ({ query, max = 200, names = false, byFile = false, matchCase, regex, wholeWord } = {}) => {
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
  const codes = Object.keys(roots).filter(Boolean).sort();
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

export default searchEverywhere;
