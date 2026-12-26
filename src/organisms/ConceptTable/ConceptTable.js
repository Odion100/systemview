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

// THIS TABLE IS AGENT-NEUTRAL, AND IT TAKES NO `agent` AT ALL. RFC-097 d2 says this browser is
// deliberately NOT per-agent, and the cliff column was the single exception that quietly swallowed
// the rule: a per-agent fact rendered as a property of the concept is the false-provenance fault
// this arc had already paid for once, and it came back as a column.
//
// The per-agent reading did not lose anything by leaving — it gained a page (`LoadedTenancy`, opened
// as a `cliff` document tab). "Nobody is selected" and "this concept is loaded by nobody" are still
// different facts; they are now asked on a surface that is about one agent, where the distinction is
// the subject rather than an edge case in a column header.
const ConceptTable = ({ compact = false }) => {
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

  // THE CLIFF IS NOT READ HERE ANY MORE, AND THAT IS A CATEGORY CALL RATHER THAN A TIDY-UP.
  // His instruction 2026-12-25: *"Nobody told you to put Cliff over here. Cliff is about what a
  // particular agent has loaded."* A concept does not fall off a cliff — an agent's hold on one
  // does, so the reading belongs to that agent's tenancy and not to a row in the concept set. It
  // now has a page of its own (`LoadedTenancy`, opened as a `cliff` document tab from the context
  // drawer's icon), which is where the per-agent `loadedRows` read lives.
  //
  // WHAT WENT WITH IT: a second door call on every mount of this table, a 7th column that existed
  // or did not depending on a selection made elsewhere, and a header that had to name whose record
  // it was showing. A table of concepts is agent-neutral, which is what RFC-097 d2 said in the
  // first place — the cliff column was the exception that swallowed the rule.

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

  // ── THE CITIZEN SPLIT (RFC-097 c-the-table-splits-by-citizen) ────────────────────────────────
  // The store holds three kinds of record under one roof (RFC-099): DEFINITIONS (kind "concept",
  // or silence — the rows written before kind existed), MEMORIES (dated things somebody learned),
  // and CHUNK RECORDS (minted the moment an edge is authored on a passage). One flat list made
  // every memory read as a definition — measured on the live store: 56 of 129 rows were memories
  // and the head said "129 concepts". A kind this table does not know gets its OWN part rather
  // than quietly joining the definitions, because an unknown citizen inflating a count is the
  // exact fault the split exists to end.
  const parts = useMemo(() => {
    const citizenOf = (c) => (c.kind === "memory" ? "memory" : c.kind === "chunk" ? "chunk" : c.kind === null || c.kind === undefined || c.kind === "concept" ? "definition" : String(c.kind));
    const by = new Map();
    for (const r of rows) {
      const k = citizenOf(r.c);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    const known = ["definition", "memory", "chunk"];
    const extras = [...by.keys()].filter((k) => !known.includes(k)).sort();
    return [...known, ...extras].map((k) => ({ part: k, rows: by.get(k) || [] }));
  }, [rows]);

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

  // The head counts are the REGISTRY's populations, never the filter's — censusOf reads the whole
  // answer so a narrow filter cannot make a citizen look extinct.
  const censusOf = (part) =>
    all.filter((c) =>
      part === "memory"
        ? c.kind === "memory"
        : part === "chunk"
          ? c.kind === "chunk"
          : part === "definition"
            ? c.kind === null || c.kind === undefined || c.kind === "concept"
            : String(c.kind) === part,
    ).length;

  // What each part IS, said on the part — and the empty sentence is the part's own fact, not a
  // generic blank. The chunk part in particular is EXPECTED empty until somebody writes on a
  // passage, and "none yet" must not read like a filter ate them.
  const PART = {
    definition: {
      word: "definitions",
      reads: "what a thing IS — labels, aliases, edges",
      empty: "No definition matches. The registry is fine — the filter or the scope chips are narrow.",
      trail: null, // the default trailing column: aliases
    },
    memory: {
      word: "memories",
      reads: "dated things somebody learned, filed under the concepts they touch",
      empty: "No memory matches — a memory is written the moment an agent learns something a future session would rediscover.",
      trail: {
        head: "when · by",
        cell: (c) => (
          <span className="ctbl__dated">
            {Number.isFinite(Number(c.at)) && c.at ? <code>{new Date(Number(c.at)).toISOString().slice(0, 10)}</code> : <span className="ctbl__empty">undated</span>}
            {c.by ? <code className="ctbl__by">{String(c.by)}</code> : null}
          </span>
        ),
      },
    },
    chunk: {
      word: "chunk records",
      reads: "passages somebody wrote an edge on — a chunk stores nothing until then",
      empty: "No passage has been written on — a chunk record exists from the first authored edge, and none carries one yet.",
      trail: {
        head: "address",
        cell: (c) => <code className="ctbl__addr">{String(c.pointer || (c.docs || [])[0] || c.id)}</code>,
      },
    },
  };
  const partCopy = (part) =>
    PART[part] || {
      word: `${part} records`,
      reads: "a kind this table was never taught — shown apart so it cannot inflate another part's count",
      empty: "none match",
      trail: null,
    };

  return (
    <div className="ctbl">
      <div className="ctbl__head">
        <div className="ctbl__counts">
          <strong>{censusOf("definition")}</strong> definitions · <strong>{censusOf("memory")}</strong> memories ·{" "}
          <strong>{censusOf("chunk")}</strong> chunk records · <strong>{scopes.length}</strong> scopes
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

      {parts.map(({ part, rows: partRows }) => {
        const copy = partCopy(part);
        const trail = copy.trail;
        return (
          <section key={part} className={`ctbl__part ctbl__part--${part}`}>
            <h4 className="ctbl__part-head">
              <span className="ctbl__part-word">{copy.word}</span>
              <span className="ctbl__part-count">{partRows.length}</span>
              <span className="ctbl__part-reads">{copy.reads}</span>
            </h4>
            <table className="ctbl__table">
              <thead>
                <tr>
                  <th scope="col" className="ctbl__th-x" aria-label="expand" />
                  <th scope="col">{part === "memory" ? "memory" : part === "chunk" ? "record" : "concept"}</th>
                  <th scope="col">scope</th>
                  <th scope="col" className="ctbl__num" title="relations this record declares">
                    out
                  </th>
                  <th scope="col" className="ctbl__num" title="relations pointing AT this record, counted across the whole set">
                    in
                  </th>
                  <th scope="col">{trail ? trail.head : "aliases"}</th>
                </tr>
              </thead>
              <ConceptRows
                rows={partRows}
                fields={fields}
                colSpan={6}
                compact={compact}
                trail={trail}
                emptyNote={copy.empty}
                open={open}
                onToggle={toggle}
                onWalk={walk}
                resolves={(t) => index.byKey.has(`${t.scope}/${t.id}`)}
                rowRefs={rowRefs}
              />
            </table>
          </section>
        );
      })}
    </div>
  );
};

export default ConceptTable;
