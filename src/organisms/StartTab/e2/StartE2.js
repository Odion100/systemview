import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard, DONE } from "../../Board/boardFormat";
import { BOARD_PATH, ORIENT_FILES, boardOpen, changedRows, introLede, waitingDocs, whereLine } from "../c/intro";
import "./styles.scss";

// ═══ E2 · THE FRONT PAGE ═══════════════════════════════════════════════════════════════════════
//
// WHAT THIS PAGE IS. It is the page the `+` opens — the one every session begins on, and therefore
// the most-visited screen in this product. It is not a waiting room between two real pages and it
// is not the absence of anything: it offers five things, and a project is ONE of the five, sitting
// beside project search, the file navigator, the Dashboard and the handbook. It announces no
// absence, because nothing is absent. Something simply has not been chosen yet, which is the
// ordinary condition of a tab that is one second old and needs no caption.
//
// THE READING, in one line: **a person who presses `+` is almost never browsing — they are
// resuming, and resuming is a question about TIME, not about names.** Nobody scans an alphabetical
// list of twelve repositories to find the one they were in twenty minutes ago. So this page is an
// EDITION: a dateline, a lead story, and every project on the machine ranked by when something last
// happened in it — newest first, oldest at the foot.
//
// AND THE HEADLINES ARE HIS OWN WORDS. What a person remembers about where they left off is not the
// folder's name, it is the sentence they wrote when they stopped — *"The circles say which ones he
// reviewed and flagged"*, *"The cooking dot animates again"*. Those sentences already exist: git's
// log rides on `gitState`, so every project can lead with its last subject line for free. A row
// here says what was happening; the project code is the byline under it. That is the difference
// between a page that lists nouns and a page that tells you where you were.
//
// WHAT LEADS, AND WHAT IS DEFERRED:
//   · The FOUR PROJECT-WIDE DOORS are the masthead — one keyed rail, always in the same pixels, read
//     once and then never hunted for again. They are chrome on purpose: four equal tiles in the
//     middle of the page would be a launcher, which is the shape that says "pick one" to somebody
//     who opened a tab precisely because they had not picked. They lose no reach by being a rail —
//     each one is a key (`/`, `F`, `D`, `?`) and a press.
//   · The MOST RECENT PROJECT is the lead story and gets the room: its last subject in full, where
//     the tree stands, the paragraph the project wrote about itself, and the handful of addresses
//     that are open in it — each of which opens straight from here, in that project.
//   · EVERYTHING ELSE is one line, in time bands. A repo nobody has touched in four months is a row
//     at the foot with a name and a date, which is all the attention it has earned today.
//
// IT IS KEYBOARD-FIRST, because he is. `/ F D ?` are the four doors, `1`–`9` jump to a project,
// `↑ ↓` / `j k` move the cursor and `⏎` stands in it. The keys are PRINTED on the page rather than
// hidden in a tooltip — a shortcut nobody can see is a shortcut nobody uses.
//
// IT NEVER RENDERS WHAT COMES NEXT. No results, no tree, no project page. There is also no search
// BOX, and that is deliberate rather than an omission: the only thing this page can say about search
// is `onNavigate("search")`, which carries no query — so a box here would swallow a typed phrase and
// then throw it away at the door. The decision is offered; the destination owns the typing.
//
// EVERY READ THAT FAILED SAYS SO, AND SAYS IT WHERE ITS ROW WOULD HAVE BEEN. A repository whose git
// read died is not a quiet repository: it is sorted into a band of its own, carrying git's own
// complaint, never into "before that" where it would read as dormant. A registry that never answered
// makes every row decline to count rather than all of them report none.
//
// COLOUR, MEASURED. Every word on this page is `--sv-text`. White on `--sv-blue` fails AA in seven
// of eleven themes and appears nowhere; `--sv-text-muted` and `--sv-text-faint` fail on two of the
// four canvases and appear nowhere either. The quiet tiers are size, weight, letter-spacing, rules
// and whitespace — see `styles.scss`, which carries the measurements.

/** Every failure gets words. A thrown thing with no message still has to read as a sentence. */
const say = (e) => String((e && e.message) || e) || "it did not say why";

/** How many projects may be asked for their standing at once — each one is a `git status`. */
const LANES = 3;

// ── TIME, OFF GIT'S OWN WORDS ──────────────────────────────────────────────────────────────────
//
// `gitState.log` carries `%ar` — git's relative date, as ENGLISH: "11 minutes ago", "3 days ago",
// "2 years, 4 months ago". The page DISPLAYS that string untouched, because it is already the right
// answer and re-deriving it from a timestamp git did not send would be inventing one. What the page
// needs on top of it is an ORDER, which is what this turns it into.
//
// AN UNPARSEABLE STRING IS NOT AGE ZERO AND IT IS NOT OLD EITHER — it is unknown, and it gets a band
// that says so. git honours the locale, so a machine running in another language answers in words
// this cannot read, and the page must not quietly rank twelve projects by a number it guessed.
const UNIT = {
  second: 1,
  minute: 60,
  hour: 3600,
  day: 86400,
  week: 604800,
  month: 2629800, // git's own month: a twelfth of a year
  year: 31557600,
};

export const agoSeconds = (when) => {
  // The FIRST unit is the one that orders — "2 years, 4 months ago" is ranked by the years, and the
  // months only matter inside a band this page does not subdivide.
  const m = /(\d+)\s+(second|minute|hour|day|week|month|year)s?/.exec(String(when || ""));
  if (!m) return null;
  return Number(m[1]) * UNIT[m[2]];
};

// THE BANDS ARE THE PAGE'S STRUCTURE — each one is a rule with a few words on it, which is how a
// quiet tier gets made without reaching for grey. Ordered newest first; the three at the end carry
// no time because their rows have none, and each of those three is a DIFFERENT fact about a
// repository rather than three ways of saying "nothing here".
export const BANDS = [
  ["hour", "Within the hour", 3600],
  ["today", "Earlier today", 86400],
  ["week", "This week", 604800],
  ["month", "This month", 2629800],
  ["older", "Before that", Infinity],
  ["undated", "Dated in words this window cannot read", null],
  ["none", "Nothing committed here yet", null],
  ["bad", "Git did not answer for these", null],
];

export const bandOf = (secs) => {
  if (secs === null || secs === undefined) return "undated";
  const hit = BANDS.find(([, , under]) => under && secs < under);
  return hit ? hit[0] : "older";
};

/**
 * EVERY PROJECT AS A ROW, IN EDITION ORDER — the one piece of this page worth pinning away from
 * React, because the ordering IS the design.
 *
 * `standings[code]` is `undefined` while a project has not answered, which is why a row can say
 * "reading" rather than joining a band it has not earned. `openBy` is `null` when the registry
 * refused, and a row carries `open: null` through rather than `0` — a count nobody measured must
 * never render as a measured zero.
 */
export const editionRows = (codes, standings, openBy, roots = {}) => {
  const rows = (codes || []).map((code) => {
    const git = standings[code];
    const open = openBy ? openBy[code] || 0 : null;
    const base = { code, root: roots[code] || "", git, open, subject: "", when: "", secs: null };
    if (git === undefined) return { ...base, band: "reading", why: "reading this repository…" };
    if (!git || git.ok === false) return { ...base, band: "bad", why: (git && git.error) || "git did not run here" };
    if (!git.repo) return { ...base, band: "none", why: "this folder is not a git repository" };
    const top = (git.log || [])[0];
    if (!top) return { ...base, band: "none", why: "a repository with no commit on it yet" };
    const secs = agoSeconds(top.when);
    return { ...base, subject: top.subject || "(a commit with no subject)", when: top.when || "", secs, band: bandOf(secs), why: "" };
  });
  // NEWEST FIRST, AND A STABLE TIE — two projects committed "3 days ago" must not swap places
  // between renders, so the code breaks the tie and the order is a function of the data alone.
  const rank = (r) => BANDS.findIndex(([k]) => k === r.band);
  return rows.sort((a, b) => {
    if (a.band !== b.band) return rank(a) - rank(b);
    if (a.secs !== b.secs) return (a.secs === null ? Infinity : a.secs) - (b.secs === null ? Infinity : b.secs);
    return a.code.localeCompare(b.code);
  });
};

/** The rows, cut into the bands they named, in band order, with the empty bands dropped. */
export const shelve = (rows) =>
  BANDS.map(([key, title]) => [key, title, rows.filter((r) => r.band === key)]).filter(([, , list]) => list.length);

// ── THE READS ──────────────────────────────────────────────────────────────────────────────────

/**
 * WHAT THE MACHINE KNOWS — the two reads that are about every project rather than about one.
 *
 * `projectRoots()` is the widest project list there is (`projectCodes()` in `searchEverywhere` folds
 * the same answer down to its keys, and the Dashboard reads it too). `documentsRegistry({})` with no
 * project is the registry's documented shape for "all of them", and every row names its `project` —
 * so ONE call answers how much is unfinished in each.
 *
 * NOT ASKED YET AND ASKED-AND-EMPTY ARE DIFFERENT VALUES (`null` against `[]`). That distinction is
 * the only reason this page can tell a hub that is not there from a machine with nothing on it.
 */
function useMachine() {
  const { SystemViewService } = useContext(ServiceContext);
  const [got, setGot] = useState({ reading: true, codes: null, roots: {}, codesErr: "", docs: null, docsErr: "" });

  useEffect(() => {
    let dead = false;
    setGot({ reading: true, codes: null, roots: {}, codesErr: "", docs: null, docsErr: "" });
    (async () => {
      const hub = SystemViewService && SystemViewService.SystemView;
      const agent = SystemViewService && SystemViewService.Agent;
      const [list, docs] = await Promise.all([
        hub && hub.projectRoots
          ? Promise.resolve(hub.projectRoots()).then((r) => ({ roots: r || {} }), (e) => ({ error: say(e) }))
          : Promise.resolve({ error: "this window has no hub to ask for the project list" }),
        agent && agent.documentsRegistry
          ? Promise.resolve(agent.documentsRegistry({})).then((r) => ({ docs: Array.isArray(r) ? r : [] }), (e) => ({ error: say(e) }))
          : Promise.resolve({ error: "this window has no hub to ask for the document registry" }),
      ]);
      if (dead) return;
      setGot({
        reading: false,
        codes: list.error ? null : Object.keys(list.roots).filter(Boolean).sort(),
        roots: list.roots || {},
        codesErr: list.error || "",
        docs: docs.error ? null : docs.docs,
        docsErr: docs.error || "",
      });
    })();
    return () => {
      dead = true;
    };
  }, [SystemViewService]);

  return got;
}

/**
 * WHERE EVERY PROJECT STANDS — one `gitState` each, in bounded lanes.
 *
 * Twelve `git status` calls unleashed at once is a shape that has taken this machine down before, and
 * each answer lands on its own so the edition prints row by row instead of waiting on the slowest
 * repository. A call that threw is kept AS a failure — never dropped, never flattened into a clean
 * tree — because a project missing from this map is one that has not answered yet, and the page says
 * two different things about those.
 */
function useStandings(codes) {
  const [by, setBy] = useState({});

  useEffect(() => {
    setBy({});
    if (!codes || !codes.length) return undefined;
    let dead = false;
    let at = 0;
    const worker = async () => {
      for (let i = at++; i < codes.length; i = at++) {
        const code = codes[i];
        let answer;
        try {
          answer = await hostFiles(code).gitState();
        } catch (e) {
          answer = { ok: false, error: say(e) };
        }
        if (dead) return;
        setBy((prev) => ({ ...prev, [code]: answer || { ok: false, error: "the hub answered with nothing" } }));
      }
    };
    Array.from({ length: Math.min(LANES, codes.length) }, worker).forEach((p) => p.catch(() => null));
    return () => {
      dead = true;
    };
  }, [codes]);

  return by;
}

/**
 * THE LEAD STORY'S OWN READS — the project's first paragraph and its board, for ONE project.
 *
 * Only the lead gets this. Reading a readme and a board for all twelve would make the `+` slower
 * than the popup it replaced, and eleven of those answers would be rendered nowhere.
 *
 * Each read keeps its own failure: a board that is absent is not a board with no cards on it, and a
 * project with no readme is the ordinary case rather than an error.
 */
const COLD = { reading: true, lede: "", from: "", cards: null, boardErr: "" };

function useLeadStory(code) {
  const [story, setStory] = useState(COLD);

  useEffect(() => {
    setStory(COLD);
    if (!code) return undefined;
    let dead = false;
    (async () => {
      const files = hostFiles(code);
      // TRIED IN ORDER, STOPPING AT THE FIRST THAT READS — asking for all four at once is three
      // guaranteed refusals on every project, and the refusal path is the expensive one.
      const orient = async () => {
        for (const path of ORIENT_FILES) {
          try {
            const f = await files.readFile({ path });
            const lede = introLede(f && f.content);
            if (lede) return { lede, from: path };
          } catch {
            /* the next candidate, or none */
          }
        }
        return { lede: "", from: "" };
      };
      const [intro, board] = await Promise.all([
        orient(),
        files.readFile({ path: BOARD_PATH }).then((f) => ({ cards: parseBoard((f && f.content) || "") }), (e) => ({ error: say(e) })),
      ]);
      if (dead) return;
      setStory({ reading: false, lede: intro.lede, from: intro.from, cards: board.cards || null, boardErr: board.error || "" });
    })();
    return () => {
      dead = true;
    };
  }, [code]);

  return story;
}

// ── THE MASTHEAD RAIL ──────────────────────────────────────────────────────────────────────────
//
// THE FOUR THAT ARE NOT A PROJECT, each with the key that reaches it. They are one strip rather than
// four panels because they are the page's standing furniture: read once, then operated by hand.
// `search` and `how` take the two keys that need no letter (`/` is every editor's find and `?` is
// every application's help), which leaves the two one-word surfaces their initials.
const DOORS = [
  ["search", "/", "Search", "every project — file names, and what is inside the files"],
  ["files", "F", "Files", "walk the tree a folder at a time, with no address to remember"],
  ["dash", "D", "Dashboard", "every arc, RFC, gap and report, across every project at once"],
  ["how", "?", "How we work", "the one handbook — conventions, document kinds, lifecycle"],
];

/** The key a press is remembered by, printed rather than hidden. */
const Key = ({ children }) => <kbd className="start-e2__key">{children}</kbd>;

/**
 * ONE ROW SHAPE FOR EVERY ADDRESS the lead story offers — a changed file, an unfinished document,
 * the board. They are three answers to one question (*what is open in here*), so they are one list
 * and one row, each carrying the kind it is.
 */
const Open = ({ onOpen, kind, tone, label, meta, title }) => (
  <li>
    <button type="button" className="start-e2__open" onClick={onOpen} title={title || label}>
      <span className={`start-e2__kind is-${tone}`}>{kind}</span>
      <span className="start-e2__openLabel">{label}</span>
      {meta ? <span className="start-e2__openMeta">{meta}</span> : null}
    </button>
  </li>
);

/**
 * `{ onNavigate, onPickProject }` — both optional, so the page renders standalone and a press with
 * nothing wired behind it refuses quietly instead of taking the tab down.
 *
 * - `onNavigate(where)` — `"search"`, `"files"`, `"dash"`, `"how"`.
 * - `onPickProject(code)` — the tab becomes about that project, and this page is finished.
 */
export default function StartE2({ onNavigate = () => {}, onPickProject = () => {} }) {
  const machine = useMachine();
  const standings = useStandings(machine.codes);
  const page = useRef(null);
  const [at, setAt] = useState(0);

  // THE DATELINE IS STAMPED ONCE, AT ARRIVAL, and never ticks. Everything below it was read at that
  // moment and is true as of it; a clock that kept moving over facts that did not would be the one
  // element on the page actively lying.
  const [opened] = useState(() => new Date());

  // KEYS WORK WHEN THE PAGE HAS FOCUS, which it takes on arrival. Scoped to this element rather than
  // to the window, so a page that is one pane among several never eats a keystroke meant for a
  // sibling — and because presses bubble, the keys keep working after the cursor has been clicked
  // onto a row.
  useEffect(() => {
    if (page.current) page.current.focus({ preventScroll: true });
  }, []);

  // HOW MUCH IS UNFINISHED IN EACH PROJECT, off the one registry read — `null` while the registry
  // has said nothing, so the rows can decline to count instead of all counting none.
  const openBy = useMemo(() => {
    if (!machine.docs) return null;
    const grouped = {};
    for (const r of machine.docs) {
      const p = r && r.project;
      if (!p) continue;
      (grouped[p] = grouped[p] || []).push(r);
    }
    const out = {};
    for (const code of Object.keys(grouped)) out[code] = waitingDocs(grouped[code], 0).total;
    return out;
  }, [machine.docs]);

  const rows = useMemo(
    () => editionRows(machine.codes, standings, openBy, machine.roots),
    [machine.codes, standings, openBy, machine.roots],
  );

  // THE EDITION IS NOT RANKED UNTIL EVERY PROJECT HAS ANSWERED, and the reason is his hands rather
  // than aesthetics: rows that re-sort while answers trickle in would move a project out from under
  // a key he is already pressing. So while it prints, the rows hold the list's own order and nothing
  // claims to be the lead; when the last repository answers, the page settles into time order once.
  const answered = machine.codes ? machine.codes.filter((c) => standings[c] !== undefined).length : 0;
  const printing = !!(machine.codes && machine.codes.length && answered < machine.codes.length);
  const order = useMemo(
    () => (printing ? (machine.codes || []).map((code) => rows.find((r) => r.code === code)).filter(Boolean) : rows),
    [printing, machine.codes, rows],
  );

  const lead = printing ? null : order[0];
  const rest = printing ? order : order.slice(1);
  const story = useLeadStory(lead ? lead.code : "");

  const cursor = Math.min(at, Math.max(0, order.length - 1));
  const stand = useCallback((code) => code && onPickProject(code), [onPickProject]);

  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === "/" || k === "?") {
      // `/` and `?` are both shifted characters on somebody's layout — swallowing the default is
      // what keeps a browser's quick-find from opening over the top of the page it was aimed at.
      e.preventDefault();
      onNavigate(k === "/" ? "search" : "how");
      return;
    }
    if (k === "f" || k === "F") {
      onNavigate("files");
      return;
    }
    if (k === "d" || k === "D") {
      onNavigate("dash");
      return;
    }
    if (/^[1-9]$/.test(k)) {
      const row = order[Number(k) - 1];
      if (row) stand(row.code);
      return;
    }
    if (k === "ArrowDown" || k === "j") {
      e.preventDefault();
      setAt(Math.min(order.length - 1, cursor + 1));
      return;
    }
    if (k === "ArrowUp" || k === "k") {
      e.preventDefault();
      setAt(Math.max(0, cursor - 1));
      return;
    }
    if (k === "Enter" && order[cursor]) stand(order[cursor].code);
  };

  // THE LEAD STORY'S LEDGER, from the reads already in hand — the registry rows that belong to it,
  // the files git says are in flight, and the board.
  const mine = useMemo(
    () => (machine.docs && lead ? machine.docs.filter((r) => r && r.project === lead.code) : null),
    [machine.docs, lead],
  );
  const waiting = useMemo(() => waitingDocs(mine || [], 4), [mine]);
  const changed = useMemo(() => changedRows(lead ? lead.git : null, 5), [lead]);
  const cards = boardOpen(story.cards, DONE);
  const openHere = (path) => lead && openAddress({ projectCode: lead.code, path });

  // ONE LINE OF WHAT WAS READ, composed from what actually came back. Each clause is dropped rather
  // than guessed at, so the sentence is short on a machine that answered for little and never says a
  // number nobody measured.
  const dirty = rows.filter((r) => r.git && r.git.ok !== false && r.git.repo && (r.git.changed || []).length).length;
  const tally = [];
  if (machine.codes) tally.push(`${machine.codes.length} project${machine.codes.length === 1 ? "" : "s"} on this machine`);
  if (!printing && lead && lead.when) tally.push(`the newest commit landed ${lead.when}, in ${lead.code}`);
  if (!printing && dirty) tally.push(`${dirty} ${dirty === 1 ? "has" : "have"} work that is not committed`);

  const row = (r, n) => (
    <li key={r.code}>
      <button
        type="button"
        className={`start-e2__row${n - 1 === cursor ? " is-at" : ""}`}
        onClick={() => stand(r.code)}
        onMouseEnter={() => setAt(n - 1)}
        title={r.root || r.code}
      >
        <span className="start-e2__num">{n <= 9 ? <Key>{n}</Key> : <span className="start-e2__numPlain">{n}</span>}</span>
        <span className="start-e2__said">
          {/* THE SENTENCE FIRST AND THE REPOSITORY SECOND — what he remembers is what he was doing. */}
          <span className="start-e2__subject">{r.subject || r.why}</span>
          <span className="start-e2__byline">
            <span className="start-e2__code">{r.code}</span>
            {r.git && r.git.repo && r.git.branch ? <span className="start-e2__fact">{r.git.branch}</span> : null}
            {r.when ? <span className="start-e2__fact">{r.when}</span> : null}
            {r.git && r.git.ok !== false && r.git.repo && (r.git.changed || []).length ? (
              <span className="start-e2__fact is-live">{(r.git.changed || []).length} uncommitted</span>
            ) : null}
            {r.open === null ? null : r.open ? <span className="start-e2__fact">{r.open} unfinished</span> : null}
          </span>
        </span>
      </button>
    </li>
  );

  let n = printing ? 0 : 1; // the lead is number 1 when there is one

  return (
    <div className="start-e2" ref={page} tabIndex={-1} onKeyDown={onKeyDown}>
      {/* ── THE MASTHEAD ─────────────────────────────────────────────────────────────────────── */}
      <div className="start-e2__rail">
        {DOORS.map(([where, key, name, says]) => (
          <button key={where} type="button" className="start-e2__door" onClick={() => onNavigate(where)} title={says}>
            <Key>{key}</Key>
            <span className="start-e2__doorName">{name}</span>
          </button>
        ))}
      </div>

      <header className="start-e2__mast">
        <h1 className="start-e2__title">Where to</h1>
        <p className="start-e2__dateline">
          read at{" "}
          {opened.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} ·{" "}
          {opened.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        {/* WHAT THE PAGE SAYS BEFORE IT IS TOUCHED — the four doors glossed in prose rather than
            captioned four times, which is the difference between a rail and a launcher. */}
        <p className="start-e2__standfirst">
          Search every project by file name and by what is inside the files, walk the tree a folder at a time, open the
          dashboard of every arc, RFC, gap and report, or read the handbook: those four are the rail above, by key or by
          press. Below is every project on this machine, newest first, each leading with the last thing said in it —{" "}
          <Key>1</Key>–<Key>9</Key> picks one, <Key>↑</Key> <Key>↓</Key> moves and <Key>⏎</Key> stands in it.
        </p>
        {tally.length ? <p className="start-e2__tally">{tally.join(" · ")}</p> : null}
      </header>

      {/* ── WHAT COULD NOT BE READ, SAID BEFORE ANYTHING IS RANKED ──────────────────────────── */}
      {machine.reading && !machine.codes ? <p className="start-e2__note">reading the project list…</p> : null}
      {machine.codesErr ? (
        <p className="start-e2__bad">
          The project list did not come back — {machine.codesErr}. That is the hub not answering, and not a machine with no
          projects on it. The four above do not need it.
        </p>
      ) : null}
      {machine.codes && !machine.codes.length ? (
        <p className="start-e2__note">
          The hub answered, and it knows no projects yet. The four above are reachable regardless.
        </p>
      ) : null}
      {machine.docsErr ? (
        <p className="start-e2__bad">
          The document registry did not answer — {machine.docsErr}. No row below says how much is unfinished in it, and
          none of them is claiming nothing is.
        </p>
      ) : null}

      {/* ── THE LEAD STORY ──────────────────────────────────────────────────────────────────── */}
      {printing ? (
        <p className="start-e2__note">
          {answered} of {machine.codes.length} repositories have answered — the order settles once they all have, so
          nothing moves under your hands.
        </p>
      ) : null}

      {lead ? (
        <section className="start-e2__lead" aria-label="the most recent project">
          <button
            type="button"
            className={`start-e2__leadPress${cursor === 0 ? " is-at" : ""}`}
            onClick={() => stand(lead.code)}
            onMouseEnter={() => setAt(0)}
            title={lead.root || lead.code}
          >
            <Key>1</Key>
            <span className="start-e2__leadCode">{lead.code}</span>
            {lead.when ? <span className="start-e2__leadWhen">{lead.when}</span> : null}
          </button>

          <p className="start-e2__headline">{lead.subject || lead.why}</p>
          <p className="start-e2__stand">{whereLine(lead.git)}</p>

          {story.lede ? (
            <p className="start-e2__lede">
              {story.lede}{" "}
              <button type="button" className="start-e2__cite" onClick={() => openHere(story.from)}>
                {story.from}
              </button>
            </p>
          ) : story.reading ? null : (
            <p className="start-e2__lede is-none">
              This project says nothing about itself — there is no README.md or CLAUDE.md here to read.
            </p>
          )}

          {/* WHAT IS OPEN IN THE LEAD, as addresses rather than as counts. A number with no door is a
              dashboard tile; this page is a decision, so every line below opens — in the project it
              belongs to, which is said out loud rather than inherited from the tab. */}
          <h2 className="start-e2__band is-open">Open in {lead.code}</h2>
          <ul className="start-e2__opens">
            {cards > 0 ? (
              <Open
                onOpen={() => openHere(BOARD_PATH)}
                kind="board"
                tone="board"
                label={`${cards} card${cards === 1 ? "" : "s"} nobody has resolved`}
                title={BOARD_PATH}
              />
            ) : null}
            {waiting.rows.map((d) => (
              <Open key={d.id} onOpen={() => openHere(d.path)} kind={d.id} tone={d.kind} label={d.title} meta={d.note} title={d.path} />
            ))}
            {lead.git && lead.git.ok !== false && lead.git.repo
              ? changed.rows.map((f) => (
                  <Open
                    key={f.path}
                    onOpen={() => openHere(f.path)}
                    kind={f.mark}
                    tone="file"
                    label={f.path}
                    meta={f.change === "untracked" ? "untracked" : ""}
                  />
                ))
              : null}
          </ul>

          {/* ABSENCE STATED, PER SOURCE — each half of that ledger can fail on its own, and a half
              that failed has to say so where its rows would have been. */}
          {mine === null ? (
            <p className="start-e2__bad">
              No document is listed above: {machine.docsErr || "the registry answered with nothing"}. That is not a project
              with nothing unfinished in it.
            </p>
          ) : waiting.total > waiting.rows.length ? (
            <p className="start-e2__note">
              {waiting.rows.length} of {waiting.total} unfinished documents — the newest registered are the ones above.
            </p>
          ) : null}
          {changed.total > changed.rows.length ? (
            <p className="start-e2__note">
              {changed.rows.length} of {changed.total} uncommitted files — the rest are in the version-control panel.
            </p>
          ) : null}
          {!story.reading && story.cards === null ? (
            <p className="start-e2__note">
              No board was read at {BOARD_PATH}
              {story.boardErr ? ` — ${story.boardErr}` : ""}, so no card is counted above.
            </p>
          ) : null}
          {!story.reading && mine !== null && story.cards !== null && !cards && !waiting.total && !changed.total ? (
            <p className="start-e2__note">
              Nothing is open here, and all three were asked: the tree is clean, every registered document is finished and
              the board is resolved.
            </p>
          ) : null}
        </section>
      ) : null}

      {/* ── THE REST OF THE EDITION ─────────────────────────────────────────────────────────── */}
      {printing ? (
        <ul className="start-e2__rows">{rest.map((r) => row(r, ++n))}</ul>
      ) : (
        shelve(rest).map(([key, title, list]) => (
          <section key={key} className="start-e2__sec">
            <h2 className={`start-e2__band is-${key}`}>{title}</h2>
            {/* A BAND THAT IS ABOUT A FAILURE EXPLAINS ITSELF ONCE, over its rows — these repositories
                are not dormant and not clean, they are unread, and the band above them would
                otherwise be read as the oldest news on the page. */}
            {key === "bad" ? (
              <p className="start-e2__bad">
                Nothing is known about these — git refused, so neither the tree nor the branch below is measured. They are
                not quiet repositories.
              </p>
            ) : null}
            <ul className="start-e2__rows">{list.map((r) => row(r, ++n))}</ul>
          </section>
        ))
      )}
    </div>
  );
}
