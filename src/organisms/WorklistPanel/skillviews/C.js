import React, { useState } from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./c.scss";

// FOCUS — the per-skill editor as a master–detail: a slim index of every concern down the left,
// each with its live reading, and ONE generous stage on the right where the picked concern is
// edited with room to breathe — the control large, the default said in words, the why in full
// sentences. One thing at a time instead of seven competing rows: the index is the overview, the
// stage is the work. Structure, not a re-skin: no row pile, no cards, no page-of-sentences.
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

const SkillEditorFocus = ({ row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const [pick, setPick] = useState(PER_SKILL_NUDGE[0].key);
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

  const indexItem = ({ id, label }) => {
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

  const milestonesStage = () => (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">milestones</div>
      {milestones.length ? (
        <div className="wlsv-c-focus__pills">
          {milestones.map((m) => (
            <span
              key={m}
              className="wlsv-c-focus__pill wlsv-c-focus__pill--ro"
              title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}"`}
            >
              {m}
            </span>
          ))}
        </div>
      ) : (
        <p className="wlsv-c-focus__none">
          none declared — this {r.kind}&apos;s document carries no milestones line
        </p>
      )}
      <p className="wlsv-c-focus__why">
        the {r.kind}&apos;s own fixed posts, declared in its document and validated at the worklist door —
        read-only here; run-armed hooks can aim at them
      </p>
    </div>
  );

  const hooksStage = () => (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">
        arms hooks
        {saving("hooks") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
      </div>
      {hookLib === null ? (
        <p className="wlsv-c-focus__none">reading the hook library…</p>
      ) : (
        (() => {
          const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
          if (!names.length) return <p className="wlsv-c-focus__none">no hooks in the library yet</p>;
          return (
            <div className="wlsv-c-focus__pills">
              {names.map((n) => {
                const h = (hookLib || []).find((x) => x.name === n);
                const on = armed.includes(n);
                return (
                  <button
                    type="button"
                    key={n}
                    className={`wlsv-c-focus__pill${on ? " wlsv-c-focus__pill--on" : ""}${h ? "" : " wlsv-c-focus__pill--missing"}`}
                    disabled={!r.writable || saving("hooks")}
                    title={h ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "not in the hook library — press to unarm"}
                    onClick={() => {
                      const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                      onSet("hooks", next.length ? next.join(", ") : null);
                    }}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          );
        })()
      )}
      <p className="wlsv-c-focus__why">
        armed while this {r.kind}&apos;s run is open, dead the moment it closes — press a hook on or off;
        nobody&apos;s carry list changes
      </p>
    </div>
  );

  const loopStage = () => (
    <div className="wlsv-c-focus__stage wlsv-c-focus__stage--loop">
      <div className="wlsv-c-focus__stagehead">
        loop context
        {saving("loop") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
      </div>
      <textarea
        key={`${r.rowKey}:loop:${loop || ""}`}
        className={`wlsv-c-focus__looptext${loop ? " wlsv-c-focus__looptext--set" : ""}`}
        disabled={!r.writable || saving("loop")}
        defaultValue={loop || ""}
        placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
        rows={5}
        onBlur={(e) => onLoop(e.target.value)}
      />
      <p className="wlsv-c-focus__why">
        stands in the loop like system context while this {r.kind}&apos;s run is open; retired the moment
        it closes. Saved into the document&apos;s own “Loop context” section
      </p>
    </div>
  );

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
          <div className="wlsv-c-focus__grouphead">the chase</div>
          {PER_SKILL_NUDGE.map((k) => indexItem({ id: k.key, label: k.label }))}
          {indexItem({ id: "nudgeOff", label: "nudges" })}
          <div className="wlsv-c-focus__grouphead">while the run is open</div>
          {OPEN_ITEMS.map(indexItem)}
        </nav>
        {stage}
      </div>
    </div>
  );
};

export default SkillEditorFocus;
