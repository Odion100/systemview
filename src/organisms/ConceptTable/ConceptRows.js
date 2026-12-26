// THE TABLE ITSELF, with no door behind it — extracted from `ConceptTable` so ONE table can serve
// three places. His ruling 2026-12-25, after two rounds of convergence switchers: *"when it comes to
// the agent page, we have the table and the graph. So this is the table of concepts. And I'm going
// with that table… all of them should be instances of the table that's currently in the concepts on
// the agent's profile page. So that outweighs everything I said before because it's just annoying
// trying to choose."*
//
// So the three readings stop being three components. What varies between the profile page, the chat
// drawer and a document's ontology block is WHERE THE CONCEPTS CAME FROM and HOW MUCH ROOM there is
// — not what a row means. Both of those are props.
//
// THIS FILE OWNS NO STATE AND NO FETCH. `open` and `onToggle` are lifted, because walking an edge
// has to be able to open a row the caller is scrolling to, and a component that owned its own open
// set could not be told to open one.
import React from "react";

// THE LIST-SHAPED FIELDS AND THE SCALARS ARE PRINTED DIFFERENTLY, because an empty list and an
// unset scalar are different absences. `[]` says the author wrote none; `null` says the record
// carries no value at all. Collapsing both to a dash would throw that away.
export const LIST_FIELDS = ["aliases", "docs", "from", "uses", "observations"];
export const SCALAR_FIELDS = ["id", "scope", "label", "body", "why", "at", "home"];

// Scope order is the LADDER, which the door already sorted — system, then projects, then agents.
// The table does not re-sort it: a reader should see scopes in the order a lookup resolves them, and
// a second opinion about that order here is how two surfaces disagree.
export const scopeWord = (s) =>
  s === "system" ? "system" : s.startsWith("project:") ? s.slice(8) : s.slice(6);
export const scopeKind = (s) =>
  s === "system" ? "system" : s.startsWith("project:") ? "project" : "agent";

export const Empty = ({ what }) => <span className="ctbl__empty">{what}</span>;

/** One field of the record, printed under the door's own name for it. */
export const Field = ({ name, value }) => {
  const isList = LIST_FIELDS.includes(name);
  const empty = isList ? !(value || []).length : value === null || value === undefined || value === "";
  return (
    <div className={`ctbl__field${empty ? " ctbl__field--empty" : ""}`} data-field={name}>
      <div className="ctbl__field-name">{name}</div>
      <div className="ctbl__field-value">
        {empty ? (
          <Empty what={isList ? "declared, empty list" : "declared, no value"} />
        ) : isList ? (
          <ul className="ctbl__list">
            {value.map((v, i) => (
              <li key={`${name}-${i}`}>
                <code>{String(v)}</code>
              </li>
            ))}
          </ul>
        ) : name === "body" || name === "why" ? (
          <p className="ctbl__prose">{String(value)}</p>
        ) : (
          <code>{String(value)}</code>
        )}
      </div>
    </div>
  );
};

/** One relation, with all FOUR of its attributes — including the `why` nothing had ever rendered. */
export const Relation = ({ edge, onWalk, resolvable }) => (
  <tr className={`ctbl__rel${edge.refused ? " ctbl__rel--refused" : ""}`}>
    <td className="ctbl__rel-verb">
      <code>{edge.verb || <Empty what="no verb" />}</code>
    </td>
    <td className="ctbl__rel-to">
      {edge.refused ? (
        <>
          <code className="ctbl__bad">{edge.to}</code>
          <span className="ctbl__flag ctbl__flag--refused">refused — not a concept address</span>
        </>
      ) : resolvable ? (
        <button type="button" className="ctbl__walk" onClick={() => onWalk(edge.target)}>
          {edge.to}
        </button>
      ) : (
        <>
          <code>{edge.to}</code>
          <span className="ctbl__flag ctbl__flag--unresolved">a well-formed address naming no registered concept</span>
        </>
      )}
    </td>
    <td className="ctbl__rel-rel">{edge.relationship || <Empty what="declared, no value" />}</td>
    <td className="ctbl__rel-why">{edge.why || <Empty what="declared, no value" />}</td>
  </tr>
);

/**
 * The rows and their expansions.
 *
 * `rows` are the shaped records the caller computed (concept + its counts) — shaped by the caller
 * because IN-DEGREE only exists once a whole set is in hand, and the drawer's set and the profile
 * page's set are not the same set.
 */
const ConceptRows = ({
  rows,
  fields = [],
  cliffFor = null,
  compact = false,
  colSpan = 7,
  emptyNote = null,
  // THE TRAILING COLUMN IS THE CITIZEN'S OWN (c-the-table-splits-by-citizen): a definition row
  // carries its aliases, a memory row its date and author, a chunk row its address. `trail` is
  // {head, cell(c)}; null keeps the default aliases column, so the existing callers change nothing.
  trail = null,
  open,
  onToggle,
  onWalk,
  resolves,
  rowRefs,
  children,
}) => (
  <tbody>
    {rows.length === 0 && emptyNote ? (
      <tr>
        <td colSpan={colSpan} className="ctbl__nohits">
          {emptyNote}
        </td>
      </tr>
    ) : null}
    {rows.map((r) => {
      const isOpen = open.has(r.key);
      const c = r.c;
      return (
        <React.Fragment key={r.key}>
          {/* THE ROW IS THE CONTROL, not the glyph. His catch 2026-12-25: *"you should be able to
              click the row to expand and should show the right cursor instead of just fucking
              clicking the fucking icon."* The expander and the name stay pressable so the thing is
              still reachable by keyboard and still reads as pressable — they stopPropagation so a
              press on either toggles ONCE rather than toggling and immediately untoggling. */}
          <tr
            className={`ctbl__row${isOpen ? " ctbl__row--open" : ""}${
              r.out === 0 && r.in === 0 ? " ctbl__row--unmoored" : ""
            }`}
            onClick={() => onToggle(r.key)}
            ref={(el) => {
              if (!rowRefs) return;
              if (el) rowRefs.current.set(r.key, el);
              else rowRefs.current.delete(r.key);
            }}
            data-key={r.key}
          >
            <td className="ctbl__x">
              <button
                type="button"
                className="ctbl__expander"
                aria-expanded={isOpen}
                aria-label={`${isOpen ? "Collapse" : "Expand"} ${c.label || c.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(r.key);
                }}
              >
                {isOpen ? "▾" : "▸"}
              </button>
            </td>
            <td className="ctbl__name">
              <button
                type="button"
                className="ctbl__name-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(r.key);
                }}
              >
                <span className="ctbl__label">{c.label || c.id}</span>
                <code className="ctbl__id">{c.id}</code>
              </button>
            </td>
            <td className={`ctbl__scope-cell ctbl__scope-cell--${scopeKind(c.scope)}`}>{scopeWord(c.scope)}</td>
            <td className="ctbl__num">
              {r.out}
              {r.refused ? <span className="ctbl__pip ctbl__pip--refused" title={`${r.refused} refused`} /> : null}
              {r.unresolved ? (
                <span
                  className="ctbl__pip ctbl__pip--unresolved"
                  title={`${r.unresolved} naming no registered concept`}
                />
              ) : null}
            </td>
            <td className="ctbl__num">{r.in}</td>
            {/* THE CLIFF, ON THE ROW — his instruction 2026-12-25: *"take the fucking table rows
                from the loaded page that shows when it falls off a cliff and just integrate them
                into each row of the table that expands… The whole point is I want on the row, on
                each row, to have it."* Which reading and which style were explicitly left to me
                (*"I don't care which cliff data you use. I don't care about the style"*), so this is
                the one that decides something: whether this concept SURVIVES a compaction.

                Four states off fields the door already ships, no derived score (`d1`,
                `c-no-score-before-data`): STANDING crosses the cliff because holding is how a dial
                survives one; LOST entered before the last compaction and is the returning agent's
                re-dial list; TOUCHED is loaded and mortal; and not-loaded is its own answer rather
                than a blank. */}
            {cliffFor ? (
              <td className="ctbl__cliff">
                {(() => {
                  const t = cliffFor(r.key);
                  if (!t)
                    return (
                      <span className="ctbl__ten ctbl__ten--none" title="not loaded">
                        {compact ? "—" : "not loaded"}
                      </span>
                    );
                  const word =
                    t.state === "standing" ? "standing" : t.state === "lost" ? "lost at the cliff" : "touched";
                  return (
                    // COMPACT SHOWS LESS, which is the drawer's whole constraint — *"when it
                    // expands, it could show less if it's in the drawer… you gotta think about the
                    // space you have."* So the word collapses to its pip and moves into the label,
                    // where a reader who needs it can still get it without the row paying for it.
                    <span
                      className={`ctbl__ten ctbl__ten--${t.state}`}
                      title={[word, t.detail].filter(Boolean).join(" — ")}
                      aria-label={word}
                    >
                      <span className="ctbl__ten-pip" aria-hidden="true" />
                      {compact ? null : <span className="ctbl__ten-word">{word}</span>}
                    </span>
                  );
                })()}
              </td>
            ) : null}
            <td className="ctbl__aliases">
              {trail ? (
                trail.cell(c)
              ) : (c.aliases || []).length ? (
                (c.aliases || []).map((a) => (
                  <code key={a} className="ctbl__alias">
                    {a}
                  </code>
                ))
              ) : (
                <Empty what="none" />
              )}
            </td>
          </tr>
          {isOpen ? (
            <tr className="ctbl__detail-row">
              <td colSpan={colSpan}>
                <div className="ctbl__detail">
                  {/* THE WHOLE RECORD, under the door's own field names, in the door's own order —
                      so what a reader sees here and what an author wrote are the same list, and a
                      field added upstream appears without this file changing. */}
                  <div className="ctbl__fields">
                    {(fields.length ? fields : [...SCALAR_FIELDS, ...LIST_FIELDS])
                      // `relations` renders as its own table below. `at` is GONE on his
                      // instruction 2026-12-25 — *"you gotta get rid of the times, right? All the
                      // times, the two sets of times"* — and this is the one place this surface
                      // breaks its own rule that every field the door ships gets printed. It is
                      // excluded HERE, by name, rather than by the door dropping it: the field still
                      // exists, this table has just stopped being the thing that reads it. The
                      // drawer is a GLANCE ("I'm not here to read a book") and a timestamp is the
                      // first thing that costs a glance and repays nothing.
                      .filter((f) => f !== "relations" && f !== "at")
                      .map((f) => (
                        <Field key={f} name={f} value={c[f]} />
                      ))}
                  </div>

                  <div className="ctbl__rels">
                    <div className="ctbl__rels-head">
                      relations <span className="ctbl__dim">{(c.relations || []).length}</span>
                    </div>
                    {(c.relations || []).length ? (
                      <table className="ctbl__rel-table">
                        <thead>
                          <tr>
                            <th scope="col">verb</th>
                            <th scope="col">to</th>
                            <th scope="col">relationship</th>
                            <th scope="col">why</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(c.relations || []).map((e, i) => (
                            <Relation
                              key={`${r.key}-rel-${i}`}
                              edge={e}
                              onWalk={onWalk}
                              resolvable={!!(e.target && resolves(e.target))}
                            />
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <Empty what="declared, empty list — nothing hangs off this concept" />
                    )}
                  </div>
                  {children ? children(r) : null}
                </div>
              </td>
            </tr>
          ) : null}
        </React.Fragment>
      );
    })}
  </tbody>
);

export default ConceptRows;
