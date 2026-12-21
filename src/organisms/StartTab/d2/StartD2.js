import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard, DONE } from "../../Board/boardFormat";
import {
  ORIENT_FILES,
  BOARD_PATH,
  introLede,
  whereLine,
  changedRows,
  waitingDocs,
  boardOpen,
  rootChips,
} from "../c/intro";
import "./styles.scss";

// ═══ D2 · THE SHELF ════════════════════════════════════════════════════════════════════════════
//
// HIS RULING, which is what this page is answering and nothing else:
//
//   *"See, this default [C's] is great. Project shows the project not finished where you are…
//   That's great, but you gotta be able to go back to No Project and have some type of display
//   too, and then click a project, or come in with a project right away."*
//
//   *"you click the plus button and it opens up a file which you didn't [choose a project for]…
//   So it opens up the empty file, meaning that there's another state where there's no project…
//   You can click the project search, or you can click the file navigation."*
//
//   *"on the page that you used to fork between the project search and the file-nav, there's other
//   alternatives as well. There's the dashboard and the how-we-work page."*
//
//   *"I'm not going to call it simple unless they can think of something cool."*
//
// ── WHAT THIS VERSION ARGUES ───────────────────────────────────────────────────────────────────
//
// C treated the project as a PRECONDITION: it drew one project's front page, and with no project
// there was no page. The obvious repair is a second screen — a chooser that you leave in order to
// arrive at the front page — and that is the version this is deliberately not.
//
// THE PROJECTS AND THE PROJECT ARE THE SAME LIST AT TWO DENSITIES. Every project on the machine is
// a row on a shelf, and a row carries the one sentence C's masthead carries: where you are standing
// in it. Choosing a project does not navigate anywhere — the row RISES to the top of the shelf and
// OPENS, and what unfolds inside it is the whole front page. Nothing is replaced, nothing is
// pushed, and the rest of the machine stays visible underneath as the lines it already was. Going
// back to No Project is the same row closing. "Come in with a project right away" is that row
// arriving already open.
//
// So there are not two states on two screens. There is one surface with a FOCUS, and the two states
// his ruling names are its two extremes: nothing open (the machine), one thing open (the project).
// The markup is the same markup in both — one `<li>` per project, carrying its line and the fold
// under it, with `<Front>` mounted inside the fold only while it is open. There is no second render
// path for the second state, which is why the two cannot drift apart into two different answers
// about what a project is.
//
// ── THE FORK, BECAUSE THAT IS THE HALF THAT WAS MISSED ──────────────────────────────────────────
//
// With nothing chosen this page is the product's FRONT DOOR, and he named four ways through it:
// project search, file navigation, the dashboard, how-we-work. Two of those are whole surfaces that
// belong to no project by design (`tabPc` answers "" for `dash` and `how`, and the reason is on
// record — a dashboard keyed per project put the word `manager` on a surface that spans every
// repo), one is the navigator, one is this page's own box.
//
// FOUR BUTTONS IN A GRID IS THE OBVIOUS ANSWER AND IT IS THE WRONG ONE. A launcher grid says the
// four are the same WEIGHT and the same KIND of thing, and they are neither: two leave for a global
// surface, one hands over to a navigator, one is the field six pixels above it. It also makes the
// projects — the thing he actually came for — a second, lesser region underneath the tiles.
//
// So THE WAYS IN ARE LINES ON THE SAME SHELF AS THE PROJECTS. One grammar for the whole page: a
// name, and one sentence saying what is behind it. What distinguishes them is the glyph and what
// the press does — `→` leaves for a surface, `↑` points back at the box, `▸` unfolds in place —
// and one cursor walks all of it, ways then projects, because they are one list of ways to start.
// With a project open the four lines COLLAPSE INTO A RAIL of bare names (one DOM, one density rule,
// no second markup), so the doors never disappear and never take the room back.
//
// Recents ride here too — an address he opened before needs no project at all, which makes it the
// one way in that still works when the hub cannot name a single project.
//
// ── WHAT IT READS, AND HOW OFTEN ───────────────────────────────────────────────────────────────
//
// ONE GIT READ PER PROJECT, EVER. The shelf needs `gitState` for every project to say where he is
// standing in each; the open front page needs the same answer for the branch line and the files in
// flight. So the front page does NOT re-read it — `useFront` takes the shelf's answer as an
// argument. Two reads of one question is how a page starts disagreeing with itself.
//
// IT FILLS IN RATHER THAN WAITING. The rows are drawn from the project list immediately and each
// one's standing lands when its own read answers, three at a time. A page that waits for twelve git
// calls before drawing anything is a page that is blank for a second; one that draws twelve
// "reading…" lines and resolves them is honest at every instant of that second.
//
// IT DOES NOT RE-SORT UNDER HIS CURSOR. Rows are alphabetical and stay alphabetical while they
// fill. The ONE motion on this page is the one he asked for by pressing — the chosen row to the
// top — and it is never the page rearranging itself around an answer that just arrived.
//
// ── NO EMPTY SECTION IS EVER DRAWN ─────────────────────────────────────────────────────────────
//
// C hides a section it has no rows for, which reads as "this project has none" whether that is true
// or not. Here every section of an open project is ALWAYS drawn and always says something: its
// rows, or the sentence saying what did not answer, or the sentence saying the answer really was
// none. `null` (not read) and `[]` (read, empty) are kept apart all the way to the screen, and that
// distinction is the only reason the page can tell the two sentences apart.

// ── THE SHARED MACHINERY, AND WHAT THIS PAGE DOES NOT OWN ───────────────────────────────────────
//
// Every sentence on an open project comes out of `c/intro.js` — the lede, the branch line, the
// status letters, which documents count as unfinished, what a board card's silence means, how the
// root sorts. None of it is re-derived here: this page is a different ANSWER to his question, not a
// second opinion about what a project's facts are. The LAYOUT is all that is mine.
//
// OPENING SPLITS IN TWO, ON PURPOSE, and the split is about what kind of thing is being opened:
//
//   `openAddress`   — an address that is already resolved, with the project it belongs to attached.
//                     Every row inside a project uses this, because the shelf spans the machine and
//                     the page's own `projectCode` is the wrong project for most of the rows on it.
//                     Opening another repo's `src/App.js` against this one quietly opens a
//                     DIFFERENT FILE, or none, with nothing on screen to say the address was read
//                     in the wrong place (StartA was bitten by exactly this).
//   `door.submit`   — a string the user typed, which has to be RESOLVED before it can be opened,
//                     and recorded in recents once it is. The recents strip is the only thing here
//                     made of typed strings, so it is the only thing that rides the door.

/**
 * THE FOUR WAYS IN, and not one of them needs a project chosen first.
 *
 * `to` is what `onNavigate` is asked for — `"files"`, `"dash"`, `"how"` — except `"search"`, which
 * asks for nothing because it is already on this page: it puts the cursor back in the box, and the
 * box's first keystroke is what hands over to the search results. The integration is not this
 * page's to write, which is exactly why the destination is a NAME here rather than a route: a
 * surface that builds `/specs/<pc>?tab=dash` itself is a second answer to a question `buildRoute`
 * already answers, and `dash` and `how` are the two tabs most easily scoped to the wrong project.
 *
 * The sentences are the tab strip's own tooltips, cut to a line — one description of what the
 * dashboard is, not a fifth.
 */
export const WAYS = [
  { to: "search", glyph: "↑", name: "Project search", say: "the box above — every project's file names and their contents" },
  { to: "files", glyph: "→", name: "File navigation", say: "walk the tree a folder at a time, with no project chosen" },
  { to: "dash", glyph: "→", name: "Dashboard", say: "every arc, RFC, gap and report, across every project" },
  { to: "how", glyph: "→", name: "How we work", say: "one handbook — the flow, and every kind's lifecycle" },
];

const LANES = 3; // git calls at once — each one is a process, and twelve unleashed together is the
// shape that has taken his machine down before. Three keeps the shelf filling visibly without the
// fan-out ever being the reason a new tab is slow.

// Lanes that report as they land, rather than settling together: `run` does its own setState, so a
// project's standing reaches the screen the moment it is known instead of waiting for the slowest.
const walkLanes = async (items, lanes, run) => {
  let at = 0;
  const worker = async () => {
    for (let i = at++; i < items.length; i = at++) await run(items[i]);
  };
  await Promise.all(Array.from({ length: Math.min(lanes, items.length) }, worker));
};

/**
 * WHAT ONE SHELF ROW SAYS ABOUT ITSELF — reading, broken, or `whereLine`'s sentence.
 *
 * Pinned out here because it is the page's smallest promise and the easiest to break: a row that
 * has not been read yet and a row whose read FAILED must never both come out as a clean-looking
 * branch line, and the difference is one `if` that a render test cannot see.
 */
export const standingLine = (st) => {
  if (!st || st.reading) return "reading…";
  if (st.error) return st.error;
  return whereLine(st.git);
};

/**
 * THE SHELF'S ORDER: alphabetical, with the open project lifted to the top.
 *
 * The lift is the page's one piece of motion and it is always HIS press that causes it, never an
 * answer arriving. Filtering narrows in place, so the shelf keeps its order while he types a name.
 *
 * A CHOSEN PROJECT THE HUB NEVER LISTED STILL APPEARS. The `+` can be pressed on a tab carrying a
 * project the registry read missed (or that failed outright), and a page that only renders what the
 * list contained would answer that press with an empty shelf — "come in with a project right away"
 * cannot depend on a second read having succeeded.
 */
export const projectOrder = (codes, chosen, filter) => {
  const q = String(filter || "").trim().toLowerCase();
  const rows = (Array.isArray(codes) ? codes : []).filter((c) => c && (!q || c.toLowerCase().includes(q)));
  if (!chosen) return rows;
  const rest = rows.filter((c) => c !== chosen);
  if (rows.length !== rest.length) return [chosen, ...rest];
  return q && !chosen.toLowerCase().includes(q) ? rows : [chosen, ...rows];
};

/**
 * EVERY PROJECT THE HUB KNOWS — and a failure that says so instead of answering "none".
 *
 * `projectRoots` is the widest list there is (the dashboard and `searchEverywhere` both read it)
 * and it carries the folder, which the masthead needs anyway. It is asked through the service
 * rather than through the `projectCodes` helper for one reason: that helper swallows the error and
 * returns `[]`, so a hub that is down and a machine with no projects come back identical, and this
 * page's whole job in that moment is to tell him which of the two happened.
 */
function useProjects() {
  const { SystemViewService } = useContext(ServiceContext);
  const [state, setState] = useState({ reading: true, codes: [], roots: {}, error: "" });

  useEffect(() => {
    let dead = false;
    setState({ reading: true, codes: [], roots: {}, error: "" });
    (async () => {
      const hub = SystemViewService && SystemViewService.SystemView;
      if (!hub || !hub.projectRoots) {
        if (!dead) setState({ reading: false, codes: [], roots: {}, error: "the hub is not connected to this window" });
        return;
      }
      try {
        const roots = (await hub.projectRoots()) || {};
        if (dead) return;
        setState({ reading: false, codes: Object.keys(roots).filter(Boolean).sort(), roots, error: "" });
      } catch (e) {
        if (!dead) setState({ reading: false, codes: [], roots: {}, error: String((e && e.message) || e) });
      }
    })();
    return () => {
      dead = true;
    };
  }, [SystemViewService]);

  return state;
}

/** Where he is standing in each project — `{ [code]: {reading}|{git}|{error} }`, filling in lanes. */
function useStandings(codes) {
  const [standing, setStanding] = useState({});

  useEffect(() => {
    if (!codes.length) {
      setStanding({});
      return undefined;
    }
    let dead = false;
    setStanding(Object.fromEntries(codes.map((c) => [c, { reading: true }])));
    walkLanes(codes, LANES, async (code) => {
      if (dead) return;
      let next;
      try {
        next = { git: await hostFiles(code).gitState() };
      } catch (e) {
        next = { error: String((e && e.message) || e) };
      }
      if (!dead) setStanding((s) => ({ ...s, [code]: next }));
    });
    return () => {
      dead = true;
    };
  }, [codes]);

  return standing;
}

const COLD = { reading: true, lede: "", from: "", docs: null, entries: null, cards: null };

/**
 * THE OPEN PROJECT'S FRONT PAGE — everything except git, which the shelf already read.
 *
 * Independent reads settled together so one refusal cannot blank the others, and `null` is kept as
 * the NOT-READ value against `[]` for read-and-empty. Every sentence downstream of this depends on
 * that pair staying distinct; collapsing them with `|| []` anywhere in here is how a project with
 * an unreachable folder starts reading as a project with nothing in it.
 */
function useFront(projectCode) {
  const { SystemViewService } = useContext(ServiceContext);
  const [front, setFront] = useState(COLD);

  useEffect(() => {
    if (!projectCode) {
      setFront(COLD);
      return undefined;
    }
    let dead = false;
    setFront(COLD);
    (async () => {
      const files = hostFiles(projectCode);
      const agent = SystemViewService && SystemViewService.Agent;

      // In order, stopping at the first that READS. Asking for all four at once is three guaranteed
      // refusals on every project, and the refusal path is the expensive one.
      const orient = async () => {
        for (const path of ORIENT_FILES) {
          try {
            const f = await files.readFile({ path });
            const lede = introLede(f && f.content);
            if (lede) return { lede, from: path };
          } catch {
            /* the next candidate, or none — a project with no readme is not an error */
          }
        }
        return { lede: "", from: "" };
      };

      const [intro, listing, docs, cards] = await Promise.all([
        orient(),
        files.listFiles({ dir: ".", shallow: true }).catch(() => null),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({ projectCode })).catch(() => null)
          : Promise.resolve(null),
        // The board is a FILE, exactly as the board panel reads it. A project with no board is the
        // normal case rather than a failure, and both arrive here as "no cards" — which is why the
        // section below says "no board here" rather than "no cards".
        files
          .readFile({ path: BOARD_PATH })
          .then((f) => parseBoard((f && f.content) || ""))
          .catch(() => null),
      ]);
      if (dead) return;
      setFront({
        reading: false,
        lede: intro.lede,
        from: intro.from,
        docs: Array.isArray(docs) ? docs : null,
        entries: (listing && listing.entries) || null,
        cards,
      });
    })();
    return () => {
      dead = true;
    };
  }, [projectCode, SystemViewService]);

  return front;
}

// ── THE PIECES ─────────────────────────────────────────────────────────────────────────────────

// A section ALWAYS has a head and ALWAYS has a body. There is no branch in this component that
// renders nothing, because "renders nothing" is the lie this page was written against.
const Section = ({ head, count, children }) => (
  <section className="start-d2__sec">
    <div className="start-d2__head">
      <span className="start-d2__headword">{head}</span>
      {count ? <span className="start-d2__count">{count}</span> : null}
    </div>
    {children}
  </section>
);

// THE PAGE SPEAKING, rather than data. Italic and in `--sv-text` — not `--sv-text-muted`, which is
// the app's convention for quiet captions and measures 2.8:1 on the default light canvas. These
// sentences are the load-bearing half of this page's honesty; they are the last thing that should
// be hard to read.
const Said = ({ bad, children }) => <p className={`start-d2__said${bad ? " is-bad" : ""}`}>{children}</p>;

// One row shape for every list inside a project, so a changed file, a document and a recent address
// are pressed the same way and read as members of one list rather than as three widgets.
const Row = ({ onOpen, lead, label, meta, title }) => (
  <li>
    <button type="button" className="start-d2__row" onClick={onOpen} title={title || label}>
      {lead ? <span className="start-d2__lead">{lead}</span> : null}
      <span className="start-d2__label">{label}</span>
      {meta ? <span className="start-d2__meta">{meta}</span> : null}
    </button>
  </li>
);

/** What a shelf row unfolds into: the project's own front page, every section speaking. */
function Front({ projectCode, git, gitError }) {
  const front = useFront(projectCode);
  const changed = useMemo(() => changedRows(git), [git]);
  const waiting = useMemo(() => waitingDocs(front.docs), [front.docs]);
  const chips = useMemo(() => rootChips(front.entries), [front.entries]);
  const open = useCallback((path) => openAddress({ projectCode, path }), [projectCode]);
  const openCards = boardOpen(front.cards, DONE);

  // GIT GAVE NOTHING — distinct from "this folder is not a repository", which is a real answer and
  // is `whereLine`'s to say. Only the first of those is a failure the page has to apologise for.
  const gitDead = !!gitError || !git || git.ok === false;

  // NOTHING COULD BE READ IS ITS OWN SENTENCE, not an absence of sections. A window with no hub
  // draws a project with no readme, no branch, no documents and no root — which looks exactly like
  // an empty project and is not one. The test is that every read came back EMPTY-HANDED (`null`,
  // the not-read value), never that the lists are short.
  const cold =
    !front.reading && !front.lede && front.docs === null && front.entries === null && front.cards === null && gitDead;

  if (cold)
    return (
      <div className="start-d2__cold">
        Nothing could be read for <strong>{projectCode}</strong> — no readme, no branch, no registered document and no folder
        listing came back. That is the hub answering for none of it, not an empty project.
      </div>
    );

  return (
    <div className="start-d2__front">
      {front.lede ? (
        <p className="start-d2__lede">
          {front.lede}{" "}
          <button type="button" className="start-d2__cite" onClick={() => open(front.from)}>
            {front.from}
          </button>
        </p>
      ) : front.reading ? (
        <Said>reading the project&rsquo;s own words…</Said>
      ) : (
        <Said>This project says nothing about itself — there is no README.md or CLAUDE.md to read.</Said>
      )}

      <Section head="In the middle of" count={changed.total > changed.rows.length ? `${changed.rows.length} of ${changed.total}` : ""}>
        {/* A FAILED GIT READ MUST NOT BORROW THE CLEAN-TREE SENTENCE. These two were one branch
            once and the result was "the hub did not answer for this folder — nothing here is
            waiting to be committed", which is a page contradicting itself inside one line. */}
        {gitError ? (
          <Said bad>{gitError}</Said>
        ) : gitDead || !git.repo ? (
          <Said bad={gitDead}>{whereLine(git)}</Said>
        ) : changed.rows.length ? (
          <ul className="start-d2__list">
            {changed.rows.map((f) => (
              <Row key={f.path} onOpen={() => open(f.path)} lead={f.mark} label={f.path} meta={f.change === "untracked" ? "untracked" : ""} />
            ))}
          </ul>
        ) : (
          <Said>{whereLine(git)} — nothing here is waiting to be committed.</Said>
        )}
      </Section>

      <Section head="Not finished" count={waiting.total > waiting.rows.length ? `${waiting.rows.length} of ${waiting.total}` : ""}>
        {/* THE TWO HALVES FAIL SEPARATELY AND SAY SO SEPARATELY. A registry that refused and a
            board that is not there are different facts, and folding either into "nothing open"
            would be the page claiming a project is finished on the strength of a failed read. */}
        {front.docs === null && !front.reading ? <Said bad>the documents registry did not answer for this project</Said> : null}
        {front.cards === null && !front.reading ? <Said>there is no board here to read — {BOARD_PATH}</Said> : null}
        {front.reading ? <Said>reading the registry and the board…</Said> : null}
        {openCards || waiting.rows.length ? (
          <ul className="start-d2__list">
            {openCards ? (
              <Row
                onOpen={() => open(BOARD_PATH)}
                lead={<span className="start-d2__kind start-d2__kind--board">board</span>}
                label={`${openCards} card${openCards === 1 ? "" : "s"} nobody has resolved`}
                title={BOARD_PATH}
              />
            ) : null}
            {waiting.rows.map((d) => (
              <Row
                key={d.id}
                onOpen={() => open(d.path)}
                lead={<span className={`start-d2__kind start-d2__kind--${d.kind}`}>{d.id}</span>}
                label={d.title}
                title={d.path}
                meta={d.note}
              />
            ))}
          </ul>
        ) : front.docs !== null && front.cards !== null ? (
          <Said>Every registered document is finished and every card is resolved — this project is owed nothing.</Said>
        ) : null}
      </Section>

      <Section head="The root">
        {front.reading ? (
          <Said>reading the folder…</Said>
        ) : front.entries === null ? (
          <Said bad>the folder listing did not come back — this project&rsquo;s root could not be read</Said>
        ) : chips.length ? (
          <div className="start-d2__chips">
            {chips.map((e) => (
              <button
                key={e.name}
                type="button"
                className={`start-d2__chip${e.dir ? " is-dir" : ""}`}
                onClick={() => open(e.name)}
                title={e.name}
              >
                {e.dir ? `${e.name}/` : e.name}
              </button>
            ))}
          </div>
        ) : (
          <Said>the folder read, and there is nothing in it</Said>
        )}
      </Section>
    </div>
  );
}

// ── THE PAGE ───────────────────────────────────────────────────────────────────────────────────

const NOOP = () => {};

export default function StartD2({ projectCode = "", door, onSearch = NOOP, onNavigate = NOOP }) {
  const d = door || {};
  const recents = Array.isArray(d.recents) ? d.recents : [];
  const submit = typeof d.submit === "function" ? d.submit : NOOP;
  const doorErr = d.err || "";

  // THE TAB'S PROJECT IS WHERE IT OPENS, NOT WHERE IT STAYS. `+` pressed on a project tab comes in
  // with that row already open ("come in with a project right away"); closing it is how he gets
  // "back to No Project", which is a state this page has rather than a thing it falls out of.
  const [chosen, setChosen] = useState(projectCode || "");
  useEffect(() => setChosen(projectCode || ""), [projectCode]);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [cur, setCur] = useState(0);
  const box = useRef(null);
  const find = useRef(null);

  const { reading: listing, codes, roots, error: listErr } = useProjects();
  // A PROJECT THE LIST NEVER MENTIONED STILL GETS READ. The tab can arrive carrying one the
  // registry read missed, and a row whose standing is never asked for says "reading…" forever —
  // the one sentence on this page that would be false by construction. Identity is preserved for
  // the ordinary case (`chosen` already listed), so toggling rows never re-runs the fan-out.
  const probe = useMemo(() => (chosen && !codes.includes(chosen) ? [...codes, chosen].sort() : codes), [codes, chosen]);
  const standing = useStandings(probe);
  const rows = useMemo(() => projectOrder(codes, chosen, filter), [codes, chosen, filter]);

  useEffect(() => {
    if (box.current) box.current.focus();
  }, []);
  // The cursor belongs to the list that is on screen; it goes home whenever that list changes under
  // it, or Enter opens whatever has drifted into the old index.
  useEffect(() => setCur(0), [filter, codes]);

  // TYPING IS NOT THIS PAGE'S JOB. The search page owns results; this one owns the moment before
  // them, so the first keystroke is handed over whole rather than half-answered here. The value is
  // still held locally so the page renders what he typed when it is mounted on its own.
  const type = (v) => {
    setQuery(v);
    if (v.trim()) onSearch(v);
  };

  const toggle = (code) => setChosen((c) => (c === code ? "" : code));

  // THE SEARCH DOOR IS THE ONE THAT GOES NOWHERE. It is already on this page, so it puts the cursor
  // back in the box rather than asking the shell for a surface — and that is why `onNavigate` is
  // never called with `"search"`. The other three leave, and where they land is the shell's to say.
  const goWay = useCallback(
    (to) => {
      if (to === "search") {
        if (box.current) box.current.focus();
        return;
      }
      onNavigate(to);
    },
    [onNavigate],
  );

  // ONE CURSOR OVER THE WHOLE PAGE — the four ways in, then the projects, in the order they are
  // drawn. They are one list of ways to start and the keyboard treats them as one; a cursor that
  // only reached the projects would make the three global surfaces mouse-only, which on the page
  // that opens with the box focused is the same as hiding them.
  const walk = useMemo(() => [...WAYS.map((w) => ({ way: w })), ...rows.map((code) => ({ code }))], [rows]);

  // ONE FOCUS, EVERY KEY — the same arrangement A and B settled on. Whichever box has focus walks
  // the page, because making him Tab through twelve rows to reach the thirteenth is not faster than
  // the popup this replaced.
  const onNavKey = (e) => {
    const n = walk.length;
    if (e.key === "ArrowDown" && n) {
      e.preventDefault();
      setCur((i) => (i + 1) % n);
      return;
    }
    if (e.key === "ArrowUp" && n) {
      e.preventDefault();
      setCur((i) => (i - 1 + n) % n);
      return;
    }
    if (e.key === "Enter" && n) {
      e.preventDefault();
      const at = walk[Math.min(cur, n - 1)];
      if (at.way) goWay(at.way.to);
      else toggle(at.code);
      return;
    }
    if (e.key === "Escape" && chosen) {
      e.preventDefault();
      setChosen("");
    }
  };

  const shelfCount = listing
    ? "reading the machine…"
    : listErr
      ? ""
      : `${codes.length} project${codes.length === 1 ? "" : "s"} on this machine`;

  return (
    <div className={`start-d2${chosen ? " is-focused" : ""}`}>
      <header className="start-d2__mast">
        {/* THE MASTHEAD IS THE SAME MASTHEAD IN BOTH STATES — it names where you are, and with
            nothing chosen where you are is the machine. "No project" is a PLACE here, not the
            absence of one, which is the whole correction his ruling asked for. */}
        <h1 className="start-d2__title">{chosen || "No project"}</h1>
        {chosen ? (
          <>
            <div className="start-d2__root">{roots[chosen] || "the hub did not say where this project lives"}</div>
            <button type="button" className="start-d2__back" onClick={() => setChosen("")}>
              ← all projects
            </button>
          </>
        ) : (
          <div className="start-d2__root">{shelfCount}</div>
        )}
      </header>

      <input
        ref={box}
        className="start-d2__box"
        value={query}
        placeholder="Search every project — names and contents · ↑↓ walks this page · ⏎ opens"
        aria-label="Search every project, or walk the ways in and the projects with the arrow keys"
        onChange={(e) => type(e.target.value)}
        onKeyDown={onNavKey}
      />
      {doorErr ? <Said bad>{doorErr}</Said> : null}

      {/* THE FOUR WAYS IN — LINES, NOT TILES, and the same line a project is. They stay on screen
          with a project open (collapsed to a rail by the density rule, not by a second render):
          the reason he wants a No Project state at all is that choosing one must not be a one-way
          press, and a door that disappears once you are through it is exactly that. */}
      <div className="start-d2__shelfhead">
        <span className="start-d2__headword">Ways in</span>
        <span className="start-d2__count">none of these needs a project</span>
      </div>
      <ul className="start-d2__shelf start-d2__ways">
        {WAYS.map((w, i) => (
          <li key={w.to} className={`start-d2__slot${i === cur ? " is-cur" : ""}`}>
            <button
              type="button"
              className="start-d2__spine"
              onMouseEnter={() => setCur(i)}
              onClick={() => goWay(w.to)}
            >
              <span className="start-d2__turn" aria-hidden="true">
                {w.glyph}
              </span>
              <span className="start-d2__code">{w.name}</span>
              <span className="start-d2__standing start-d2__waysay">{w.say}</span>
            </button>
          </li>
        ))}
      </ul>

      {/* RECENTS NEED NO PROJECT, which is why they belong to this state and not to the open one.
          They are typed strings, so they are the one thing here that goes through the door's
          resolve-and-open rather than straight at an address. */}
      {!chosen && recents.length ? (
        <Section head="Where you were">
          <ul className="start-d2__list">
            {recents.slice(0, 5).map((r) => (
              <Row key={r} onOpen={() => submit(r)} label={r} />
            ))}
          </ul>
        </Section>
      ) : null}

      <div className="start-d2__shelfhead">
        <span className="start-d2__headword">{chosen ? "The rest of the machine" : "The projects"}</span>
        {codes.length > 6 ? (
          <input
            ref={find}
            className="start-d2__find"
            value={filter}
            placeholder="filter by name"
            aria-label="Filter the projects by name"
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={onNavKey}
          />
        ) : null}
      </div>

      {/* THE LIST FAILING AND THE MACHINE BEING EMPTY ARE TWO DIFFERENT SENTENCES, and a page that
          cannot tell them apart tells him he has no projects on the strength of a dropped call.
          THE SENTENCE DOES NOT REPLACE THE SHELF: a tab that came in carrying a project still has
          that one row to open, and losing it to a failed list would mean a project he was already
          standing in became unreachable because a second read went wrong. */}
      {listErr ? (
        <Said bad>The hub did not answer for the list of projects — {listErr}. Nothing on this page is a claim that you have none.</Said>
      ) : listing ? (
        <Said>reading the project list…</Said>
      ) : !rows.length ? (
        <Said>
          {codes.length
            ? `No project on this machine is called anything like “${filter}”.`
            : "The hub answered, and it knows no projects on this machine. The box above still searches, and file navigation still opens any path."}
        </Said>
      ) : null}

      {rows.length ? (
        <ul className="start-d2__shelf">
          {rows.map((code, i) => {
            const st = standing[code];
            const on = code === chosen;
            // ONE CURSOR, TWO LISTS — the projects sit after the ways in `walk`, so the index a row
            // compares against is its own plus that offset. Comparing against the bare index was
            // the first thing this got wrong: four rows lit up twice.
            const at = WAYS.length + i;
            return (
              <li
                key={code}
                className={`start-d2__slot${on ? " is-open" : ""}${at === cur ? " is-cur" : ""}${
                  st && st.error ? " is-bad" : ""
                }`}
              >
                <button
                  type="button"
                  className="start-d2__spine"
                  aria-expanded={on}
                  onMouseEnter={() => setCur(at)}
                  onClick={() => toggle(code)}
                >
                  <span className="start-d2__turn" aria-hidden="true">
                    {on ? "▾" : "▸"}
                  </span>
                  <span className="start-d2__code">{code}</span>
                  <span className={`start-d2__standing${st && st.error ? " is-bad" : ""}`}>{standingLine(st)}</span>
                </button>
                {/* THE PANEL IS THE SAME ROW, UNFOLDED. It is mounted only while it is open, so a
                    shelf of twelve projects is twelve lines and one front page — never twelve front
                    pages with eleven of them hidden, which is twelve readmes and twelve registry
                    calls for a page showing one. */}
                <div className="start-d2__fold">
                  <div className="start-d2__foldin">
                    {on ? <Front projectCode={code} git={st && st.git} gitError={(st && st.error) || ""} /> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
