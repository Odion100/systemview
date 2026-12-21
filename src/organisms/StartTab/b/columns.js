import { browseJoin, browseMatch } from "../../CenterTabs/browse";

// THE COLUMN BROWSER'S ARITHMETIC — pure, because every interesting rule here is about a LIST and
// an INDEX, and those are cheap to assert and expensive to eyeball. The component owns the fetching
// and the DOM; this file owns what a column IS and what walking one means.

// How many rows one column holds. `browseMatch` caps at 12 — right for a popup showing a hint
// under a text box, wrong for a column meant to be looked AROUND in: `src/organisms` alone is over
// thirty entries, and a silently clipped listing reads as "that folder is smaller than it is".
export const COLUMN_CAP = 4000;

// A PLACE IS A ROW LIKE ANY OTHER, which is the whole reason the first column exists. The popup had
// two shapes — a text box for addresses, a recents list beneath it — so the keys that walked one
// did nothing to the other. Here the roots and the recents are entries in column zero: one
// selection model, one set of keys, and "go to my home directory" is the same gesture as "go into
// src".
// EVERY PROJECT, NOT JUST THE ONE THE TAB HAPPENED TO OPEN IN. His correction, 2026-12-21: *"the
// new tabs are resolving to one project immediately… who said you even want to choose a project."*
// This column listed a single "project root" row, so walking into any other repo was impossible
// from here — the one thing a column browser is for. The surface's own project still leads, because
// it is the likeliest answer and this is a browser, not a quiz; the rest follow it.
export const placeRows = (projectCode, recents = [], projects = []) => [
  ...(projectCode ? [{ name: String(projectCode), dir: true, place: { dir: ".", machine: false, projectCode } }] : []),
  ...projects
    .filter((code) => code && code !== projectCode)
    .map((code) => ({ name: String(code), dir: true, place: { dir: ".", machine: false, projectCode: code } })),
  ...(!projectCode && !projects.length ? [{ name: "project root", dir: true, place: { dir: ".", machine: false } }] : []),
  { name: "~ home", dir: true, place: { dir: "~", machine: true } },
  { name: "/ machine", dir: true, place: { dir: "/", machine: true } },
  // A recent is a string he once typed and nothing recorded whether it named a folder or a file. So
  // it is a LEAF that re-opens through the shared door, which already resolves either — guessing
  // `dir` here would have hung a descend arrow on half of them and lied about the rest.
  ...recents.map((raw) => ({ name: raw, dir: false, raw })),
];

// A LEVEL is one listed directory. `entries === null` means "not fetched yet", which on screen is a
// different sentence from an empty folder.
// A LEVEL CARRIES WHICH PROJECT IT IS IN. It did not need to while every column came from the
// surface's own project; once Places can walk into any repo, a column that does not know whose
// tree it is would be listed against the wrong one — and `listFiles` would answer about a real
// folder of the same name somewhere else, which is worse than an error.
export const level = (dir, machine, projectCode) => ({
  dir,
  machine: !!machine,
  projectCode: projectCode || "",
  entries: null,
  err: "",
  sel: 0,
});

// The address a row stands for, in the form the door wants: a project path stays relative, a machine
// path stays absolute or `~`-rooted. `browseJoin` is the popup's own join, reused so the two
// surfaces cannot come to disagree about what `.` plus `src` is.
export const joinAt = (lvl, name) => browseJoin(lvl.dir, name);

// What the breadcrumb says for a column. The project root is called by the project's name: "." is a
// correct address that tells him nothing about where he is standing.
export const levelLabel = (lvl, projectCode) => {
  if (lvl.places) return "Places";
  if (!lvl.machine && (lvl.dir === "." || !lvl.dir)) return projectCode || "project";
  if (lvl.dir === "/" || lvl.dir === "~") return lvl.dir;
  return String(lvl.dir).split("/").filter(Boolean).pop() || String(lvl.dir);
};

// WHAT THE FILTER DOES — narrows the column being stood in, never replaces the view. Same ranking
// the popup's input used (directories first, prefix before substring), so filtering a column and
// filtering the old text box order their answers identically.
export const visible = (lvl, filter) => {
  // THE PLACES COLUMN IS NOT RANKED, and that exemption is the point rather than an oversight: its
  // order is an argument — the project he is in, then the machine around it, then what he opened
  // last — and the shared ranking is alphabetical within kind, which put `/ machine` at the top of
  // the one column that must open on his project. Filtering it is still filtering.
  if (lvl.places) {
    const q = String(filter || "").toLowerCase();
    return (lvl.entries || []).filter((e) => !q || String(e.name).toLowerCase().includes(q));
  }
  return browseMatch(lvl.entries || [], filter, COLUMN_CAP);
};

// Arrow movement wraps, matching the popup — at the bottom of a long column the next press means
// "back to the top" far more often than it means "nothing happens".
export const stepSel = (len, sel, delta) => (len ? (sel + delta + len) % len : 0);

// DESCENDING TRUNCATES. Columns right of the one acted in describe a selection just left behind, so
// they are dropped rather than left standing: a stale column claims to show where you are while
// showing where you were.
export const descend = (trail, i, lvl) => [...trail.slice(0, i + 1), lvl];

// Selecting inside a column truncates the same way and for the same reason, keeping the column.
export const focusAt = (trail, i) => trail.slice(0, i + 1);
