import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard } from "../../Board/boardFormat";
import { ORIENT_FILES, BOARD_PATH, introLede, whereLine } from "../c/intro";
import { boardFor, boardSig, firstFull, pressSaid, rowAt, stepCol, stepRow } from "./board";
import "./styles.scss";

// ═══ D3 · THE FRONT PAGE AS A BOARD YOU WALK ═══════════════════════════════════════════════════
//
// HIS RULING, which this page is the answer to: *"this default [C's] is great. Project shows the
// project not finished where you are… but you gotta be able to go back to No Project and have some
// type of display too, and then click a project, or come in with a project right away."* And on
// what it has to be: *"I'm not going to call it simple unless they can think of something cool."*
//
// WHAT THIS VERSION ARGUES. C is right that a new tab should spend its first second telling him
// where he is, and C says it as a document — one reading column, prose first, lists under it. A
// document is a thing you READ. He does not read it; he arrives with a destination already half
// formed and wants the fewest keystrokes to it. So the same facts are laid out as a BOARD: three
// columns of addresses, one cursor, and no mouse anywhere in the path from `+` to open. The
// orientation is still there — the readme's opening and the branch are stated in the band — but it
// sits ABOVE the thing you operate instead of in front of it.
//
// THE COOL PART, said plainly because he asked for one: the page never guesses what a press will
// do, it SAYS so. The line under the board is written from the selected row's own descriptor —
// "⏎ opens RFCs/RFC-073…", "⏎ makes beta this tab's project", "⏎ lets go of the project" — so the
// consequence of the next keystroke is readable at the bottom of the screen at all times, and the
// cursor is never a highlight you have to interpret.
//
// THE TWO STATES ARE ONE PAGE. Column one is the DOORS in both of them, in the same order, in the
// same place: project search, file navigation, the Dashboard, How we work, and — once a project is
// on the tab — the way back to having none. The state he said was missing is not a separate screen
// that the project state replaces; it is the state this page OPENS in, and the project state is the
// same board with the project's own questions filling the columns beside it.
//
// FOUR DOORS, NOT TWO — his correction: *"there's other alternatives as well. There's the dashboard
// and the how-we-work page."* Four destinations is exactly where a keyboard page stops being a
// fallback for the mouse and starts beating it: a mouse has to AIM at one of four targets and then
// at a project; here one cursor crosses the doors and the projects in the same walk, ← → changes
// subject, ⌫ comes back, and the line at the bottom names the consequence before it happens.
//
// TYPING IS NOT THIS PAGE'S JOB. The first printable character hands the tab to the search through
// `onSearch`, which is why there is no input here at all. A box on a board that has a cursor in it
// is two cursors, and the page that owns the results owns the box.
//
// IT READS ONCE, WHEN THE TAB OPENS, and never polls — what it says is true as of the moment he
// opened it, which is the moment it is about. Every sentence comes from a hub answer and says so
// when the answer failed; see `board.js`, where each column carries its own absence.

// NOT READ YET AND READ-AND-EMPTY ARE DIFFERENT VALUES — `null` against `[]` — the convention every
// registry surface in this window holds to, and the only reason a column can tell "the hub answered
// for none of it" from "this project really is quiet".
const COLD = { reading: true, lede: "", from: "", git: null, docs: null, entries: null, root: "", cards: null };
const NO_ROWS = [];

// A STANDALONE PAGE STILL HAS TO RENDER. The shell hands the shared door down; with nothing handed
// down the board is still walkable and every press still resolves through `openAddress`, which is
// the same opener `door.submit` itself ends in.
const NO_DOOR = { setOpen: null, setPath: null, submit: null, recents: NO_ROWS, err: "" };
// Stable, because these ride `useCallback` dependency lists — a fresh arrow in the signature's
// default would rebuild the handler on every render for no reason at all.
const NOOP = () => {};

/**
 * EVERY PROJECT THE HUB KNOWS — read once, through the context hub rather than through
 * `projectCodes()`, for one reason: that helper swallows a refusal into `[]`, and on this page the
 * difference between "no projects on this machine" and "the hub never answered" is a sentence the
 * fork has to print. `null` is the unanswered value and the column says so.
 */
function useProjects() {
  const { SystemViewService } = useContext(ServiceContext);
  const [codes, setCodes] = useState(null);

  useEffect(() => {
    let dead = false;
    const hub = SystemViewService && SystemViewService.SystemView;
    if (!hub || !hub.projectRoots) return undefined;
    Promise.resolve(hub.projectRoots()).then(
      (roots) => {
        if (!dead) setCodes(Object.keys(roots || {}).filter(Boolean).sort());
      },
      () => {
        if (!dead) setCodes(null);
      },
    );
    return () => {
      dead = true;
    };
  }, [SystemViewService]);

  return codes;
}

/**
 * EVERYTHING THE PROJECT STATE KNOWS, in one pass — the same reads c/intro was written for, and the
 * same honesty about each one failing on its own. Independent, settled together, so one hub refusal
 * cannot blank the others.
 *
 * With no project there is nothing to read: the fork is about choosing one, and firing six reads
 * against a project nobody has named yet would be six guaranteed refusals on the one state that
 * opens the most often.
 */
function useFrontPage(code) {
  const { SystemViewService } = useContext(ServiceContext);
  const [page, setPage] = useState(COLD);

  useEffect(() => {
    let dead = false;
    if (!code) {
      setPage({ ...COLD, reading: false });
      return undefined;
    }
    setPage(COLD);
    (async () => {
      const files = hostFiles(code);
      const agent = SystemViewService && SystemViewService.Agent;

      // THE ORIENTATION FILE IS TRIED IN ORDER AND STOPS AT THE FIRST ONE THAT READS — asking for
      // all four in parallel is three guaranteed failures on every project, and the hub's refusal
      // path is the expensive one.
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

      const [intro, git, listing, docs, board] = await Promise.all([
        orient(),
        files.gitState().catch((e) => ({ ok: false, error: String((e && e.message) || e) })),
        files.listFiles({ dir: ".", shallow: true }).catch(() => null),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({ projectCode: code })).catch(() => null)
          : Promise.resolve(null),
        // THE BOARD IS A FILE, not a hub call — the panel reads it exactly this way, and a project
        // with no board is the normal case rather than a failure.
        files
          .readFile({ path: BOARD_PATH })
          .then((f) => parseBoard((f && f.content) || ""))
          .catch(() => null),
      ]);
      if (dead) return;
      setPage({
        reading: false,
        lede: intro.lede,
        from: intro.from,
        git,
        docs: Array.isArray(docs) ? docs : null,
        entries: (listing && listing.entries) || null,
        root: (git && git.root) || "",
        cards: board,
      });
    })();
    return () => {
      dead = true;
    };
  }, [code, SystemViewService]);

  return page;
}

// `scrollIntoView` is absent in jsdom and on nothing in a browser, so the guard is about the suite
// rather than about doubt — and a missing scroll must never be able to take the keyboard down.
const reveal = (el) => {
  if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
};

/**
 * THE PAGE. `projectCode` is how a tab may arrive *"with a project right away"*; `door` is the
 * shared door every variant takes; `onSearch(query)` hands the tab to the page that owns typing;
 * `onNavigate(where)` asks the shell for `"files"`, `"dash"` or `"how"`. All four are defaulted, so
 * the page renders and walks standalone — which is also how the suite drives it.
 */
export default function StartD3({ projectCode = "", door = NO_DOOR, onSearch = NOOP, onNavigate = NOOP }) {
  const { setOpen, setPath, submit, err } = door || NO_DOOR;
  const recents = (door && door.recents) || NO_ROWS;

  // THE PROJECT ON THIS TAB IS A CHOICE THAT CAN BE UNMADE. `projectCode` is how the tab may arrive
  // *"with a project right away"*; `picked` is what the fork does, and `null` means "still
  // following the prop" rather than "no project" — which are not the same thing and would collapse
  // into each other if this were one string. A new prop resets it: the shell retargeting the tab
  // outranks a choice made on the old one.
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [projectCode]);
  const code = picked === null ? projectCode || "" : picked;

  const projects = useProjects();
  const page = useFrontPage(code);

  // The door's listing effect is gated on `open` — it was written for a popup that is mostly shut.
  // Said here rather than loosening the gate and changing what the popup does.
  useEffect(() => {
    if (!setOpen) return undefined;
    setOpen(true);
    return () => setOpen(false);
  }, [setOpen]);

  const cols = useMemo(() => boardFor({ code, page, projects, recents }), [code, page, projects, recents]);

  const board = useRef(null);
  const selRow = useRef(null);
  const [at, setAt] = useState([0, 0]);

  // THE CURSOR GOES HOME WHEN THE BOARD CHANGES SHAPE. A column that arrived, a project that was
  // picked, a listing that landed — any of them can move the row that index 4 refers to, and a
  // selection pointing at a row that is no longer there is a page that opens the wrong file on ⏎.
  const sig = boardSig(cols);
  useEffect(() => {
    setAt([firstFull(cols), 0]);
    // The signature is what "changed shape" MEANS here; depending on `cols` itself would reset his
    // cursor on every render that rebuilt the array with identical contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const [col, row] = at;
  const here = cols[col] || cols[0] || { rows: NO_ROWS };
  const cur = rowAt(cols, col, row);

  const focus = useCallback(() => {
    if (board.current && typeof board.current.focus === "function") board.current.focus();
  }, []);

  useEffect(() => {
    focus();
  }, [focus]);

  useEffect(() => {
    reveal(selRow.current);
  }, [col, row, sig]);

  /**
   * OPENING A PROJECT-RELATIVE ROW, through whichever opener is actually correct.
   *
   * `door.submit` resolves against the SHELL's project (`/sv-resolve?project=…`), which is the right
   * answer only while this tab's project is still the shell's. The moment he picks another one from
   * the fork, the same relative path names a different file — StartA records the same trap — so a
   * picked project opens through `openAddress`, the one opener `submit` itself ends in.
   */
  const openRow = useCallback(
    (path) => {
      if (submit && code === (projectCode || "")) return submit(path);
      return openAddress({ projectCode: code, path });
    },
    [submit, code, projectCode],
  );

  const run = useCallback(
    (target) => {
      const a = (target && target.act) || {};
      if (a.do === "open") return openRow(a.path);
      if (a.do === "browse") return setPath ? setPath(a.path) : openRow(a.path);
      if (a.do === "search") return onSearch("");
      // THE THREE DOORS THAT ARE OTHER PAGES. `dash` and `how` belong to no project by design and
      // are asked for by NAME, with nothing about this tab's project riding along — a dashboard
      // scoped to the project that happened to be in the URL is a bug this window has already had.
      if (a.do === "go") return onNavigate(a.where);
      // PICKING A PROJECT IS THIS PAGE'S OWN STATE, not a navigation. Nothing is told and nothing is
      // asked: the tab is already open, and what changes is which project this board is the front
      // page OF. That is also what makes the way back free — see `Backspace` below.
      if (a.do === "project") {
        setPicked(a.code || "");
        return undefined;
      }
      return undefined;
    },
    [openRow, setPath, onSearch, onNavigate],
  );

  const len = here.rows.length;
  const onKey = (e) => {
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      setAt([col, stepRow(len, row, k === "ArrowDown" ? 1 : -1)]);
      return;
    }
    if (k === "ArrowRight" || k === "ArrowLeft") {
      e.preventDefault();
      const next = stepCol(cols, col, k === "ArrowLeft" ? -1 : 1);
      const n = (cols[next] && cols[next].rows.length) || 0;
      setAt([next, Math.min(row, Math.max(n - 1, 0))]);
      return;
    }
    if (k === "Home") {
      e.preventDefault();
      setAt([col, 0]);
      return;
    }
    if (k === "End") {
      e.preventDefault();
      setAt([col, Math.max(len - 1, 0)]);
      return;
    }
    if (k === "Escape") {
      e.preventDefault();
      setAt([firstFull(cols), 0]);
      return;
    }
    // BACKSPACE IS THE WAY BACK, which is B's own idiom for "out" and the cheapest possible answer
    // to the half of his correction about returning to no project. The door row says `⌫` so the key
    // is discoverable from the page rather than from a manual.
    if (k === "Backspace" && code) {
      e.preventDefault();
      setPicked("");
      return;
    }
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      run(cur);
      return;
    }
    // TYPING HANDS THE TAB OVER, with the character he actually typed — the page that owns the
    // results owns the query from its first letter. TAB IS LEFT ALONE ON PURPOSE: ← → already walk
    // the columns, and a keyboard page you cannot leave by keyboard is a trap, not a feature.
    if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      onSearch(k);
    }
  };

  const clickRow = (ci, ri, target) => {
    setAt([ci, ri]);
    run(target);
    focus();
  };

  // NOTHING COULD BE READ is its own sentence, not an absence of sections. A window with no hub
  // draws a project with no readme, no branch, no documents and no root — which looks exactly like
  // an empty project and is not one. The test is that every read came back EMPTY-HANDED.
  const cold =
    !!code &&
    !page.reading &&
    !page.lede &&
    (!page.git || page.git.ok === false) &&
    page.docs === null &&
    page.entries === null &&
    page.cards === null;

  const activeId = cur ? `d3-${col}-${cur.key}` : undefined;

  return (
    <div className="start-d3">
      {/* ─── THE BAND — the sentences. Everything under it is a press. ─── */}
      <header className={`start-d3__band${code ? "" : " is-fork"}`}>
        <div className="start-d3__who">
          <h1 className="start-d3__title">{code || "New tab"}</h1>
          <span className="start-d3__where">
            {code ? (page.reading ? "reading…" : whereLine(page.git)) : "four ways in, and every project on this machine"}
          </span>
        </div>

        {code ? (
          cold ? (
            <p className="start-d3__lede start-d3__lede--none">
              Nothing could be read for <strong>{code}</strong> — no readme, no branch, no registered document and no folder
              listing came back. That is the hub answering for none of it, not an empty project.
            </p>
          ) : page.lede ? (
            <p className="start-d3__lede">{page.lede}</p>
          ) : page.reading ? null : (
            <p className="start-d3__lede start-d3__lede--none">
              This project says nothing about itself — there is no README.md or CLAUDE.md to read.
            </p>
          )
        ) : (
          <p className="start-d3__lede">
            Four doors and every project on this machine. Walk them with the arrows, open with <b>⏎</b> — or start typing
            and this tab becomes a search across every project.
          </p>
        )}
      </header>

      {err ? <div className="start-d3__err">{err}</div> : null}

      {/* ─── THE BOARD — one cursor, three columns, no tab stops inside it. Rows are options
           rather than buttons for the reason B records: a hundred tab stops through a listing is
           the opposite of navigable, and the cursor is carried by `aria-activedescendant`. ─── */}
      <div
        className="start-d3__board"
        ref={board}
        tabIndex={0}
        role="listbox"
        aria-label={code ? `${code} — front page` : "New tab — the four doors"}
        aria-activedescendant={activeId}
        onKeyDown={onKey}
      >
        {cols.map((c, ci) => (
          <div key={c.id} className={`start-d3__col${ci === col ? " is-on" : ""}`} role="group" aria-label={c.head}>
            <div className="start-d3__head">
              <span>{c.head}</span>
              {c.count ? <span className="start-d3__count">{c.count}</span> : null}
            </div>

            {/* A COLUMN WITH NO ROWS ALWAYS SAYS WHY. It is drawn, not hidden, and the sentence is
                the column's own — see board.js. A hidden empty column and a blank one tell the
                same lie by different means. */}
            {c.rows.length === 0 ? <div className="start-d3__note">{c.note}</div> : null}

            {c.rows.map((r, ri) => {
              const on = ci === col && r === cur;
              return (
                <div
                  key={r.key}
                  id={`d3-${ci}-${r.key}`}
                  ref={on ? selRow : null}
                  role="option"
                  aria-selected={on}
                  title={r.act && r.act.path ? r.act.path : r.label}
                  className={`start-d3__row start-d3__row--${r.kind}${on ? " is-on" : ""}${r.brk ? " is-break" : ""}`}
                  onClick={() => clickRow(ci, ri, r)}
                >
                  {r.lead ? <span className={`start-d3__lead start-d3__lead--${r.kind}`}>{r.lead}</span> : null}
                  <span className="start-d3__label">{r.label}</span>
                  {r.meta ? <span className="start-d3__meta">{r.meta}</span> : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* ─── THE PRESS LINE — what ⏎ does to the row under the cursor, in words, always. ─── */}
      <footer className="start-d3__foot">
        <span className="start-d3__press">{pressSaid(cur)}</span>
        <span className="start-d3__keys">
          ↑ ↓ walk · ← → columns · ⏎ open{code ? " · ⌫ back to the doors" : ""} · type to search
        </span>
      </footer>
    </div>
  );
}
