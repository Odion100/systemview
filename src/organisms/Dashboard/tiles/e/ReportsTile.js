import React, { useState } from "react";
import "./reports.scss";
import { pileOf } from "./pile";
import { openDoc } from "../../dashboardData";

// ─── E · THE READING PILE ──────────────────────────────────────────────────────────────────────
//
// THE PILE IS DRAWN ALONG THE ONE EVENT THAT MOVES IT, AND THAT EVENT IS HIS OWN READING.
//
// A report is the only kind here that does not progress. Nothing is waiting for a signature on it,
// nothing is blocked behind it, and no amount of work finishes it — it is filed, it gets old, and
// it dies. The single mechanic that decides WHEN it dies is `openedAt`: the retention window does
// not begin at filing, it begins the first time the document is rendered (RFC-076 §4.6). So the
// only honest spine for this tile is the first read, and it puts the reader on both sides of it:
//
//   BEFORE THE FIRST READ   a window that has not started. Not fine, not expiring — waiting. Each
//                           of these is an OFFER with a price written on it in `retainLine`'s own
//                           words: "retires 14 days after first read" is what this one will cost.
//   AFTER THE FIRST READ    the same sentence, now a deadline: "retires in 3 days". The clock is
//                           running because he started it, and it only ever runs down.
//
// Reading is the transaction between the two columns, and it is what a reader of this surface is
// actually deciding about. That is the whole point of view, and it is why the pile is NOT grouped
// by project: a project is a fact about where the file sits, and this tile is about where his
// attention has been.
//
// WHAT IT REFUSES TO DRAW: a meter. `left` is a sort key and nothing else, and four of
// `retainLine`'s answers are deliberate silences — permanent, undeclared, unread, retired — so a
// ring or a bar would have to invent a position for every one of them. The only quantitative claim
// here is the ORDER of the running column: what is about to be destroyed leads.
//
// NOTHING IS SELECTED AND NOTHING IS A FILTER. His ruling, 2026-11-07: *"What the fuck could a
// report filter? What is a report sitting on top of?"* And travel is the arrow alone — *"nothing
// should actually be clicked to travel, except an explicit symbol."* A card body is an `<article>`
// with no press on it, deliberately.

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * ONE REPORT. The arrow is the only thing in here that can be pressed.
 *
 * The three facts beside the title are the three a clock line is meaningless without: WHO it
 * belongs to, WHAT KIND of report it is (the subtype is what chose the window in the first place),
 * and whether the registry row has fallen behind the file.
 */
const Card = ({ card, open, urgent }) => (
  <article className={`dbe-card${urgent ? " is-going" : ""}`}>
    <span className="dbe-card__who">
      <em className="dbe-card__as">{card.subtype || "no subtype"}</em>
      {card.project ? <em className="dbe-card__proj">{card.project}</em> : null}
      {card.stale ? (
        <em className="dbe-card__stale" title="the registry row is behind the file — this moved since anything parsed it">
          moved
        </em>
      ) : null}
    </span>
    <span className="dbe-card__title" title={card.id}>
      {card.title || card.id}
    </span>
    {card.clock ? <span className="dbe-card__clock">{card.clock}</span> : null}
    <button
      type="button"
      className="dbe-card__go"
      title={`open ${card.id}`}
      aria-label={`open ${card.id}`}
      onClick={() => open({ project: card.project, path: card.path })}
    >
      →
    </button>
  </article>
);

/** A report outside the clock — a row rather than a card, because none of these is a decision. */
const Row = ({ card, open }) => (
  <li className="dbe-row">
    <span className="dbe-row__title" title={card.id}>
      {card.title || card.id}
    </span>
    {card.project ? <em className="dbe-row__proj">{card.project}</em> : null}
    <em className="dbe-row__as">{card.subtype || "no subtype"}</em>
    <button
      type="button"
      className="dbe-row__go"
      title={`open ${card.id}`}
      aria-label={`open ${card.id}`}
      onClick={() => open({ project: card.project, path: card.path })}
    >
      →
    </button>
  </li>
);

const Group = ({ name, says, cards, open }) =>
  cards.length ? (
    <div className={`dbe-group dbe-group--${name}`}>
      <h4>
        {cards.length} {says}
      </h4>
      <ul>
        {cards.map((c) => (
          <Row key={c.key} card={c} open={open} />
        ))}
      </ul>
    </div>
  ) : null;

export default function ReportsTile({ data }) {
  // THE QUIET PILE HIDES ITSELF UNLESS SOMETHING IN IT IS WRONG. `null` means nobody has pressed
  // the fold yet, and the default is then a statement rather than a preference: permanent and dead
  // reports are not a decision and stay folded, but a report with NO retention declared is a
  // defect — the mechanism this whole tile is about never starts for it — so one of those opens
  // the drawer on arrival instead of waiting to be found.
  const [fold, setFold] = useState(null);
  const pile = pileOf(data);
  const open = (data && data.open) || openDoc;

  // AN UNMEASURED NOTHING IS NOT A NOTHING. The surface says `read` only once an answer has landed,
  // and an empty pile drawn before then reads as "you have no reports" when it means "nobody has
  // asked yet".
  if (!pile || (!pile.total && !(data && data.read)))
    return (
      <section className="dbe-pile">
        <p className="dbe-pile__reading">reading the registry…</p>
      </section>
    );

  const broken = pile.undeclared.length;
  const outsideOpen = fold === null ? broken > 0 : fold;

  return (
    <section className="dbe-pile">
      <header className="dbe-pile__head">
        <h2>the reading pile</h2>
        <b className="dbe-pile__n">{plural(pile.total, "report")}</b>
        <span>
          a report does not progress, it ages — and its window does not start when it was filed, it starts the first time
          you read it
        </span>
      </header>

      {!pile.total ? (
        <p className="dbe-pile__none">no reports are registered in any project.</p>
      ) : (
        <>
          {/* THE ONE THING HERE THAT IS WRONG RATHER THAN PENDING, said at the top instead of
              being folded in with the quiet ones. A report with no `retain=` has no window to
              start, so the first read does nothing and the janitor never comes for it. */}
          {broken ? (
            <p className="dbe-pile__broken">
              {plural(broken, "report")} {broken === 1 ? "has" : "have"} no retention declared — nobody said how long,
              so the first read starts nothing and {broken === 1 ? "it" : "they"} will never retire.
            </p>
          ) : null}

          <div className="dbe-pile__sides">
            <div className="dbe-side dbe-side--before">
              <h3>before the first read</h3>
              <p className="dbe-side__says">
                {pile.waiting.length
                  ? `${plural(pile.waiting.length, "clock")} not started — nothing here is expiring, and nothing will until you open it`
                  : "nothing is waiting — every report with a window has been read"}
              </p>
              {pile.waiting.map((c) => (
                <Card key={c.key} card={c} open={open} />
              ))}
            </div>

            {/* THE SEAM ITSELF. It is a rule and not a divider: the two columns are one spectrum
                with a single irreversible step in the middle, and the step is his. */}
            <div className="dbe-pile__seam" aria-hidden="true">
              <span>first read</span>
            </div>

            <div className="dbe-side dbe-side--after">
              <h3>after the first read</h3>
              <p className="dbe-side__says">
                {pile.running.length ? (
                  <>
                    {plural(pile.running.length, "clock")} running
                    {pile.urgent ? <b className="dbe-side__going"> · {pile.urgent} about to go</b> : null}
                  </>
                ) : (
                  "no clock is running — nothing in the pile has been opened yet"
                )}
              </p>
              {pile.running.map((c) => (
                <Card key={c.key} card={c} open={open} urgent={c.urgent} />
              ))}
            </div>
          </div>

          {pile.outside ? (
            <div className={`dbe-outside${outsideOpen ? " is-open" : ""}`}>
              <button type="button" className="dbe-outside__fold" onClick={() => setFold(!outsideOpen)} aria-expanded={outsideOpen}>
                <span>{outsideOpen ? "▾" : "▸"}</span>
                {plural(pile.outside, "report")} outside the clock
              </button>
              {outsideOpen ? (
                <div className="dbe-outside__body">
                  <Group name="kept" says="permanent — declared to have no ending" cards={pile.kept} open={open} />
                  <Group name="broken" says="with no retention declared" cards={pile.undeclared} open={open} />
                  <Group name="retired" says="retired — the window is over" cards={pile.retired} open={open} />
                  {/* Anything `retainLine` had no answer for. It should be empty, and an empty
                      group draws nothing; a card that lands here is visible rather than dropped. */}
                  <Group name="other" says="with no clock this surface can read" cards={pile.other} open={open} />
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {/* THE EXCLUSION IS SAID OUT LOUD — `isFixture` is a convention over ids and folders, not a
          declaration, so a silent exclusion is one nobody can argue with. */}
      {pile.fixtures ? (
        <p className="dbe-pile__aside">
          {plural(pile.fixtures, "proof fixture")} {pile.fixtures === 1 ? "is" : "are"} not counted here.
        </p>
      ) : null}
    </section>
  );
}
