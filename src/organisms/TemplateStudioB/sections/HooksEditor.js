import React, { useEffect, useState } from "react";
import { listHooks, saveHook, removeHook } from "../../../utils/hostAgents";
import { listJobs } from "../../../utils/hostJobs";
import SvSelect from "../../../atoms/SvSelect/SvSelect";
import { opsFor, needsValue, picks, seedVal, newWhenRow } from "../../AgentProfile/hookWhen";
import { hookWithFields, hookWithNote, hookWithHint } from "../../AgentProfile/hookWith";
import { CATEGORIES, COUNTS, GAP_UNITS, MODES, isCrossing, readRate, saysRate, writeRate } from "../../AgentProfile/hookRate";
import "./HooksEditor.scss";

// THE HOOK LIBRARY, EDITED IN THE AGENT-DEFINITION DOSSIER. A hook exists for every agent the
// moment it is written — this surface AUTHORS the library (create / edit / duplicate / delete); it
// does NOT decide who CARRIES one, which is a per-agent choice the parent owns. The authoring
// pieces (the `when` operators, the `with:` fields, the rate grammar) are the same pure modules
// AgentProfile uses, imported rather than re-stated so the two surfaces can never drift.
//
// Absence-tolerant like the rest of the dossier: an old shell with no hooks door reads as a quiet
// line, never a crash, and every refusal the host returns is shown verbatim and never retried past.

// Does THIS shell expose the hooks door at all? listHooks answers the same empty shape for "no
// harness" and "no hooks written", so the quiet "can't see" line has to ask the door directly.
const canSeeHooks = () =>
  typeof window !== "undefined" &&
  window.systemview &&
  window.systemview.agent &&
  typeof window.systemview.agent.hooks === "function";

// `when` is stored as an object; a human edits it as ROWS. The two shapes convert here and nowhere
// else — the same conversion AgentProfile does, kept local so this file carries its own logic.
const whenRows = (when) =>
  Object.entries(when || {}).map(([field, cond]) => {
    if (cond && typeof cond === "object" && !Array.isArray(cond)) {
      const [op, val] = Object.entries(cond)[0] || ["contains", ""];
      return { field, op, val: String(val) };
    }
    return { field, op: "equals", val: String(cond) };
  });

const rowsToWhen = (rows) => {
  const out = {};
  for (const r of rows || []) {
    if (!r.field) continue;
    out[r.field] = r.op === "equals" ? r.val : { [r.op]: r.op === "exists" ? true : r.val };
  }
  return out;
};

export default function HooksEditor({ onChanged }) {
  const [hooks, setHooks] = useState([]);
  const [events, setEvents] = useState([]);
  const [ambient, setAmbient] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [draft, setDraft] = useState(null); // the hook being authored — null when nothing is open
  const [err, setErr] = useState("");
  const [armedDel, setArmedDel] = useState(""); // a hook name armed for an in-place confirm
  const supported = canSeeHooks();

  const reload = async () => {
    const hk = await listHooks();
    setHooks(Array.isArray(hk.hooks) ? hk.hooks : []);
    setEvents(Array.isArray(hk.events) ? hk.events : []);
    setAmbient(Array.isArray(hk.ambient) ? hk.ambient : []);
  };

  useEffect(() => {
    let live = true;
    (async () => {
      const [hk, jl] = await Promise.all([listHooks(), listJobs()]);
      if (!live) return;
      setHooks(Array.isArray(hk.hooks) ? hk.hooks : []);
      setEvents(Array.isArray(hk.events) ? hk.events : []);
      setAmbient(Array.isArray(hk.ambient) ? hk.ambient : []);
      setJobs(Array.isArray(jl) ? jl : []);
    })();
    return () => {
      live = false;
    };
  }, []);

  // ─── the vocabulary the pickers are built from — only moments the harness really emits ─────────
  const eventNamed = (n) => events.find((e) => e.name === n) || null;
  const condFields = (on) => [
    ...(((eventNamed(on) || {}).fields) || []).map((f) => ({ value: f, label: f })),
    ...ambient.map((a) => ({ value: a.name, label: `${a.name} · ambient` })),
  ];
  const valuesFor = (on, field) => {
    const ev = eventNamed(on);
    const v = ev && ev.values && ev.values[field];
    return Array.isArray(v) ? v : null;
  };

  // The job a `job:<id>` pointer names — so the `with:` form can ask it what it takes. A pointer at
  // a job the list has not loaded still resolves to a bare record, so the form never blanks out.
  const hookJob = (() => {
    const d = draft && String(draft.do || "");
    if (!d || !d.startsWith("job:")) return null;
    const id = d.slice(4);
    return jobs.find((j) => j.id === id) || { id, name: id, requires: [], optional: [] };
  })();
  const rateParts = readRate(draft && draft.rate);

  const blankHook = () => ({
    name: "",
    wasName: "",
    on: (events[0] && events[0].name) || "session.started",
    rows: [],
    scope: "every-agent",
    do: "",
    with: {},
    rate: "once-per-session",
    deliver: "",
    note: "",
    isNew: true,
  });

  // DUPLICATE — a new draft wearing an existing hook's everything, with a free name so a lazy save
  // can never land on the original. `wasName: ""` makes the save a CREATE; everything still goes
  // through the one writing door with all its refusals.
  const duplicateHook = (h) => {
    const taken = new Set(hooks.map((x) => x.name));
    let name = `${h.name}-copy`;
    for (let n = 2; taken.has(name); n += 1) name = `${h.name}-copy-${n}`;
    setErr("");
    setArmedDel("");
    setDraft({
      name,
      wasName: "",
      on: h.on,
      rows: whenRows(h.when),
      scope: h.scope || "every-agent",
      do: h.do || "",
      with: { ...(h.with || {}) },
      rate: h.rate || h.guard || "",
      deliver: h.deliver || "",
      note: h.note || "",
      isNew: true,
    });
  };

  const editHook = (h) => {
    setErr("");
    setArmedDel("");
    setDraft({
      name: h.name,
      wasName: h.name,
      on: h.on,
      rows: whenRows(h.when),
      scope: h.scope || "every-agent",
      do: h.do || "",
      with: h.with || {},
      rate: h.rate || h.guard || "",
      deliver: h.deliver || "",
      note: h.note || "",
      isNew: false,
    });
  };

  const setHd = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const commitHook = async () => {
    setErr("");
    const d = draft;
    if (!d) return;
    const r = await saveHook({
      name: d.name,
      wasName: d.wasName,
      on: d.on,
      when: rowsToWhen(d.rows),
      // "" means the event's own default — an empty string would pin it, so it is dropped.
      ...(String(d.deliver || "").trim() ? { deliver: d.deliver } : {}),
      scope: d.scope,
      do: d.do,
      // One input per declared name; blanks are dropped rather than sent as "" — an empty value is a
      // MISSING value to the gate, so sending it would turn a named refusal into a false "supplied".
      with: Object.fromEntries(
        Object.entries(d.with || {}).filter(([, v]) => String(v == null ? "" : v).trim() !== ""),
      ),
      // DERIVED from the pointer, never asked: a job runs and hands something over (work), a skill
      // is pointed at and the agent decides (context).
      kind: String(d.do || "").startsWith("job:") ? "work" : "context",
      rate: d.rate,
      note: d.note,
    });
    // THE HOST'S OWN WORDS — saveHook refuses by name (a taken id, a condition that can never fire).
    if (r && r.error) {
      setErr(r.error);
      return;
    }
    await reload();
    setDraft(null);
    onChanged?.();
  };

  const dropHook = async (name) => {
    setArmedDel("");
    await removeHook(name);
    await reload();
    if (draft && draft.wasName === name) setDraft(null);
    onChanged?.();
  };

  // ─── the authoring form, mounted either under the row being edited or under the list for a new one
  const renderForm = () => {
    if (!draft) return null;
    return (
      <div className="tsb-hooks__form">
        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">name</label>
          <input
            className="tsb-hooks__input"
            value={draft.name}
            placeholder="compaction-prep"
            onChange={(e) => setHd({ name: e.target.value })}
          />
        </div>

        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">on</label>
          <SvSelect
            value={draft.on}
            onChange={(v) => setHd({ on: v, rows: [] })}
            options={events.map((e) => ({ value: e.name, label: e.name }))}
          />
          <span className="tsb-hooks__note">{(eventNamed(draft.on) || {}).what || ""}</span>
        </div>

        {/* THE CONDITION — declarative field matching only, offered from the chosen event so nobody
            types a closed set from memory. No rows means "every time this event fires". */}
        <div className="tsb-hooks__formrow tsb-hooks__formrow--top">
          <label className="tsb-hooks__label">when</label>
          <div className="tsb-hooks__when">
            {draft.rows.length === 0 && (
              <span className="tsb-hooks__note">every time this event fires</span>
            )}
            {draft.rows.map((r, i) => (
              <div className="tsb-hooks__cond" key={i}>
                <SvSelect
                  value={r.field}
                  onChange={(v) =>
                    setHd({
                      rows: draft.rows.map((x, n) =>
                        n === i ? { ...x, field: v, val: seedVal(valuesFor(draft.on, v), x.op, "") } : x,
                      ),
                    })
                  }
                  options={condFields(draft.on)}
                />
                <SvSelect
                  value={r.op}
                  onChange={(v) =>
                    setHd({
                      rows: draft.rows.map((x, n) =>
                        n === i ? { ...x, op: v, val: seedVal(valuesFor(draft.on, x.field), v, x.val) } : x,
                      ),
                    })
                  }
                  options={opsFor(eventNamed(draft.on))}
                />
                {needsValue(r.op) &&
                  (picks(valuesFor(draft.on, r.field), r.op) ? (
                    <SvSelect
                      value={r.val}
                      onChange={(v) => setHd({ rows: draft.rows.map((x, n) => (n === i ? { ...x, val: v } : x)) })}
                      options={valuesFor(draft.on, r.field).map((v) => ({ value: String(v), label: String(v) }))}
                    />
                  ) : (
                    <input
                      className="tsb-hooks__input"
                      value={r.val}
                      placeholder="value"
                      onChange={(e) => setHd({ rows: draft.rows.map((x, n) => (n === i ? { ...x, val: e.target.value } : x)) })}
                    />
                  ))}
                <button
                  type="button"
                  className="tsb__x"
                  title="Remove this condition"
                  onClick={() => setHd({ rows: draft.rows.filter((_, n) => n !== i) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="tsb__btn"
              disabled={!condFields(draft.on).length}
              title="Narrow this hook to events that match"
              onClick={() =>
                setHd({
                  rows: [...draft.rows, newWhenRow(condFields(draft.on), (f) => valuesFor(draft.on, f))],
                })
              }
            >
              + condition
            </button>
          </div>
        </div>

        {/* THE POINTER. A hook NAMES a procedure, it never contains one. A job is listable, so it is
            offered; a skill / note / corpus pointer is typed (this surface carries no agent, so it
            cannot enumerate per-agent skills). Picking a job fills the pointer and clears `with:`. */}
        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">do</label>
          <input
            className="tsb-hooks__input tsb-hooks__input--wide"
            value={draft.do}
            placeholder="skill:compaction-prep · note:id@scope · corpus:name:source#heading"
            onChange={(e) => setHd({ do: e.target.value, with: {} })}
          />
          <SvSelect
            value=""
            onChange={(v) => v && setHd({ do: v, with: {} })}
            options={[
              { value: "", label: jobs.length ? "insert a job…" : "no jobs to insert" },
              ...jobs.map((j) => ({ value: `job:${j.id}`, label: `job — ${j.name || j.id}`, hot: true })),
            ]}
          />
        </div>
        <div className="tsb-hooks__formrow tsb-hooks__formrow--note">
          <span className="tsb-hooks__note">
            {hookJob
              ? "a JOB — given, not offered. It opens a run and hands something over, so it must be supplied with what its document declares."
              : "a SKILL is offered — the pointer arrives and the agent decides whether it applies. A note or corpus pointer is injected instead of offered."}
          </span>
        </div>

        {/* WHAT IT IS GIVEN — one input per name the job DECLARES, across both of its lists. The
            field list and the empty-state sentence are hookWith.js's, so nothing is typed here. */}
        {hookJob && (
          <div className="tsb-hooks__formrow tsb-hooks__formrow--top">
            <label className="tsb-hooks__label">with</label>
            <div className="tsb-hooks__with">
              {hookWithFields(hookJob).length ? (
                hookWithFields(hookJob).map((f) => (
                  <label className="tsb-hooks__withrow" key={f.key}>
                    <span className={`tsb-hooks__withkey${f.required ? "" : " tsb-hooks__withkey--opt"}`}>{f.key}</span>
                    <input
                      className="tsb-hooks__input"
                      value={(draft.with || {})[f.key] || ""}
                      placeholder={hookWithHint(f)}
                      onChange={(e) => setHd({ with: { ...(draft.with || {}), [f.key]: e.target.value } })}
                    />
                  </label>
                ))
              ) : (
                <span className="tsb-hooks__note">{hookWithNote(hookJob)}</span>
              )}
            </div>
          </div>
        )}

        {/* SCOPE — who the hook is SUGGESTED for. This surface carries no agent, so it offers the
            machine-wide default; a narrower scope already on a hook is kept so it round-trips. */}
        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">scope</label>
          <SvSelect
            value={draft.scope || "every-agent"}
            onChange={(v) => setHd({ scope: v })}
            options={[
              ...(draft.scope && draft.scope !== "every-agent"
                ? [{ value: draft.scope, label: draft.scope }]
                : []),
              { value: "every-agent", label: "every agent" },
            ]}
          />
        </div>

        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">fire rate</label>
          <SvSelect
            value={rateParts.mode}
            onChange={(v) => setHd({ rate: writeRate({ ...rateParts, mode: v }) })}
            options={rateParts.mode === "other" ? [...MODES, { value: "other", label: "as written (unreadable)" }] : MODES}
          />
          {rateParts.mode === "budget" && (
            <>
              <SvSelect
                value={rateParts.n}
                onChange={(v) => setHd({ rate: writeRate({ ...rateParts, n: v }) })}
                options={COUNTS}
              />
              <span className="tsb-hooks__per">per</span>
              <SvSelect
                value={rateParts.cat}
                onChange={(v) => setHd({ rate: writeRate({ ...rateParts, cat: v }) })}
                /* `rise` is the older spelling of `crossing`; a hook carrying it keeps it. */
                options={rateParts.cat === "rise" ? [...CATEGORIES, { value: "rise", label: "crossing (rise)" }] : CATEGORIES}
              />
            </>
          )}
          {rateParts.mode === "gap" &&
            (rateParts.raw ? (
              // A compound duration (`3d12h`, `90s`) cannot be held by a number and a unit, so it
              // stays text instead of being rounded to one of them.
              <input
                className="tsb-hooks__input tsb-hooks__input--dur"
                value={rateParts.raw}
                placeholder="3d12h"
                onChange={(e) => setHd({ rate: writeRate({ ...rateParts, raw: e.target.value }) })}
              />
            ) : (
              <>
                <input
                  className="tsb-hooks__input tsb-hooks__input--num"
                  value={rateParts.durN}
                  inputMode="numeric"
                  placeholder="15"
                  aria-label="how long"
                  onChange={(e) => setHd({ rate: writeRate({ ...rateParts, durN: e.target.value.replace(/[^0-9]/g, "") }) })}
                />
                <SvSelect
                  value={rateParts.durUnit}
                  onChange={(v) => setHd({ rate: writeRate({ ...rateParts, durUnit: v }) })}
                  options={GAP_UNITS}
                />
              </>
            ))}
          {rateParts.mode === "other" && (
            <input
              className="tsb-hooks__input"
              value={rateParts.text}
              onChange={(e) => setHd({ rate: e.target.value })}
            />
          )}
          <span className="tsb-hooks__note">
            <b>{saysRate(draft.rate)}. </b>
            {rateParts.mode === "budget" && isCrossing(rateParts.cat) ? (
              Object.keys(rowsToWhen(draft.rows || [])).length ? (
                <>
                  it fires when the condition above becomes true, stays quiet while it holds, and the
                  whole allowance comes back the moment it goes false — so a threshold fires per
                  crossing instead of once for the session's life.
                </>
              ) : (
                <b>
                  per crossing needs a condition to cross — add a “when” row above, or this will be
                  refused: with nothing to go false it could never re-arm, and would mean per session.
                </b>
              )
            ) : (
              <>
                a hook with no rate is a context leak that fires forever. The clock categories are
                CALENDAR-anchored — the allowance comes back at the boundary — while “no sooner than”
                slides from the last fire. For a hook on a THRESHOLD, per CROSSING is almost always
                the one you want.
              </>
            )}
          </span>
        </div>

        {/* WHEN THE POINTER LANDS — a schedule, not a condition. "" is the event's own default. */}
        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">deliver</label>
          <SvSelect
            value={draft.deliver || ""}
            onChange={(v) => setHd({ deliver: v })}
            options={[
              { value: "", label: "default for this event" },
              { value: "now", label: "now — beside the action" },
              { value: "turn-end", label: "turn end — not mid-turn" },
              { value: "idle", label: "idle — hold until the session is quiet" },
            ]}
          />
        </div>

        {/* KIND IS DERIVED FROM THE POINTER, never asked — a decorative dropdown here would read like
            the skill/job switch and carry no behaviour. */}
        <div className="tsb-hooks__formrow">
          <label className="tsb-hooks__label">kind</label>
          <span className="tsb-hooks__note">
            <b>{hookJob ? "work" : "context"}</b> —{" "}
            {hookJob ? "derived: a job runs and hands something over" : "derived: a skill is pointed at, and the agent decides"}
          </span>
        </div>

        <div className="tsb-hooks__formrow tsb-hooks__formrow--top">
          <label className="tsb-hooks__label">note</label>
          <textarea
            className="tsb-hooks__area"
            rows={2}
            value={draft.note}
            placeholder="optional — a line the agent reads along with the pointer"
            onChange={(e) => setHd({ note: e.target.value })}
          />
        </div>

        {err && <div className="tsb__err">{err}</div>}

        <div className="tsb-hooks__formacts">
          <button type="button" className="tsb__btn tsb__btn--go" onClick={commitHook}>
            {draft.isNew ? "create hook" : "save hook"}
          </button>
          <button type="button" className="tsb__btn" onClick={() => { setDraft(null); setErr(""); }}>
            cancel
          </button>
        </div>
      </div>
    );
  };

  // ABSENCE AND BLINDNESS ARE DIFFERENT SENTENCES — a shell with no hooks door cannot SEE the
  // library, which is not an empty one, so saying "no hooks" would be a lie.
  if (!supported) {
    return (
      <div className="tsb-hooks">
        <div className="tsb__quiet">
          This surface cannot see the hook library — the shell has not exposed <code>agent.hooks</code>.
        </div>
      </div>
    );
  }

  return (
    <div className="tsb-hooks">
      <div className="tsb__hint">
        A hook is three parts — <b>on</b> (which moment), <b>when</b> (does this one count), and{" "}
        <b>do</b> (point at a skill or a job). The event list is only moments the harness really
        emits. <b>A hook exists for every agent the moment you write it</b>, and fires for nobody
        until an agent CARRIES it — carrying stays on each agent's own profile, not here.
      </div>

      <div className="tsb-hooks__list">
        {hooks.map((h) => {
          const editingThis = !!(draft && !draft.isNew && draft.wasName === h.name);
          const armed = armedDel === h.name;
          return (
            <div className={`tsb-hooks__row${h.enabled === false ? " tsb-hooks__row--off" : ""}`} key={h.name}>
              <div className="tsb-hooks__main">
                <span className="tsb-hooks__name">{h.name}</span>
                <span className="tsb-hooks__on">on {h.on}</span>
                {Object.keys(h.when || {}).length > 0 && (
                  <span className="tsb-hooks__condtag">when {Object.keys(h.when).join(", ")}</span>
                )}
                {h.do && <span className="tsb-hooks__do">→ {h.do}</span>}
                {(h.rate || h.guard) && (
                  <span className="tsb-hooks__rate" title={`fire rate — ${saysRate(h.rate || h.guard)}`}>
                    {h.rate || h.guard}
                  </span>
                )}
                {h.kind === "work" && <span className="tsb-hooks__work">work</span>}
                {/^agent:/.test(h.author || "") && (
                  <span className="tsb-hooks__by" title={`proposed by ${h.author}`}>{h.author.slice(6)}</span>
                )}
                {h.enabled === false && <span className="tsb-hooks__flag">off for everyone</span>}
              </div>
              <div className="tsb-hooks__acts">
                <button
                  type="button"
                  className={`tsb__btn${editingThis ? " tsb__btn--go" : ""}`}
                  onClick={() => { if (editingThis) { setDraft(null); setErr(""); } else editHook(h); }}
                >
                  {editingThis ? "close" : "edit"}
                </button>
                <button type="button" className="tsb__btn" title="Start a new hook as a copy of this one" onClick={() => duplicateHook(h)}>
                  duplicate
                </button>
                {/* DELETE IS ARM-THEN-CONFIRM IN PLACE — one click arms, the next removes; anything
                    else disarms it. No window.confirm. */}
                {armed ? (
                  <>
                    <button type="button" className="tsb__btn tsb__btn--armed" onClick={() => dropHook(h.name)}>
                      confirm delete
                    </button>
                    <button type="button" className="tsb__btn" onClick={() => setArmedDel("")}>
                      keep
                    </button>
                  </>
                ) : (
                  <button type="button" className="tsb__btn tsb__btn--danger" onClick={() => setArmedDel(h.name)}>
                    delete
                  </button>
                )}
              </div>
              {editingThis && renderForm()}
            </div>
          );
        })}
        {!hooks.length && <div className="tsb__quiet">No hooks written yet.</div>}
      </div>

      {!draft && (
        <button type="button" className="tsb__btn tsb-hooks__new" onClick={() => { setErr(""); setArmedDel(""); setDraft(blankHook()); }}>
          ＋ new hook
        </button>
      )}

      {draft && draft.isNew && renderForm()}
    </div>
  );
}
