import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { getAgent } from "../../../../utils/hub";
import { BANDS, Ctx, Reading, inboxOf, openCard } from "./inbox";
import useOpenedFile from "../../../DocPanel/useOpenedFile";
import "./inbox.scss";

// THE PANEL LOADS WHEN A REPORT IS OPENED, NOT WHEN THE TILE MOUNTS.
//
// Two reasons and both are real. THE WEIGHT: DocPanel brings CodeMirror and the whole markdown
// renderer, and a dashboard page holding this tile should not pay for them until a row is pressed.
// THE WALL: `react-markdown` is ESM and jest cannot parse it, so a STATIC import here took the
// DashboardSwitch suite down with "Unexpected token 'export'" the moment the Reports page joined
// the defaults — the same wall `reportScope.js` records for `ReportsTab`.
const DocPanel = React.lazy(() => import("../../../DocPanel/DocPanel"));

// ─── THE REPORTS, AS AN INBOX ───────────────────────────────────────────────────────────────────
//
// His brief: *"the reports are almost like an inbox. So they could be the ones that feels like the
// inbox email. And you should be able to mark them read without even opening the document. And then
// it would show what's like when it's about to be deleted and all types of stuff."*
//
// B stands the reports up as one pile per project — the project is the organising idea there, and
// what a pile answers is *which repo is producing*. THIS ONE throws the projects away as a
// structure and keeps them as a column, because an inbox has one list: the organising idea is
// READ / UNREAD and the only thing that reorders it is how close a report is to being destroyed.
// Two surfaces answering the same question twice would be the waste; these answer different ones.
//
// ─── THE PART THAT IS NOT MAIL ──────────────────────────────────────────────────────────────────
//
// `openedAt` IS THE READ-MARK AND IT IS ALSO THE DEATH CLOCK. A report's retention window does not
// begin when it is filed — `retainLine` says "retires <span> after first read" and counts nothing
// until the stamp exists. So "mark read" here is not the cosmetic toggle it is in a mail client: it
// is the press that begins the countdown to this document's deletion, and it cannot be taken back
// (the hub's `stampOpened` is first-write-wins; only the divert press moves an existing stamp).
//
// THEREFORE THE PRESS IS TWO PRESSES, and the first one shows the consequence in the report's own
// words. A one-click mark-read that silently started a destruction clock would be the worst control
// on this surface — the surface hiding its own consequence is the exact lie this codebase refuses.
// The confirmation quotes `retainLine`'s sentence for THAT report ("retires 14 days after first
// read"), so what the press will start is read off the thing itself rather than described.

// ONE GLYPH PER BAND, and ⧗ for the clock is `surface.js`'s rule obeyed rather than re-decided: a
// deadline is not a decision, so it never wears the flag a waiting signature wears. The glyphs are
// aria-hidden — every row carries the same fact in words in its clock column, because the glyph is
// the quick read and the words are the answer.
const GLYPH = { going: "⧗", counting: "○", unread: "●", noend: "?", kept: "∞", retired: "·" };

// WHAT A ROW'S STATE COLUMN MEANS, hovered. Mail teaches filled = unread by itself; nothing teaches
// that the dot is a trigger, which is why these say so.
const STATE_SAYS = {
  going: "read, and nearly out of time",
  counting: "read — its clock is running",
  unread: "you have never opened this — its clock has not started",
  noend: "this report declares no retention, so there is no clock to start",
  kept: "retain=permanent — nothing retires this",
  retired: "retired — its clock has stopped speaking",
};

/**
 * The mark-read door, and the divert door, which are the same door with one flag.
 *
 * `{ id }` is the mark: `stampOpened` writes it once and a second call answers `already: true` and
 * moves nothing. `{ id, restart: true }` is DIVERT, the one caller allowed to move a stamp — the
 * clock re-measures from the moment he chose to keep the report (RFC-076 §4.6).
 *
 * Held as a hook so the note a press leaves lives next to the press that caused it, and so a mount
 * that is gone before the hub answers never writes to a dead component.
 */
function useStamp() {
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const stamp = useCallback(async (card, restart) => {
    const agent = getAgent();
    const say = (note) => alive.current && setNotes((n) => ({ ...n, [card.id]: note }));
    // NO HUB, NO SILENCE. A press that reaches nothing has to say so on the row: a control that
    // looks like it worked and did not is how a report ends up with a clock nobody started, or a
    // clock he believes he started and has not.
    if (!agent || !agent.documentOpened) {
      say({ bad: "could not reach the hub — nothing was marked" });
      return;
    }
    setBusy(card.id);
    try {
      const r = await agent.documentOpened(restart ? { id: card.id, restart: true } : { id: card.id });
      if (r && r.ok) {
        say(
          restart
            ? { ok: "diverted — the window restarts from now" }
            : r.already
              ? { ok: "it had already been read — the clock was already running, and nothing moved" }
              : { ok: "marked read — the clock is running now" },
        );
      } else say({ bad: (r && r.error) || "the hub refused the mark — nothing moved" });
    } catch (e) {
      say({ bad: String((e && e.message) || e) });
    }
    if (alive.current) setBusy("");
  }, []);
  return { notes, busy, stamp };
}

export default function ReportsTile({ data }) {
  // WHICH BAND IS HELD — local to this tile and published nowhere. His ruling on B's report cards,
  // 2026-11-07: *"What the fuck could a report filter? What is a report sitting on top of?"* A
  // report holds nothing, so narrowing the tiles BELOW by one would be a filter with nothing under
  // it; narrowing this list is just which folder of the inbox is open.
  const [folder, setFolder] = useState("");
  // WHICH ROW HAS ITS CONSEQUENCE ON SCREEN — one at a time, because it is a question being asked
  // and two open questions read as a list of them.
  const [armed, setArmed] = useState("");
  const { notes, busy, stamp } = useStamp();
  // THE INBOX OPENS ITS OWN MAIL. His design, 2026-12-21: *"it needs to work like that. You need
  // to be able to click on it and it opens up the report on the same page. Half the page can be
  // your panel to pull in the report. That way you can go through reports from that one thing."*
  //
  // WHAT IT WAS: a list of 102 reports and an arrow per row that opened each one somewhere else, so
  // reading three meant leaving and coming back three times — which is a list of mail, not an inbox.
  //
  // THE EAR IS THE SHARED ONE. `useOpenedFile` is the hook every page with a side panel already
  // mounts, and the row's arrow already dispatches through `openCard`. So the press did not have to
  // change to be answered HERE: the panel simply listens where the list is, and `handled` on the
  // event is what stops a second panel elsewhere taking the same file.
  const [doc, setDoc] = useState(null);
  useOpenedFile(null, setDoc);

  const openHere = useCallback(({ project, path }) => {
    if (!path) return;
    setDoc({ kind: "file", projectCode: project || "", path, label: path, language: "markdown" });
  }, []);

  const inbox = inboxOf(data);
  if (!inbox) return <Reading bad={data && data.error ? `the registry could not be read — ${data.error}` : ""} />;
  const { cards, counts, fixtures } = inbox;
  const shown = folder ? cards.filter((c) => c.band === folder) : cards;
  // THE DOOR DOES NOT TRAVEL ON THIS TILE, because this tile IS the reader. `data.open` is
  // `openDoc`, which pushState's the window onto the Docs tab — correct for every other tile, and
  // the one thing this page exists not to do: *"you need to be able to click on it and it opens up
  // the report on the same page. Half the page can be your panel."* Travelling would also make the
  // panel beside the list unreachable by the only control that fills it.
  //
  // AND IT CANNOT RIDE `sv:openFileInNav` EITHER. That broadcast has three sinks, and the page's own
  // side panel (SystemView.js) registers its bubble-phase listener BEFORE this tile mounts — so it
  // marks the detail `handled` and wins every race, opening the report in the window's side panel
  // instead of in the half beside the list. A row therefore sets this tile's own state directly;
  // `useOpenedFile` stays for the other direction, a file opened from somewhere else landing here.
  const open = (card) => openCard(card, openHere);

  // THE BAND HEADINGS ARE THE SAME PARTITION THE CHIPS COUNT. Drawn only where the list crosses
  // into a band, and not at all while one folder is held — a single-band list headed by that band's
  // name says the same thing twice.
  let last = "";

  return (
    <Ctx>
      <div className="dbd-inboxsplit">
      <section className="dbd-inbox">
        <div className="dbd-inbox__head">
          <h2>the reports</h2>
          <span>
            an inbox — and the read-mark is the clock. A report's retention does not start when it is filed; it starts the
            first time it is read, so marking one read is what begins the countdown to its deletion.
          </span>
        </div>

        <div className="dbd-folders">
          {/* THE WORDS ARE THE CONTROL — the same move B's stack faces make, where "about to go" and
              "unopened" are not labels beside a filter, they ARE it (his anchor: *"do you see how it
              says about to go, do you see how it says unopened — when it opens up and shows the
              gallery those could become filters"*). A band with nothing in it is not drawn: no
              inbox grows a folder for mail it does not have. */}
          {BANDS.filter((b) => counts[b.id]).map((b) => (
            <button
              key={b.id}
              type="button"
              className={`dbd-folder dbd-folder--${b.id}${folder === b.id ? " is-on" : ""}`}
              aria-pressed={folder === b.id}
              title={b.hint}
              onClick={() => setFolder((f) => (f === b.id ? "" : b.id))}
            >
              <b>{counts[b.id]}</b> {b.label}
            </button>
          ))}
          {/* COUNTED, NOT FILTERED INTO SILENCE — `owed.js`'s rule, so the exclusion is arguable
              instead of invisible. */}
          {fixtures ? (
            <span className="dbd-folders__aside" title="MOCK-* and anything under proofs/ — the fixtures the proof documents carry">
              {fixtures} proof {fixtures === 1 ? "fixture" : "fixtures"} not shown
            </span>
          ) : null}
        </div>

        {!cards.length ? (
          <p className="dbd-empty">no reports are registered in any project.</p>
        ) : !shown.length ? (
          <p className="dbd-empty">nothing in that folder.</p>
        ) : (
          <ul className="dbd-mail">
            {shown.map((c) => {
              const band = BANDS.find((b) => b.id === c.band);
              const note = notes[c.id];
              // THE DERIVATION IS THIRTY SECONDS BEHIND A PRESS. Until the next shared read the
              // row's own flags still say unread, so the note from the hub's answer is what the row
              // reads by — and the moment the registry catches up, `reportCard`'s words take over.
              const justMarked = !!(note && note.ok && c.unread);
              // THE MARK IS OFFERED BY BAND, NOT BY THE `unread` FLAG. A retired report with a
              // window it never opened still carries `unread` — the flags are facts about the leaf
              // rather than a classification — and offering to start the clock of a document whose
              // clock has already stopped speaking is a press with nothing behind it. The leaf in
              // the document refuses the same case for the same reason (it never stamps a retired
              // report), and the band is where that distinction is already made.
              const markable = c.band === "unread" && !justMarked;
              const head = last !== c.band && !folder;
              last = c.band;
              return (
                <React.Fragment key={c.key}>
                  {head ? (
                    <li className="dbd-band" title={band.hint}>
                      <span>{band.label}</span>
                      <em>{band.hint}</em>
                    </li>
                  ) : null}
                  <li
                    // CLICK THE ROW, NOT THE ARROW — *"you need to be able to click on it and it
                    // opens up the report on the same page."* The arrow stays, because it is still
                    // the thing that SAYS a row travels, but the whole row is the target now.
                    //
                    // A ROW IS NOT A BUTTON, deliberately: it already contains buttons (mark read,
                    // divert, the arrow) and a button inside a button is invalid and inherits the
                    // outer press. `role="button"` with a key handler is the shape that keeps the
                    // children pressable on their own.
                    role="button"
                    tabIndex={0}
                    aria-current={doc && doc.path === c.path ? "true" : undefined}
                    className={`dbd-row dbd-row--${c.band}${markable ? " is-unread" : ""}${
                      armed === c.id ? " is-armed" : ""
                    }${doc && doc.path === c.path ? " is-open" : ""}`}
                    onClick={() => open(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        open(c);
                      }
                    }}
                  >
                    <span className="dbd-row__state" aria-hidden="true" title={STATE_SAYS[c.band]}>
                      {GLYPH[c.band]}
                    </span>
                    <span className="dbd-row__proj">{c.project || "—"}</span>
                    <span className="dbd-row__subject">
                      {c.title || c.id}
                      <em className="dbd-row__id">{c.id}</em>
                    </span>
                    <span className="dbd-row__tags">
                      {/* WHAT SET THE WINDOW. The subtype is what chose the retention in the first
                          place (RFC-076 §2 — `as=` picks what done means), so a clock without it is
                          a deadline with no reason attached. */}
                      {c.subtype ? <em className="dbd-row__as">{c.subtype}</em> : null}
                      {/* THE ROW IS A CACHE OF THE LAST PARSE (§1.4) and `stale` is the lag — on an
                          inbox it reads as mail that arrived again since anybody looked. */}
                      {c.stale ? <em className="dbd-row__stale" title="the file has moved since anybody parsed it">moved since read</em> : null}
                    </span>
                    <span className={`dbd-row__clock${c.urgent && !c.retired ? " is-soon" : ""}`}>
                      {/* ALWAYS `retainLine`'s WORDS, never arithmetic done here — and its four
                          silences are kept as silences: a permanent, undeclared, unread or retired
                          report has no number because it has no deadline, and a row that invented
                          one would be inventing a deadline. The two states with nothing to say wear
                          what they ARE instead. */}
                      {c.clock || (c.retired ? "retired" : c.undeclared ? "invalid — no retention" : "")}
                    </span>
                    {/* THE CONTROLS ARE NOT THE ROW. Marking a report read and opening it are
                        different acts, and without this every press of either one would also open
                        the report. */}
                    <span className="dbd-row__acts" onClick={(e) => e.stopPropagation()} role="presentation">
                      {markable ? (
                        <button
                          type="button"
                          className="dbd-mark"
                          title="mark it read from here, without opening it — the press that starts its clock"
                          aria-label={`mark ${c.id} read without opening it`}
                          aria-expanded={armed === c.id}
                          disabled={busy === c.id}
                          onClick={() => setArmed((a) => (a === c.id ? "" : c.id))}
                        >
                          mark read
                        </button>
                      ) : null}
                      {/* DIVERT IS THE ONLY WAY BACK, and it is only ever offered where there is a
                          running clock to restart — `retainLine`'s own `counting` is the condition,
                          the same one that puts the press on the leaf in the document. */}
                      {c.counting && !c.retired ? (
                        <button
                          type="button"
                          className="dbd-divert"
                          title="restart the clock from now"
                          aria-label={`divert ${c.id} — restart its clock from now`}
                          disabled={busy === c.id}
                          onClick={() => stamp(c, true)}
                        >
                          divert
                        </button>
                      ) : null}
                      {/* THE ARROW IS THE DOOR, and the only thing on a row that travels. */}
                      <button
                        type="button"
                        className="dbd-go"
                        title={`open ${c.id}`}
                        aria-label={`open ${c.id}`}
                        onClick={() => open(c)}
                      >
                        →
                      </button>
                    </span>

                    {armed === c.id ? (
                      <span className="dbd-ask" onClick={(e) => e.stopPropagation()} role="presentation">
                        {/* THE CONSEQUENCE, IN THE REPORT'S OWN WORDS. `c.clock` for an unread
                            report is literally "retires <span> after first read" — so what the
                            press will start is quoted off the thing being pressed rather than
                            described by the control. */}
                        <b>that starts the clock.</b> <span className="dbd-ask__clock">{c.clock}</span> — and it cannot be
                        un-read: the only way back is divert, which restarts the window from now.
                        <button
                          type="button"
                          className="dbd-ask__yes"
                          disabled={busy === c.id}
                          onClick={() => {
                            // The question is answered, so it stops being asked — what happened to
                            // the row is the note the press leaves, not a form still standing open.
                            setArmed("");
                            stamp(c, false);
                          }}
                        >
                          start the clock
                        </button>
                        <button type="button" className="dbd-ask__no" onClick={() => setArmed("")}>
                          not yet
                        </button>
                      </span>
                    ) : null}

                    {note ? <span className={`dbd-note${note.bad ? " is-bad" : ""}`}>{note.bad || note.ok}</span> : null}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        )}
      </section>
      {/* HALF THE PAGE, AND IT KEEPS ITS OWN WIDTH. DocPanel is the window's one document panel —
          resizable by its left edge, remembering the width, previewing markdown first — so the
          report here reads exactly the way the same report reads anywhere else in the window. */}
      {doc ? (
        <Suspense fallback={<div className="dbd-empty">opening…</div>}>
          <DocPanel
            key={doc.path}
            doc={doc}
            onClose={() => setDoc(null)}
            // HALF, because that is what he asked for: *"Half the page can be your panel. to pull in
            // the report."* The panel's own default is 34%, which is right beside a full-width page
            // and is ~260px beside this list.
            share={50}
            // ITS OWN REMEMBERED WIDTH. Sharing the side panel's key made dragging the reader here
            // resize the side panel everywhere else.
            widthKey="sv.inboxPanel.w"
          />
        </Suspense>
      ) : null}
      </div>
    </Ctx>
  );
}
