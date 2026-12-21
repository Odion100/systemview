import { changedRows, waitingDocs, boardOpen, BOARD_PATH } from "../c/intro";
import { DONE } from "../../Board/boardFormat";

// ═══ D3 · THE BOARD'S ARITHMETIC ═══════════════════════════════════════════════════════════════
//
// WHAT A COLUMN IS, WHAT WALKING ONE MEANS, AND WHAT EVERY ROW PROMISES — pure, because all three
// are about a LIST and an INDEX, and those are cheap to assert and expensive to eyeball. The
// component owns the fetching and the DOM; nothing here renders.
//
// A ROW CARRIES A DESCRIPTOR, NEVER A CLOSURE. `act` says what pressing it MEANS — open this path,
// list this folder, take the search, take the navigator, become this project — and the component is
// the only place that turns a meaning into an effect. That is what lets the sentence under the
// board (`pressSaid`) be written once, from the row itself, instead of being a second description
// of the handler that drifts from it.
//
// EVERY COLUMN CARRIES ITS OWN ABSENCE. `note` is not a fallback the renderer invents when a list
// is short — it is part of the column, written beside the data that could be missing, because a
// column of zero rows with no sentence in it reads as "this project has none" and that is exactly
// the lie this page must not tell.

/** How many of each list a column shows. Deliberately not a scroll: a column he cannot walk to the
 *  bottom of with ↓ is a column whose last row is unreachable, and the head says "8 of 23" rather
 *  than pretending eight is all of them. */
export const RECENTS_SHOWN = 8;
/** Fewer in the project state: that column also carries the readme and the root, and a column he
 *  cannot see the bottom of is one whose last row he has to scroll to find. */
export const PLACES_RECENTS = 5;

// Moving DOWN wraps, matching the popup and every sibling variant — at the bottom of a column the
// next press means "back to the top" far more often than it means "nothing happens".
export const stepRow = (len, sel, delta) => (len ? (sel + delta + len) % len : 0);

/**
 * Moving ACROSS skips a column with nothing in it.
 *
 * An empty column is still DRAWN — its note is the whole point — but landing the cursor on it would
 * strand the walk: nothing is selected, Enter does nothing, and the only way out is to guess which
 * arrow goes back. So the selection hops to the next column that has rows, and the empty one stays
 * on screen saying why it is empty.
 */
export const stepCol = (cols, at, delta) => {
  const n = (cols || []).length;
  if (!n) return 0;
  const dir = delta < 0 ? -1 : 1;
  for (let i = 1; i <= n; i += 1) {
    const j = (((at + dir * i) % n) + n) % n;
    if (cols[j] && cols[j].rows.length) return j;
  }
  return at;
};

/** The row the cursor is on, with the row index clamped rather than trusted: columns differ in
 *  length, so walking right off the end of a long one has to land somewhere real. */
export const rowAt = (cols, col, row) => {
  const c = (cols || [])[col];
  if (!c || !c.rows.length) return null;
  return c.rows[Math.min(Math.max(row, 0), c.rows.length - 1)] || null;
};

/** The first column with anything in it — where the cursor goes home to. */
export const firstFull = (cols) => Math.max((cols || []).findIndex((c) => c && c.rows.length), 0);

/**
 * WHAT ⏎ WILL DO, IN WORDS, FOR THE ROW UNDER THE CURSOR.
 *
 * The brief for this page is that the next action is always obvious, and on a keyboard surface
 * "obvious" cannot mean an icon: the cursor is somewhere in a grid and the consequence of pressing
 * Enter has to be readable without moving the eye to guess. So the footer states it, derived from
 * the same descriptor the handler reads — one source for the promise and the act.
 */
export const pressSaid = (row) => {
  const a = (row && row.act) || {};
  if (a.do === "open") return `⏎ opens ${a.path}`;
  if (a.do === "browse") return `⏎ lists ${a.path}`;
  if (a.do === "search") return "⏎ hands this tab to the search — or just start typing";
  if (a.do === "go") return `⏎ opens ${(DOORS[a.where] || {}).said || a.where}`;
  if (a.do === "project") return a.code ? `⏎ makes ${a.code} this tab's project` : "⏎ lets go of the project, back to the four doors";
  return "nothing is selected — ↑ ↓ walk a column, ← → change column";
};

/**
 * WHY THE FILES-IN-FLIGHT COLUMN IS EMPTY — four different reasons, never one blank list.
 *
 * `changedRows` answers `{rows: [], total: 0}` for a hub that refused, a folder that is not a repo
 * and a tree that is genuinely clean. On a page whose job is orientation those are three different
 * facts, and the only one of them that means "nothing to pick up" is the last.
 */
export const changedNote = (git) => {
  if (!git) return "the hub did not answer for this folder — unanswered, not clean";
  if (git.ok === false) return git.error || "git did not run here";
  if (!git.repo) return "this folder is not a git repository";
  return "nothing uncommitted, as of the moment this tab opened";
};

/** The same courtesy for the registry and the board, which fail independently and must not cover
 *  for each other: a silent registry beside an empty board is not a finished project. */
export const openNote = (docs, cards) => {
  if (docs === null && cards === null) return "neither the registry nor the board answered — this is silence, not a finished project";
  if (docs === null) return "the document registry did not answer; the board had nothing open";
  if (cards === null) return "the board could not be read; every registered document is finished";
  return "every registered document is finished and no card is open";
};

/** And for the project list — a hub that never answered is not a machine with no projects on it. */
export const placesNote = (projects) =>
  projects === null
    ? "the hub did not answer for the project list — there may be projects it cannot see from here"
    : "the hub knows no projects yet";

// ─── THE FOUR DOORS ────────────────────────────────────────────────────────────────────────────
//
// HIS CORRECTION, 2026-12-21: *"on the page that you used to fork between the project search and
// the file-nav, there's other alternatives as well. There's the dashboard and the how-we-work
// page."* So this state is not a two-way chooser bolted onto a search page — it is the product's
// FRONT DOOR, and there are four places a tab that has chosen nothing can go.
//
// ONE TABLE, THREE USES. The label on the row, the line under it, and the sentence the press line
// prints all come off the same entry, because a door whose footer promise and whose label were
// written in two places is a door that eventually promises the wrong thing. `search` is not in here:
// it is the only door that is not a tab — it is THIS tab, becoming the page that owns typing.
//
// DASH AND HOW BELONG TO NO PROJECT, BY DESIGN. `tabPc` answers "" for both and `tabForUrl` keys
// them without one — a dashboard scoped to whatever project was in the URL is a bug this window has
// already had (it wore `manager` on a surface that spans every project). So these two rows are
// offered identically in both states and carry no project with them.
export const DOORS = {
  files: {
    label: "File navigation",
    meta: "walk the tree, a folder at a time",
    said: "the file navigator",
  },
  dash: {
    label: "Dashboard",
    meta: "every project's arcs, RFCs, gaps and reports, at once",
    said: "the Dashboard — every project at once, belonging to none",
  },
  how: {
    label: "How we work",
    meta: "the one handbook — the flow, and where to start",
    said: "How we work — one handbook, not a copy per project",
  },
};

const goRow = (where) => ({
  key: `door:${where}`,
  kind: "door",
  label: DOORS[where].label,
  meta: DOORS[where].meta,
  act: { do: "go", where },
});

// THE DOORS NEVER MOVE. They are column one in both states, in the same order, in the same place:
// the fork is the thing he said was missing, and a door that relocates when a project arrives is a
// door he has to look for. With a project there is a fifth — the way BACK to having none, which is
// the other half of his correction: *"you gotta be able to go back to No Project."*
const doorsFor = (code) => [
  {
    key: "door:search",
    kind: "door",
    label: "Project search",
    meta: "names and contents, across every project",
    act: { do: "search" },
  },
  goRow("files"),
  goRow("dash"),
  goRow("how"),
  ...(code
    // THE WAY BACK IS AN ACTION, SO IT IS NAMED AS ONE. It read "No project", which is the page's
    // old title wearing a row's clothes — and the title was struck for announcing the absence of
    // one of the five things the page offers. Letting go of a project is a thing you DO.
    ? [{ key: "door:none", kind: "door", label: "Let go of the project", meta: "back to the four doors · ⌫", act: { do: "project", code: "" } }]
    : []),
];

const recentRows = (recents, cap) =>
  (recents || []).slice(0, cap).map((r) => ({
    key: `r:${r}`,
    kind: "recent",
    label: r,
    act: { do: "open", path: r },
  }));

/**
 * STATE ONE — NOTHING HAS BEEN CHOSEN. The front door, as a board.
 *
 * His words: *"you click the plus button and it opens up a file which you didn't [choose a project
 * for]… there's another state where there's no project. You can click the project search, or you
 * can click the file navigation"* — and then, the same afternoon, *"there's other alternatives as
 * well. There's the dashboard and the how-we-work page."*
 *
 * Four doors, then every project as a row you can walk into, then where you were. Typing is a fifth
 * way out that needs no row at all.
 */
export const noProjectBoard = ({ projects, recents } = {}) => [
  { id: "doors", head: "Four doors", count: "", rows: doorsFor(""), note: "" },
  {
    id: "projects",
    head: "Or come in with a project",
    count: projects && projects.length ? String(projects.length) : "",
    rows: (projects || []).map((c) => ({
      key: `p:${c}`,
      kind: "project",
      label: c,
      meta: "front page",
      act: { do: "project", code: c },
    })),
    note: placesNote(projects),
  },
  {
    id: "recents",
    head: "Where you were",
    count: "",
    rows: recentRows(recents, RECENTS_SHOWN),
    note: "nothing has been opened from this tab yet",
  },
];

/**
 * STATE TWO — A PROJECT IS CHOSEN. The project's own front page, as the same board.
 *
 * Same first column, so the doors are where they were and one of them is the way back; then the two
 * questions a project answers at a glance — what am I in the middle of, and what is not finished —
 * and last the places this project keeps. The readme's opening and the branch are stated in the
 * band ABOVE the board rather than as rows, because they are sentences; what is a ROW here is the
 * file those sentences came out of.
 */
export const projectBoard = ({ code, page = {}, recents } = {}) => {
  const changed = changedRows(page.git);
  const waiting = waitingDocs(page.docs);
  const cards = boardOpen(page.cards, DONE);
  const places = [
    ...(page.from
      ? [{ key: "readme", kind: "file", lead: "readme", label: page.from, meta: "the words above", act: { do: "open", path: page.from } }]
      : []),
    ...(page.root
      ? [{ key: "root", kind: "file", lead: "folder", label: page.root, meta: "list it", act: { do: "browse", path: `${page.root}/` } }]
      : []),
    ...recentRows(recents, PLACES_RECENTS).map((r, i) => (i === 0 ? { ...r, brk: true } : r)),
  ];

  return [
    { id: "doors", head: "Doors", count: "", rows: doorsFor(code), note: "" },
    {
      id: "flight",
      head: "In the middle of",
      count: changed.total > changed.rows.length ? `${changed.rows.length} of ${changed.total}` : "",
      rows: changed.rows.map((f) => ({
        key: `c:${f.path}`,
        kind: "change",
        lead: f.mark,
        label: f.path,
        meta: f.change === "untracked" ? "untracked" : "",
        act: { do: "open", path: f.path },
      })),
      note: changedNote(page.git),
    },
    {
      id: "open",
      head: "Not finished",
      count: waiting.total > waiting.rows.length ? `${waiting.rows.length} of ${waiting.total}` : "",
      rows: [
        // THE BOARD IS ONE ROW, NOT A FIFTH COLUMN — c/intro's own ruling, kept: a card is not a
        // file, so the honest address for every one of them is the board itself.
        ...(cards > 0
          ? [
              {
                key: "board",
                kind: "board",
                lead: "board",
                label: `${cards} card${cards === 1 ? "" : "s"} nobody has resolved`,
                act: { do: "open", path: BOARD_PATH },
              },
            ]
          : []),
        ...waiting.rows.map((d) => ({
          key: `d:${d.id}`,
          kind: d.kind,
          lead: d.id,
          label: d.title,
          meta: d.note,
          act: { do: "open", path: d.path },
        })),
      ],
      note: openNote(page.docs === undefined ? null : page.docs, page.cards === undefined ? null : page.cards),
    },
    {
      id: "places",
      head: "Places",
      count: "",
      rows: places,
      note:
        page.entries === null
          ? "the hub did not answer for this project's folder, so there is no readme and no root to offer"
          : "no readme, no root, and nothing opened from this tab yet",
    },
  ];
};

/** The board, for whichever state this tab is in. One call, so the component never branches on the
 *  state twice and cannot grow two answers to "what is on the page". */
export const boardFor = ({ code, page, projects, recents }) =>
  code ? projectBoard({ code, page, recents }) : noProjectBoard({ projects, recents });

/** A cheap identity for the board as DRAWN, so the cursor can go home when the page under it
 *  changes shape — otherwise ⏎ opens whatever has drifted into the old index. */
export const boardSig = (cols) => (cols || []).map((c) => `${c.id}:${c.rows.length}`).join("|");

export default boardFor;
