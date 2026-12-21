import React from "react";
import { searchEverywhere } from "../../utils/searchEverywhere";
import { markTerm } from "../../utils/markTerm";
import { iconFor } from "../../utils/fileIcons";
import { kindOfLine } from "../../atoms/CodeView/codeNav";
import "./searchAnswer.scss";

// THE SEARCH ANSWER — the inner part of the search page, taken out so another page can hold it.
//
// His instruction, 2026-12-21, after I had done the wrong thing twice: *"you take the components,
// you take the inner part of that page, the inner part, and then you put it in that part. You don't
// take the whole page, and then when you start typing, you switch to the page."*
//
// WHAT WAS WRONG BEFORE. The front page had a thin text search of its own and the search page had
// a better one — `0 by name · 5 containing it`, the files containing it, each line marked. I wired
// typing on the front page to SWITCH to the search page, which is a navigation, not an expansion:
// *"why is it a different page? I don't give a fuck about the padding."* The padding was never the
// question. A page framing an answer is not part of the answer, and the answer is what moves.
//
// SO THIS FILE IS THE ANSWER AND NOTHING ELSE: the question asked of the hub, the sentence that
// says what came back, and the two lists. No input box, no page layout, no scroller — a host
// supplies all three, which is why it drops into a page that already has its own gutters.
//
// ONE MARKER, NOT A THIRD ONE. The search page had its own `marked` that lit only the FIRST
// occurrence in a line, while the side panel and the file pane both call `markTerm`, which lights
// every one. That was a third implementation of a thing already unified this morning, and the
// weakest of the three. This calls `markTerm` with the page's own class, so the look is kept and
// the behaviour is the panel's.

/** Names are cheap — a disk walk — so that list can be long and still be read. Content hits are
 *  grouped per FILE by the hub, and six files of three lines is the most that fits beside the name
 *  half without burying it. */
export const NAME_MAX = 60;
export const TEXT_MAX = 40;
export const NAMES_SHOWN = 12;
export const FILES_SHOWN = 6;
export const LINES_PER_FILE = 3;
export const MIN_QUERY = 2;
export const DEBOUNCE = 180;

const lineText = (t) => {
  const s = String(t == null ? "" : t).replace(/^\s+/, "");
  return s.length > 200 ? `${s.slice(0, 200)}…` : s;
};

const marked = (text, q) => markTerm(text, q, "start-a__mark");

// THE FILE TYPE, AT A GLANCE — the half of the side panel's result row this list did not have.
//
// His read, 2026-12-21: *"it has to be based on the search results that we already do in the side
// panel. Look how nice those are… I mean, it IS a version of that. It just doesn't have the file
// types and all the nice styling."*
//
// SAME TABLE, NOT A SECOND ONE. `iconFor` is the glyph table the tree and the tab strip already
// share, and `file-icon-kinds` is the colour half of the same fact — a surface that shows a file
// type includes them and owns neither, which is why markdown cannot come out blue here and purple
// there (it did once, and that is why the table was centralised).
const TypeIcon = ({ path }) => {
  const { glyph, kind } = iconFor(path);
  return (
    <span className={`start-a__icon start-a__icon--${kind}`} aria-hidden="true">
      {kind === "img" ? <img src={glyph} alt="" /> : glyph}
    </span>
  );
};

// NAME HITS COME BACK IN WALK ORDER, which is the order of the disk and no use to a reader. The
// question a name search asks is about the BASENAME — typing `browse` means the file called that,
// not the eleven files under a folder with it in the path.
export const rankNames = (rows, q) => {
  const ql = String(q || "").toLowerCase();
  return (rows || [])
    .map((r) => {
      const p = String(r.path || "");
      const base = p.slice(p.lastIndexOf("/") + 1).toLowerCase();
      const stem = base.replace(/\.[^.]+$/, "");
      let score = 4;
      if (base === ql || stem === ql) score = 0;
      else if (base.startsWith(ql)) score = 1;
      else if (base.includes(ql)) score = 2;
      else if (p.toLowerCase().includes(ql)) score = 3;
      // SPREAD, NOT REBUILD. This returned `{path, score}`, which was complete while every hit
      // came from one project — and silently dropped `projectCode` the moment they did not, so a
      // ranked name row lost where it came from and opened against the wrong repo.
      return { ...r, path: p, score };
    })
    .sort((a, b) => a.score - b.score || a.path.length - b.path.length || a.path.localeCompare(b.path));
};
/**
 * `askEverywhere(query)` — both halves of the question, across every project, each owning its own
 * failure.
 *
 * A FAILED SEARCH IS NOT AN EMPTY ONE. If the grep dies the name list still stands and the caller
 * says the content half broke, rather than reporting "nothing contains that text" — a confident lie
 * about his repos. The cross-project reach keeps that property per PROJECT too: a repo that could
 * not be read comes back in `blocked` instead of being counted as having no matches.
 */
// THE FILE THAT DECLARES IT COMES FIRST — carried here from the file pane's own project search when
// that search was retired into this one.
//
// IT IS THE REASON THE OLD SEARCH WAS WORTH ANYTHING. `git grep` returns lines in walk order, which
// answers "where does this string appear" when the question is almost always "where does this thing
// COME FROM". Ranking the declaration above the importers above the plain users is the difference,
// and deleting a third search must not delete the one capability it had that the others did not.
const rankFiles = (files, q) =>
  (files || [])
    .map((f) => {
      const kinds = (f.lines || []).map((l) => kindOfLine(q, l.text));
      return { ...f, defs: kinds.filter((k) => k === "decl").length, rank: kinds.includes("decl") ? 2 : kinds.includes("import") ? 1 : 0 };
    })
    .sort((a, b) => b.rank - a.rank || b.defs - a.defs || String(a.path).localeCompare(String(b.path)));

/** `projectCode` NARROWS IT. Both halves take the same scope or the counts line would describe two
 *  different questions — "0 by name" across one repo beside "441 containing it" across twelve.
 *
 *  `flags` are the three query MODES the side panel offers and the file pane needs — they go to the
 *  SERVER, where they are what git grep is actually told. A client-side filter over a server-side
 *  match is two rules disagreeing by construction the moment either is a regex. */
export const askEverywhere = async (query, projectCode = "", flags = {}) => {
  const { matchCase, regex, wholeWord } = flags;
  const [names, text] = await Promise.all([
    searchEverywhere({ query, max: NAME_MAX, names: true, project: projectCode, matchCase, regex, wholeWord }).then(
      (r) => r,
      (e) => ({ error: String((e && e.message) || e) }),
    ),
    searchEverywhere({ query, max: TEXT_MAX, byFile: true, project: projectCode, matchCase, regex, wholeWord }).then(
      (r) => r,
      (e) => ({ error: String((e && e.message) || e) }),
    ),
  ]);
  const blocked = [...(names.failed || []), ...(text.failed || [])].map((f) => f.code);
  return {
    q: query,
    names: names.error ? [] : rankNames(names.hits || [], query),
    namesCut: !names.error && !!names.truncated,
    namesErr: names.error || "",
    files: text.error ? [] : rankFiles(text.hits || [], query),
    filesCut: !text.error && !!text.truncated,
    total: (!text.error && text.total) || 0,
    filesErr: text.error || "",
    scoped: projectCode || "",
    blocked: [...new Set(blocked)],
    searched: [...new Set([...(names.searched || []), ...(text.searched || [])])].length,
  };
};

/** The rows the answer contributes, in the order they are drawn. Returned as plain descriptors so a
 *  host can splice them into a flat list it already walks with the keyboard — the answer owns WHAT
 *  the rows are, the page owns how a cursor moves over them. */
export const answerRows = (hits, { openFile, openAt }) => {
  const out = [];
  if (!hits) return out;
  hits.names.slice(0, NAMES_SHOWN).forEach((h) =>
    out.push({
      key: `n:${h.projectCode || ""}:${h.path}`,
      section: "names",
      kind: "name",
      text: h.path,
      hit: h,
      open: () => openFile(h),
    }),
  );
  hits.files.slice(0, FILES_SHOWN).forEach((f) => {
    out.push({ key: `f:${f.projectCode || ""}:${f.path}`, section: "text", kind: "file", file: f, open: () => openAt(f, f.line) });
    (f.lines || []).slice(0, LINES_PER_FILE).forEach((l, i) =>
      out.push({
        key: `f:${f.projectCode || ""}:${f.path}:${l.line}:${i}`,
        section: "text",
        kind: "line",
        file: f,
        line: l,
        open: () => openAt(f, l.line),
      }),
    );
  });
  return out;
};

/** What the ceiling ate and what could not be read — said out loud. A silent trim reads as "that is
 *  all of them", and a project whose folder is gone is not a project with nothing in it. */
export const AnswerStatus = ({ hits, searching = false }) => {
  if (searching) return <span>Searching names and contents…</span>;
  if (!hits) return null;
  return (
    <>
      <span>
        {hits.names.length} by name{hits.namesCut ? " (first 60)" : ""} · {hits.total || hits.files.length} containing it
        {hits.filesCut ? " (first 40 read)" : ""}
      </span>
      {hits.namesErr ? <span className="start-a__bad">names: {hits.namesErr}</span> : null}
      {hits.filesErr ? <span className="start-a__bad">contents: {hits.filesErr}</span> : null}
      {hits.blocked && hits.blocked.length ? (
        <span className="start-a__bad">could not read {hits.blocked.join(", ")}</span>
      ) : null}
    </>
  );
};

/** WHAT THE EMPTY ANSWER WAS EMPTY *OF*. A count, because listing twelve projects in an empty state
 *  is a paragraph nobody reads, and the one thing the reader needs is how wide the question was. */
export const scopeSaid = (hits) => {
  // SCOPED, AND IT SAYS SO BY NAME. "Nothing in any of the 12 projects" under a banner reading one
  // project's name is the answer describing a question that was not asked.
  if (hits && hits.scoped) return `in ${hits.scoped}`;
  const n = Number(hits && hits.searched) || 0;
  if (n === 0) return "in any project that could be read";
  if (n === 1) return "in the one project on this machine";
  return `in any of the ${n} projects on this machine`;
};

/**
 * One labelled section of the answer. The label is load-bearing: it is what makes two answers in one
 * list readable, so it says which question the rows under it came from and how much is on screen.
 *
 * `rows` is `[row, index]` pairs so a host that interleaves its own rows can keep ITS indices — the
 * cursor belongs to the page, not to the answer.
 */
export const AnswerSection = ({ label, note, rows = [], cursor = -1, onHover, query }) => {
  if (!rows.length) return null;
  return (
    <section className="start-a__sec">
      <div className="start-a__head">
        <span>{label}</span>
        {note ? <span className="start-a__note">{note}</span> : null}
      </div>
      <ul className="start-a__list">
        {rows.map(([r, i]) => (
          <li key={r.key}>
            <button
              type="button"
              className={`start-a__row${i === cursor ? " is-on" : ""}${r.kind === "line" ? " is-line" : ""}`}
              onMouseEnter={onHover ? () => onHover(i) : undefined}
              onClick={() => r.open()}
            >
              {r.kind === "entry" ? (
                <span className={r.entry.dir ? "start-a__name is-dir" : "start-a__name"}>
                  {r.entry.dir ? `${r.entry.name}/` : r.entry.name}
                </span>
              ) : null}
              {r.kind === "recent" ? <span className="start-a__name">{r.text}</span> : null}
              {r.kind === "name" ? (
                <>
                  <TypeIcon path={r.text} />
                  <span className="start-a__name">{marked(r.text, query)}</span>
                </>
              ) : null}
              {r.kind === "file" ? (
                <>
                  <TypeIcon path={r.file.path} />
                  <span className="start-a__name">{marked(r.file.path, query)}</span>
                  <span className="start-a__count">
                    {r.file.matches} {r.file.matches === 1 ? "match" : "matches"}
                  </span>
                </>
              ) : null}
              {r.kind === "line" ? (
                <>
                  <span className="start-a__ln">{r.line.line}</span>
                  <code className="start-a__code">{marked(lineText(r.line.text), query)}</code>
                </>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AnswerSection;
