// THE CONCEPT TABLE — his ruling, 2026-12-24, after looking at the two graphs: *"we need to have
// another view that's just like a table of objects. That looks like rows that can be expanded. So
// they just say a concept and then you could expand them and see more… it's not enough to see the
// graph. You've got to also see a regular table."*
//
// So this is not a graph with rows, and it is deliberately not a card grid either. A REGULAR TABLE:
// a header, columns that mean the same thing all the way down, one row per concept, and an
// expander that opens the whole record underneath the row it belongs to. The graph answers *how is
// this connected*; the table answers *what is there, and what does each one hold* — which is the
// question a graph is bad at and a list is good at.
//
// ONE DOOR, the same one both graphs read: `Agent.concepts({})`. Read-only, re-read on a timer,
// and every unhappy answer the door can give stays a DIFFERENT thing on screen — no door on this
// hub, the call failed, the registry is unreadable, the registry is readable and empty. A surface
// that renders those four as one blank table is lying about three of them.
//
// AND THE EXPANSION PRINTS THE WHOLE RECORD, including the fields that exist and are EMPTY. That is
// the standing bar for this surface and it came from his question about the cards — *"is this all
// the possibilities that can show?"* A concept record carries thirteen fields; the cards rendered
// four. An empty `aliases` renders as an empty `aliases`, never as a missing row, because "this
// concept has no aliases" and "this surface does not show aliases" are different facts.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import "./styles.scss";

const REREAD_MS = 10000;

// Scope order is the LADDER, which the door already sorted — system, then projects, then agents.
// The table does not re-sort it: a reader of this page should see scopes in the order a lookup
// resolves them, and a second opinion about that order here is how two surfaces disagree.
const scopeWord = (s) => (s === "system" ? "system" : s.startsWith("project:") ? s.slice(8) : s.slice(6));
const scopeKind = (s) => (s === "system" ? "system" : s.startsWith("project:") ? "project" : "agent");

const signature = (res) =>
  !res
    ? "none"
    : [res.reachable, res.total, (res.concepts || []).map((c) => `${c.scope}:${c.id}:${c.at}`).join(",")].join("|");

const ms = (v) => (typeof v === "number" && v > 0 ? new Date(v).toLocaleString() : null);

// THE LIST-SHAPED FIELDS AND THE SCALARS ARE PRINTED DIFFERENTLY, because an empty list and an
// unset scalar are different absences. `[]` says the author wrote none; `null` says the record
// carries no value at all. Collapsing both to a dash would throw that away.
const LIST_FIELDS = ["aliases", "docs", "from", "uses", "observations"];
const SCALAR_FIELDS = ["id", "scope", "label", "body", "why", "at", "home"];

const Empty = ({ what }) => <span className="ctbl__empty">{what}</span>;

/** One field of the record, printed under the door's own name for it. */
const Field = ({ name, value }) => {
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
        ) : name === "at" ? (
          <>
            <code>{value}</code> <span className="ctbl__dim">{ms(value)}</span>
          </>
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
const Relation = ({ edge, onWalk, resolvable }) => (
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

const ConceptTable = () => {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [open, setOpen] = useState(() => new Set());
  const [query, setQuery] = useState("");
  const [hiddenScopes, setHiddenScopes] = useState(() => new Set());
  const sigRef = useRef("none");
  const rowRefs = useRef(new Map());

  // ── the one door ────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const agent = getAgent();
    if (!agent || typeof agent.concepts !== "function") {
      setState("nodoor");
      return undefined;
    }
    let alive = true;
    const read = () =>
      Promise.resolve(agent.concepts({}))
        .then((answer) => {
          if (!alive) return;
          const sig = signature(answer);
          if (sig === sigRef.current) return;
          sigRef.current = sig;
          setRes(answer);
          setState("ready");
        })
        .catch(() => {
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const all = useMemo(() => (res && Array.isArray(res.concepts) ? res.concepts : []), [res]);

  // IN-DEGREE IS COMPUTED HERE AND NOWHERE ELSE on this surface. The door hands back each concept's
  // OUTBOUND edges; "what points at me" only exists once the whole set is in hand, and it is the
  // column that answers his half-connected-graph question at a glance rather than by walking.
  const index = useMemo(() => {
    const byKey = new Map();
    for (const c of all) byKey.set(`${c.scope}/${c.id}`, c);
    const inTo = new Map();
    for (const c of all) {
      for (const e of c.relations || []) {
        if (!e.target) continue;
        const k = `${e.target.scope}/${e.target.id}`;
        inTo.set(k, (inTo.get(k) || 0) + 1);
      }
    }
    return { byKey, inTo };
  }, [all]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((c) => !hiddenScopes.has(c.scope))
      .filter((c) => {
        if (!q) return true;
        const hay = [c.id, c.label, c.body, c.why, ...(c.aliases || [])].filter(Boolean).join(" ").toLowerCase();
        return hay.includes(q);
      })
      .map((c) => {
        const key = `${c.scope}/${c.id}`;
        const rel = c.relations || [];
        return {
          c,
          key,
          out: rel.length,
          refused: rel.filter((e) => e.refused).length,
          unresolved: rel.filter((e) => !e.refused && e.target && !index.byKey.has(`${e.target.scope}/${e.target.id}`)).length,
          in: index.inTo.get(key) || 0,
        };
      });
  }, [all, query, hiddenScopes, index]);

  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // WALKING IS OPENING, not navigating away — the table's own answer to "every edge is walkable".
  // The target's row expands where it already sits and the page scrolls to it, so the reader keeps
  // the row they came from and can see both. A view that replaced the list would lose the trail.
  const walk = (target) => {
    if (!target) return;
    const key = `${target.scope}/${target.id}`;
    setHiddenScopes((prev) => {
      if (!prev.has(target.scope)) return prev;
      const next = new Set(prev);
      next.delete(target.scope);
      return next;
    });
    setQuery("");
    setOpen((prev) => new Set(prev).add(key));
    window.requestAnimationFrame(() => {
      const el = rowRefs.current.get(key);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "center" });
    });
  };

  // ── the four unhappy answers, as four different things ──────────────────────────────────────
  if (state === "nodoor") {
    return (
      <div className="ctbl ctbl--msg">
        <strong>No concepts door on this hub.</strong>
        <p>
          <code>Agent.concepts</code> is not served here, so there is nothing to list. The hub holds old code until it
          is bounced.
        </p>
      </div>
    );
  }
  if (state === "failed") {
    return (
      <div className="ctbl ctbl--msg ctbl--bad">
        <strong>The door is there and the call failed.</strong>
        <p>Different from an empty registry: something answered, and it answered with an error.</p>
      </div>
    );
  }
  if (state === "loading") return <div className="ctbl ctbl--msg">Reading the registry…</div>;
  if (res && res.reachable === false) {
    return (
      <div className="ctbl ctbl--msg ctbl--bad">
        <strong>The registry could not be read.</strong>
        <p>
          Not the same as empty — the file at <code>{res.file}</code> is missing or unparseable, so this surface knows
          nothing rather than knowing there is nothing.
        </p>
      </div>
    );
  }
  if (res && res.total === 0) {
    return (
      <div className="ctbl ctbl--msg">
        <strong>The registry is readable, and empty.</strong>
        <p>
          Nothing is registered at <code>{res.file}</code>. This is the other fact, and it is the honest one: no
          concepts exist yet.
        </p>
      </div>
    );
  }

  const scopes = (res && res.scopes) || [];
  const fields = (res && res.fields) || [];

  return (
    <div className="ctbl">
      <div className="ctbl__head">
        <div className="ctbl__counts">
          <strong>{res.total}</strong> concepts · <strong>{scopes.length}</strong> scopes
          {rows.length !== all.length ? (
            <>
              {" "}
              · showing <strong>{rows.length}</strong>
            </>
          ) : null}
        </div>
        <input
          className="ctbl__search"
          type="search"
          value={query}
          placeholder="filter by name, alias or body"
          aria-label="Filter concepts"
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="ctbl__scopes">
          {scopes.map((s) => (
            <button
              key={s.name}
              type="button"
              className={`ctbl__scope ctbl__scope--${scopeKind(s.name)}${hiddenScopes.has(s.name) ? " ctbl__scope--off" : ""}`}
              aria-pressed={!hiddenScopes.has(s.name)}
              onClick={() =>
                setHiddenScopes((prev) => {
                  const next = new Set(prev);
                  if (next.has(s.name)) next.delete(s.name);
                  else next.add(s.name);
                  return next;
                })
              }
            >
              {scopeWord(s.name)} <span className="ctbl__dim">{s.concepts}</span>
            </button>
          ))}
        </div>
        <div className="ctbl__bulk">
          <button type="button" onClick={() => setOpen(new Set(rows.map((r) => r.key)))}>
            expand all
          </button>
          <button type="button" onClick={() => setOpen(new Set())}>
            collapse
          </button>
        </div>
      </div>

      <table className="ctbl__table">
        <thead>
          <tr>
            <th scope="col" className="ctbl__th-x" aria-label="expand" />
            <th scope="col">concept</th>
            <th scope="col">scope</th>
            <th scope="col" className="ctbl__num" title="relations this concept declares">
              out
            </th>
            <th scope="col" className="ctbl__num" title="relations pointing AT this concept, counted across the whole set">
              in
            </th>
            <th scope="col">aliases</th>
            <th scope="col">last shaped</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="ctbl__nohits">
                No concept matches that filter. {all.length} are loaded — the registry is fine, the filter is narrow.
              </td>
            </tr>
          ) : null}
          {rows.map((r) => {
            const isOpen = open.has(r.key);
            const c = r.c;
            return (
              <React.Fragment key={r.key}>
                <tr
                  className={`ctbl__row${isOpen ? " ctbl__row--open" : ""}${r.out === 0 && r.in === 0 ? " ctbl__row--unmoored" : ""}`}
                  ref={(el) => {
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
                      onClick={() => toggle(r.key)}
                    >
                      {isOpen ? "▾" : "▸"}
                    </button>
                  </td>
                  <td className="ctbl__name">
                    <button type="button" className="ctbl__name-btn" onClick={() => toggle(r.key)}>
                      <span className="ctbl__label">{c.label || c.id}</span>
                      <code className="ctbl__id">{c.id}</code>
                    </button>
                  </td>
                  <td className={`ctbl__scope-cell ctbl__scope-cell--${scopeKind(c.scope)}`}>{scopeWord(c.scope)}</td>
                  <td className="ctbl__num">
                    {r.out}
                    {r.refused ? <span className="ctbl__pip ctbl__pip--refused" title={`${r.refused} refused`} /> : null}
                    {r.unresolved ? (
                      <span className="ctbl__pip ctbl__pip--unresolved" title={`${r.unresolved} naming no registered concept`} />
                    ) : null}
                  </td>
                  <td className="ctbl__num">{r.in}</td>
                  <td className="ctbl__aliases">
                    {(c.aliases || []).length ? (
                      (c.aliases || []).map((a) => (
                        <code key={a} className="ctbl__alias">
                          {a}
                        </code>
                      ))
                    ) : (
                      <Empty what="none" />
                    )}
                  </td>
                  <td className="ctbl__at">{ms(c.at) || <Empty what="never stamped" />}</td>
                </tr>
                {isOpen ? (
                  <tr className="ctbl__detail-row">
                    <td colSpan={7}>
                      <div className="ctbl__detail">
                        {/* THE WHOLE RECORD, under the door's own field names, in the door's own
                            order — so what a reader sees here and what an author wrote are the
                            same list, and a field added upstream appears without this file
                            changing. */}
                        <div className="ctbl__fields">
                          {(fields.length ? fields : [...SCALAR_FIELDS, ...LIST_FIELDS])
                            .filter((f) => f !== "relations")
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
                                    onWalk={walk}
                                    resolvable={!!(e.target && index.byKey.has(`${e.target.scope}/${e.target.id}`))}
                                  />
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <Empty what="declared, empty list — nothing hangs off this concept" />
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default ConceptTable;
