import React, { useState } from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./c.scss";

// FOCUS — the per-skill editor as a master–detail: ONE index down the left, ONE generous stage on
// the right where the picked thing is edited with room to breathe.
//
// THE INDEX IS ONE LIST, NOT TWO (his correction, 2026-12-13 — the skill selector was never part
// of the redesign, and in focus the pills were a second index stacked on top of the first). So the
// pills ARE the index now: the rail lists every definition, each with the count of settings it
// carries of its own, and the picked definition OPENS IN PLACE to show its seven concerns
// indented beneath it, each with its live reading. One rail, two depths — definition, then
// concern, then the stage. It scrolls as one list, so 15 or 50 definitions behave the same, and a
// filter appears once the list is long enough to need one.
//
// The contract (see Original.js) holds whole: per skill for EVERY agent; blank shows the default
// faint and means "uses it"; a set value reads as an override; numbers commit on blur/Enter;
// hooks are pressed off the library, never typed; milestones and shipped kits are read-only;
// absences and refusals are said in words.
export const NAME = "focus";

const OPEN_ITEMS = [
  { id: "milestones", label: "milestones" },
  { id: "hooks", label: "arms hooks" },
  { id: "loop", label: "loop context" },
];

// How many of its OWN nudge settings a definition carries — the mark that lets you see, without
// opening each one, which definitions override the chaser and which just run on the defaults.
const ownNudge = (x) => PER_SKILL_NUDGE.filter((k) => x.parsed.values[k.key] != null);

const SkillEditorFocus = ({
  rows = [],
  selected,
  onPick,
  row: r,
  defaults,
  hookLib,
  savingCell = "",
  err = "",
  onSet,
  onLoop,
}) => {
  const [pick, setPick] = useState(PER_SKILL_NUDGE[0].key);
  const [q, setQ] = useState("");
  const dflt = (k) => (defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null);
  const saving = (key) => savingCell === `${r.rowKey}:${key}`;
  const milestones = milestonesOf(r.text);
  const armed = hooksOf(r.text);
  const loop = loopContextOf(r.text);
  const chased = r.parsed.values.nudgeOff !== "true";

  // ── the index reading for each concern: what it stands at RIGHT NOW, override vs default ──
  const summaryOf = (id) => {
    const k = PER_SKILL_NUDGE.find((x) => x.key === id);
    if (k) {
      const raw = r.parsed.values[k.key];
      if (raw != null) return { text: `${raw} ${k.unit}`, tone: "set" };
      const def = dflt(k);
      return def == null ? { text: "—", tone: "none" } : { text: `${def} ${k.unit}`, tone: "default" };
    }
    if (id === "nudgeOff") return chased ? { text: "chased", tone: "default" } : { text: "never", tone: "set" };
    if (id === "milestones") {
      return milestones.length
        ? { text: `${milestones.length} post${milestones.length === 1 ? "" : "s"}`, tone: "ro" }
        : { text: "none", tone: "none" };
    }
    if (id === "hooks") {
      return armed.length ? { text: `${armed.length} armed`, tone: "set" } : { text: "none", tone: "none" };
    }
    return loop ? { text: "set", tone: "set" } : { text: "none", tone: "none" };
  };

  const concernItem = ({ id, label }) => {
    const s = summaryOf(id);
    return (
      <button
        type="button"
        key={id}
        className={`wlsv-c-focus__item${pick === id ? " wlsv-c-focus__item--on" : ""}`}
        onClick={() => setPick(id)}
      >
        <span className="wlsv-c-focus__itemlabel">{label}</span>
        <span className={`wlsv-c-focus__itemval wlsv-c-focus__itemval--${s.tone}`}>{s.text}</span>
      </button>
    );
  };

  // ── THE RAIL: every definition, the picked one opened in place ──
  // The filter only appears when the list is long enough to want one; the definition being edited
  // is ALWAYS in the list, filter or no filter, so the picked one can never be scrolled out of
  // existence by a stale query.
  const sel = selected || (rows[0] && rows[0].rowKey);
  const needle = q.trim().toLowerCase();
  const hits = needle ? rows.filter((x) => x.name.toLowerCase().indexOf(needle) >= 0) : rows;
  const shown = needle ? rows.filter((x) => x.rowKey === sel || x.name.toLowerCase().indexOf(needle) >= 0) : rows;
  const groups = [
    { key: "skills", head: "skills", list: shown.filter((x) => x.kind !== "job") },
    { key: "jobs", head: "jobs", list: shown.filter((x) => x.kind === "job") },
  ].filter((g) => g.list.length > 0);

  const defRow = (x) => {
    const own = ownNudge(x);
    const on = x.rowKey === sel;
    return (
      <div className={`wlsv-c-focus__def${on ? " wlsv-c-focus__def--on" : ""}`} key={x.rowKey}>
        <button
          type="button"
          className={`wlsv-c-focus__defbtn${on ? " wlsv-c-focus__defbtn--on" : ""}`}
          onClick={() => typeof onPick === "function" && onPick(x.rowKey)}
          title={
            x.kind === "job"
              ? `a machine job${x.where ? ` (${x.where})` : ""}`
              : `a skill${x.where ? ` — ${x.where}` : ""}`
          }
        >
          <span className="wlsv-c-focus__defname">{x.name}</span>
          {x.kind === "job" ? <span className="wlsv-c-focus__kind">job</span> : null}
          {!x.writable ? (
            <span className="wlsv-c-focus__kind wlsv-c-focus__kind--ro" title="shipped kit — read-only here">
              read-only
            </span>
          ) : null}
          {own.length ? (
            <span
              className="wlsv-c-focus__count"
              title={`carries ${own.length} nudge setting${own.length === 1 ? "" : "s"} of its own: ${own
                .map((k) => `${k.label} ${x.parsed.values[k.key]} ${k.unit}`)
                .join(", ")}`}
            >
              {own.length}
            </span>
          ) : null}
        </button>
        {on ? (
          <div className="wlsv-c-focus__concerns">
            <div className="wlsv-c-focus__grouphead">the chase</div>
            {PER_SKILL_NUDGE.map((k) => concernItem({ id: k.key, label: k.label }))}
            {concernItem({ id: "nudgeOff", label: "nudges" })}
            <div className="wlsv-c-focus__grouphead">while the run is open</div>
            {OPEN_ITEMS.map(concernItem)}
          </div>
        ) : null}
      </div>
    );
  };

  // ── the stage, one concern at a time ──
  const numStage = (k) => {
    const raw = r.parsed.values[k.key];
    const def = dflt(k);
    const disabled = !r.writable || saving(k.key);
    const commit = (e) => {
      const v = String(e.target.value).trim();
      if (v === "") return onSet(k.key, "");
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) return undefined;
      if (k.max != null) n = Math.min(k.max, n);
      if (k.min != null) n = Math.max(k.min, n);
      return onSet(k.key, n);
    };
    return (
      <div className="wlsv-c-focus__stage">
        <div className="wlsv-c-focus__stagehead">
          {k.label}
          {saving(k.key) ? <span className="wlsv-c-focus__saving">saving…</span> : null}
        </div>
        <div className="wlsv-c-focus__bignum">
          <input
            key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
            type="number"
            onWheel={(e) => e.currentTarget.blur()}
            className={`wlsv-c-focus__num${raw != null ? " wlsv-c-focus__num--override" : ""}`}
            min={k.min}
            max={k.max}
            disabled={disabled}
            defaultValue={raw == null ? "" : raw}
            placeholder={def == null ? "—" : String(def)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
          />
          <em>{k.unit}</em>
          <span className="wlsv-c-focus__range">
            {k.min}–{k.max} · commits when you leave the field or press Enter
          </span>
        </div>
        <p className={`wlsv-c-focus__standing${raw != null ? " wlsv-c-focus__standing--override" : ""}`}>
          {raw != null ? (
            <>
              overrides the chaser default{def == null ? "" : ` (${def} ${k.unit})`} — clear the field to
              fall back
            </>
          ) : def != null ? (
            <>
              unset — this {r.kind}&apos;s runs use the chaser default, shown faint in the field
            </>
          ) : (
            <>unset, and the chaser declares no default for this</>
          )}
        </p>
        <p className="wlsv-c-focus__why">{k.help}</p>
      </div>
    );
  };

  const nudgeOffStage = () => {
    const disabled = !r.writable || saving("nudgeOff");
    return (
      <div className="wlsv-c-focus__stage">
        <div className="wlsv-c-focus__stagehead">
          nudges
          {saving("nudgeOff") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
        </div>
        <div className="wlsv-c-focus__choices">
          <button
            type="button"
            className={`wlsv-c-focus__choice${chased ? " wlsv-c-focus__choice--on" : ""}`}
            disabled={disabled}
            onClick={() => onSet("nudgeOff", null)}
          >
            <strong>chased</strong>
            <span>runs are nudged on the cadence set here — the ordinary case, and the default</span>
          </button>
          <button
            type="button"
            className={`wlsv-c-focus__choice${!chased ? " wlsv-c-focus__choice--on" : ""}`}
            disabled={disabled}
            onClick={() => onSet("nudgeOff", true)}
          >
            <strong>never</strong>
            <span>
              this {r.kind}&apos;s runs are not nudged at all — a declared choice, stamped when each run
              opens; the run still shows and still closes the ordinary ways
            </span>
          </button>
        </div>
      </div>
    );
  };

  // ── MILESTONES, READ-ONLY — the weak half, given the stage it was owed: the posts in the order
  //    the document declares them, each with the literal item id a run must carry, and the refusal
  //    at the door said out loud rather than left to a tooltip. ──
  const milestonesStage = () => (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">
        milestones
        <span className="wlsv-c-focus__robadge">read-only — the {r.kind}&apos;s own design</span>
      </div>
      {milestones.length ? (
        <>
          <p className="wlsv-c-focus__lead">
            {milestones.length} fixed post{milestones.length === 1 ? "" : "s"}, in the order the document
            declares them. A run of this {r.kind} whose list is missing one is{" "}
            <strong>refused at the worklist door</strong> — they are not advice, they are the shape the run
            must have.
          </p>
          <ol className="wlsv-c-focus__posts">
            {milestones.map((m, i) => (
              <li className="wlsv-c-focus__post" key={m}>
                <span className="wlsv-c-focus__postn">{i + 1}</span>
                <code className="wlsv-c-focus__postid">{m}</code>
                <span className="wlsv-c-focus__postwhy">
                  the run must carry an item with <code>id=&quot;{m}&quot;</code>
                </span>
              </li>
            ))}
          </ol>
          <p className="wlsv-c-focus__why">
            Declared in the document&apos;s own <code>milestones:</code> line and validated at the door, so
            they cannot be edited here — a post is the {r.kind}&apos;s design, not a knob. They are also the
            aim: a run-armed hook below can fire at one with <code>when: {"{ step: \"<id>\" }"}</code>
            {armed.length
              ? ` — this run arms ${armed.length} hook${armed.length === 1 ? "" : "s"} that can aim here.`
              : " — this run arms no hooks yet, so nothing is aimed at them."}
          </p>
        </>
      ) : (
        <>
          <p className="wlsv-c-focus__none">
            None declared — this {r.kind}&apos;s document carries no <code>milestones:</code> line, so its
            runs may carry any list and the door refuses nothing.
          </p>
          <p className="wlsv-c-focus__why">
            A milestone is a post the {r.kind} insists every run of it passes: declared in the document&apos;s
            own front matter, validated when the run opens, and read-only here because it is the
            {" "}
            {r.kind}&apos;s design rather than a setting. Nothing is missing from this surface — there is
            simply nothing to show.
          </p>
        </>
      )}
    </div>
  );

  // ── RUN-ARMED HOOKS — the second weak stage: each hook says what it fires ON and what it is for,
  //    so pressing one is a decision rather than a guess at a name. ──
  const hooksStage = () => {
    const lib = hookLib || [];
    const names = [...new Set([...lib.map((h) => h.name), ...armed])];
    const ordered = [...names].sort((a, b) => {
      const d = (armed.includes(b) ? 1 : 0) - (armed.includes(a) ? 1 : 0);
      return d !== 0 ? d : a.localeCompare(b);
    });
    return (
      <div className="wlsv-c-focus__stage">
        <div className="wlsv-c-focus__stagehead">
          arms hooks
          {saving("hooks") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
        </div>
        {hookLib === null ? (
          <p className="wlsv-c-focus__none">
            Reading the hook library… the names a run can arm come from the library door, and until it
            answers there is nothing honest to list.
          </p>
        ) : !names.length ? (
          <p className="wlsv-c-focus__none">
            No hooks in the library yet — a hook is written once and armed from here, so until one exists
            there is nothing to press. Nothing is hidden and nothing is typed in.
          </p>
        ) : (
          <>
            <p className="wlsv-c-focus__lead">
              <strong>
                {armed.length} of {names.length} armed
              </strong>{" "}
              — pressed on, these arm the moment a run of this {r.kind} opens and are dead the moment it
              closes. Nobody&apos;s carry list changes: it is the run that carries them, not the agent.
            </p>
            <div className="wlsv-c-focus__hooklist">
              {ordered.map((n) => {
                const h = lib.find((x) => x.name === n);
                const on = armed.includes(n);
                return (
                  <button
                    type="button"
                    key={n}
                    className={`wlsv-c-focus__hook${on ? " wlsv-c-focus__hook--on" : ""}${h ? "" : " wlsv-c-focus__hook--missing"}`}
                    disabled={!r.writable || saving("hooks")}
                    onClick={() => {
                      const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                      onSet("hooks", next.length ? next.join(", ") : null);
                    }}
                  >
                    <span className="wlsv-c-focus__hookstate">{on ? "armed" : "off"}</span>
                    <span className="wlsv-c-focus__hookname">{n}</span>
                    <span className="wlsv-c-focus__hookon">
                      {h ? `fires on ${h.on}` : "not in the hook library — press to unarm"}
                    </span>
                    <span className="wlsv-c-focus__hooknote">
                      {h
                        ? h.note || "no note in the library"
                        : "armed by name here, but the library has no such hook — so it would fire nothing"}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        <p className="wlsv-c-focus__why">
          Pressed off the library, never typed — a name this surface cannot resolve is a hook that fires
          nothing, so the only names here are real ones, plus any already armed and now missing (marked, so
          you can press them off).
        </p>
      </div>
    );
  };

  // ── LOOP CONTEXT — the third weak stage: what it does to the agent's loop, where it is stored, and
  //    what is standing there right now, counted. ──
  const loopStage = () => {
    const lines = loop ? loop.split("\n").length : 0;
    return (
      <div className="wlsv-c-focus__stage wlsv-c-focus__stage--loop">
        <div className="wlsv-c-focus__stagehead">
          loop context
          {saving("loop") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
          <span className={`wlsv-c-focus__loopmeta${loop ? " wlsv-c-focus__loopmeta--set" : ""}`}>
            {loop
              ? `declared · ${lines} line${lines === 1 ? "" : "s"}, ${loop.length} characters`
              : "none — the document has no “Loop context” section"}
          </span>
        </div>
        <p className="wlsv-c-focus__lead">
          Standing text that rides this {r.kind}&apos;s run in the agent&apos;s loop{" "}
          <strong>every single turn</strong> the run is open — the same place system context stands — and
          is retired the moment the run closes. It is the one thing here that talks to the agent rather
          than to the chaser.
        </p>
        <textarea
          key={`${r.rowKey}:loop:${loop || ""}`}
          className={`wlsv-c-focus__looptext${loop ? " wlsv-c-focus__looptext--set" : ""}`}
          disabled={!r.writable || saving("loop")}
          defaultValue={loop || ""}
          placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
          rows={6}
          onBlur={(e) => onLoop(e.target.value)}
        />
        <p className="wlsv-c-focus__why">
          Saved into the document&apos;s own <code>## Loop context</code> section when you click away — one
          write, not one per keystroke. The section EXISTING is the declaration, so emptying this box
          removes the heading too rather than leaving a blank section that would read as “declared, says
          nothing”. Every turn costs tokens: keep it to the standing instruction, not the briefing.
        </p>
      </div>
    );
  };

  const nudgeKey = PER_SKILL_NUDGE.find((k) => k.key === pick);
  const stage = nudgeKey
    ? numStage(nudgeKey)
    : pick === "nudgeOff"
      ? nudgeOffStage()
      : pick === "milestones"
        ? milestonesStage()
        : pick === "hooks"
          ? hooksStage()
          : loopStage();

  return (
    <div className={`wlsv-c wlsv-c-focus${r.writable ? "" : " wlsv-c-focus--ro"}`}>
      <header className="wlsv-c-focus__head">
        <span className="wlsv-c-focus__title">
          Nudge settings for <strong>{r.name}</strong>
        </span>
        {/* PER SKILL, NOT PER AGENT — the write lands in the skill document's own front matter,
            one file shared by every agent that carries it. */}
        <span className="wlsv-c-focus__sub">
          the {r.kind}&apos;s own settings, for every agent that runs it
        </span>
        {!r.writable ? (
          <span className="wlsv-c-focus__sub">shipped kit, read-only here (edit at its source)</span>
        ) : null}
        {err ? <span className="wlsv-c-focus__err">✕ {err}</span> : null}
      </header>
      <div className="wlsv-c-focus__body">
        <nav className="wlsv-c-focus__index">
          {rows.length > 6 ? (
            <div className="wlsv-c-focus__filter">
              <input
                className="wlsv-c-focus__filterinput"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`filter ${rows.length} definitions`}
              />
            </div>
          ) : null}
          <div className="wlsv-c-focus__scroll">
            {needle && hits.length === 0 ? (
              <p className="wlsv-c-focus__nomatch">
                Nothing matches “{q.trim()}” — the one you are editing is still listed below.
              </p>
            ) : null}
            {groups.map((g) => (
              <div className="wlsv-c-focus__group" key={g.key}>
                <div className="wlsv-c-focus__grouphead wlsv-c-focus__grouphead--kind">
                  {g.head}
                  <span className="wlsv-c-focus__groupn">{g.list.length}</span>
                </div>
                {g.list.map(defRow)}
              </div>
            ))}
          </div>
        </nav>
        {stage}
      </div>
    </div>
  );
};

export default SkillEditorFocus;
