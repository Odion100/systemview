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
import ConceptRows, { scopeKind, scopeWord } from "./ConceptRows";
import { getAgent } from "../../utils/hub";
import "./styles.scss";

const REREAD_MS = 10000;

const signature = (res) =>
  !res
    ? "none"
    : [res.reachable, res.total, (res.concepts || []).map((c) => `${c.scope}:${c.id}:${c.at}`).join(",")].join("|");

// `agent` IS OPTIONAL AND DOES NOT RE-SCOPE THE SET — RFC-097 d2 says this browser is deliberately
// NOT per-agent, and that stands: every concept in the registry is still listed whoever is selected.
// What the agent buys is the CLIFF COLUMN, which is per-agent by construction (holds and dials are
// recorded against a slot), and the header says whose it is for exactly that reason. A per-agent
// fact rendered as a property of the concept is the false-provenance fault this arc already paid
// for once. With no agent there is no column at all, which is honest: "nobody is selected" and
// "this concept is loaded by nobody" are different facts.
const ConceptTable = ({ agent = null, compact = false }) => {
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

  // ── the cliff, read for the selected agent ──────────────────────────────────────────────────
  // A SECOND READ, and still only reads. `loadedRows` is the same door LoadedTenancy used; the data
  // is harvested here rather than left in a surface that is about to be deleted.
  const [tenancy, setTenancy] = useState(null);
  useEffect(() => {
    const hub = getAgent();
    if (!agent || !hub || typeof hub.loadedRows !== "function") {
      setTenancy(null);
      return undefined;
    }
    let alive = true;
    const read = () =>
      Promise.resolve(hub.loadedRows({ agent }))
        .then((answer) => {
          if (!alive || !answer) return;
          const map = new Map();
          // HELD FIRST, then touched — a concept sits in ONE group and the door's own census calls
          // the overlap `alsoHeld`, so standing wins where both records name it.
          for (const r of answer.touched || [])
            map.set(`${r.scope}/${r.id}`, {
              state: r.lost ? "lost" : "touched",
              detail: r.lost
                ? "entered before the last compaction — the conversation holding it was replaced by a summary"
                : `${r.dials || 1} dial(s), most recently by ${r.by || "nobody recorded"}`,
            });
          for (const r of answer.held || [])
            map.set(`${r.scope}/${r.id}`, {
              state: "standing",
              detail: `held on ${r.run || "a run"} — holding is how a dial survives a compaction`,
            });
          setTenancy(map);
        })
        .catch(() => {
          if (alive) setTenancy(null);
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [agent]);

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
            {tenancy ? (
              <th scope="col" title={`held or dialled by ${agent} — a per-agent record, not a property of the concept`}>
                loaded by {agent}
              </th>
            ) : null}
            <th scope="col">aliases</th>
          </tr>
        </thead>
        <ConceptRows
          rows={rows}
          fields={fields}
          colSpan={tenancy ? 7 : 6}
          cliffFor={tenancy ? (key) => tenancy.get(key) || null : null}
          compact={compact}
          emptyNote={`No concept matches that filter. ${all.length} are loaded — the registry is fine, the filter is narrow.`}
          open={open}
          onToggle={toggle}
          onWalk={walk}
          resolves={(t) => index.byKey.has(`${t.scope}/${t.id}`)}
          rowRefs={rowRefs}
        />
      </table>
    </div>
  );
};

export default ConceptTable;
