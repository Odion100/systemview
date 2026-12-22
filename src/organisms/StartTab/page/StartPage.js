import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { projectCodes, walkEverywhere } from "../../../utils/searchEverywhere";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { askEverywhere, answerRows, AnswerSection, AnswerStatus, scopeSaid } from "../searchAnswer";
import { browseSplit, browseJoin } from "../../CenterTabs/browse";
import BackHeader from "../BackHeader";
import { parseBoard, DONE } from "../../Board/boardFormat";
import { ORIENT_FILES, BOARD_PATH, introLede, whereLine, changedRows, waitingDocs, boardOpen, rootChips, rootChipsCut } from "../project/intro";
import "./styles.scss";
import "../project/projectSide.scss";

// ═══ THE NEW TAB — ONE PAGE, AND THERE ARE NO VARIATIONS ═══════════════════════════════════════
//
// HIS CONVERGENCE, 2026-12-21: *"it's basically going to converge. It's basically all file search
// right in different modes of it… and there's actually no more variations."* Six candidate front
// doors, a switcher, and a separate project page were all one page in different states — which is
// exactly why none of them could be chosen between, and why the switcher never had a job.
//
// THE UNIFYING SUBJECT IS FILE SEARCH. *"It's search, you know, I mean file search. It's searching
// to get to a document."* Everything else on this page is another way to walk to one.
//
// THE THREE STATES, AND THE BAR NEVER MOVES BETWEEN THEM:
//
//     ┌ band ─ empty, or the project's masthead ┐   ← always the same HEIGHT
//     ├ the one search bar ────────────────────-┤   ← therefore always the same Y
//     └ cards | the project's own page | the answer
//
// WHY THE BAND IS RESERVED WHEN IT IS BLANK. *"Just keep in mind, this is an empty space. Where if
// you clicked on a project, you would have this space on top… The transition now is only a little
// bit off because those bars are not aligned."* Picking a project is NOT a navigation — it is this
// page with the band filled in. If the band only existed when a project did, the bar would jump on
// the way in, which is the whole of the seam he is describing.
//
// AND THE BLANK BAND IS BLANK. I first wrote it as a scope row reading "all projects"; he corrected
// it to what he actually said — an empty space. A heading I invent in my own brief becomes a feature
// I then defend (note x8dj), and this is the third time in one arm.
//
// THE BASE IS THE CARD NAVIGATION PAGE — his instruction, twice, and the second time after I had
// argued the other way: *"Just make it based on the card navigation page."* So this page keeps the
// cards page's frame, its centred 680px column and its `start-cards__` class names, and the project
// material arrives INSIDE that frame. The prefix is deliberately not renamed: renaming would put the
// look at risk, and the look is the thing being protected (the same reason `searchAnswer.scss` kept
// `start-a__`).
//
// NOTHING IS LOST — his constraint, stated twice. Every section the project page had is still here:
// its first paragraph, where he is standing, the files he is in the middle of, the documents that
// are not finished, the board, where he was, and the root as something to walk. The bar is the
// DOOR's, so path browsing, Tab-completion, the arrow keys and recents all came with it.

/** The two kinds of card, and the distinction is his: *"Dashboard and how we work cards need to be
 *  distinct from the [cards] which walk files and timeline, because those cards stay within this new
 *  tab. Those are the ones [that] pop out a page when you navigate."* A card that keeps you here and
 *  a card that leaves do different things, so they must not look alike. */
const WITHIN = [
  { to: "files", title: "Walk the files", says: "Every folder on this machine, a column at a time" },
  { to: "timeline", title: "Timeline", says: "The machine, newest first — what moved, and where" },
];

const OPENS = [
  { to: "dash", title: "Dashboard", says: "Every arc, RFC, gap and report, across every project" },
  { to: "how", title: "How we work", says: "The handbook — conventions, document kinds, lifecycle" },
];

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
const IDLE = { ...COLD, reading: false };

/**
 * EVERYTHING THE PROJECT STATE KNOWS, in one pass — and NOTHING when there is no project.
 *
 * Independent reads, settled together so one hub refusal cannot blank the others. In a window with
 * no hub (and in jsdom) every one of them fails, and the page says that in one sentence instead of
 * drawing an empty project.
 *
 * NOT READ YET AND READ-AND-EMPTY ARE DIFFERENT VALUES HERE — `null` against `[]` — which is the
 * convention every registry surface in this window holds to, and the only reason the cold sentence
 * can tell "the hub answered for none of it" from "this project really is quiet".
 */
function useProjectPage(projectCode) {
  const { SystemViewService } = useContext(ServiceContext);
  const [page, setPage] = useState(projectCode ? COLD : IDLE);

  useEffect(() => {
    // NO PROJECT MEANS NO READS. The band is empty and the cards are showing; asking the hub for a
    // readme, a branch and a document registry belonging to nobody is six refusals for a screen that
    // would not draw their answers anyway.
    if (!projectCode) {
      setPage(IDLE);
      return undefined;
    }
    let dead = false;
    setPage(COLD);
    (async () => {
      const files = hostFiles(projectCode);
      const agent = SystemViewService && SystemViewService.Agent;
      const hub = SystemViewService && SystemViewService.SystemView;

      // THE ORIENTATION FILE IS TRIED IN ORDER AND STOPS AT THE FIRST ONE THAT READS. Asking for all
      // four in parallel would be three guaranteed failures on every project, and the hub's refusal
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

      const [intro, git, listing, docs, roots, board] = await Promise.all([
        orient(),
        files.gitState().catch((e) => ({ ok: false, error: String((e && e.message) || e) })),
        files.listFiles({ dir: ".", shallow: true }).catch(() => null),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({ projectCode })).catch(() => null)
          : Promise.resolve(null),
        hub && hub.projectRoots ? Promise.resolve(hub.projectRoots()).catch(() => ({})) : Promise.resolve({}),
        // THE BOARD IS A FILE, not a hub call — the panel reads it exactly this way, and a project
        // with no board is the normal case rather than a failure, so both arrive here as "no cards"
        // and neither is an error on the page.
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
 * THE SEARCH — the same question whether or not a project is named.
 *
 * It runs BESIDE the door's path browse rather than instead of it, because they answer different
 * questions and he types the same string for both. Three characters minimum and a 220ms settle,
 * since `git grep` across every repo on every keystroke is how a search box becomes a stutter. An
 * absolute or `~` address is skipped outright: that is somebody naming a place, and the door is what
 * opens one — grepping twelve repositories for `/usr/lib` answers a question nobody asked.
 */
function useTextHits(query, projectCode, modes = {}) {
  const [hits, setHits] = useState(null);
  const ticket = useRef(0);
  // SPREAD INTO PRIMITIVES for the dependency list — an object literal rebuilt each render would
  // re-run this effect on every keystroke of an unrelated field and re-grep twelve repositories.
  const { matchCase = false, regex = false, wholeWord = false } = modes;

  useEffect(() => {
    const q = String(query || "").trim();
    const t = ++ticket.current;
    if (q.length < 3 || q.startsWith("/") || q.startsWith("~")) {
      setHits(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const got = await askEverywhere(q, projectCode, { matchCase, regex, wholeWord });
        if (ticket.current === t) setHits(got);
      } catch (e) {
        if (ticket.current === t) setHits({ q, names: [], files: [], error: String((e && e.message) || e) });
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, projectCode, matchCase, regex, wholeWord]);

  return hits;
}

/** THE QUERY MODES, AND THEY ARE THE SIDE PANEL'S OWN — same three, same labels, same sentences.
 *
 *  His question, 2026-12-22: *"that section is missing advanced search filters… does the side panel
 *  have all that stuff too? Why should they diverge from each other?"* It had nothing behind it
 *  except an absence: `askEverywhere` has taken these flags since the day it was written and sends
 *  them to the SERVER, where they are what `git grep` is actually told — the page simply never
 *  offered them, so the two searches answered differently-worded questions through one door.
 *
 *  THE WORDING IS COPIED ON PURPOSE. Two surfaces explaining the same switch in their own words is
 *  how one of them ends up describing a behaviour it does not have. */
export const QUERY_MODES = [
  ["Aa", "matchCase", "Match case — off, 'usestate' finds the 131 files that say useState"],
  [".*", "regex", "Regular expression — off, every character is literal, so a typed [ is just a ["],
  ["word", "wholeWord", "Whole word only — 'set' stops matching setFilter and setAdvanced"],
];

export default function StartPage({ projectCode = "", door, onBack, onPickProject = () => {}, onNavigate = () => {}, seedQuery = "" }) {
  const { path, setPath, err, recents, submit, found, sel, setSel, pick, setOpen } = door;
  const input = useRef(null);
  const page = useProjectPage(projectCode);
  const [modes, setModes] = useState({ matchCase: false, regex: false, wholeWord: false });
  const hits = useTextHits(path, projectCode, modes);
  const [codes, setCodes] = useState(null);
  const [filter, setFilter] = useState("");

  // EVERY ROW OPENS IN ITS OWN PROJECT. The answer spans every repo, so this tab's project is the
  // wrong address for most rows — opening `src/App.js` found elsewhere against this tab would quietly
  // open a different file. The hit carries where it came from; this tab is only the fallback.
  const answer = useMemo(
    () =>
      answerRows(hits && !hits.error ? hits : null, {
        openFile: (h) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path }),
        openAt: (h, line) => openAddress({ projectCode: h.projectCode || projectCode, path: h.path, lines: [line, line] }),
      }).map((r, i) => [r, i]),
    [hits, projectCode],
  );

  // The door's listing effect is gated on `open` — it was written for a popup that is mostly shut.
  useEffect(() => {
    setOpen(true);
    return () => setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  // THE QUESTION THIS TAB WAS OPENED WITH, typed in for you. ONCE, on mount — the door's path is the
  // bar's value, so writing the seed on every render would make the box impossible to clear.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !seedQuery) return;
    seeded.current = true;
    setPath(seedQuery);
  }, [seedQuery, setPath]);

  // THE PROJECT LIST IS ONLY FOR THE CARD. Read once, so the elongated card can be a selector.
  useEffect(() => {
    let live = true;
    projectCodes().then(
      (cs) => live && setCodes(cs),
      () => live && setCodes([]),
    );
    return () => {
      live = false;
    };
  }, []);

  // THE BASELINE'S KEYS, UNCHANGED — arrows wrap, Tab completes without opening, Enter commits. They
  // walk the PATH list only. The text hits below are buttons in tab order and are reached by pressing
  // them; wiring one cursor across two lists that answer different questions would make ArrowDown mean
  // "deeper in this folder" and then silently "a different file entirely".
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

  // PATHS WITH NO PROJECT NAMED. His question: *"why doesn't all the searches return paths as well?
  // I only see paths come up sometimes when I was in a project."* The door resolves against ONE root,
  // so with no project chosen it had nothing to list and the section was silently empty. This asks
  // every project the same question the door asks one — see `walkEverywhere`.
  const [walk, setWalk] = useState(null);
  useEffect(() => {
    if (projectCode || !typed) {
      setWalk(null);
      return undefined;
    }
    let live = true;
    const t = setTimeout(async () => {
      const got = await walkEverywhere({ path }).catch((e) => ({ rows: [], searched: [], failed: [], error: String((e && e.message) || e) }));
      if (live) setWalk(got);
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [projectCode, path, typed]);

  // ONE SHAPE FOR THE PATHS SECTION whichever side filled it, so the rows read as one list rather
  // than as "the door's answer" and "the other answer".
  const pathRows = useMemo(() => {
    // THE DOOR FIRST, WHENEVER IT RESOLVED ANYTHING. It answers for a project-relative path once a
    // project is named AND for an absolute or `~` address either way — and that absolute case is the
    // one kind of path that always worked on a project-less page. Taking the section off the door
    // whenever no project was chosen would have broken it to fix the gap beside it.
    if (projectCode || found.length) {
      return found.map((entry, i) => ({
        key: entry.name,
        on: i === sel,
        hover: () => setSel(i),
        lead: entry.dir ? "/" : "",
        label: entry.dir ? `${entry.name}/` : entry.name,
        meta: "",
        open: () => pick(entry),
      }));
    }
    return ((walk && walk.rows) || []).map((r) => ({
      key: `${r.projectCode}:${r.path}`,
      on: false,
      hover: undefined,
      lead: r.isDir ? "/" : "",
      label: r.isDir ? `${r.path}/` : r.path,
      // WHICH REPO IT IS IN — the one thing a cross-project row cannot leave out, since the same
      // relative path exists in several of them.
      meta: r.projectCode,
      open: () =>
        r.isDir
          ? (onPickProject(r.projectCode), setPath(`${r.path}/`))
          : openAddress({ projectCode: r.projectCode, path: r.path }),
    }));
  }, [projectCode, found, sel, setSel, pick, walk, onPickProject, setPath]);
  const changed = useMemo(() => changedRows(page.git), [page.git]);
  const waiting = useMemo(() => waitingDocs(page.docs), [page.docs]);
  // THE CHIPS FOLLOW THE FOLDER HE IS IN. His ask, 2026-12-22: *"they have the root at the bottom,
  // which by the way should be whatever path you're on. Right? Because you can choose paths."* They
  // were locked to `dir: "."` — so descending into `src/` left the flat listing he likes showing the
  // root, which is the one place he has already left.
  //
  // NO SECOND FETCH. The door is ALREADY listing the folder the typed path names (`found`, see
  // `useOpenByPath`), so the chips read that and fall back to the page's own root listing when
  // nothing is typed. Two listings of one folder would be two things to keep in step, and the stale
  // one would be the one on screen.
  const hereDir = useMemo(() => {
    const raw = String(path || "").trim();
    if (!raw || raw.startsWith("/") || raw.startsWith("~")) return "";
    const cut = raw.lastIndexOf("/");
    return cut < 0 ? "" : raw.slice(0, cut);
  }, [path]);
  const chipSource = hereDir ? found : page.entries;
  const chips = useMemo(() => rootChips(chipSource), [chipSource]);
  const chipsCut = useMemo(() => rootChipsCut(chipSource), [chipSource]);
  // THE FLAT LISTING, ONE DEFINITION, RENDERED IN BOTH STATES. It used to live only in the project's
  // intro — the branch that is REPLACED the moment anything is typed — so sourcing it from the
  // current folder was a change with nowhere to show. Measured 2026-12-22: descending into
  // `electron/` left 0 chips on screen and only the Paths list, while the jest tests passed.
  const chipSection =
    chips.length > 0 ? (
      <section>
        {/* NAVIGATION WITHOUT TYPING. The children of wherever he is, each one a descent. */}
        <Head count={chipsCut ? `+${chipsCut} more` : ""}>{hereDir ? `${hereDir}/` : "The root"}</Head>
        <div className="start-c__chips">
          {chips.map((e) => (
            <button
              key={e.name}
              type="button"
              className={`start-c__chip${e.dir ? " is-dir" : ""}`}
              onClick={() =>
                e.dir ? setPath(hereDir ? `${hereDir}/${e.name}/` : `${e.name}/`) : submit(hereDir ? `${hereDir}/${e.name}` : e.name)
              }
            >
              {e.dir ? `${e.name}/` : e.name}
            </button>
          ))}
        </div>
      </section>
    ) : null;
  const openCards = boardOpen(page.cards, DONE);
  const shown = useMemo(() => {
    const all = codes || [];
    const needle = filter.trim().toLowerCase();
    return needle ? all.filter((c) => c.toLowerCase().includes(needle)) : all;
  }, [codes, filter]);

  // NOTHING COULD BE READ is its own sentence, not an absence of sections. A window with no hub draws
  // a project with no readme, no branch, no documents and no root — which looks exactly like an empty
  // project and is not one. The test is that every read came back EMPTY-HANDED (`null`, the not-read
  // value), never that the lists are short.
  const cold =
    !!projectCode &&
    !page.reading &&
    !page.lede &&
    (!page.git || page.git.ok === false) &&
    page.docs === null &&
    page.entries === null &&
    page.cards === null;

  const card = (c, out) => (
    <button
      key={c.to}
      type="button"
      className={`start-cards__card start-cards__card--${out ? "out" : "go"}`}
      onClick={() => onNavigate(c.to)}
    >
      <span className="start-cards__cardtitle">
        {c.title}
        {/* AN OUTBOUND MARK, because the card LEAVES. Not a colour: a glyph plus a word below, so the
            difference survives every theme and is legible to a screen reader. */}
        {out ? <span className="start-cards__out" aria-hidden="true">↗</span> : null}
      </span>
      <span className="start-cards__cardsays">{c.says}</span>
      <span className="start-cards__cardwhere">{out ? "opens its own tab" : "stays in this tab"}</span>
    </button>
  );

  return (
    <div className="start-cards">
      <div className="start-cards__mid">
        {/* THE BAND. Blank with no project, the project's header with one — and the SAME HEIGHT
            either way, which is the only reason the bar below it does not move. */}
        <div className="start-cards__band">
          {projectCode ? (
            <BackHeader
              onBack={onBack}
              title={projectCode}
              meta={page.reading ? "reading…" : whereLine(page.git)}
            >
              {/* THE FOLDER IS A DOOR, not a caption — pressing it puts the root in the box with its
                  trailing slash, which is the door's own signal to list it. One press from "where am
                  I" to "show me". It is handed to the header as a CHILD so it renders beside the
                  back press rather than inside it: the whole header goes back, and this one control
                  deliberately does not. */}
              {page.root ? (
                <button type="button" className="start-c__root" onClick={() => setPath(`${page.root}/`)} title="browse this folder">
                  {page.root}
                </button>
              ) : null}
            </BackHeader>
          ) : null}
        </div>

        <input
          ref={input}
          className="start-cards__box"
          value={path}
          /* NAMED, AND NAMED APART FROM THE CARD BELOW IT. His words: the main one *"should just be
             called file search… that's outside the projects. It's on every project, but it's the same
             thing. Search files in general — so that it won't be trying to mean the same thing as
             project search."* Both are search; they search for different things, and the labels have
             to say which. */
          placeholder={
            projectCode
              ? `Project search — a name or text in ${projectCode}, or a path`
              : "File search — a name or text in any project, or a path on this machine"
          }
          aria-label={
            projectCode
              ? `Project search — ${projectCode}, by file name or contents, or a path`
              : "File search — every project, by file name or contents, or a path on this machine"
          }
          onChange={(e) => setPath(e.target.value)}
          onKeyDown={onKey}
        />
        {err ? <div className="start-c__err">{err}</div> : null}

        <div className="start-a__hint start-cards__hint">
          {hits && !hits.error ? <AnswerStatus hits={hits} /> : null}
          {typed && !hits ? (
            <span>
              {String(path).startsWith("/") || String(path).startsWith("~")
                ? "a machine address — the list above is the navigation for it"
                : "three characters and every project is searched, names and contents"}
            </span>
          ) : null}
          {hits && hits.error ? <span className="start-a__bad">{hits.error}</span> : null}
          {/* DRAWN ONLY WHILE A CONTENT SEARCH IS RUNNING — the same rule the panel keeps, and for
              the same reason it gives: a control that cannot affect anything is a control that lies
              about what it does. */}
          {hits ? (
            <span className="start-a__modes">
              {QUERY_MODES.map(([label, key, why]) => (
                <button
                  key={key}
                  type="button"
                  className={`start-a__mode${modes[key] ? " start-a__mode--on" : ""}`}
                  title={why}
                  aria-pressed={modes[key]}
                  onClick={() => setModes((m) => ({ ...m, [key]: !m[key] }))}
                >
                  {label}
                </button>
              ))}
            </span>
          ) : null}
        </div>

        {typed ? (
          <div className="start-c__results">
            {/* INSIDE A PROJECT THE FLAT CHIPS *ARE* THE PATH LISTING — his *"the root at the bottom
                should be whatever path you're on"*, and *"I do like that they show all the items on
                the root without it being like a directory of folders."* So descending keeps the form
                he likes instead of handing him a second, differently-shaped list of the same folder.
                WITHOUT a project it stays a list, because those rows span repos and each one has to
                say which — a chip has nowhere to put that. */}
            {projectCode && hereDir ? (
              chipSection
            ) : pathRows.length > 0 ? (
              <section>
                <Head count={`${pathRows.length}`}>Paths</Head>
                <ul className="start-c__list">
                  {pathRows.map((r) => (
                    <Row key={r.key} on={r.on} onHover={r.hover} onOpen={r.open} lead={r.lead} label={r.label} meta={r.meta} />
                  ))}
                </ul>
              </section>
            ) : null}

            {/* THE SEARCH ANSWER, WHOLE, INSIDE THIS PAGE — not a link to it and not a page it
                switches to. His instruction after I had done the wrong thing twice: *"you take the
                components, you take the inner part of that page… You don't take the whole page, and
                then when you start typing, you switch to the page."* */}
            <div className="start-c__answer">
              <AnswerSection label="Files by name" rows={answer.filter(([r]) => r.section === "names")} cursor={-1} query={hits ? hits.q : ""} />
              <AnswerSection label="Files containing it" rows={answer.filter(([r]) => r.section === "text")} cursor={-1} query={hits ? hits.q : ""} />
              {/* FILTERED TO NOTHING IS NOT ABSENT, and neither is a question nobody could answer. */}
              {hits && !hits.error && !answer.length ? (
                <div className="start-a__empty">
                  Nothing {scopeSaid(hits)} is called <strong>{hits.q}</strong> or contains it.
                </div>
              ) : null}
            </div>
          </div>
        ) : cold ? (
          <div className="start-c__cold">
            Nothing could be read for <strong>{projectCode}</strong> — no readme, no branch, no registered document and no folder
            listing came back. That is the hub answering for none of it, not an empty project. The box above still opens any path
            on this machine.
          </div>
        ) : projectCode ? (
          /* THE PROJECT'S OWN PAGE — every section it had, unchanged. *"Nothing is supposed to be
             lost."* */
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
                    <Row key={f.path} onOpen={() => submit(f.path)} lead={f.mark} label={f.path} meta={f.change === "untracked" ? "untracked" : ""} />
                  ))}
                </ul>
              </section>
            ) : null}

            {waiting.total > 0 || openCards > 0 ? (
              <section>
                <Head count={waiting.total > waiting.rows.length ? `${waiting.rows.length} of ${waiting.total}` : ""}>Not finished</Head>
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

            {chipSection}
          </div>
        ) : (
          /* NO PROJECT, NOTHING TYPED — the cards. They are NAVIGATORS, not readouts, which is the
             whole difference between this and the thing he struck: *"I don't want another dashboard.
             It's nice and it's tempting since you built it and it shows information, but I don't want
             another dashboard."* A card says where it goes and nothing about what is inside it. */
          <div className="start-cards__cards">
            {/* THE ELONGATED ONE, HIS WORD — a card that is a small list, so a project is picked here
                instead of on a page you have to arrive at first. Picking one does not navigate: it
                fills the band above and leaves the bar exactly where it is. */}
            <section className="start-cards__card start-cards__card--long">
              <h2 className="start-cards__cardtitle">Project search</h2>
              <input
                className="start-cards__filter"
                value={filter}
                placeholder={codes ? `Search ${codes.length} projects` : "Search projects"}
                aria-label="Search the projects by name"
                onChange={(e) => setFilter(e.target.value)}
              />
              <ul className="start-cards__list">
                {shown.map((c) => (
                  <li key={c}>
                    <button type="button" className="start-cards__hit" onClick={() => onPickProject(c)}>
                      {c}
                    </button>
                  </li>
                ))}
              </ul>
              {/* ABSENCE STATED, AND THE TWO ABSENCES KEPT APART. A list that never read is not a
                  machine with no projects, and a filter that matched nothing is neither. */}
              {codes && !codes.length ? (
                <p className="start-cards__none">No projects came back — either none are registered or the list did not read.</p>
              ) : null}
              {codes && codes.length && !shown.length ? <p className="start-cards__none">None of the {codes.length} is called that.</p> : null}
              {!codes ? <p className="start-cards__none">reading…</p> : null}
            </section>

            {WITHIN.map((c) => card(c, false))}

            {/* THE ONES THAT LEAVE, kept apart from the ones that do not — his distinction. A row of
                its own, marked, so "this opens a tab" is read before it is pressed rather than
                discovered afterwards. */}
            <div className="start-cards__outs">{OPENS.map((c) => card(c, true))}</div>
          </div>
        )}
      </div>
    </div>
  );
}
