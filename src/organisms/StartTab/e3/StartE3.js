import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard, DONE } from "../../Board/boardFormat";
import { BOARD_PATH, boardOpen, changedRows, waitingDocs, whereLine } from "../project/intro";
import "./styles.scss";
import BackHeader from "../BackHeader";

// ═══ E3 · THE NEW TAB PAGE ═════════════════════════════════════════════════════════════════════
//
// THE READING, IN ONE SENTENCE: **a new tab is opened to RESUME, so this page is the machine's own
// recent work as a timeline, newest at the top, and every point on it is a key away.**
//
// WHAT THIS PAGE IS. The page the `+` opens — the first screen of a session and the most visited
// surface in the product, with its own identity and its own job, the way a browser's new tab has
// one. It is arrived at, never gone back to, and it lacks nothing: it OFFERS five things, which are
// project search, file navigation, the Dashboard, How we work, and a project. A project is ONE OF
// THE FIVE and never a precondition for the other four, so nothing here announces its absence —
// there is nothing absent, and a page that announced the absence of exactly one of its own options
// would be saying that option is the special one and is currently broken.
//
// WHY A TIMELINE AND NOT TILES. Nobody presses `+` to browse. They press it because something is
// half-finished somewhere and they are going back to it — which makes "where was I" the one
// question this page exists to answer, and a grid of equal tiles the one shape that cannot answer
// it. So the body of the page is the twelve projects ordered by WHEN HE LAST TOUCHED THEM, banded
// into within-the-hour / today / this week / this month / before that. The arrangement IS the
// answer: the thing he is coming back to is the thing at the top, and the bands tell him how cold
// the rest has gone without him reading a single number.
//
// WHERE THE WORDS COME FROM. Git already writes the only summary of his work that is never stale —
// the commit subject — and `gitState` carries 40 of them. So a row does not say "3 files changed",
// it says **"The circles say which ones he reviewed and flagged" · 14 minutes ago**. His own last
// sentence in that repo, which is the fastest possible way to remember what he was doing in it.
//
// WHAT LEADS. The first row of the first band is OPEN: the standing line, the files still in
// flight, the documents still unfinished, the board's open cards — every one of them a press that
// opens that file IN ITS OWN PROJECT. Resuming at its most literal: press `+`, and the file you
// were editing is already on screen. Every other project is one dense line, because the second-most
// likely answer does not need to argue with the first.
//
// WHAT IS DEFERRED, AND HOW. The other four doors sit ABOVE the timeline in a tight strip of four
// keyed lines. Above, so all five decisions are in the first screenful of a page that can be twelve
// projects long; tight, because density is the honest way to rank them — deferring by POSITION
// would have pushed four of the five below the fold, which is the one thing a front door may not do.
//
// THE KEYBOARD IS THE POINT. He works fast and mostly by keyboard, so every decision on this page
// has a single key and the key is DRAWN on it: `/` search, `f` files, `d` Dashboard, `h` the
// handbook, and `1`–`9` down the timeline. Nothing has to be hunted for with a pointer, and nothing
// is hidden behind a shortcut you had to already know.
//
// WHAT IS DELIBERATELY NOT HERE. No README lede and no root chips, though `c/intro` computes both.
// A readme's opening line orients a STRANGER; the man resuming wrote it. On a page whose job is
// "where was I", a paragraph about what the project is would be the most prominent thing on screen
// and the least useful, so the space goes to his last commit instead.
//
// COLOUR, MEASURED. Every word on this page is `--sv-text` (6.60–15.82:1 across default and nebula,
// light and dark, on bg / surface / hover / inset). `--sv-text-muted` measures 3.07:1 on the default
// light surface and `--sv-text-faint` bottoms out at 1.99:1 on nebula dark, so neither appears here
// at all — the quiet tiers are size, weight, letter-spacing, rules and whitespace. There is no white
// text on `--sv-blue` anywhere (3.68:1 default light, 2.88:1 default dark, 1.78:1 at worst); the
// accent is used as a BORDER beside words that stay in the text token. Failure is a red RULE with
// black-token words, because `--sv-danger` is tuned for fills and not for sentences.

/** Every refusal gets words. A thrown thing with no message still has to read as a sentence. */
const say = (e) => String((e && e.message) || e) || "it did not say why";

/** How many projects may be asked for their standing at once — each one is a `git status`. */
const LANES = 3;

// ── TIME, AS GIT ALREADY WROTE IT ──────────────────────────────────────────────────────────────
//
// `gitState.log` carries `%ar` — "14 minutes ago", "3 days ago" — and nothing absolute. That string
// is what gets DRAWN (it is already the phrasing he reads everywhere else in this window), but the
// page also has to SORT by it, so it is parsed back into seconds here.
//
// A STRING THAT DOES NOT PARSE RETURNS `null`, NEVER `0`. Zero would sort an unreadable stamp to the
// very top of a page whose entire claim is "this is what you touched last" — the one lie this
// arrangement is capable of telling. Unparsed rows land in their own band at the bottom instead.
const UNITS = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 };

export const agoSeconds = (when) => {
  const s = String(when || "").trim().toLowerCase();
  if (!s) return null;
  if (s === "just now" || s === "now") return 0;
  if (!/ago$/.test(s)) return null;
  // Git compounds the long ones ("2 years, 3 months ago"); the leading term decides the band and
  // the ordering within a band at that distance is not a fact anybody is reading.
  const m = s.match(/(\d+)\s+(second|minute|hour|day|week|month|year)s?/);
  return m ? Number(m[1]) * UNITS[m[2]] : null;
};

// THE BANDS — how cold, said in words rather than in a number nobody converts. The last one has no
// ceiling on purpose: a project untouched for three years is simply "before that", and inventing
// finer grades down there would be precision about the part of the list he is not reading.
export const BANDS = [
  [3600, "Within the hour"],
  [86400, "Earlier today"],
  [604800, "This week"],
  [2592000, "This month"],
  [Infinity, "Before that"],
];

export const bandOf = (sec) => (sec == null ? "" : BANDS.find(([max]) => sec < max)[1]);

/**
 * THE TIMELINE ITSELF — four piles, because four things can be true of a project and only one of
 * them is "here is when you last touched it".
 *
 * `reading` is a project whose git has not come back YET. `failed` is one whose read DIED, and it
 * keeps its reason: a repo that could not be read is not a repo with no history, and filing it at
 * the cold end of a timeline would be this page stating a measurement it never took. `undated` is
 * read-and-answered with no usable stamp — a fresh repo, a folder that is not one — which is a real
 * answer and gets a band of its own rather than a guess at a position.
 */
export const trailOf = (codes, standings) => {
  const dated = [];
  const undated = [];
  const failed = [];
  const reading = [];
  for (const code of codes || []) {
    const git = standings[code];
    if (git === undefined) {
      reading.push(code);
      continue;
    }
    if (!git || git.ok === false) {
      failed.push({ code, why: (git && git.error) || "the hub answered with nothing" });
      continue;
    }
    const head = (git.log || [])[0] || null;
    const sec = head ? agoSeconds(head.when) : null;
    if (sec == null) undated.push({ code, git, head: head || null, sec: null });
    else dated.push({ code, git, head, sec });
  }
  dated.sort((a, b) => a.sec - b.sec || a.code.localeCompare(b.code));
  undated.sort((a, b) => a.code.localeCompare(b.code));
  return { dated, undated, failed, reading };
};

/** The dated rows cut into bands, in the order they already sort — heads with nothing under them
 *  are never drawn, because an empty band would read as a measured silence in that stretch. */
export const bandsOf = (dated) => {
  const out = [];
  for (const row of dated) {
    const name = bandOf(row.sec);
    const last = out[out.length - 1];
    if (last && last.name === name) last.rows.push(row);
    else out.push({ name, rows: [row] });
  }
  return out;
};

/**
 * WHAT THE MACHINE KNOWS — the two reads that are about every project at once.
 *
 * Asked through the hub on the context rather than through `projectCodes()`, for the one reason
 * this whole page turns on: that helper folds a refusal into `[]`, and a hub that never answered
 * must not be drawn as a machine with no projects on it. The registry answers for every project in
 * one call (`documentsRegistry({})`, each row naming its `project`), so "what is unfinished" costs
 * one read for the whole page rather than one per row.
 *
 * NOT READ YET AND READ-AND-EMPTY ARE DIFFERENT VALUES — `null` against `[]` — which is the only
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
 * WHERE HE STANDS IN EVERY PROJECT — bounded lanes, because twelve `git status` calls unleashed at
 * once is the shape that has taken his machine down before, and each answer lands on its own so the
 * timeline fills in from the top rather than waiting on the slowest repo.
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
  }, [codes]);

  return by;
}

/**
 * THE BOARD, FOR THE ONE PROJECT THAT LEADS — read as a file, exactly the way the board panel reads
 * it, because a project with no board is the ordinary case and not a failure.
 *
 * ONE project, not twelve, and that is the deferral the arrangement already argues for: the leading
 * row is the one being opened out, and eleven speculative reads of a file most repos do not have
 * would make the `+` slower than the popup it replaced for facts nobody is looking at. Asked only
 * once the standings have settled, so a leader that changes while the lanes are still answering
 * does not fetch a board per candidate.
 */
function useBoard(code, settled) {
  const [board, setBoard] = useState({ cards: null, err: "", asked: false });

  useEffect(() => {
    setBoard({ cards: null, err: "", asked: false });
    if (!code || !settled) return undefined;
    let dead = false;
    hostFiles(code)
      .readFile({ path: BOARD_PATH })
      .then(
        (f) => !dead && setBoard({ cards: parseBoard((f && f.content) || ""), err: "", asked: true }),
        (e) => !dead && setBoard({ cards: null, err: say(e), asked: true }),
      );
    return () => {
      dead = true;
    };
  }, [code, settled]);

  return board;
}

// ── THE PARTS ──────────────────────────────────────────────────────────────────────────────────

/** The key as it is actually printed on a keyboard. Hidden from the reader of a screen reader —
 *  the button's own name says where it goes, and `aria-keyshortcuts` says the key properly. */
const Cap = ({ k }) => (
  <span className="start-e3__cap" aria-hidden="true">
    {k}
  </span>
);

/**
 * THE FOUR DOORS THAT ARE NOT A PROJECT. Said in their own words rather than labelled: what the
 * Dashboard spans, what walking the files saves you from having to remember. Four of the five
 * decisions this page offers, and the fifth is the timeline underneath.
 */
const WAYS = [
  ["search", "/", "Search every project", "file names and contents, across all of them at once"],
  ["files", "f", "Walk the files", "a folder at a time — nothing to remember, nothing to type"],
  ["dash", "d", "Dashboard", "every arc, RFC, gap and report, in every project"],
  ["how", "h", "How we work", "the one handbook: conventions, document kinds, lifecycle"],
];

/** A row under the open project — a changed file, an unfinished document, the board. Each one opens
 *  its own address IN ITS OWN PROJECT, never in whatever project the window happens to be showing. */
const Open = ({ onOpen, mark, label, note, title }) => (
  <li>
    <button type="button" className="start-e3__open" onClick={onOpen} title={title || label}>
      <span className="start-e3__mark">{mark}</span>
      <span className="start-e3__path">{label}</span>
      {note ? <span className="start-e3__note">{note}</span> : null}
    </button>
  </li>
);

/**
 * `{ onNavigate, onPickProject }` — both optional, so the page renders standalone and the wiring is
 * somebody else's.
 *
 * - `onNavigate(where)` asks for one of the four surfaces that is not a project: `"search"`,
 *   `"files"`, `"dash"`, `"how"`.
 * - `onPickProject(code)` says the tab is about that project from here on.
 *
 * This page renders NONE of what follows either one. It is the decision, not the destination: no
 * results, no file tree, no page about a project. The one thing it opens itself is a FILE, via the
 * shared `openAddress`, because "the thing I was editing" is what a resumption screen exists to say
 * and sending him to a project page to find it again would be a step this page was built to delete.
 */
export default function StartE3({ onNavigate = () => {}, onPickProject = () => {}, onBack }) {
  const machine = useMachine();
  const standings = useStandings(machine.codes);

  const trail = useMemo(() => trailOf(machine.codes, standings), [machine.codes, standings]);
  const bands = useMemo(() => bandsOf(trail.dated), [trail.dated]);

  // THE ORDER THE KEYS FOLLOW IS THE ORDER THE EYE FOLLOWS. Computed off the drawn sequence rather
  // than off the project list, so `3` is always the third row from the top however the bands fall.
  const keyed = useMemo(() => [...trail.dated, ...trail.undated].slice(0, 9).map((r) => r.code), [trail.dated, trail.undated]);

  const settled = !machine.reading && !!machine.codes && trail.reading.length === 0;
  const leader = trail.dated[0] || trail.undated[0] || null;
  const board = useBoard(leader && settled ? leader.code : "", settled);

  // ONE PRESS, ONE PROJECT — and the project is the ROW'S, never the window's. The shared door
  // resolves an address against whatever project the tab is wearing, which on a page that spans
  // twelve of them would quietly open this repo's `src/App.js` instead of the one he pressed, with
  // nothing on screen to say the address had been read in the wrong place.
  const openIn = useCallback((projectCode, path) => openAddress({ projectCode, path }), []);

  // THE KEYBOARD LAYER, OVER REAL BUTTONS RATHER THAN INSTEAD OF THEM. Tab still walks the page and
  // ⏎ still presses what is focused; these are accelerators on top. A press is ignored with any
  // modifier held (that is the browser's and the shell's territory) and inside anything typeable,
  // so a page that one day grows a field cannot start eating characters out of it.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      const tag = el && el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (el && el.isContentEditable)) return;
      const way = WAYS.find(([, k]) => k === e.key);
      if (way) {
        e.preventDefault();
        onNavigate(way[0]);
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const code = keyed[Number(e.key) - 1];
        if (!code) return;
        e.preventDefault();
        onPickProject(code);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyed, onNavigate, onPickProject]);

  // THE PAGE'S OPENING SENTENCE, DERIVED. It says the one thing he came for before he has read
  // anything else, in git's own phrasing — and when a read has not landed or has died it says THAT
  // instead, because a confident sentence over a failed read is the only unrecoverable mistake a
  // page like this can make.
  const lede = (() => {
    if (leader && leader.head) return `You were last in ${leader.code}, ${leader.head.when}.`;
    if (machine.codesErr) return "The project list did not come back.";
    if (machine.codes && !machine.codes.length) return "The hub knows no projects on this machine yet.";
    if (!settled) return "Reading what you were last doing…";
    if (leader) return `${leader.code} is first, though nothing here carries a dated commit.`;
    return "Nothing could be read about any project just now.";
  })();

  // What the open project is in the middle of. The documents come off the ONE registry read, filtered
  // — reading it twice for two views of one answer is how two counts start disagreeing.
  const mine = useMemo(
    () => (machine.rows && leader ? machine.rows.filter((r) => r && r.project === leader.code) : null),
    [machine.rows, leader],
  );
  const waiting = useMemo(() => waitingDocs(mine || [], 4), [mine]);
  const changed = useMemo(() => changedRows(leader && leader.git, 5), [leader]);
  const cards = board.cards ? boardOpen(board.cards, DONE) : null;

  return (
    <div className="start-e3">
      <header className="start-e3__mast">
        {/* A WAY BACK, WHICH THIS PAGE HAD NONE OF. His instruction: *"the timeline card needs a
            carrot to be able to go back into it, just remember that."* It replaces the eyebrow
            rather than sitting beside it — the eyebrow said "New tab", and a header that says where
            you are AND takes you back says strictly more than one that only labels the page. */}
        <BackHeader onBack={onBack} title="Timeline" />
        <h1 className="start-e3__lede">{lede}</h1>
        <p className="start-e3__sub">
          Four ways in, then every project with the work you left in it — newest first. Every row has a key.
        </p>
      </header>

      {/* ── THE FOUR DOORS ───────────────────────────────────────────────────────────────────── */}
      <nav className="start-e3__ways" aria-label="Ways in">
        {WAYS.map(([where, key, name, says]) => (
          <button
            key={where}
            type="button"
            className="start-e3__way"
            aria-keyshortcuts={key}
            onClick={() => onNavigate(where)}
          >
            <Cap k={key} />
            <span className="start-e3__wayName">{name}</span>
            <span className="start-e3__waySays">{says}</span>
          </button>
        ))}
      </nav>

      {/* ── THE TIMELINE ─────────────────────────────────────────────────────────────────────── */}
      <section className="start-e3__trail" aria-label="Projects, by when you last touched them">
        {machine.codesErr ? (
          <p className="start-e3__bad">
            The project list did not come back — {machine.codesErr}. That is the hub not answering, not a machine with no
            projects on it. The four ways in above are unaffected.
          </p>
        ) : null}

        {machine.codes && !machine.codes.length ? (
          <p className="start-e3__said">
            The hub answered and knows no projects yet. Search and the file walk above still reach this machine.
          </p>
        ) : null}

        {/* A COUNT NOBODY TOOK MUST NOT READ AS A MEASURED ZERO. */}
        {machine.rowsErr ? (
          <p className="start-e3__bad">
            The document registry did not answer — {machine.rowsErr}. Nothing below says how much is unfinished, and
            nothing below is claiming that nothing is.
          </p>
        ) : null}

        {bands.concat(trail.undated.length ? [{ name: "No dated commit read", rows: trail.undated }] : []).map((band) => (
          <div className="start-e3__band" key={band.name}>
            <h2 className="start-e3__bandHead">{band.name}</h2>
            <ul className="start-e3__rows">
              {band.rows.map((row) => {
                const n = keyed.indexOf(row.code);
                const first = leader && row.code === leader.code;
                return (
                  <li className={`start-e3__row${first ? " is-open" : ""}`} key={row.code}>
                    <button
                      type="button"
                      className="start-e3__pick"
                      onClick={() => onPickProject(row.code)}
                      aria-keyshortcuts={n >= 0 ? String(n + 1) : undefined}
                      title={machine.roots[row.code] || row.code}
                    >
                      {n >= 0 ? <Cap k={String(n + 1)} /> : <span className="start-e3__cap is-blank" aria-hidden="true" />}
                      <span className="start-e3__code">{row.code}</span>
                      <span className="start-e3__when">{row.head ? row.head.when : "no commits read here"}</span>
                      <span className="start-e3__subject">{row.head ? row.head.subject : whereLine(row.git)}</span>
                    </button>

                    {first ? (
                      <div className="start-e3__detail">
                        <p className="start-e3__stand">{whereLine(row.git)}</p>

                        {changed.rows.length ? (
                          <ul className="start-e3__opens">
                            {changed.rows.map((f) => (
                              <Open
                                key={f.path}
                                mark={f.mark}
                                label={f.path}
                                onOpen={() => openIn(row.code, f.path)}
                                title={`open ${f.path} in ${row.code}`}
                              />
                            ))}
                            {changed.total > changed.rows.length ? (
                              <li className="start-e3__more">
                                and {changed.total - changed.rows.length} more uncommitted
                              </li>
                            ) : null}
                          </ul>
                        ) : null}

                        {mine === null ? null : waiting.rows.length ? (
                          <ul className="start-e3__opens">
                            {waiting.rows.map((d) => (
                              <Open
                                key={d.id}
                                mark={d.id}
                                label={d.title}
                                note={d.note}
                                onOpen={() => openIn(row.code, d.path)}
                                title={`open ${d.path} in ${row.code}`}
                              />
                            ))}
                            {waiting.total > waiting.rows.length ? (
                              <li className="start-e3__more">and {waiting.total - waiting.rows.length} more unfinished</li>
                            ) : null}
                          </ul>
                        ) : null}

                        {/* THE BOARD IS ONE ROW, NOT A SECOND LIST — a card is not a file, so the
                            honest address for all of them is the board itself. A board that could
                            not be read says so; a project with no board says nothing at all, which
                            is correct, because most do not have one. */}
                        {board.err ? (
                          <p className="start-e3__bad">The board did not read — {board.err}.</p>
                        ) : cards ? (
                          <ul className="start-e3__opens">
                            <Open
                              mark="▣"
                              label="Board"
                              note={`${cards} open card${cards === 1 ? "" : "s"}`}
                              onOpen={() => openIn(row.code, BOARD_PATH)}
                              title={`open ${row.code}'s board`}
                            />
                          </ul>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {trail.reading.length ? (
          <p className="start-e3__said">
            Still reading {trail.reading.length} project{trail.reading.length === 1 ? "" : "s"} — they will take their
            place on the timeline as they answer.
          </p>
        ) : null}

        {trail.failed.length ? (
          <div className="start-e3__band">
            <h2 className="start-e3__bandHead">Did not answer</h2>
            <ul className="start-e3__rows">
              {trail.failed.map((f) => (
                <li className="start-e3__row is-bad" key={f.code}>
                  <button
                    type="button"
                    className="start-e3__pick"
                    onClick={() => onPickProject(f.code)}
                    title={machine.roots[f.code] || f.code}
                  >
                    <span className="start-e3__cap is-blank" aria-hidden="true" />
                    <span className="start-e3__code">{f.code}</span>
                    <span className="start-e3__when">unread</span>
                    <span className="start-e3__subject">{f.why}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="start-e3__said">
              These have no place on the timeline because nothing was measured in them. They are not projects you have
              not touched — they are projects that did not answer.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
