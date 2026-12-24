import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { pctStyle } from "../../atoms/meterWidth";
import { buildLifelines, buildScale, clock, dur, sourceState, sourcePath } from "./lifelines";
import "./styles.scss";

// THE LOADED LIFELINES — RFC-097 slice 2, variation L.
//
// His complaint: *"I'm supposed to be able to see running context and just context."* The surface
// word is LOADED and there are two groups under it, and the only reason to put them in one place is
// the thing they have in common and the thing they do not: THEY ARE THE SAME CONTEXT WITH OPPOSITE
// FAILURE MODES. A held concept costs attention every turn and survives a compaction. A touched one
// is free and is deleted the moment the conversation compacts. One surface, two bands, and the band
// headers say which is which in words rather than leaving it to a colour.
//
// WHY A LIFELINE AND NOT A ROW OF NUMBERS. Every loaded row's raw facts are two or three MOMENTS —
// when it entered, when it was last written, and now — and a duration between them. Printed as
// numbers in a table, twelve rows of those are twelve arithmetic problems. Drawn as spans on one
// shared duration axis they are a single picture, and comparing "this hold is older than that run"
// stops being work. The axis is logarithmic by default and says so, with its own labelled ticks,
// because the live records span ninety seconds to twenty days in the same frame; `linear` is one
// press away so the shape can always be checked against a true-proportional one.
//
// THERE IS NO DERIVED STALENESS SCORE HERE, AND THAT IS A BOUND, NOT A STYLE (`d1`,
// `c-no-score-before-data`). No traffic light, no fresh/stale word, no colour that stands in for
// one. Colour encodes the GROUP and the KIND — never the age. A bar's LENGTH is a duration, which
// is the same kind of statement as "4m ago": it formats the fact. Nothing in this folder decides
// whether the fact is bad, because that decision needs a curve and this surface is the first thing
// producing the data the curve would be fitted to.
//
// THE COMPACTION CLIFF IS NOT HERE. A later slice greys touched-not-held rows at a compaction; this
// one neither builds it nor stubs it, and nothing below is shaped around it.
//
// IT WRITES NOTHING. One door — `Agent.loadedRows` — and there is no other call in this folder, no
// hold button, no drop button, no save path to misuse. `c-the-surfaces-never-write`.

// The three records are written continuously while an agent works, so the door is re-read rather
// than read once: a held concept dropped mid-session has to leave the band with no other write
// (`c-held-rows-move`), and a surface read at mount can never show that. Compared by signature
// first, so an unchanged answer does not re-render anything.
const REREAD_MS = 8000;

const signature = (r) =>
  !r
    ? "none"
    : [
        r.agent,
        JSON.stringify(r.sources || {}),
        (r.held || []).map((x) => `${x.address}@${x.heldAt}#${x.run}`).join(","),
        (r.touched || []).map((x) => `${x.address}@${x.at}x${x.dials}`).join(","),
        (r.skills || []).map((x) => `${x.run}@${x.updatedAt}:${x.done}/${x.total}:${x.open}`).join(","),
      ].join("|");

const Msg = ({ tone, title, children, path }) => (
  <div className={`ll ll--msg ll--${tone}`}>
    <b className="ll-msg__title">{title}</b>
    <div className="ll-msg__body">{children}</div>
    {path ? <code className="ll-msg__path">{path}</code> : null}
  </div>
);

// A LAMP PER RECORD, ALWAYS VISIBLE. Three files fail independently and the reader has to be able to
// tell which one went — the counts below mean something different depending on the answer.
function Lamp({ name, src }) {
  const s = sourceState(src);
  const p = sourcePath(src);
  return (
    <span className={`ll-lamp ll-lamp--${s.state}`} title={`${p || name}\n${s.note || "read"}`}>
      <i className="ll-lamp__dot" aria-hidden="true" />
      {name} <em>{s.word}</em>
      {src && Number(src.torn) > 0 ? <b className="ll-lamp__torn">{src.torn} torn</b> : null}
    </span>
  );
}

// A field the door shipped and left empty must not look like a field this surface declined to show,
// so the expansion prints every key the row carried and writes "—" where there is nothing.
function Raw({ raw }) {
  return (
    <dl className="ll-raw">
      {Object.keys(raw || {}).map((k) => {
        const v = raw[k];
        const list = Array.isArray(v) ? v : [];
        const text = Array.isArray(v) ? (list.length ? list.join(", ") : "—") : v === null || v === undefined || v === "" ? "—" : String(v);
        return (
          <div key={k} className={`ll-raw__pair${text === "—" ? " ll-raw__pair--empty" : ""}`}>
            <dt>{k}</dt>
            <dd>{text}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function Lifeline({ row, scale, now, open, onToggle }) {
  const start = row.enteredAt ? scale.pos(now - row.enteredAt) : null;
  const end = row.endsAt ? scale.pos(Math.max(0, now - row.endsAt)) : 1;
  const mark = row.markAt ? scale.pos(Math.max(0, now - row.markAt)) : null;
  const left = start === null ? 0 : Math.min(start, end) * 100;
  const width = start === null ? 100 : Math.max(0, (end - Math.min(start, end)) * 100);

  return (
    <div className={`ll-row ll-row--${row.group} ll-row--${row.kind}${open ? " ll-row--open" : ""}`} data-row={row.key}>
      <button
        type="button"
        className="ll-row__head"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${row.name} — ${row.kind} — ${dur(row.ageMs)}`}
      >
        <span className="ll-row__kind" title={row.kind === "skill" ? "absorbed as procedure" : "dialed as concept"}>
          {row.kind}
        </span>
        <span className="ll-row__name">{row.name}</span>
        <span className="ll-row__sub">{row.sub}</span>
      </button>

      <div className="ll-row__lane">
        {row.undated ? (
          <div className="ll-lane__undated">the record carries no timestamp for this row — it is not placed on the axis</div>
        ) : (
          // THE WIDTH GOES THROUGH `meterWidth`, the one place in src allowed to write a width
          // percentage — and the floor is passed DOWN from its ten pixels rather than taken, because
          // this bar is not a meter. A meter segment's width is a QUANTITY and the ten-pixel floor
          // exists so a small quantity is not read as zero. A LIFELINE'S WIDTH IS A DURATION, and ten
          // pixels on a log axis would state that a two-second run lasted twenty minutes — the floor
          // would be inventing the very fact the surface exists to show. Three pixels is enough to
          // see that something is there and short enough not to read as a length.
          <div
            className={`ll-lane__span${row.openEnded ? " ll-lane__span--open" : ""}`}
            style={{ left: `${left}%`, ...pctStyle(width, { min: 3, nonZero: true }) }}
            title={`entered ${clock(row.enteredAt)}\n${row.openEnded ? "continues" : `last written ${clock(row.endsAt)}`}`}
          >
            <i className="ll-lane__entry" aria-hidden="true" />
            {mark !== null ? (
              <i
                className="ll-lane__mark"
                aria-hidden="true"
                style={{ left: `${width > 0 ? ((mark - Math.min(start, end)) / (width / 100)) * 100 : 0}%` }}
              />
            ) : null}
          </div>
        )}
      </div>

      <div className="ll-row__age">
        <b>{dur(row.ageMs)}</b>
        <span className="ll-row__since">{row.kind === "skill" ? "since opened" : row.group === "held" ? "held" : "since latest"}</span>
      </div>

      <div className="ll-row__tags">
        {row.kind === "concept" && row.group === "touched" ? (
          <>
            <span className="ll-tag" title="a re-dial refreshes this row rather than adding one">
              {row.dials} dial{row.dials === 1 ? "" : "s"}
            </span>
            {row.refreshed ? <span className="ll-tag ll-tag--refresh">refreshed</span> : null}
            {(row.how || []).map((h) => (
              <span key={h} className="ll-tag ll-tag--how" title="how it was reached">
                {h}
              </span>
            ))}
          </>
        ) : null}
        {row.kind === "skill" ? (
          <>
            <span className="ll-tag" title="the run's steps, as the record has them">
              {row.total ? `${row.done}/${row.total}` : "no steps"}
            </span>
            <span className={`ll-tag${row.open ? " ll-tag--open" : " ll-tag--closed"}`}>{row.open ? "run open" : "run closed"}</span>
          </>
        ) : null}
        {row.group === "held" && row.raw && row.raw.run ? (
          <span className="ll-tag ll-tag--run" title="the run this hold rides">
            {row.raw.run}
          </span>
        ) : null}
      </div>

      {open ? (
        <div className="ll-row__detail">
          <div className="ll-row__facts">
            {row.facts.map((f) => (
              <div key={f.label} className="ll-fact" title={f.title || undefined}>
                <span className="ll-fact__label">{f.label}</span>
                <span className="ll-fact__value">{f.value}</span>
              </div>
            ))}
          </div>
          <div className="ll-row__rawhead">every field the door shipped for this row</div>
          <Raw raw={row.raw} />
        </div>
      ) : null}
    </div>
  );
}

function Band({ id, title, nature, rows, scale, now, src, emptyNote, openKeys, onToggle, children }) {
  const s = sourceState(src);
  return (
    <section className={`ll-band ll-band--${id}`} aria-label={title}>
      <header className="ll-band__head">
        <h3 className="ll-band__title">
          {title} <b className="ll-band__count">{rows.length}</b>
        </h3>
        <p className="ll-band__nature">{nature}</p>
        <div className="ll-band__tools">{children}</div>
      </header>

      {s.state === "unreadable" ? (
        <div className="ll-band__unreadable">
          <b>The record behind this band could not be read.</b> That is not the same fact as an empty band — nothing here
          has been counted, so the count above is not a measurement.
          <code>{sourcePath(src)}</code>
        </div>
      ) : rows.length === 0 ? (
        <div className="ll-band__empty">
          <b>{s.state === "empty" ? "Readable, and empty." : "Nothing in this band."}</b> {emptyNote}
          {sourcePath(src) ? <code>{sourcePath(src)}</code> : null}
        </div>
      ) : (
        <div className="ll-band__rows">
          {rows.map((r) => (
            <Lifeline key={r.key} row={r} scale={scale} now={now} open={openKeys.has(r.key)} onToggle={() => onToggle(r.key)} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function LoadedLifelines({ agent }) {
  const [load, setLoad] = useState({ state: "loading", payload: null, error: "" });
  const [readAt, setReadAt] = useState(null);
  const [mode, setMode] = useState("log");
  const [sort, setSort] = useState("entered");
  const [kinds, setKinds] = useState(() => new Set(["concept", "skill"]));
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const [clockTick, setClockTick] = useState(() => Date.now());
  const sigRef = useRef("none");

  // ── THE ONE DOOR ──────────────────────────────────────────────────────────────────────────────
  // Read-only, and the only call this component makes anywhere. `agent` is in the dependency list
  // because the page's selection is shared and changing it must re-ask rather than re-label.
  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.loadedRows !== "function") {
      setLoad({ state: "nodoor", payload: null, error: "" });
      return undefined;
    }
    // NO SELECTION, NO READ. The door would happily answer for every agent at once, and that answer
    // is not this surface's subject — loaded rows are one agent's context, and reading them before
    // a selection exists would put somebody else's holds on screen under his agent's heading.
    if (!agent) {
      setLoad({ state: "noagent", payload: null, error: "" });
      return undefined;
    }
    let dead = false;
    sigRef.current = "none";
    const read = () =>
      Promise.resolve(hub.loadedRows({ agent: agent || undefined }))
        .then((payload) => {
          if (dead) return;
          setReadAt(Date.now());
          const sig = signature(payload);
          if (sig === sigRef.current) return;
          sigRef.current = sig;
          setLoad({ state: "ok", payload: payload || null, error: "" });
        })
        .catch((e) => {
          if (dead) return;
          setLoad((cur) => (cur.state === "ok" ? cur : { state: "failed", payload: null, error: String((e && e.message) || e) }));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      dead = true;
      clearInterval(timer);
    };
  }, [agent]);

  // THE AGES ON SCREEN ARE MEASURED FROM THE DOOR'S OWN `now`, so every row in one frame is measured
  // from one instant. The second hand below only re-renders the "read Ns ago" line — it must never
  // bump a row's age, or two rows in the same picture would be measured from different moments.
  useEffect(() => {
    const t = setInterval(() => setClockTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const toggle = useCallback((key) => {
    setOpenKeys((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const model = useMemo(() => buildLifelines(load.payload, { sort, kinds }), [load.payload, sort, kinds]);
  // The ticks have to be placed by the SAME function that places the bars, or the labels would say
  // one thing and the lengths another — which is the one way a duration axis can actually lie.
  const scale = useMemo(() => buildScale(model.ages, { mode }), [model.ages, mode]);

  if (load.state === "nodoor")
    return (
      <Msg tone="nodoor" title="The loaded-rows door is not attached to this window.">
        <code>Agent.loadedRows</code> is the hub's read-only reader over the held set, the dial log and the runs. Without
        the hub there is nothing to read and nothing worth inventing — this surface has one door and no second path.
      </Msg>
    );

  if (load.state === "noagent" || !agent)
    return (
      <Msg tone="noagent" title="No agent selected.">
        Loaded rows are per-agent: the held set, the dial log and the runs are all filtered by who did the holding, the
        dialing and the walking. Select an agent and its context reads here.
      </Msg>
    );

  if (load.state === "loading") return <div className="ll ll--msg ll--loading">reading the three records…</div>;

  if (load.state === "failed")
    return (
      <Msg tone="failed" title="The door answered with an error.">
        The call itself failed, which is a different fact from any one record being unreadable — none of the three got far
        enough to report on itself.
        <div className="ll-msg__err">{load.error}</div>
      </Msg>
    );

  const { now, held, touched, counts, sources } = model;

  return (
    <div className="ll">
      {/* THE STRIP — whose context this is, what was read, and the state of each record it was read
          from. The counts are the door's own, not recounted here. */}
      <div className="ll-strip">
        <div className="ll-strip__who">
          <span className="ll-strip__label">loaded</span>
          <b className="ll-strip__agent">{agent}</b>
          <span className="ll-strip__counts">
            <b>{counts.held ?? held.length}</b> held
            <span className="ll-strip__sep">·</span>
            <b>{counts.touched ?? 0}</b> touched
            <span className="ll-strip__sep">·</span>
            <b>{counts.skills ?? 0}</b> skills
            {counts.alsoHeld ? (
              <>
                <span className="ll-strip__sep">·</span>
                <span title="touched rows the held set absorbed — a concept sits in ONE group, never both">
                  <b>{counts.alsoHeld}</b> absorbed by the held set
                </span>
              </>
            ) : null}
            {counts.tornDialLines ? (
              <>
                <span className="ll-strip__sep">·</span>
                <span className="ll-strip__torn" title="lines the dial log held that could not be parsed — counted, not hidden">
                  <b>{counts.tornDialLines}</b> torn lines
                </span>
              </>
            ) : null}
          </span>
        </div>

        <div className="ll-strip__lamps">
          <Lamp name="holds" src={sources.holds} />
          <Lamp name="dials" src={sources.dials} />
          <Lamp name="runs" src={sources.runs} />
          <span className="ll-strip__read" title={`the door's own now = ${now}`}>
            read {readAt ? dur(Math.max(0, clockTick - readAt)) : "—"} ago
          </span>
        </div>
      </div>

      {/* THE AXIS — one duration ruler, shared by both bands, so a hold and a run are compared
          rather than read separately. The ticks carry their own durations; the scale is named. */}
      <div className="ll-axis">
        <div className="ll-axis__gutter">
          time since it entered
          <button type="button" className="ll-axis__mode" onClick={() => setMode(mode === "log" ? "linear" : "log")}>
            {mode === "log" ? "logarithmic" : "linear"} axis
          </button>
        </div>
        <div className="ll-axis__lane">
          {scale.ticks.map((t) => (
            <span key={t.label} className="ll-axis__tick" style={{ left: `${t.at * 100}%` }}>
              <i aria-hidden="true" />
              {t.label}
            </span>
          ))}
          <span className="ll-axis__now">now</span>
        </div>
        <div className="ll-axis__pad" />
      </div>

      <div className="ll-bands">
        <Band
          id="held"
          title="held — the standing half"
          nature="Present in the agent's composed loop context for as long as its run is open. It is billed every turn, and it survives a compaction."
          rows={held}
          scale={scale}
          now={now}
          src={sources.holds}
          openKeys={openKeys}
          onToggle={toggle}
          emptyNote="A hold rides a worklist, so an agent with no sourced run open has never written the holds file. Nothing is held — and that is a reading, not a gap."
        />

        <Band
          id="touched"
          title="touched — the mortal half"
          nature="Dialed as concept or absorbed as procedure, now decaying in a conversation. It costs nothing to carry and it is deleted when that conversation compacts."
          rows={touched}
          scale={scale}
          now={now}
          src={sources.dials}
          openKeys={openKeys}
          onToggle={toggle}
          emptyNote="Nothing has been dialed or taken up by this agent inside the window the records cover."
        >
          {["concept", "skill"].map((k) => (
            <button
              key={k}
              type="button"
              className={`ll-kind${kinds.has(k) ? " ll-kind--on" : ""}`}
              onClick={() =>
                setKinds((cur) => {
                  const next = new Set(cur);
                  if (next.has(k)) next.delete(k);
                  else next.add(k);
                  return next;
                })
              }
            >
              {k === "concept" ? "concepts" : "skills"}
            </button>
          ))}
          <button type="button" className="ll-kind" onClick={() => setSort(sort === "entered" ? "latest" : "entered")}>
            order: {sort === "entered" ? "by entry" : "by last write"}
          </button>
        </Band>
      </div>

      <footer className="ll-foot">
        <span>
          A row shows <b>when it entered</b>, <b>when it was last written</b> and the duration between — the raw facts.
          There is no staleness score here and will not be one until there is data to calibrate a curve.
        </span>
        <span className="ll-foot__ro">read-only — one door, no write path</span>
      </footer>
    </div>
  );
}
