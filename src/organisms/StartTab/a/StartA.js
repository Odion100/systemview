import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browseSplit, browseJoin } from "../../CenterTabs/browse";
import { searchEverywhere } from "../../../utils/searchEverywhere";
import { openAddress } from "../../../atoms/Markdown/openRef";
import "./styles.scss";

// SEARCH-FIRST — the page IS one search field, and everything else on it is a consequence.
//
// THE ARGUMENT. The popup asked him to already know the answer: it could only complete a path he
// was most of the way through typing. The thing he actually has when he presses `+` is a WORD —
// `lazyTree`, `searchText`, `groupByFile` — and that word is sometimes a file's name and more often
// a line inside one. He does not know which when he starts typing, so being made to choose is the
// cost: a name box makes you type the path you were trying to find, and a grep box makes you grep
// for a filename. One box runs BOTH on every keystroke and shows both answers at once, separated
// and labelled, so the choice is made by looking rather than by picking a mode first.
//
// NAVIGATION IS NOT A SECOND MODE. An empty box is the browse — recents, and the project root you
// can walk a folder at a time — and the moment what you type looks like an ADDRESS (it has a slash,
// or starts at `~`) the same box is the navigator again, with Tab-completion intact. There is no
// toggle anywhere on this page, because every toggle is a question asked before the answer is known.
//
// WHAT IT TRADES AWAY, said plainly: this page is not an intro document. It has three lines of
// preamble and then it is a result list. A dashboard-ish welcome would push the one control that
// matters down the page, and the fastest path from "I know roughly what I'm looking for" to "it is
// open" is a focused field under the cursor and a list that answers while he types.

// WHAT RIDES BACK, and why each cap is where it is. Names are cheap (a disk walk) so the list can
// be long and still be read; content hits are grouped per FILE by the hub, and six files with three
// lines each is the most that fits a screen without the content half burying the name half.
const NAME_MAX = 60; // asked for
const NAMES_SHOWN = 10;
const TEXT_MAX = 40; // asked for — files, not lines
const FILES_SHOWN = 6;
const LINES_PER_FILE = 3;
// A KEYSTROKE IS NOT A SEARCH. Two characters is where a query starts being about something, and
// 180ms is long enough that typing a ten-letter word is one search instead of nine.
const MIN_QUERY = 2;
const DEBOUNCE = 180;

// THE ROOT LISTING IS AN ADDRESS, NOT TEXT HE TYPED. The shared door lists the directory part of
// its `path` and treats an EMPTY path as "recents' moment" (browseSplit answers dir: null), so a
// page that wants the project root under an empty box has to address it — `./` splits to dir `.`,
// fragment none. The box hides that one value, which is the only reason `path` can stay the single
// source of truth: `pick` writes to it when a folder is descended and the box simply follows.
const ROOT = "./";

// The matched run, marked inside the text — on a PATH and on a line of code both, because the thing
// that makes a long result list readable at a glance is seeing WHERE in each row the word landed.
// Plain substring, never a regex: the query is his typing, and `.` or `(` in it must not either
// throw or quietly match something else.
const marked = (text, q) => {
  const s = String(text == null ? "" : text);
  const i = q ? s.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return s;
  return [
    s.slice(0, i),
    <span className="start-a__mark" key="m">
      {s.slice(i, i + q.length)}
    </span>,
    s.slice(i + q.length),
  ];
};

// A code line arrives with its indentation, and in a result row the indentation is a column of
// nothing. The cut is a second guard under the hub's own 400-char one — a minified bundle's single
// "line" is a legitimate hit and it may not take the whole list with it.
const lineText = (t) => {
  const s = String(t == null ? "" : t).replace(/^\s+/, "");
  return s.length > 200 ? `${s.slice(0, 200)}…` : s;
};

// NAME HITS COME BACK IN WALK ORDER, which is the order of the disk and no use to a reader. The
// question a name search asks is about the BASENAME — typing `browse` means the file called that,
// not the thirty files whose path happens to contain the word — so an exact basename wins, then a
// basename that starts with it, then one that contains it, and a path-only match comes last.
// WHAT THE EMPTY ANSWER WAS EMPTY *OF* — the scope, in words, so "nothing" is readable.
//
// The page used to name the surface's own project here, which stopped being true the moment the
// search spanned every repo: it reported "nothing in systemview" having asked twelve. A count is
// the honest form, because the alternative — listing every project — is a paragraph nobody reads
// in an empty state, and the one thing the reader needs is how wide the question was.
//
// ZERO READ IS NOT ONE PROJECT. If the fan-out came back having searched nothing at all, the
// sentence says so rather than inventing a scope; the caller's own failure lines carry the reason.
export const scopeSaid = (hits) => {
  const n = Number(hits && hits.searched) || 0;
  if (n === 0) return "in any project that could be read";
  if (n === 1) return "in the one project on this machine";
  return `in any of the ${n} projects on this machine`;
};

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

export default function StartA({ projectCode, door }) {
  const { path, setPath, err, recents, submit, found, pick, setOpen } = door;
  const input = useRef(null);
  const [hits, setHits] = useState(null); // { q, names, namesCut, namesErr, files, filesCut, total, filesErr }
  const [state, setState] = useState("idle"); // idle | searching | done
  const [cur, setCur] = useState(0);

  // The door's listing effect is gated on `open` (it was written for a popup that is mostly shut),
  // and the root address is what gives an untyped box something to show. Both are said once, on
  // mount, rather than loosening the gate and changing what the popup does.
  useEffect(() => {
    setOpen(true);
    setPath(ROOT);
    return () => setOpen(false);
  }, [setOpen, setPath]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  const typed = path === ROOT ? "" : path;
  const query = typed.trim();
  const type = (v) => setPath(v === "" ? ROOT : v);

  // WHEN THE BOX IS AN ADDRESS rather than a word: empty (the root browse), or carrying a slash or
  // a `~`. Only then does the folder listing earn its section — for a bare term the listing is the
  // project root filtered by that term, which is a strict subset of the name search below it, and
  // the same files twice is how a result list stops being read.
  const { dir, machine } = browseSplit(typed);
  const addressy = typed === "" || typed.includes("/") || typed.startsWith("~");
  // A MACHINE ADDRESS HAS NO PROJECT TO SEARCH. `/usr/lib` is answered by the navigator and by
  // nothing else here; grepping the project for that string answers a question nobody asked.
  // NO PROJECT REQUIRED — his correction, 2026-12-21: *"who said you even want to choose a
  // project."* This used to be gated on `projectCode`, so a tab that had not resolved one yet
  // could not search at all, and one that had searched only that one. The search spans every
  // project the hub knows; the project becomes a fact ON each answer instead of a precondition.
  const searchable = query.length >= MIN_QUERY && !machine && !typed.endsWith("/");

  useEffect(() => {
    if (!searchable) {
      setHits(null);
      setState("idle");
      return undefined;
    }
    let live = true;
    setState("searching");
    const t = setTimeout(async () => {
      // BOTH HALVES AT ONCE, ACROSS EVERY PROJECT, AND EACH ONE OWNS ITS OWN FAILURE. A failed
      // search is not an empty one: if the grep dies the name list still stands and the page says
      // the content half broke, rather than reporting "nothing contains that text" — a confident
      // lie about his repos. The cross-project reach keeps that property per PROJECT too: a repo
      // it could not read comes back in `failed` instead of being counted as having no matches.
      const [names, text] = await Promise.all([
        searchEverywhere({ query, max: NAME_MAX, names: true }).then(
          (r) => r,
          (e) => ({ error: String((e && e.message) || e) }),
        ),
        searchEverywhere({ query, max: TEXT_MAX, byFile: true }).then(
          (r) => r,
          (e) => ({ error: String((e && e.message) || e) }),
        ),
      ]);
      if (!live) return;
      const blocked = [...(names.failed || []), ...(text.failed || [])].map((f) => f.code);
      setHits({
        q: query,
        names: names.error ? [] : rankNames(names.hits, query),
        namesCut: !names.error && !!names.truncated,
        namesErr: names.error || "",
        files: text.error ? [] : text.hits || [],
        filesCut: !text.error && !!text.truncated,
        total: (!text.error && text.total) || 0,
        filesErr: text.error || "",
        // THE PROJECTS THAT COULD NOT BE READ, NAMED. Silence here would turn a repo whose folder
        // is gone into a repo with nothing in it, which is the one thing a search may not say.
        blocked: [...new Set(blocked)],
        // AND WHAT IT DID READ, COUNTED — because the answer's SCOPE is the part a single box
        // cannot show by its shape, and an empty result is only readable beside the question it
        // came back empty for.
        searched: [...new Set([...(names.searched || []), ...(text.searched || [])])].length,
      });
      setState("done");
    }, DEBOUNCE);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, searchable]);

  // Opening a CONTENT hit means landing on the line, and the shared door's `submit` cannot carry
  // one — it resolves a typed address and opens the file at its top. There is nothing to resolve
  // here: the path came back from this project's own index, already project-relative, with the line
  // attached. So it rides `openAddress`, which is the SAME one opener `submit` itself ends in (and
  // the same call CodePane's in-file search already makes) — one answer about opening, with the
  // line the row is showing carried through to where it lands.
  //
  // AND THE PROJECT COMES OFF THE HIT, NEVER OFF THE PAGE. Once the search spans every project,
  // the page's own `projectCode` is the wrong answer for most rows — opening `src/App.js` from
  // another repo against this one would quietly open a DIFFERENT FILE, or none, with no sign that
  // the address had been read in the wrong place. Every hit carries where it came from; that is
  // what this uses, and the page's project is only the fallback for a row that has none.
  const openAt = useCallback(
    (h, line) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path, lines: [line, line] }),
    [projectCode],
  );
  // A NAME hit is an address in ITS OWN project too, so it cannot ride the shared `submit`, which
  // resolves against the surface's project. Same opener, no line.
  const openFile = useCallback(
    (h) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path }),
    [projectCode],
  );

  // ONE FLAT LIST BEHIND THE SECTIONS. The sections are for the eye — they say which question each
  // answer came from — and the keyboard walks straight through them, because a page that makes him
  // Tab between three lists to reach the third answer is not faster than the popup was.
  const rows = useMemo(() => {
    const out = [];
    if (addressy) {
      found.forEach((entry) =>
        out.push({
          key: `e:${entry.name}`,
          section: typed === "" ? "browse" : "folder",
          kind: "entry",
          entry,
          open: () => pick(entry),
        }),
      );
    }
    if (!typed) {
      recents.forEach((r) => out.push({ key: `r:${r}`, section: "recent", kind: "recent", text: r, open: () => submit(r) }));
    }
    if (hits && hits.q === query) {
      hits.names
        .slice(0, NAMES_SHOWN)
        .forEach((h) => out.push({ key: `n:${h.projectCode || ""}:${h.path}`, section: "names", kind: "name", text: h.path, hit: h, open: () => openFile(h) }));
      hits.files.slice(0, FILES_SHOWN).forEach((f) => {
        out.push({ key: `f:${f.projectCode || ""}:${f.path}`, section: "text", kind: "file", file: f, open: () => openAt(f, f.line) });
        (f.lines || [])
          .slice(0, LINES_PER_FILE)
          .forEach((l, i) =>
            out.push({ key: `f:${f.projectCode || ""}:${f.path}:${l.line}:${i}`, section: "text", kind: "line", file: f, line: l, open: () => openAt(f, l.line) }),
          );
      });
    }
    return out;
  }, [addressy, found, typed, recents, hits, query, pick, submit, openAt, openFile]);

  // The highlight belongs to the list that is on screen, so it goes home whenever the list changes
  // under it — otherwise Enter opens whatever has drifted into the old index.
  const sig = rows.map((r) => r.key).join("|");
  useEffect(() => setCur(0), [sig]);

  const n = rows.length;
  const onKey = (e) => {
    if (e.key === "ArrowDown" && n) {
      e.preventDefault();
      setCur((cur + 1) % n);
      return;
    }
    if (e.key === "ArrowUp" && n) {
      e.preventDefault();
      setCur((cur - 1 + n) % n);
      return;
    }
    // TAB COMPLETES WITHOUT OPENING — the popup's own craft, carried over rather than reinvented: a
    // folder descends, a file's name lands in the box. It applies to the navigator's rows only,
    // because a search hit is somewhere else in the tree and completing the box to it would throw
    // away the address he is halfway through typing.
    if (e.key === "Tab") {
      const row = rows[Math.min(cur, n - 1)];
      if (!row || row.kind !== "entry") return;
      e.preventDefault();
      if (row.entry.dir) pick(row.entry);
      else type(browseJoin(dir, row.entry.name));
      return;
    }
    if (e.key === "Escape" && typed) {
      e.preventDefault();
      type("");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const row = rows[Math.min(cur, n - 1)];
      if (row) row.open();
      else submit(typed);
    }
  };

  const section = (id) => rows.map((r, i) => [r, i]).filter(([r]) => r.section === id);
  const q = hits ? hits.q : query;

  const list = (id, label, note) => {
    const got = section(id);
    if (!got.length) return null;
    return (
      <section className="start-a__sec">
        <div className="start-a__head">
          <span>{label}</span>
          {note ? <span className="start-a__note">{note}</span> : null}
        </div>
        <ul className="start-a__list">
          {got.map(([r, i]) => (
            <li key={r.key}>
              <button
                type="button"
                className={`start-a__row${i === cur ? " is-on" : ""}${r.kind === "line" ? " is-line" : ""}`}
                onMouseEnter={() => setCur(i)}
                onClick={() => r.open()}
              >
                {r.kind === "entry" ? (
                  <span className={r.entry.dir ? "start-a__name is-dir" : "start-a__name"}>
                    {r.entry.dir ? `${r.entry.name}/` : r.entry.name}
                  </span>
                ) : null}
                {r.kind === "recent" ? <span className="start-a__name">{r.text}</span> : null}
                {r.kind === "name" ? <span className="start-a__name">{marked(r.text, q)}</span> : null}
                {r.kind === "file" ? (
                  <>
                    <span className="start-a__name">{marked(r.file.path, q)}</span>
                    <span className="start-a__count">
                      {r.file.matches} {r.file.matches === 1 ? "match" : "matches"}
                    </span>
                  </>
                ) : null}
                {r.kind === "line" ? (
                  <>
                    <span className="start-a__ln">{r.line.line}</span>
                    <code className="start-a__code">{marked(lineText(r.line.text), q)}</code>
                  </>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const unread = !!(hits && hits.blocked && hits.blocked.length);
  const nothing = searchable && state === "done" && hits && hits.q === query && !rows.length && !unread;

  return (
    <div className="start-a">
      <div className="start-a__top">
        <input
          ref={input}
          className="start-a__input"
          value={typed}
          // THE PLACEHOLDER IS A PROMISE ABOUT SCOPE. It named the surface's own project while the
          // search behind it spanned every repo the hub knows — his correction landed in the query
          // and not in the sentence over it.
          placeholder="Search every project — names and contents · or type a path (~ works)"
          aria-label="Search file names and file contents, or type a path"
          onChange={(e) => type(e.target.value)}
          onKeyDown={onKey}
        />
        <div className="start-a__hint">
          {/* THE STATUS LINE SAYS WHICH QUESTION IS BEING ANSWERED, because that is the one thing a
              single box cannot show by its shape. It is also where honesty about a capped answer
              lives: "the first 60" and "that is all of them" are different sentences. */}
          {/* WHAT THE SEARCH IS DOING WINS, WITH OR WITHOUT A PROJECT. This branch used to open on
              `!projectCode`, which short-circuited every other reading — so the FLOOR tab, the one
              carrying no project on purpose, showed "no project" forever while the search behind it
              answered across twelve repos. The project-less case is now what an IDLE box says, not
              a verdict on whether this page can answer. */}
          {state === "searching" ? (
            <span>Searching names and contents…</span>
          ) : hits && hits.q === query ? (
            <>
              <span>
                {hits.names.length} by name{hits.namesCut ? " (first 60)" : ""} · {hits.total || hits.files.length} containing it
                {hits.filesCut ? " (first 40 read)" : ""}
              </span>
              {hits.namesErr ? <span className="start-a__bad">names: {hits.namesErr}</span> : null}
              {hits.filesErr ? <span className="start-a__bad">contents: {hits.filesErr}</span> : null}
              {/* A PROJECT WHOSE READ DIED HAS NOT BEEN SEARCHED, and the count above does not
                  cover it. It was computed into state under a comment saying it was named, and
                  then drawn nowhere — which is worse than not computing it, because the next
                  reader greps the name and believes the case is handled. */}
              {hits.blocked && hits.blocked.length ? (
                <span className="start-a__bad">could not read {hits.blocked.join(", ")}</span>
              ) : null}
            </>
          ) : typed ? (
            <span>{machine ? "Navigating this machine" : "Keep typing — two characters starts the search"}</span>
          ) : !projectCode ? (
            <span>No project on this tab — the search still spans every project, and the navigator opens any path on this machine.</span>
          ) : (
            <span>Type to search names and contents at once · a slash or ~ navigates · ↑↓ move · ⏎ open · ⇥ complete</span>
          )}
        </div>
        {err ? <div className="start-a__err">{err}</div> : null}
      </div>

      <div className="start-a__results">
        {list("folder", dir === "." ? "In the project root" : `In ${dir}`)}
        {list("names", "Files by name")}
        {list("text", "Files containing it", hits && hits.q === query && hits.total > FILES_SHOWN ? `${FILES_SHOWN} of ${hits.total}` : "")}
        {list("browse", "Project root")}
        {list("recent", "Opened before")}
        {/* AN EMPTY RESULT IS ONLY READABLE BESIDE THE QUESTION IT ANSWERED. This said "nothing in
            <project>" after asking every project the hub knows — the surface describing what it got
            instead of what it asked. And it must not say "nothing" at all while a repo went unread:
            nine clean answers and three silences is not an answer of none. */}
        {nothing ? (
          <div className="start-a__empty">
            Nothing {scopeSaid(hits)} is called <strong>{query}</strong> or contains it.
          </div>
        ) : null}
      </div>
    </div>
  );
}
