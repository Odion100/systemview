import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { askEverywhere, answerRows, AnswerSection, AnswerStatus, scopeSaid } from "../searchAnswer";
import { browseSplit, browseJoin } from "../../CenterTabs/browse";
import { parseBoard, DONE } from "../../Board/boardFormat";
import { ORIENT_FILES, BOARD_PATH, introLede, whereLine, changedRows, waitingDocs, boardOpen, rootChips } from "./intro";
import "./styles.scss";

// ═══ C · THE FRONT PAGE ════════════════════════════════════════════════════════════════════════
//
// HIS WORDS: *"that's kind of like a bit of an INTRO DOCUMENT plus file search, plus search plus
// file navigation"* — and *"a blank page… that's not blank, but that's for actually resolving into
// whatever you're searching for or navigating to."*
//
// THE ARGUMENT THIS VERSION MAKES: a new tab is a MOMENT OF NOT KNOWING, and the page should spend
// it telling him where he is. So before anything is typed this is the project's own front page —
// the project's own first paragraph, the branch he is standing on, the files he is in the middle
// of, the documents that are not finished, the places he was last, and the root as something to
// walk. The instant he types, the whole document DISSOLVES into what he is resolving to: the
// orientation was never the destination, it was what the empty state is for.
//
// THE RULE THAT KEEPS IT FROM BEING A DASHBOARD: every row on this page is an address. Not one
// number, chip or count is here to be looked at — each is a thing that opens when pressed. The
// failure mode of an intro page is a wall of status nobody reads, and the defence is that there is
// nothing on it to read PASSIVELY.
//
// IT READS ONCE, WHEN THE TAB OPENS, and never polls. A surface that keeps re-asking is a
// dashboard; this one is a doorway, and what it says is true as of the moment he opened it — which
// is the moment it is about. Every sentence comes from a hub answer and says so when the answer
// failed, because a zero nobody measured must never read as a measured zero.

const Head = ({ children, count }) => (
  <div className="start-c__head">
    <span>{children}</span>
    {count ? <span className="start-c__count">{count}</span> : null}
  </div>
);

// One row shape for every section, so a document, a changed file and a recent address are all
// pressed the same way and look like members of one list rather than five widgets.
const Row = ({ onOpen, onHover, on, lead, label, meta, title }) => (
  <li>
    <button
      type="button"
      className={`start-c__row${on ? " is-on" : ""}`}
      onMouseEnter={onHover}
      onClick={onOpen}
      title={title || label}
    >
      {lead ? <span className="start-c__lead">{lead}</span> : null}
      <span className="start-c__label">{label}</span>
      {meta ? <span className="start-c__meta">{meta}</span> : null}
    </button>
  </li>
);

const COLD = { reading: true, lede: "", from: "", git: null, docs: null, entries: null, root: "", cards: null };

/**
 * EVERYTHING THE EMPTY STATE KNOWS, in one pass.
 *
 * Independent reads, settled together so one hub refusal cannot blank the others — in a window with
 * no hub (and in jsdom) every one of them fails, and the page says that in one sentence instead of
 * drawing an empty project. `projectRoots` is asked only for the folder on the masthead, and only
 * matters when the folder is not a repo, since `gitState` already carries its own root.
 *
 * NOT READ YET AND READ-AND-EMPTY ARE DIFFERENT VALUES HERE — `null` against `[]` — which is the
 * convention every registry surface in this window holds to, and the only reason the cold sentence
 * below can tell "the hub answered for none of it" from "this project really is quiet".
 */
function useFrontPage(projectCode) {
  const { SystemViewService } = useContext(ServiceContext);
  const [page, setPage] = useState(COLD);

  useEffect(() => {
    let dead = false;
    setPage(COLD);
    (async () => {
      const files = hostFiles(projectCode);
      const agent = SystemViewService && SystemViewService.Agent;
      const hub = SystemViewService && SystemViewService.SystemView;

      // THE ORIENTATION FILE IS TRIED IN ORDER AND STOPS AT THE FIRST ONE THAT READS. Asking for
      // all four in parallel would be three guaranteed failures on every project, and the hub's
      // refusal path is the expensive one.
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

      const [intro, git, listing, docs, roots, board] = await Promise.all([
        orient(),
        files.gitState().catch((e) => ({ ok: false, error: String((e && e.message) || e) })),
        files.listFiles({ dir: ".", shallow: true }).catch(() => null),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({ projectCode })).catch(() => null)
          : Promise.resolve(null),
        hub && hub.projectRoots ? Promise.resolve(hub.projectRoots()).catch(() => ({})) : Promise.resolve({}),
        // THE BOARD IS A FILE, not a hub call — the panel reads it exactly this way, and a project
        // with no board is the normal case rather than a failure (Board.js says so in as many
        // words), so both arrive here as "no cards" and neither is an error on the page.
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
        root: (git && git.root) || (roots && roots[projectCode]) || "",
        cards: board,
      });
    })();
    return () => {
      dead = true;
    };
  }, [projectCode, SystemViewService]);

  return page;
}

/**
 * THE TEXT SEARCH — the half of his complaint the popup had no answer to at all: *"you don't even
 * really have no ability to really search."*
 *
 * It runs BESIDE the door's path browse rather than instead of it, because they answer different
 * questions and he types the same string for both. Three characters minimum and a 220ms settle,
 * since `git grep` across a repo on every keystroke is how a search box becomes a stutter. An
 * absolute or `~` address is skipped outright: that is somebody navigating the machine, and this
 * search is scoped to the project.
 */
function useTextHits(projectCode, query) {
  const [hits, setHits] = useState(null);
  const ticket = useRef(0);

  useEffect(() => {
    const q = String(query || "").trim();
    const t = ++ticket.current;
    if (q.length < 3 || q.startsWith("/") || q.startsWith("~")) {
      setHits(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        // THE SAME ANSWER THE SEARCH PAGE SHOWS, asked by the same module — his instruction after I
        // had twice done the wrong thing: *"you take the inner part of that page, and then you put
        // it in that part."* What was here before was a THINNER question — contents only, one list,
        // no counts, no marks — and the fix is not to improve it but to stop having two of them.
        // So this page now asks for both halves and draws the answer's own sections.
        const got = await askEverywhere(q);
        if (ticket.current === t) setHits(got);
      } catch (e) {
        if (ticket.current === t) setHits({ q, names: [], files: [], error: String((e && e.message) || e) });
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [projectCode, query]);

  return hits;
}

export default function StartC({ projectCode, door, onBack }) {
  const { path, setPath, err, recents, submit, found, sel, setSel, pick, setOpen } = door;
  const input = useRef(null);
  const page = useFrontPage(projectCode);
  const hits = useTextHits(projectCode, path);
  // EVERY ROW OPENS IN ITS OWN PROJECT. The answer spans every repo, so this page's own project is
  // the wrong address for most rows — opening `src/App.js` found elsewhere against this tab would
  // quietly open a different file. The hit carries where it came from; this tab is only the
  // fallback for a row that has none.
  const answer = useMemo(
    () =>
      answerRows(hits && !hits.error ? hits : null, {
        openFile: (h) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path }),
        openAt: (h, line) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path, lines: [line, line] }),
      }).map((r, i) => [r, i]),
    [hits, projectCode],
  );

  // The door's listing effect is gated on `open` — it was written for a popup that is mostly shut.
  // Same note as the baseline: said here rather than loosening the gate and changing the popup.
  useEffect(() => {
    setOpen(true);
    return () => setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  // THE BASELINE'S KEYS, UNCHANGED — arrows wrap, Tab completes without opening, Enter commits.
  // They walk the PATH list only. The text hits below are buttons in tab order and are reached by
  // pressing them; wiring one cursor across two lists that answer different questions would make
  // ArrowDown mean "deeper in this folder" and then silently "a different file entirely".
  const n = found.length;
  const onKey = (e) => {
    if (e.key === "ArrowDown" && n) { e.preventDefault(); setSel((sel + 1) % n); return; }
    if (e.key === "ArrowUp" && n) { e.preventDefault(); setSel((sel - 1 + n) % n); return; }
    if (e.key === "Tab" && n) {
      e.preventDefault();
      const f = found[Math.min(sel, n - 1)];
      if (f.dir) pick(f);
      else setPath(browseJoin(browseSplit(path).dir, f.name));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (n) pick(found[Math.min(sel, n - 1)]);
      else submit(path);
    }
  };

  const typed = String(path || "").trim().length > 0;
  const changed = useMemo(() => changedRows(page.git), [page.git]);
  const waiting = useMemo(() => waitingDocs(page.docs), [page.docs]);
  const chips = useMemo(() => rootChips(page.entries), [page.entries]);
  const openCards = boardOpen(page.cards, DONE);

  // NOTHING COULD BE READ is its own sentence, not an absence of sections. A window with no hub
  // draws a project with no readme, no branch, no documents and no root — which looks exactly like
  // an empty project and is not one. The test is that every read came back EMPTY-HANDED (`null`,
  // the not-read value), never that the lists are short.
  const cold =
    !page.reading &&
    !page.lede &&
    (!page.git || page.git.ok === false) &&
    page.docs === null &&
    page.entries === null &&
    page.cards === null;

  return (
    <div className="start-c">
      <header className="start-c__mast">
        {/* THE WAY BACK, NEXT TO THE PROJECT — his words, and the third time he has had to say it:
            *"you don't have a carrot next to the project to go back."* I had put it in a row of its
            own ABOVE the masthead, which is not where somebody looks: you came in by pressing a
            project's name, so the way out belongs against that name. A caret beside the thing you
            drilled into is the oldest shape there is for this.

            IT IS ONLY DRAWN WHEN THERE IS SOMEWHERE TO GO. The page is also opened directly, with
            no overview behind it, and a caret that leads nowhere is a control that lies. */}
        <div className="start-c__headline">
          {onBack ? (
            <button type="button" className="start-c__back" onClick={onBack} title="Back to the new tab" aria-label="Back to the new tab">
              ‹
            </button>
          ) : null}
          <h1 className="start-c__title">{projectCode}</h1>
        </div>
        {/* THE FOLDER IS A DOOR, not a caption — pressing it puts the root in the box with its
            trailing slash, which is the door's own signal to list it. That is one press from
            "where am I" to "show me". */}
        {page.root ? (
          <button type="button" className="start-c__root" onClick={() => setPath(`${page.root}/`)} title="browse this folder">
            {page.root}
          </button>
        ) : null}
        <div className="start-c__where">{page.reading ? "reading…" : whereLine(page.git)}</div>
      </header>

      <input
        ref={input}
        className="start-c__input"
        value={path}
        placeholder="Open, navigate or search — a path anywhere on this machine, or text in any project"
        onChange={(e) => setPath(e.target.value)}
        onKeyDown={onKey}
      />
      {err ? <div className="start-c__err">{err}</div> : null}

      {typed ? (
        <div className="start-c__results">
          {found.length > 0 ? (
            <section>
              <Head count={`${found.length}`}>Paths</Head>
              <ul className="start-c__list">
                {found.map((entry, i) => (
                  <Row
                    key={entry.name}
                    on={i === sel}
                    onHover={() => setSel(i)}
                    onOpen={() => pick(entry)}
                    lead={entry.dir ? "/" : ""}
                    label={entry.dir ? `${entry.name}/` : entry.name}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {/* THE SEARCH ANSWER, WHOLE, INSIDE THIS PAGE. Not a link to it, not a page it switches
              to — the component. His words after I had done the wrong thing twice: *"you take the
              components, you take the inner part of that page, the inner part, and then you put it
              in that part. You don't take the whole page, and then when you start typing, you
              switch to the page."* And on why the old section had to go rather than be improved:
              *"these results are better for search."*

              IT DROPS IN WITH NO PADDING ARGUMENT. The answer carries its own sections and rows and
              nothing about page layout, so it sits inside this page's gutters the way any other
              section here does — which is exactly why taking the component works and taking the
              page did not. */}
          <div className="start-c__answer">
            <div className="start-a__hint">
              {hits && !hits.error ? <AnswerStatus hits={hits} /> : null}
              {!hits ? (
                <span>
                  {String(path).startsWith("/") || String(path).startsWith("~")
                    ? "a machine address — the list above is the navigation for it"
                    : "three characters and every project is searched, names and contents"}
                </span>
              ) : null}
              {hits && hits.error ? <span className="start-a__bad">{hits.error}</span> : null}
            </div>
            <AnswerSection
              label="Files by name"
              rows={answer.filter(([r]) => r.section === "names")}
              cursor={-1}
              query={hits ? hits.q : ""}
            />
            <AnswerSection
              label="Files containing it"
              rows={answer.filter(([r]) => r.section === "text")}
              cursor={-1}
              query={hits ? hits.q : ""}
            />
            {/* FILTERED TO NOTHING IS NOT ABSENT, and neither is a question nobody could answer.
                The scope sentence counts the projects actually read rather than naming this tab's
                own, which stopped being true the moment the search spanned every repo. */}
            {hits && !hits.error && !answer.length ? (
              <div className="start-a__empty">
                Nothing {scopeSaid(hits)} is called <strong>{hits.q}</strong> or contains it.
              </div>
            ) : null}
          </div>
        </div>
      ) : cold ? (
        <div className="start-c__cold">
          Nothing could be read for <strong>{projectCode || "this tab"}</strong> — no readme, no branch, no registered document
          and no folder listing came back. That is the hub answering for none of it, not an empty project. The box above still
          opens any path on this machine.
        </div>
      ) : (
        <div className="start-c__intro">
          {page.lede ? (
            <p className="start-c__lede">
              {page.lede}{" "}
              <button type="button" className="start-c__cite" onClick={() => submit(page.from)}>
                {page.from}
              </button>
            </p>
          ) : page.reading ? null : (
            <p className="start-c__lede start-c__lede--none">
              This project says nothing about itself — there is no README.md or CLAUDE.md to read.
            </p>
          )}

          {changed.total > 0 ? (
            <section>
              <Head count={changed.total > changed.rows.length ? `${changed.rows.length} of ${changed.total}` : ""}>
                In the middle of
              </Head>
              <ul className="start-c__list">
                {changed.rows.map((f) => (
                  <Row
                    key={f.path}
                    onOpen={() => submit(f.path)}
                    lead={f.mark}
                    label={f.path}
                    meta={f.change === "untracked" ? "untracked" : ""}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {waiting.total > 0 || openCards > 0 ? (
            <section>
              <Head count={waiting.total > waiting.rows.length ? `${waiting.rows.length} of ${waiting.total}` : ""}>
                Not finished
              </Head>
              <ul className="start-c__list">
                {openCards > 0 ? (
                  <Row
                    onOpen={() => submit(BOARD_PATH)}
                    lead={<span className="start-c__kind start-c__kind--board">board</span>}
                    label={`${openCards} card${openCards === 1 ? "" : "s"} nobody has resolved`}
                    title={BOARD_PATH}
                  />
                ) : null}
                {waiting.rows.map((d) => (
                  <Row
                    key={d.id}
                    onOpen={() => submit(d.path)}
                    lead={<span className={`start-c__kind start-c__kind--${d.kind}`}>{d.id}</span>}
                    label={d.title}
                    title={d.path}
                    meta={d.note}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {recents.length > 0 ? (
            <section>
              <Head>Where you were</Head>
              <ul className="start-c__list">
                {recents.slice(0, 6).map((r) => (
                  <Row key={r} onOpen={() => submit(r)} label={r} />
                ))}
              </ul>
            </section>
          ) : null}

          {chips.length > 0 ? (
            <section>
              {/* NAVIGATION WITHOUT TYPING. The root's own children, each one a descent — so the
                  page answers "navigate through the file system" before a key is pressed, which is
                  the part of his complaint a text box can never answer. */}
              <Head>The root</Head>
              <div className="start-c__chips">
                {chips.map((e) => (
                  <button
                    key={e.name}
                    type="button"
                    className={`start-c__chip${e.dir ? " is-dir" : ""}`}
                    onClick={() => (e.dir ? setPath(`${e.name}/`) : submit(e.name))}
                  >
                    {e.dir ? `${e.name}/` : e.name}
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
