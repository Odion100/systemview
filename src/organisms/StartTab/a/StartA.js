import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browseSplit, browseJoin } from "../../CenterTabs/browse";
import { openAddress } from "../../../atoms/Markdown/openRef";
import {
  askEverywhere,
  answerRows,
  AnswerSection,
  AnswerStatus,
  rankNames,
  scopeSaid,
  FILES_SHOWN,
  MIN_QUERY,
  DEBOUNCE,
} from "../searchAnswer";
import "./styles.scss";

// THE ANSWER THIS PAGE SHOWS NOW LIVES NEXT DOOR — `../searchAnswer`. It was always the better half
// of this page, and it was trapped in it: the front page had a thinner text search of its own and
// the only way to reach this one was to BE on this page. Extracting it is the whole of his ask —
// *"you take the inner part of that page and you put it in that part"* — and this page keeps what a
// page is: the field pinned at the top, the navigator in the same box, and the scroller.
export { rankNames, scopeSaid };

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
// A KEYSTROKE IS NOT A SEARCH. Two characters is where a query starts being about something, and
// 180ms is long enough that typing a ten-letter word is one search instead of nine.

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

// A code line arrives with its indentation, and in a result row the indentation is a column of
// nothing. The cut is a second guard under the hub's own 400-char one — a minified bundle's single
// "line" is a legitimate hit and it may not take the whole list with it.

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
      // THE QUESTION IS ASKED BY THE ANSWER'S OWN MODULE, not here. Both halves across every
      // project, each owning its failure — and the same call the front page now makes, so the two
      // surfaces cannot drift into two answers about what this search means.
      const got = await askEverywhere(query);
      if (!live) return;
      setHits(got);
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
    // THE SEARCH HALF'S ROWS COME FROM THE ANSWER'S MODULE — what they ARE is the answer's
    // business; where the cursor sits as it crosses them is this page's.
    if (hits && hits.q === query) out.push(...answerRows(hits, { openFile, openAt }));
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

  // THE SECTIONS ARE THE ANSWER'S OWN, and this page hands them its cursor. Every row still
  // carries the index it has in THIS page's flat list, which is what keeps one keyboard walking
  // browse rows, recents and search hits as a single list.
  const list = (id, label, note) => (
    <AnswerSection label={label} note={note} rows={section(id)} cursor={cur} onHover={setCur} query={q} />
  );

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
            <AnswerStatus searching />
          ) : hits && hits.q === query ? (
            <AnswerStatus hits={hits} />
          ) : typed ? (
            <span>{machine ? "Navigating this machine" : "Keep typing — two characters starts the search"}</span>
          ) : !projectCode ? (
            // THIS SENTENCE USED TO OPEN "No project on this tab", which announces the absence of
            // one of the things the page offers while saying nothing about what it can do. What a
            // reader needs here is the REACH, which is wider than a project either way.
            <span>Searching every project on this machine — and the same box opens any path on it.</span>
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
