import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../../ServiceContext";
import { hostFiles } from "../../../utils/hostFiles";
import { projectCodes } from "../../../utils/searchEverywhere";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { parseBoard, DONE } from "../../Board/boardFormat";
import {
  BOARD_PATH,
  ORIENT_FILES,
  boardOpen,
  changedRows,
  introLede,
  waitingDocs,
  whereLine,
} from "../c/intro";
import "./styles.scss";

// ═══ E1 · THE NEW TAB PAGE ═════════════════════════════════════════════════════════════════════
//
// THIS IS THE PAGE THE `+` OPENS. It is where a session begins and the screen he looks at more than
// any other. It is not a step on the way to a page — it IS the page, the way a browser's new tab is
// a page, and it offers five things: search across every project, walking the files, the Dashboard,
// the handbook, and a project. A project is ONE OF THE FIVE. It is not a precondition for the other
// four, and this page never remarks on not having one — a screen that announces the absence of one
// of its own options has told you that option is broken, and nothing here is broken. Nothing has
// been chosen, which is the ordinary condition of a tab one second old and needs no announcement.
//
// ── THE READING ────────────────────────────────────────────────────────────────────────────────
//
// **Nobody opens a new tab to browse. They open it to get back to something.** That is the whole
// design. A launcher asks "what would you like to do?" of a man who has already decided and is
// typing; this page answers "here is what you were doing" before he has touched it.
//
// So the page has ONE AXIS, and the axis is TIME — his own attention across this machine, most
// recent first. Every project's last commit is a fact git already holds (`gitState().log[0].when`,
// git's own `%ar`), so the machine can be ordered by when he was last standing in each of its
// repositories. The repository at the top of that order is the one he left, and it gets the top of
// the page: named, with where it stands, with the files it has in flight and the documents still
// open in it — each of those an ADDRESS that opens where it lives.
//
// ONE KEYSTROKE IS THE WHOLE POINT. The cursor starts on the first line of that order, so `+` then
// ⏎ puts him back in the project he left, with no aim and no reading. `↓` once is the file he last
// changed in it. A mouse cannot beat that, and neither can a grid.
//
// ── THE OTHER FOUR, AND WHY THEY SIT WHERE THEY DO ─────────────────────────────────────────────
//
// They are the page's second register, under the resume and above the rest of the machine, as four
// plain lines rather than four tiles. Tiles would make five decisions look like four decisions plus
// a dropdown; lines let each one say what it REACHES, which is the part that tells them apart.
//
// They are also the only half of this page that depends on no read at all. Every other line comes
// from a hub answer and can therefore fail — so the four are rendered unconditionally, in the same
// place, whatever the machine says. A page whose dependable half is buried under a failed one is a
// page that breaks when the hub is slow.
//
// ── THE BOX IS A FILTER, AND SAYS SO ───────────────────────────────────────────────────────────
//
// It filters THIS PAGE — a project code, a filename already in flight, a document id, or the name
// of a destination ("dash", "how", "files"). It does not search the machine; searching the machine
// is one of the five and has its own line. Conflating the two would be the page quietly doing the
// destination's job badly, and a box that sometimes searches and sometimes filters is a box you
// have to test before you trust. When the filter matches nothing, ⏎ hands over to the real search —
// which is the honest answer to "it is not on this page".
//
// ── WHAT IT NEVER DOES ─────────────────────────────────────────────────────────────────────────
//
// It never renders what comes next: no results, no tree, no project page. `onPickProject` and
// `onNavigate` are the two ways off it and both are somebody else's render. It reads ONCE when it
// opens and never polls — what it says is true as of the moment he pressed `+`, which is the moment
// it is about.
//
// ── COLOUR, MEASURED ───────────────────────────────────────────────────────────────────────────
//
// Nothing on this page is white on `--sv-blue` (3.68:1 default light, 2.88:1 default dark, 1.78:1
// at worst) and nothing live is `--sv-text-muted` or `--sv-text-faint` (2.82:1 and 1.99:1 on
// canvases this page has to survive). The quiet tiers are size, weight, letter-spacing, rules and
// whitespace. Selection is a border plus `--sv-text` over the theme's own hover. See styles.scss.

/** Every refusal gets words. A thrown thing with no message still has to read as a sentence. */
const say = (e) => String((e && e.message) || e) || "it did not say why";

/** How many repositories may be asked for their standing at once — each one is a `git status`. */
const LANES = 3;

// ── WHAT THE PAGE DERIVES ──────────────────────────────────────────────────────────────────────

// GIT'S OWN RELATIVE WORDS, TURNED BACK INTO A NUMBER so twelve of them can be put in order.
// `gitState` carries the log already formatted with `%ar` ("3 hours ago", "2 days ago"), which is
// perfect to read and useless to sort, and asking the hub for a second timestamp shape would be a
// new verb for an answer it already sent. The vocabulary is git's and it is fixed; anything outside
// it (git's "2 years, 3 months ago" takes the years, a future date takes nothing) comes back null
// and the row still prints the words it was given rather than inventing a position.
const AGO = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };

export const agoSeconds = (words) => {
  const m = /^(\d+)\s+(second|minute|hour|day|week|month|year)s?\b/.exec(String(words || "").trim());
  return m ? Number(m[1]) * AGO[m[2]] : null;
};

/**
 * WHEN HE WAS LAST STANDING IN A REPOSITORY, and the four ways that question can fail to have an
 * answer — each one said out loud, because a repository whose git read died is not a repository
 * with nothing in it, and that is the one sentence this page must never say by accident.
 *
 * `rank` is what the order is built on: 0 a real commit, 1 a repository with no commit yet, 2 a
 * folder that is not a repository, 3 a read that failed. Failures sort last and are still drawn.
 */
export const lastTouch = (git) => {
  if (!git) return { rank: 3, failed: true, said: "the hub did not answer for this folder" };
  if (git.ok === false) return { rank: 3, failed: true, said: git.error || "git did not run here" };
  if (!git.repo) return { rank: 2, said: "not a git repository" };
  const top = (git.log || [])[0];
  if (!top) return { rank: 1, said: "no commits here yet" };
  return {
    rank: 0,
    secs: agoSeconds(top.when),
    when: top.when,
    subject: top.subject || "",
    said: `last commit ${top.when}`,
  };
};

/**
 * THE MACHINE, IN THE ORDER HE LAST TOUCHED IT.
 *
 * `gits` is filled a repository at a time, so a code with no entry yet is STILL READING and is kept
 * at the end with that said of it rather than being dropped — a list that grows by inserting rows
 * above the cursor is a list that moves under the hand.
 */
export const byLastTouch = (codes, gits) =>
  (codes || [])
    .map((code) => {
      const got = Object.prototype.hasOwnProperty.call(gits || {}, code);
      return {
        code,
        git: got ? gits[code] : null,
        touch: got ? lastTouch(gits[code]) : { rank: 4, reading: true, said: "asking git…" },
      };
    })
    .sort((a, b) => {
      if (a.touch.rank !== b.touch.rank) return a.touch.rank - b.touch.rank;
      const an = a.touch.secs;
      const bn = b.touch.secs;
      if (an == null && bn == null) return a.code.localeCompare(b.code);
      if (an == null) return 1;
      if (bn == null) return -1;
      if (an !== bn) return an - bn;
      return a.code.localeCompare(b.code);
    });

/** Does this line answer to what he typed? Everything searchable about a row, lowercased once. */
export const hits = (q, ...parts) => {
  const needle = String(q || "").trim().toLowerCase();
  if (!needle) return true;
  return parts.filter(Boolean).join(" ").toLowerCase().includes(needle);
};

// ── THE READS ──────────────────────────────────────────────────────────────────────────────────

/**
 * EVERY PROJECT ON THE MACHINE, and everything the registry has open in any of them — the two reads
 * that are about the machine rather than about one repository.
 *
 * `projectCodes()` cannot distinguish a list that failed from a machine with no projects (it
 * catches and answers `[]`), so neither does this: `codes === []` is reported as the ambiguity it
 * is and never as a measured zero. The registry CAN distinguish, so `rows === null` means it never
 * answered and `[]` means it answered for none.
 */
function useMachine() {
  const { SystemViewService } = useContext(ServiceContext);
  const [codes, setCodes] = useState(null);
  const [registry, setRegistry] = useState({ rows: null, err: "" });

  useEffect(() => {
    let dead = false;
    projectCodes().then(
      (list) => !dead && setCodes(Array.isArray(list) ? list : []),
      () => !dead && setCodes([]),
    );
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    let dead = false;
    setRegistry({ rows: null, err: "" });
    const agent = SystemViewService && SystemViewService.Agent;
    if (!agent || !agent.documentsRegistry) {
      setRegistry({ rows: null, err: "this window has no hub to ask for the document registry" });
      return undefined;
    }
    Promise.resolve(agent.documentsRegistry({})).then(
      (r) => !dead && setRegistry({ rows: Array.isArray(r) ? r : [], err: "" }),
      (e) => !dead && setRegistry({ rows: null, err: say(e) }),
    );
    return () => {
      dead = true;
    };
  }, [SystemViewService]);

  return { codes, registry };
}

/**
 * WHERE HE IS STANDING IN EVERY REPOSITORY — bounded lanes, each answer landing on its own so the
 * order fills in rather than waiting on the slowest repository. Twelve `git status` calls unleashed
 * at once is the shape that has taken his machine down before.
 */
function useStandings(codes) {
  const [gits, setGits] = useState({});

  useEffect(() => {
    if (!codes || !codes.length) return undefined;
    let dead = false;
    setGits({});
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
        setGits((prev) => ({ ...prev, [code]: got || { ok: false, error: "the hub answered with nothing" } }));
      }
    };
    Array.from({ length: Math.min(LANES, codes.length) }, worker).forEach((p) => p.catch(() => null));
    return () => {
      dead = true;
    };
  }, [codes]);

  return gits;
}

/**
 * THE TOP OF THE ORDER, READ A LITTLE DEEPER — its own opening words and its board.
 *
 * Only for the one repository the page leads with, because both are a file read apiece and twelve
 * of each to decorate rows he is not going to press is the kind of cost that makes the `+` feel
 * slower than the popup it replaced. Each read keeps its own refusal: a board that is absent is not
 * a board with no cards.
 */
const COLD = { reading: true, lede: "", from: "", cards: null, boardErr: "" };

function useLeadReads(code) {
  const [extra, setExtra] = useState(COLD);

  useEffect(() => {
    setExtra(COLD);
    if (!code) return undefined;
    let dead = false;
    (async () => {
      const files = hostFiles(code);
      // Tried in order, stopping at the first that READS — asking for all four at once is three
      // guaranteed refusals on every repository, and the refusal path is the expensive one.
      const orient = async () => {
        for (const path of ORIENT_FILES) {
          try {
            const f = await files.readFile({ path });
            const lede = introLede(f && f.content, 180);
            if (lede) return { lede, from: path };
          } catch {
            /* the next candidate, or none — a project with no readme is not an error */
          }
        }
        return { lede: "", from: "" };
      };
      const [intro, board] = await Promise.all([
        orient(),
        files.readFile({ path: BOARD_PATH }).then(
          (f) => ({ cards: parseBoard((f && f.content) || "") }),
          (e) => ({ error: say(e) }),
        ),
      ]);
      if (dead) return;
      setExtra({ reading: false, lede: intro.lede, from: intro.from, cards: board.cards || null, boardErr: board.error || "" });
    })();
    return () => {
      dead = true;
    };
  }, [code]);

  return extra;
}

// ── THE PARTS ──────────────────────────────────────────────────────────────────────────────────

/** A register's head. Small and spaced rather than grey — the quiet tier costs no contrast. */
const Head = ({ children, aside }) => (
  <h2 className="start-e1__head">
    <span>{children}</span>
    {aside ? <span className="start-e1__aside">{aside}</span> : null}
  </h2>
);

/**
 * ONE LINE SHAPE FOR EVERY DECISION ON THE PAGE — a destination, a project, a changed file, a
 * document, the board. They press the same way, they wear the cursor the same way, and one walk
 * crosses all of them, which is what makes this a page you operate rather than three lists that
 * happen to be stacked.
 */
const Line = ({ lead, label, meta, note, on, onOpen, shape, title }) => {
  const el = useRef(null);

  // A CURSOR THAT LEAVES THE WINDOW IS A CURSOR HE HAS LOST. Walking with ↓ past the fold has to
  // bring the line with it — guarded because jsdom has no `scrollIntoView`, and a page that cannot
  // be mounted in a test is a page nothing can be asserted about.
  useEffect(() => {
    const node = el.current;
    if (on && node && typeof node.scrollIntoView === "function") node.scrollIntoView({ block: "nearest" });
  }, [on]);

  return (
    <li>
      <button
        ref={el}
        type="button"
        className={`start-e1__line${shape ? ` is-${shape}` : ""}${on ? " is-on" : ""}`}
        aria-current={on ? "true" : undefined}
        onClick={onOpen}
        title={title || label}
      >
        <span className="start-e1__lead">{lead}</span>
        <span className="start-e1__label">{label}</span>
        {meta ? <span className="start-e1__meta">{meta}</span> : null}
        {note ? <span className="start-e1__note">{note}</span> : null}
      </button>
    </li>
  );
};

/** A read that did not happen, said as a sentence in the place the answer would have been. */
const Absent = ({ children }) => <p className="start-e1__absent">{children}</p>;

// THE FOUR THAT ARE NOT A PROJECT. Each says what it REACHES rather than what it is called, because
// the name is the part he already knows and the reach is the part that tells them apart. The words
// are also what the filter box matches on, which is why "handbook" and "tree" are in them.
const WIDE = [
  ["search", "Search every project", "file names and contents, across all of them at once", "grep find text"],
  ["files", "Walk the files", "a folder at a time, with no address to remember", "tree navigate browse directory"],
  ["dash", "Dashboard", "every arc, RFC, gap and report on this machine", "documents registry"],
  ["how", "How we work", "the handbook: conventions, document kinds, lifecycle", "handbook docs"],
];

/**
 * `{ onNavigate, onPickProject }` — both optional, so the page renders standalone and the wiring is
 * somebody else's. `onNavigate("search" | "files" | "dash" | "how")` asks for one of the four
 * surfaces; `onPickProject(code)` makes the tab about a project. There is nothing else: what either
 * one draws afterwards is not this page's business.
 */
export default function StartE1({ onNavigate = () => {}, onPickProject = () => {} }) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(null);
  const box = useRef(null);

  const { codes, registry } = useMachine();
  const gits = useStandings(codes);

  useEffect(() => {
    if (box.current) box.current.focus();
  }, []);

  // HOW MUCH EACH REPOSITORY HAS OPEN, off the one registry read. `null` while it has not answered,
  // so a line can decline to say rather than say nothing and be believed.
  const openBy = useMemo(() => {
    if (!registry.rows) return null;
    const grouped = {};
    for (const r of registry.rows) {
      const p = r && r.project;
      if (!p) continue;
      (grouped[p] = grouped[p] || []).push(r);
    }
    return grouped;
  }, [registry.rows]);

  const order = useMemo(() => byLastTouch(codes, gits), [codes, gits]);

  // THE REPOSITORY HE LEFT — the first in the order with a commit to its name. Elected only once
  // every repository has answered, so the page settles onto one line instead of promoting a
  // different one each time a lane returns and moving what is under the cursor.
  const settled = !!codes && codes.every((c) => Object.prototype.hasOwnProperty.call(gits, c));
  const lead = settled ? (order.find((p) => p.touch.rank === 0) || null) : null;
  const leadCode = lead ? lead.code : "";

  const extra = useLeadReads(leadCode);
  const leadDocs = useMemo(
    () => waitingDocs((openBy && leadCode && openBy[leadCode]) || []),
    [openBy, leadCode],
  );
  const leadChanged = useMemo(() => changedRows(lead && lead.git), [lead]);
  const cards = extra.cards ? boardOpen(extra.cards, DONE) : null;

  // AN ADDRESS OPENS WHERE IT LIVES. Every line on this page names the repository it belongs to and
  // hands that code to the opener, because a page that spans the machine has nothing else to resolve
  // against — guessing would open some other repository's file of that name, or none, with nothing
  // on screen to say the address had been read in the wrong place.
  const open = useCallback((code, path) => openAddress({ projectCode: code, path }), []);

  // ── THE WALK ─────────────────────────────────────────────────────────────────────────────────
  //
  // One flat list in the page's own reading order, filtered by the box, so ↑ ↓ ⏎ cross every
  // register and the cursor cannot land somewhere the eye is not. Built from the same facts the
  // markup renders, below, and keyed by id so the cursor stays on the LINE it was on while reads
  // land underneath it.
  const walk = useMemo(() => {
    const out = [];
    if (lead) {
      if (hits(q, lead.code, "project", lead.touch.when)) {
        out.push({ id: `pick:${lead.code}`, go: () => onPickProject(lead.code) });
      }
      leadChanged.rows.forEach((f) => {
        if (hits(q, lead.code, f.path, f.change)) out.push({ id: `file:${f.path}`, go: () => open(lead.code, f.path) });
      });
      leadDocs.rows.forEach((d) => {
        if (hits(q, lead.code, d.id, d.title, d.kind)) out.push({ id: `doc:${d.id}`, go: () => open(lead.code, d.path) });
      });
      if (cards !== null && hits(q, lead.code, "board", BOARD_PATH)) {
        out.push({ id: "board", go: () => open(lead.code, BOARD_PATH) });
      }
    }
    WIDE.forEach(([where, name, says, also]) => {
      if (hits(q, where, name, says, also)) out.push({ id: `go:${where}`, go: () => onNavigate(where) });
    });
    order.forEach((p) => {
      if (p.code === leadCode) return;
      if (hits(q, p.code, p.touch.said, p.touch.subject)) out.push({ id: `pick:${p.code}`, go: () => onPickProject(p.code) });
    });
    return out;
  }, [lead, leadCode, leadChanged, leadDocs, cards, order, q, onNavigate, onPickProject, open]);

  // NO EXPLICIT CURSOR MEANS THE FIRST LINE, which is the resume once it is elected — that is how
  // the page says what it is for, and it is why `+` ⏎ is the whole gesture. A cursor he has MOVED
  // is his: it survives every read that lands afterwards, and is only given up when the line it was
  // on stops being on the page.
  const at = cursor && walk.some((w) => w.id === cursor) ? cursor : walk.length ? walk[0].id : "";
  const on = (id) => id === at;

  const step = (by) => {
    if (!walk.length) return;
    const i = Math.max(0, walk.findIndex((w) => w.id === at));
    setCursor(walk[(i + by + walk.length) % walk.length].id);
  };

  const key = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      step(1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      step(-1);
      return;
    }
    if (e.key === "Escape" && q) {
      e.preventDefault();
      setQ("");
      setCursor(null);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      // NOTHING ON THE PAGE ANSWERS TO WHAT HE TYPED, so ⏎ hands to the search that reads the
      // machine itself. The filter saying "not here" and the page saying "then look properly" is
      // one gesture, and it is the only honest ending for a filter that found nothing.
      if (!walk.length) {
        onNavigate("search");
        return;
      }
      const hit = walk.find((w) => w.id === at);
      if (hit) hit.go();
    }
  };

  const ask = (v) => {
    setQ(v);
    setCursor(null);
  };

  const n = codes ? codes.length : 0;
  const answered = codes ? codes.filter((c) => Object.prototype.hasOwnProperty.call(gits, c)).length : 0;
  const broke = order.filter((p) => p.touch.failed);
  const rest = order.filter((p) => p.code !== leadCode && hits(q, p.code, p.touch.said, p.touch.subject));

  return (
    <div className="start-e1" onKeyDown={key}>
      <header className="start-e1__mast">
        <h1 className="start-e1__title">Pick up where you left off</h1>
        <p className="start-e1__sub">
          Every project on this machine, in the order you last committed to it — or go wider: search all of them, walk
          the files, the Dashboard, the handbook.
        </p>
        <div className="start-e1__ask">
          <input
            ref={box}
            className="start-e1__input"
            value={q}
            placeholder="Filter this page — a project, a file already in flight, a destination"
            aria-label="Filter this page"
            onChange={(e) => ask(e.target.value)}
          />
          <p className="start-e1__keys">
            ↑ ↓ walks every line · ⏎ takes the one under the cursor
            {q ? " · esc clears the filter" : ""}
          </p>
        </div>
      </header>

      {/* ── WHAT HE LEFT ─────────────────────────────────────────────────────────────────────── */}
      <section className="start-e1__sec">
        {lead ? (
          <>
            <Head aside={lead.touch.when}>You were last in</Head>
            <ul className="start-e1__list">
              <Line
                shape="wide"
                on={on(`pick:${lead.code}`)}
                onOpen={() => onPickProject(lead.code)}
                lead="⏎"
                label={lead.code}
                meta={whereLine(lead.git)}
                note={lead.touch.subject ? `“${lead.touch.subject}”` : ""}
                title={`make this tab about ${lead.code}`}
              />
            </ul>
            {extra.lede && !q ? (
              <p className="start-e1__lede">
                {extra.lede} <span className="start-e1__from">{extra.from}</span>
              </p>
            ) : null}

            {leadChanged.rows.length || leadDocs.rows.length || cards !== null ? (
              <ul className="start-e1__list">
                {leadChanged.rows
                  .filter((f) => hits(q, lead.code, f.path, f.change))
                  .map((f) => (
                    <Line
                      key={f.path}
                      on={on(`file:${f.path}`)}
                      onOpen={() => open(lead.code, f.path)}
                      lead={f.mark}
                      label={f.path}
                      meta={f.change}
                      title={`open ${f.path} in ${lead.code}`}
                    />
                  ))}
                {leadDocs.rows
                  .filter((d) => hits(q, lead.code, d.id, d.title, d.kind))
                  .map((d) => (
                    <Line
                      key={d.id}
                      shape="doc"
                      on={on(`doc:${d.id}`)}
                      onOpen={() => open(lead.code, d.path)}
                      lead={<span className={`start-e1__kind is-${d.kind}`}>{d.id}</span>}
                      label={d.title}
                      meta={d.note}
                      title={`open ${d.path} in ${lead.code}`}
                    />
                  ))}
                {cards !== null && hits(q, lead.code, "board", BOARD_PATH) ? (
                  <Line
                    on={on("board")}
                    onOpen={() => open(lead.code, BOARD_PATH)}
                    lead="▦"
                    label="the board"
                    meta={cards ? `${cards} card${cards === 1 ? "" : "s"} unresolved` : "every card resolved"}
                    title={`open ${lead.code}'s board`}
                  />
                ) : null}
              </ul>
            ) : null}

            {/* EACH HALF SAYS WHEN IT DID NOT READ. A repository with a clean tree, a registry that
                never answered and a board that is not there are three different facts, and exactly
                one of them means "nothing is waiting here". */}
            {!q && leadChanged.rows.length === 0 && lead.git && lead.git.ok !== false && lead.git.repo ? (
              <Absent>Nothing uncommitted in {lead.code} — the tree is clean as of the moment you opened this tab.</Absent>
            ) : null}
            {!q && registry.rows && leadDocs.rows.length === 0 ? (
              <Absent>No arc, RFC, gap or report is still open in {lead.code} — the registry answered, and answered none.</Absent>
            ) : null}
            {!q && !registry.rows ? (
              <Absent>
                The document registry did not answer, so nothing here knows what is still open in {lead.code}
                {registry.err ? ` — ${registry.err}` : ""}.
              </Absent>
            ) : null}
            {!q && extra.boardErr ? <Absent>No board read for {lead.code} — {extra.boardErr}</Absent> : null}
          </>
        ) : (
          <>
            <Head aside={codes ? `${answered} of ${n} answered` : ""}>You were last in</Head>
            {!codes || !settled ? (
              <Absent>Asking each repository when you last committed to it…</Absent>
            ) : n === 0 ? (
              <Absent>
                No projects came back. Either none are registered on this machine or the list did not read — this page
                cannot tell which, so it is not claiming either. The four destinations below do not need the list.
              </Absent>
            ) : (
              <Absent>
                None of the {n} projects answered with a commit
                {broke.length ? `, and ${broke.length} could not be read at all` : ""}. Nothing here is a measured zero —
                every repository is listed below with what it did say.
              </Absent>
            )}
          </>
        )}
      </section>

      {/* ── THE FOUR THAT ARE NOT A PROJECT ──────────────────────────────────────────────────── */}
      <section className="start-e1__sec">
        <Head>Or go wider</Head>
        <ul className="start-e1__list">
          {WIDE.filter(([where, name, says, also]) => hits(q, where, name, says, also)).map(([where, name, says]) => (
            <Line
              key={where}
              on={on(`go:${where}`)}
              onOpen={() => onNavigate(where)}
              lead="›"
              label={name}
              meta={says}
              title={name}
            />
          ))}
        </ul>
      </section>

      {/* ── THE REST OF THE MACHINE ──────────────────────────────────────────────────────────── */}
      <section className="start-e1__sec">
        <Head aside={codes && codes.length ? `${codes.length} on this machine` : ""}>The rest of the machine</Head>
        {rest.length ? (
          <ul className="start-e1__list">
            {rest.map((p) => (
              <Line
                key={p.code}
                on={on(`pick:${p.code}`)}
                onOpen={() => onPickProject(p.code)}
                lead={p.touch.failed ? "!" : "·"}
                label={p.code}
                meta={p.touch.failed || p.touch.reading ? p.touch.said : whereLine(p.git)}
                note={
                  p.touch.failed || p.touch.reading
                    ? ""
                    : [p.touch.said, openBy ? `${waitingDocs(openBy[p.code] || [], 0).total} open` : "registry silent"].join(" · ")
                }
                title={`make this tab about ${p.code}`}
              />
            ))}
          </ul>
        ) : q ? (
          <Absent>
            Nothing on this page answers to “{q}”. Press ⏎ to search every project's files instead — that reads the
            machine, where this box only reads the page.
          </Absent>
        ) : codes && codes.length === 1 ? (
          <Absent>{codes[0]} is the only project registered on this machine.</Absent>
        ) : (
          <Absent>Asking the machine which projects it has…</Absent>
        )}
      </section>
    </div>
  );
}
