import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard, DONE } from "../../Board/boardFormat";
import { BOARD_PATH, ORIENT_FILES, boardOpen, changedRows, introLede, rootChips, waitingDocs, whereLine } from "../c/intro";
import "./styles.scss";

// ═══ D1 · THE FRONT PAGE, AT TWO ZOOM LEVELS ═══════════════════════════════════════════════════
//
// HIS RULING. C's project page is the one he kept — *"this default is great. Project shows the
// project not finished where you are"* — and the thing it has no answer for is the state the `+`
// actually opens in: *"you click the plus button and it opens up a file which you didn't [choose a
// project for]… there's another state where there's no project. You can click the project search,
// or you can click the file navigation."* And: *"you gotta be able to go back to No Project and
// have some type of display too, and then click a project, or come in with a project right away."*
//
// WHAT THIS PAGE IS, in one idea: **the two states are the same page at two zoom levels.** Zoomed
// out, every project on the machine is a row saying what is unfinished IN it. Zoomed in, one
// project's unfinished work is the rows. Picking a project is zooming in; `‹ every project` is
// zooming back out. One vocabulary, one row shape, one step between them — so "no project" is not
// an empty screen with a picker on it, it is the SAME ANSWER one level wider.
//
// WHY THAT IS THE RIGHT NO-PROJECT DISPLAY, and not a grid of project tiles: a project is chosen by
// what is waiting in it, never by its name. A list of twelve names makes him remember which repo he
// left a branch dirty in; a list of twelve names each carrying *on main · 3 files uncommitted · 4
// unfinished* makes the page answer that for him. It is also one hub call to build — the registry
// answers for every project at once (`documentsRegistry({})` carries `project` on every row), so
// the wide view costs one read plus one cheap `gitState` per repo, in lanes.
//
// THE FOUR DESTINATIONS, AND WHY THERE IS NO GRID OF THEM. His correction: *"on the page that you
// used to fork between the project search and the file-nav, there's other alternatives as well.
// There's the dashboard and the how-we-work page."* Four doors of four different weights, and four
// equal tiles would be a launcher — the one shape that says "pick one" to a man who opened a tab
// precisely because he had not picked yet. So they are sorted by what they ARE, into three
// registers that descend in scope, and every one of them is the SAME ROW the rest of the page uses:
//
//   1 · SEARCH IS NOT A DOOR, IT IS THE BOX. This page is the search page's own front, so the
//       search "door" is the field already under the cursor. Pressing a button to reach a text box
//       you are already looking at is a step that exists only in a launcher.
//   2 · THE NAVIGATOR IS THE BOX'S SIBLING — the other answer to the same question, for when he
//       would rather look than type. So it is said in one line under the box, where the choice
//       actually arises, rather than as a panel competing with it.
//   3 · THE DASHBOARD AND HOW-WE-WORK ARE PROJECT-LESS, EXACTLY AS THIS TAB IS (tabRoutes' `tabPc`
//       returns "" for `dash`, `how` and `start`, and the bug that forced that rule was a dashboard
//       wearing whatever project was in the URL). That shared fact is the argument for where they
//       go: they are this tab's NEIGHBOURS — the other surfaces that belong to nobody — so they sit
//       in their own register above the project list, under a head that says so.
//   4 · AND THE PROJECTS THEMSELVES are the register below, widest to narrowest: the machine's
//       text, the machine's two whole-system surfaces, the machine's projects.
//
// WHAT IT IS NOT. Not a dashboard: every row and every chip on this page is an ADDRESS that opens
// when pressed, or a project you stand in. Not a second search: typing in the box hands straight to
// the page that owns results (`onSearch`). It reads ONCE when the tab opens and never polls; what
// it says is true as of the moment he opened it, which is the moment it is about.
//
// COLOUR, MEASURED RATHER THAN ASSUMED (G-81 is open on white-on-`--sv-blue`). Every word on this
// page is `--sv-text`, which measures 6.60–15.82:1 against the four canvases this has to survive
// (default and nebula, light and dark) on bg, surface, hover and inset alike. `--sv-text-muted`
// was measured at 2.82:1 on the default light canvas and is therefore used NOWHERE here — the
// quiet tiers are made with size, letter-spacing and rules, not with grey. Nothing on this page is
// text on a filled accent.

/** Every failure gets words. A thrown thing with no message still has to read as a sentence. */
const say = (e) => String((e && e.message) || e) || "it did not say why";

/** How many projects may be asked for their standing at once — each one is a `git status`. */
const LANES = 3;

// A PAGE THAT RENDERS STANDALONE NEEDS A DOOR THAT REFUSES QUIETLY, not one that throws. Module
// level so the identity is stable: a fresh object per render would re-run every effect keyed to it.
const NO_DOOR = { err: "", recents: [], submit: () => {}, setPath: () => {} };

/**
 * WHAT THE MACHINE KNOWS — the two reads that are about every project rather than about one.
 *
 * `projectRoots()` is the widest project list there is (the dashboard and `searchEverywhere` read
 * the same one, folder-only projects included). `documentsRegistry({})` with no project is the
 * registry's own documented shape for "all of them", and each row names its `project` — so ONE
 * call answers "what is unfinished" for the wide view AND for whichever project he zooms into.
 *
 * NOT READ YET AND READ-AND-EMPTY ARE DIFFERENT VALUES (`null` against `[]`), which is the only
 * reason the sentences below can tell a quiet machine from a hub that answered for none of it.
 */
function useMachine() {
  const { SystemViewService } = useContext(ServiceContext);
  const [state, setState] = useState({ reading: true, codes: null, roots: {}, codesErr: "", rows: null, rowsErr: "" });

  useEffect(() => {
    let dead = false;
    setState({ reading: true, codes: null, roots: {}, codesErr: "", rows: null, rowsErr: "" });
    (async () => {
      const hub = SystemViewService && SystemViewService.SystemView;
      const agent = SystemViewService && SystemViewService.Agent;
      const [list, docs] = await Promise.all([
        hub && hub.projectRoots
          ? Promise.resolve(hub.projectRoots()).then(
              (r) => ({ roots: r || {} }),
              (e) => ({ error: say(e) }),
            )
          : Promise.resolve({ error: "this window has no hub to ask for the project list" }),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({})).then(
              (r) => ({ rows: Array.isArray(r) ? r : [] }),
              (e) => ({ error: say(e) }),
            )
          : Promise.resolve({ error: "this window has no hub to ask for the document registry" }),
      ]);
      if (dead) return;
      setState({
        reading: false,
        codes: list.error ? null : Object.keys(list.roots).filter(Boolean).sort(),
        roots: list.roots || {},
        codesErr: list.error || "",
        rows: docs.error ? null : docs.rows,
        rowsErr: docs.error || "",
      });
    })();
    return () => {
      dead = true;
    };
  }, [SystemViewService]);

  return state;
}

/**
 * ONE PROJECT'S FRONT PAGE, in one pass — its own first paragraph, where he is standing, the root
 * as something to walk, and the board.
 *
 * Independent reads settled together, so one refusal cannot blank the others, and each one keeps
 * its own failure: a listing that threw is not an empty folder and a board that is absent is not a
 * board with no cards. The documents come from the machine read above, filtered — reading the
 * registry twice for two views of one answer is how two counts start disagreeing.
 */
const COLD = { reading: true, lede: "", from: "", git: null, entries: null, entriesErr: "", cards: null, boardErr: "" };

function useProjectPage(code) {
  const [page, setPage] = useState(COLD);

  useEffect(() => {
    setPage(COLD);
    if (!code) return undefined;
    let dead = false;
    (async () => {
      const files = hostFiles(code);

      // TRIED IN ORDER, STOPPING AT THE FIRST THAT READS. Asking for all four at once is three
      // guaranteed refusals on every project, and the refusal path is the expensive one.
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

      const [intro, git, listing, board] = await Promise.all([
        orient(),
        files.gitState().catch((e) => ({ ok: false, error: say(e) })),
        files.listFiles({ dir: ".", shallow: true }).then(
          (r) => ({ entries: (r && r.entries) || [] }),
          (e) => ({ error: say(e) }),
        ),
        // THE BOARD IS A FILE, not a hub verb — the panel reads it exactly this way, and a project
        // with no board is the ordinary case rather than a failure. Either way nothing here counts
        // cards, and the page says which of the two it was.
        files.readFile({ path: BOARD_PATH }).then(
          (f) => ({ cards: parseBoard((f && f.content) || "") }),
          (e) => ({ error: say(e) }),
        ),
      ]);
      if (dead) return;
      setPage({
        reading: false,
        lede: intro.lede,
        from: intro.from,
        git,
        // `[]` IS AN ANSWER — an empty project root is a real listing, and folding it into `null`
        // would make an empty folder read as a folder nobody could list.
        entries: listing.error ? null : listing.entries,
        entriesErr: listing.error || "",
        cards: board.cards || null,
        boardErr: board.error || "",
      });
    })();
    return () => {
      dead = true;
    };
  }, [code]);

  return page;
}

/**
 * WHERE HE IS STANDING IN EVERY PROJECT — only asked while zoomed OUT, because that is the view it
 * is the content of. Bounded lanes: twelve `git status` calls unleashed at once is the shape that
 * has taken his machine down before, and each answer lands on its own so rows fill in rather than
 * the page waiting on the slowest repo.
 */
function useStandings(codes, wanted) {
  const [by, setBy] = useState({});

  useEffect(() => {
    if (!wanted || !codes || !codes.length) return undefined;
    let dead = false;
    let at = 0;
    const worker = async () => {
      for (let i = at++; i < codes.length; i = at++) {
        const code = codes[i];
        let got;
        try {
          got = await hostFiles(code).gitState();
        } catch (e) {
          got = { ok: false, error: say(e) };
        }
        if (dead) return;
        setBy((prev) => ({ ...prev, [code]: got || { ok: false, error: "the hub answered with nothing" } }));
      }
    };
    Array.from({ length: Math.min(LANES, codes.length) }, worker).forEach((p) => p.catch(() => null));
    return () => {
      dead = true;
    };
  }, [codes, wanted]);

  return by;
}

// ── THE PARTS ──────────────────────────────────────────────────────────────────────────────────

/** A section's head — small and spaced rather than grey, so it reads quiet without losing contrast. */
const Head = ({ children, count }) => (
  <h2 className="start-d1__head">
    <span>{children}</span>
    {count ? <span className="start-d1__count">{count}</span> : null}
  </h2>
);

/**
 * ONE ROW SHAPE FOR EVERYTHING — a project, a document, a changed file and the board all press the
 * same way and sit in the same three columns. That is what makes the two zoom levels read as one
 * page instead of two screens that happen to be in the same folder.
 */
const Row = ({ onOpen, lead, label, meta, title, tone }) => (
  <li>
    <button
      type="button"
      className={`start-d1__row${tone ? ` is-${tone}` : ""}`}
      onClick={onOpen}
      title={title || label}
    >
      <span className="start-d1__lead">{lead}</span>
      <span className="start-d1__label">{label}</span>
      {meta ? <span className="start-d1__meta">{meta}</span> : null}
    </button>
  </li>
);

/**
 * THE TWO SURFACES THAT BELONG TO NOBODY — the dashboard (every arc, RFC, gap and report across
 * every project) and the one handbook. They are rows, not tiles, and they are here rather than in a
 * launcher strip because they share the one property this tab has: no project. `tabPc` is the
 * authority on that, and the bug it was written for was a dashboard wearing the project that
 * happened to be in the URL — so the page says "project-less" out loud rather than implying it.
 */
const PROJECTLESS = [
  ["dash", "Dashboard", "every arc, RFC, gap and report — across every project at once"],
  ["how", "How we work", "the one handbook: the conventions this system actually runs on"],
];

const Away = ({ onNavigate, head }) => (
  <section className="start-d1__sec">
    <Head>{head}</Head>
    <ul className="start-d1__list">
      {PROJECTLESS.map(([where, name, says]) => (
        <Row key={where} onOpen={() => onNavigate(where)} lead="›" label={name} meta={says} tone="said" title={`open the ${name} tab`} />
      ))}
    </ul>
  </section>
);

/**
 * `{ projectCode, door, onSearch, onNavigate }` — every one of them optional, so the page renders
 * standalone and the integration is somebody else's.
 *
 * - `projectCode` SEEDS where he is standing; empty is the no-project state the `+` opens in.
 * - `door` is the shared `useOpenByPath` — used for `submit`, `recents` and `err` only. This page
 *   never drives the door's typed path, because it never owns typing.
 * - `onSearch(query)` hands to the page that owns results. Called on every keystroke and on ⏎.
 * - `onNavigate(where)` asks for another surface: `"files"` the navigator, `"dash"` the dashboard,
 *   `"how"` the handbook — the three tab kinds beside this one. `"files"` may carry an address as a
 *   second argument when the press came off a named folder; a host that ignores it still lands on
 *   the navigator, which is the part that was asked for.
 */
export default function StartD1({ projectCode = "", door = NO_DOOR, onSearch = () => {}, onNavigate = () => {} }) {
  // WHERE HE IS STANDING, which the prop only SEEDS. *"come in with a project right away"* is the
  // prop; *"go back to No Project"* is this state going empty. The page owns the zoom level because
  // the zoom level is the page's whole argument — nothing outside it has to know about either state.
  const [here, setHere] = useState(projectCode || "");
  const [q, setQ] = useState("");
  const input = useRef(null);

  const machine = useMachine();
  const page = useProjectPage(here);
  const standings = useStandings(machine.codes, !here);

  // A tab the shell re-points at a project follows it, rather than arguing with the masthead.
  useEffect(() => setHere(projectCode || ""), [projectCode]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  // HOW MUCH IS UNFINISHED IN EACH PROJECT, off the one registry read. `null` while the registry has
  // not answered, so the rows can decline to say rather than all say nothing.
  const openBy = useMemo(() => {
    if (!machine.rows) return null;
    const grouped = {};
    for (const r of machine.rows) {
      const p = r && r.project;
      if (!p) continue;
      (grouped[p] = grouped[p] || []).push(r);
    }
    const out = {};
    for (const code of Object.keys(grouped)) out[code] = waitingDocs(grouped[code], 0).total;
    return out;
  }, [machine.rows]);

  const mine = useMemo(
    () => (machine.rows && here ? machine.rows.filter((r) => r && r.project === here) : null),
    [machine.rows, here],
  );
  const waiting = useMemo(() => waitingDocs(mine || []), [mine]);
  const changed = useMemo(() => changedRows(page.git), [page.git]);
  const chips = useMemo(() => rootChips(page.entries), [page.entries]);
  const cards = boardOpen(page.cards, DONE);
  const root = (page.git && page.git.root) || machine.roots[here] || "";

  // AN ADDRESS OPENS IN THE PROJECT IT BELONGS TO, NEVER IN THE TAB'S. Once a project can be picked
  // on this page, the shell's own `projectCode` is the wrong answer for every row under a different
  // one — the shared door resolves against the TAB, so `src/App.js` picked out of another repo would
  // quietly open this repo's file of that name, or none, with nothing to say the address had been
  // read in the wrong place. Same opener the door itself ends in, with the project said out loud.
  const openIn = useCallback(
    (path) => (here && here !== projectCode ? openAddress({ projectCode: here, path }) : door.submit(path)),
    [here, projectCode, door],
  );

  // TYPING IS A HANDOVER, NOT A FEATURE OF THIS PAGE. The results page owns results; all this box
  // does is notice that he started and get out of the way.
  const ask = (v) => {
    setQ(v);
    if (String(v).trim()) onSearch(v);
  };

  const box = (
    <div className="start-d1__ask">
      <input
        ref={input}
        className="start-d1__input"
        value={q}
        placeholder={here ? `Search every project, or open a path — ${here} is only where you are standing` : "Search every project, or open any path on this machine"}
        aria-label="Search every project, or open a path"
        onChange={(e) => ask(e.target.value)}
        // ⏎ ON AN EMPTY BOX IS THE SEARCH DOOR. It is the one destination of the four with no row
        // of its own — because this page IS its front — and without this there would be no way to
        // reach the results page without typing something you did not want to search for.
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSearch(q);
          }
        }}
      />
      {/* THE NAVIGATOR, WHERE THE CHOICE ACTUALLY ARISES — one line under the box, because "type
          it" and "go and look" are two answers to the same question and a panel of its own would
          make them look like two unrelated features. */}
      <p className="start-d1__under">
        Names and contents, across every project. A slash or a <code>~</code> turns the same box into the navigator, so you
        can look instead of type without leaving the page — a folder at a time, with no address to remember.
      </p>
      {door.err ? <div className="start-d1__bad">{door.err}</div> : null}
    </div>
  );

  // WHERE HE WAS, in both states — the one list that belongs to the machine rather than to a repo,
  // and the only thing on the page that is true before any hub answers.
  const beenThere =
    door.recents && door.recents.length ? (
      <section className="start-d1__sec">
        <Head>Where you were</Head>
        <div className="start-d1__chips">
          {door.recents.slice(0, 6).map((r) => (
            <button key={r} type="button" className="start-d1__chip" onClick={() => door.submit(r)}>
              {r}
            </button>
          ))}
        </div>
      </section>
    ) : null;

  // ── ZOOMED OUT · NO PROJECT ──────────────────────────────────────────────────────────────────
  if (!here) {
    return (
      <div className="start-d1">
        <header className="start-d1__mast">
          <div className="start-d1__eyebrow">Every project on this machine</div>
          {/* THE PAGE'S OWN NAME. It read "No project", which announces the absence of exactly
              one of the five things it offers — his argument: *"Does it say no search too? Does it
              say no dashboard? Does it say no how we work?"* Nothing is missing here; nothing has
              been chosen, which is what a tab opened a second ago is, and it needs no announcing. */}
          <h1 className="start-d1__title">New tab</h1>
          <p className="start-d1__stand">
            Nothing has been chosen, and nothing has to be. Two of this window's surfaces belong to no project either —
            they are below. Or stand in one of these projects: each says what it left unfinished.
          </p>
        </header>

        {box}
        <Away onNavigate={onNavigate} head="Project-less, like this tab" />

        <section className="start-d1__sec">
          <Head count={machine.codes && machine.codes.length ? `${machine.codes.length}` : ""}>Every project on this machine</Head>

          {machine.reading ? <p className="start-d1__note">reading the project list…</p> : null}
          {machine.codesErr ? (
            <p className="start-d1__bad">
              The project list did not come back — {machine.codesErr}. That is the hub not answering, not a machine with
              no projects on it.
            </p>
          ) : null}
          {machine.codes && !machine.codes.length ? (
            <p className="start-d1__note">
              The hub answered and knows no projects yet. The box above still opens any path on this machine.
            </p>
          ) : null}
          {/* A COUNT NOBODY MEASURED MUST NOT READ AS A MEASURED ZERO, so when the registry refuses
              the rows below say nothing about unfinished work rather than saying none. */}
          {machine.rowsErr ? (
            <p className="start-d1__bad">
              The document registry did not answer — {machine.rowsErr}. No row below says how much is unfinished, and
              none of them is claiming nothing is.
            </p>
          ) : null}

          <ul className="start-d1__list">
            {(machine.codes || []).map((code) => {
              const git = standings[code];
              const open = openBy ? openBy[code] || 0 : null;
              return (
                <li key={code}>
                  <button
                    type="button"
                    className="start-d1__row is-project"
                    onClick={() => setHere(code)}
                    title={machine.roots[code] || code}
                  >
                    <span className="start-d1__lead">›</span>
                    <span className="start-d1__label">{code}</span>
                    <span className="start-d1__facts">
                      <span className="start-d1__fact">{git === undefined ? "reading…" : whereLine(git)}</span>
                      {open === null ? null : (
                        <span className="start-d1__fact">{open ? `${open} unfinished` : "nothing unfinished"}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {beenThere}
      </div>
    );
  }

  // ── ZOOMED IN · ONE PROJECT ──────────────────────────────────────────────────────────────────

  // NOTHING COULD BE READ is its own sentence, never an absence of sections. A window with no hub
  // draws a project with no readme, no branch, no documents, no board and no root — which looks
  // exactly like an empty project and is not one. The test is that every read came back
  // EMPTY-HANDED (`null`, the not-read value), never that the lists are short.
  const cold =
    !page.reading &&
    !page.lede &&
    (!page.git || page.git.ok === false) &&
    mine === null &&
    page.entries === null &&
    page.cards === null;

  const gitBad = !page.reading && (!page.git || page.git.ok === false);
  const total = (gitBad ? 0 : changed.total) + (mine === null ? 0 : waiting.total) + cards;
  const quiet = !page.reading && !gitBad && mine !== null && page.cards !== null && total === 0;

  return (
    <div className="start-d1">
      <header className="start-d1__mast">
        {/* ZOOMING BACK OUT — his *"you gotta be able to go back to No Project"*, as the first thing
            on the page rather than a control hidden behind the project's name. */}
        <button type="button" className="start-d1__back" onClick={() => setHere("")}>
          ‹ every project
        </button>
        <h1 className="start-d1__title">{here}</h1>
        {root ? (
          <button
            type="button"
            className="start-d1__root"
            // A FOLDER IS WALKED HERE, NOT SOMEWHERE ELSE. This used to ask the shell for the
            // separate file-navigation page, and it passed a path that page never received — so
            // pressing a folder threw you onto another surface AND lost the address. His ruling:
            // *"I didn't say that that one routed to that one."* This page has its own search and
            // navigation; the box is where a folder goes.
            onClick={() => door.setPath(`${root}/`)}
            title="walk this folder here"
          >
            {root}
          </button>
        ) : null}
        <p className="start-d1__stand">{page.reading ? "reading…" : whereLine(page.git)}</p>

        {page.lede ? (
          <p className="start-d1__lede">
            {page.lede}{" "}
            <button type="button" className="start-d1__cite" onClick={() => openIn(page.from)}>
              {page.from}
            </button>
          </p>
        ) : page.reading ? null : (
          <p className="start-d1__lede is-none">This project says nothing about itself — there is no README.md or CLAUDE.md to read.</p>
        )}
      </header>

      {box}

      {cold ? (
        <p className="start-d1__bad">
          Nothing could be read for <strong>{here}</strong> — no readme, no branch, no registered document, no board and
          no folder listing came back. That is the hub answering for none of it, not an empty project. The box above
          still opens any path on this machine.
        </p>
      ) : (
        <>
          <section className="start-d1__sec">
            {/* ONE LEDGER, NOT FIVE WIDGETS. The board, the unfinished documents and the files in
                flight are three answers to one question — *what am I in the middle of here* — so
                they are one list in the order he would work them, each row carrying the kind it is.
                Five stacked sections is the shape of a page nobody reads to the bottom of. */}
            <Head count={total ? `${total}` : ""}>Open here</Head>
            <ul className="start-d1__list">
              {cards > 0 ? (
                <Row
                  onOpen={() => openIn(BOARD_PATH)}
                  lead={<span className="start-d1__kind is-board">board</span>}
                  label={`${cards} card${cards === 1 ? "" : "s"} nobody has resolved`}
                  title={BOARD_PATH}
                />
              ) : null}
              {waiting.rows.map((d) => (
                <Row
                  key={d.id}
                  onOpen={() => openIn(d.path)}
                  lead={<span className={`start-d1__kind is-${d.kind}`}>{d.id}</span>}
                  label={d.title}
                  meta={d.note}
                  title={d.path}
                />
              ))}
              {!gitBad
                ? changed.rows.map((f) => (
                    <Row
                      key={f.path}
                      onOpen={() => openIn(f.path)}
                      lead={<span className="start-d1__kind is-file">{f.mark}</span>}
                      label={f.path}
                      meta={f.change === "untracked" ? "untracked" : ""}
                    />
                  ))
                : null}
            </ul>

            {/* ABSENCE STATED, PER SOURCE. Each of the three halves above can fail on its own, and a
                half that failed has to say so where its rows would have been — an empty stretch of
                list is the one thing that reads as "this project has none". */}
            {page.reading ? <p className="start-d1__note">reading this project…</p> : null}
            {gitBad ? (
              <p className="start-d1__bad">
                No file in flight is listed here: {(page.git && (page.git.error || whereLine(page.git))) || "git did not answer for this folder"}. That is not a clean tree.
              </p>
            ) : changed.total > changed.rows.length ? (
              <p className="start-d1__note">{changed.rows.length} of {changed.total} uncommitted files — the rest are in the version-control panel.</p>
            ) : null}
            {mine === null ? (
              <p className="start-d1__bad">
                No document is listed here: {machine.rowsErr || (machine.reading ? "the registry has not answered yet" : "the registry answered with nothing")}. That is
                not a project with nothing unfinished in it.
              </p>
            ) : waiting.total > waiting.rows.length ? (
              <p className="start-d1__note">{waiting.rows.length} of {waiting.total} unfinished documents — the newest registered are the ones above.</p>
            ) : null}
            {page.cards === null && !page.reading ? (
              <p className="start-d1__note">
                No board was read at {BOARD_PATH}{page.boardErr ? ` — ${page.boardErr}` : ""}, so no card is counted above.
              </p>
            ) : null}
            {quiet ? (
              <p className="start-d1__note">
                Nothing is open here, and all three were asked: the tree is clean, every registered document is finished
                and the board is resolved.
              </p>
            ) : null}
          </section>

          <section className="start-d1__sec">
            {/* NAVIGATION BEFORE A KEY IS PRESSED — the root's own children, each one a descent. A
                folder hands to the navigator at that address; a file just opens. */}
            <Head>Walk from the root</Head>
            {chips.length ? (
              <div className="start-d1__chips">
                {chips.map((e) => (
                  <button
                    key={e.name}
                    type="button"
                    className={`start-d1__chip${e.dir ? " is-dir" : ""}`}
                    // Same rule one level down: a directory descends IN THIS PAGE, a file opens.
                    onClick={() => (e.dir ? door.setPath(`${e.name}/`) : openIn(e.name))}
                  >
                    {e.dir ? `${e.name}/` : e.name}
                  </button>
                ))}
              </div>
            ) : page.reading ? (
              <p className="start-d1__note">reading the root…</p>
            ) : page.entries === null ? (
              <p className="start-d1__bad">
                The root could not be listed{page.entriesErr ? ` — ${page.entriesErr}` : ""}. That is not an empty folder.
              </p>
            ) : (
              <p className="start-d1__note">The root listed, and there is nothing in it.</p>
            )}
          </section>

          {beenThere}
        </>
      )}

      {/* THE TWO PROJECT-LESS SURFACES ARE STILL REACHABLE FROM INSIDE A PROJECT — demoted to the
          foot, because standing somewhere means this project's own open work comes first, but never
          dropped: a door that exists in one state of a page and vanishes in the other is a door he
          has to remember the way back to. */}
      <Away onNavigate={onNavigate} head="Across every project" />
    </div>
  );
}
