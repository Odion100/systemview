// WHAT THE INTRO SAYS — derived here, rendered next door.
//
// Every function in this file turns one hub answer into one line or one list of ROWS, and a row
// always carries the address it opens. That is the discipline the page is built on: a number with
// no address is a dashboard tile, and the thing he actually asked the `+` for was a door.
//
// Pure, and separate from the component, because the sentences are the part worth pinning — a
// render test can tell you a section drew, it cannot tell you the lede stopped at a word boundary
// or that a retired document stayed out of "unfinished".

// THE PROJECT'S OWN WORDS, in the order they are worth having. A README is written for a stranger;
// CLAUDE.md is written for whoever is about to work here, which on this page is exactly the reader.
// First one that READS wins — a project with neither gets the honest empty line instead of an
// invented summary.
export const ORIENT_FILES = ["README.md", "CLAUDE.md", "readme.md", "Readme.md"];

/**
 * The first paragraph of PROSE in a markdown file.
 *
 * Headings, fences, badge images, blockquotes and list bullets are all skipped rather than
 * truncated into: a README whose first 200 characters are a shields.io row would otherwise orient
 * nobody. The cut lands on a word boundary with an ellipsis, because a sentence sliced mid-word
 * reads as a rendering bug rather than as a summary.
 */
export const introLede = (text, cap = 280) => {
  const lines = String(text || "").split("\n");
  const para = [];
  let fenced = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    if (!line) {
      if (para.length) break; // a blank line after prose ends the paragraph
      continue;
    }
    if (/^(#|>|-|\*|\d+\.|\||<)/.test(line)) {
      if (para.length) break; // prose that runs into a list or a table stops there
      continue;
    }
    if (/^!\[/.test(line)) continue; // a badge row
    para.push(line);
  }
  const prose = para.join(" ").replace(/\s+/g, " ").trim();
  if (prose.length <= cap) return prose;
  const cut = prose.slice(0, cap);
  const space = cut.lastIndexOf(" ");
  return `${(space > cap * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\s]+$/, "")}…`;
};

/**
 * WHERE YOU ARE, as a sentence — branch, how far off the upstream, how much is uncommitted.
 *
 * An answer that FAILED says so instead of reading as a clean tree: `git.ok === false` and a hub
 * that never answered are different from "nothing is changed", and the whole point of this line is
 * that he can trust it without opening the version-control panel to check.
 */
export const whereLine = (git) => {
  if (!git) return "the hub did not answer for this folder";
  if (git.ok === false) return git.error || "git did not run here";
  if (!git.repo) return "this folder is not a git repository";
  const bits = [git.branch ? `on ${git.branch}` : "on a detached head"];
  if (git.ahead) bits.push(`${git.ahead} ahead`);
  if (git.behind) bits.push(`${git.behind} behind`);
  const n = (git.changed || []).length;
  bits.push(n ? `${n} file${n === 1 ? "" : "s"} uncommitted` : "nothing uncommitted");
  return bits.join(" · ");
};

// THE STATUS LETTER, so a row says what KIND of change it is without a legend. Staged and unstaged
// are not distinguished here on purpose: this list answers "what am I in the middle of", and a file
// is equally in the middle either way — the panel that cares about the index is the one to open.
const CHANGE = { modified: "M", added: "A", deleted: "D", untracked: "?", renamed: "R" };

/**
 * The files in flight, newest change first is NOT available (git status has no order worth
 * trusting), so they come back in git's own order, deduped by path: a file that is staged AND
 * edited again appears twice in `changed` and is one thing he would open once.
 */
export const changedRows = (git, cap = 8) => {
  if (!git || git.ok === false || !git.repo) return { rows: [], total: 0 };
  const seen = new Map();
  for (const f of git.changed || []) {
    const path = f && f.path;
    if (!path || seen.has(path)) continue;
    // `change` and `status` are the same word under two keys (api/index.js parseStatus keeps both);
    // either is read so a hub of either vintage draws the letter rather than defaulting to "M".
    const change = f.change || f.status || "modified";
    seen.set(path, { path, mark: CHANGE[change] || "M", change });
  }
  const rows = [...seen.values()];
  return { rows: rows.slice(0, cap), total: rows.length };
};

// THE REGISTRY CARRIES NO TITLE, only an id and a path — so the words come off the filename, with
// the id's own prefix stripped because the chip beside it already says the id. Written here rather
// than borrowed from a dashboard because this page must not depend on a sibling surface's internals
// to say what a document is called.
export const docTitle = (path) =>
  String(path || "")
    .split("/")
    .pop()
    .replace(/\.(md|markdown)$/i, "")
    .replace(/^(RFC|ARC|GAP|G)-\d+[-_]?/i, "")
    .replace(/^report\.[^.]+\./i, "")
    .replace(/[-_.]+/g, " ")
    .trim();

/**
 * One short line of why a document is still open, taken from what the shell's parse already
 * recorded — claims walked, or the parse's own complaint, or the fact that he has never opened it.
 * Nothing is computed from the document's text, because reading forty documents to render a new
 * tab would make the `+` slower than the popup it replaced.
 */
export const docNote = (row = {}) => {
  const st = row.state || {};
  const c = st.claims;
  if (c && c.total) return `${c.met || 0}/${c.total} claims`;
  if (st.invalid) return String(st.invalid);
  if (!row.openedAt) return "never opened";
  if (row.stale) return "changed since it was parsed";
  return "";
};

/**
 * WHAT IS STILL OPEN IN THIS PROJECT — the registry's unfinished rows, newest registration first.
 *
 * `state.done` is the shell's own verdict and the only honest filter available without reading the
 * files; a row whose file is gone, or that was retired, is not waiting on anybody and is dropped.
 * Newest first because a document's registration stamp moves when it is re-parsed, which makes the
 * top of this list the work that is actually in play.
 */
export const waitingDocs = (rows, cap = 8) => {
  const open = (Array.isArray(rows) ? rows : []).filter(
    (r) => r && r.id && r.path && !r.missing && !(r.state || {}).retired && !(r.state || {}).done,
  );
  open.sort((a, b) => (b.at || 0) - (a.at || 0));
  return {
    rows: open.slice(0, cap).map((r) => ({
      id: r.id,
      kind: ["arc", "rfc", "gap", "report"].includes(r.kind) ? r.kind : "report",
      path: r.path,
      title: docTitle(r.path) || r.id,
      note: docNote(r),
    })),
    total: open.length,
  };
};

// THE BOARD IS ONE ROW, NOT A SECOND LIST — the facts nobody scheduled belong in "what is open
// here", and a card is not a file, so the honest address for every one of them is the board itself.
// Rather than draw five rows that all open the same markdown, the page draws one that says how many
// are unresolved. `DONE` is the board format's own word for finished; a card with no status at all
// has nobody's account on it and is therefore open.
export const BOARD_PATH = ".systemview/boards/board.md";
export const boardOpen = (cards, done = ["resolved"]) =>
  (Array.isArray(cards) ? cards : []).filter((c) => !(c && c.status && done.includes(c.status.state))).length;

// THE ROOT, SHOWN WHOLE — and the old version of this hid the one thing he came looking for.
//
// His report, 2026-12-22: *"it doesn't show the files. They only show a few files and it shows all
// the folders on the root… I'm looking for my ENV file and I had to search for it… I really expected
// it to be something I found easily on the root. And it was in there."*
//
// MEASURED AGAINST HIS OWN REPOS before changing anything, because three rules were stacked here and
// only the arithmetic says which one did it: folders first, then dotted names demoted behind every
// file, then a cap of 18. In systemview-test, 38 root entries and **all 18 shown were folders —
// zero files**. In autobot `.env` sorted to index 28, in buAPI to 48, in BUApp to 50, each against a
// cap of 18. A dotfile was demoted twice (behind the folders and behind the files) and then cut.
//
// SO THE DEMOTION IS GONE FOR FILES. The old comment justified it as sorting dotted names "behind
// everything a reader is looking for" — which was exactly backwards for the case he hit: a root
// `.env` IS what a reader is looking for, and `.gitignore` and `.eslintrc` beside it are the
// project's configuration rather than its machine state. Dotted FOLDERS still go last within the
// folders, because `.systemview` and `.claude` are places you occasionally visit, not things you
// scan a root for — and leading the whole listing with `.systemview` would be the same mistake with
// the sign flipped.
//
// AND THE CAP STOPS BITING AT A REAL ROOT. His *"I do like that they show all the items on the root
// without it being like a directory of folders"* is only true if they are all there; 120 clears the
// widest root on his machine (53) with room, and `rootChipsCut` says how many are missing in the one
// case it still bites, because a list that just stops reads as a list that is complete.
export const ROOT_CHIP_CAP = 120;

const rootChipOrder = (a, b) => {
  const dotDir = (x) => (x.dir && String(x.name).startsWith(".") ? 1 : 0);
  if (!!a.dir !== !!b.dir) return a.dir ? -1 : 1;
  if (dotDir(a) !== dotDir(b)) return dotDir(a) - dotDir(b);
  return String(a.name).localeCompare(String(b.name));
};

export const rootChips = (entries, cap = ROOT_CHIP_CAP) =>
  (Array.isArray(entries) ? entries : [])
    .filter((e) => e && e.name)
    .slice()
    .sort(rootChipOrder)
    .slice(0, cap);

/** How many the cap left out — 0 when the whole root is on screen, which is the normal case. */
export const rootChipsCut = (entries, cap = ROOT_CHIP_CAP) =>
  Math.max(0, (Array.isArray(entries) ? entries : []).filter((e) => e && e.name).length - cap);
