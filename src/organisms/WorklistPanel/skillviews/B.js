import React from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./b.scss";

// DIALS — the per-skill editor as an instrument band: one round gauge per cadence number, a power
// ring for the nudge switch, and one airy strip underneath for what the open run carries. No rows,
// no cards, no sentences — a cockpit. The contract is Original.js's, and every line of its BEHAVIOR
// block is kept: per skill for EVERY agent; blank means "uses the default", shown faint ON the face
// (the ghost arc and the tick ARE the fallback the skill actually runs on); a set value reads as an
// override (live arc, strong number, a "back to…" word); numbers commit on blur/Enter, never per
// keystroke; hooks are pressed off the library, never typed; milestones and shipped kits read-only;
// absences and refusals said in words.
export const NAME = "dials";

const A0 = -135; // the face opens at 7 o'clock…
const SWEEP = 270; // …and runs 270° round to 5 o'clock

const polar = (r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [50 + r * Math.cos(rad), 50 + r * Math.sin(rad)];
};
const arc = (r, a0, a1) => {
  const [x0, y0] = polar(r, a0);
  const [x1, y1] = polar(r, a1);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
// sqrt spread, so the everyday minute-counts (5–30 on a face that runs to 1440) hold visible angle
const angleOf = (v, min, max) => {
  const n = Number(v);
  if (v == null || v === "" || !Number.isFinite(n)) return null;
  const c = Math.min(max, Math.max(min, n));
  return A0 + SWEEP * Math.sqrt((c - min) / (max - min || 1));
};

const Dial = ({ k, r, defaults, savingCell, onSet }) => {
  const raw = r.parsed.values[k.key];
  const def = defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null;
  const over = raw != null;
  const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
  const shownAngle = angleOf(over ? raw : def, k.min, k.max);
  const defAngle = angleOf(def, k.min, k.max);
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
    <div className={`wlsv-b__dial${over ? " wlsv-b__dial--set" : ""}`}>
      <div
        className="wlsv-b__face"
        title={over ? `overrides the default (${def == null ? "unset" : `${def} ${k.unit}`})` : k.help}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path className="wlsv-b__track" d={arc(42, A0, A0 + SWEEP)} />
          {shownAngle != null && shownAngle > A0 && (
            <path
              className={`wlsv-b__needle${over ? "" : " wlsv-b__needle--ghost"}`}
              d={arc(42, A0, shownAngle)}
            />
          )}
          {defAngle != null &&
            (() => {
              // the default's tick stays on the face even when overridden — the fallback is never hidden
              const [x0, y0] = polar(35, defAngle);
              const [x1, y1] = polar(47, defAngle);
              return (
                <line
                  className="wlsv-b__ticked"
                  x1={x0.toFixed(2)}
                  y1={y0.toFixed(2)}
                  x2={x1.toFixed(2)}
                  y2={y1.toFixed(2)}
                />
              );
            })()}
        </svg>
        <div className="wlsv-b__readout">
          <input
            key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
            type="number"
            onWheel={(e) => e.currentTarget.blur()}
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
      </div>
      <div className="wlsv-b__dialname">{k.label}</div>
      {over ? (
        <button
          type="button"
          className="wlsv-b__back"
          disabled={disabled}
          title={k.help}
          onClick={() => onSet(k.key, "")}
        >
          back to {def == null ? "unset" : `${def} ${k.unit}`}
        </button>
      ) : (
        <div className="wlsv-b__onbase" title={k.help}>
          uses the default
        </div>
      )}
    </div>
  );
};

const SkillEditorDials = ({ row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const chased = r.parsed.values.nudgeOff !== "true";
  const milestones = milestonesOf(r.text);
  const armed = hooksOf(r.text);
  const loop = loopContextOf(r.text);
  return (
    <div className={`wlsv-b wlsv-b--dials${r.writable ? "" : " wlsv-b--ro"}`}>
      <div className="wlsv-b__head">
        Nudge settings for <strong>{r.name}</strong>
        {/* PER SKILL, NOT PER AGENT — the write lands in the skill document's own front matter,
            one file shared by every agent that carries it. */}
        <span className="wlsv-b__headnote"> — the {r.kind}&apos;s own settings, for every agent that runs it</span>
        {!r.writable ? (
          <span className="wlsv-b__headnote"> · shipped kit, read-only here (edit at its source)</span>
        ) : null}
        {err ? <span className="wlsv-b__err"> ✕ {err}</span> : null}
      </div>

      {/* THE BAND — the three cadence gauges and the power ring, one glance for the whole chase */}
      <div className="wlsv-b__band">
        {PER_SKILL_NUDGE.map((k) => (
          <Dial key={k.key} k={k} r={r} defaults={defaults} savingCell={savingCell} onSet={onSet} />
        ))}
        <div className={`wlsv-b__dial wlsv-b__dial--power${chased ? " wlsv-b__dial--set" : ""}`}>
          {/* NUDGE OFF — "this skill's runs are never nudged": a declared choice stamped at each
              run's birth; the run still shows and still closes the ordinary ways. */}
          <button
            type="button"
            className={`wlsv-b__power${chased ? " wlsv-b__power--on" : ""}`}
            disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
            title={
              chased
                ? "chased — press to declare this one never nudged"
                : `never nudged — a declared choice, stamped when each run opens; the run still shows and still closes the ordinary ways. Press to chase again`
            }
            onClick={() => onSet("nudgeOff", chased ? true : null)}
          >
            {chased ? "on" : "off"}
          </button>
          <div className="wlsv-b__dialname">nudges</div>
          <div className="wlsv-b__onbase">{chased ? "chased" : "never nudged"}</div>
        </div>
      </div>

      {/* THE DECK — what the open run carries: armed when it opens, retired the moment it closes */}
      <div className="wlsv-b__deckhead">
        while the run is open
        <span>armed when the run opens, retired the moment it closes</span>
      </div>
      <div className="wlsv-b__strip">
        {/* MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front matter and
            validated at the worklist door; run-armed hooks aim at them. */}
        <div className="wlsv-b__zone">
          <span className="wlsv-b__zonename">milestones</span>
          {milestones.length ? (
            milestones.map((m) => (
              <span
                key={m}
                className="wlsv-b__flag"
                title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}". Read-only here; run-armed hooks can aim at it`}
              >
                {m}
              </span>
            ))
          ) : (
            <span className="wlsv-b__said">declares none — fixed posts live in the {r.kind}&apos;s own document</span>
          )}
        </div>
        {/* RUN-ARMED HOOKS — pressed off the library, never typed; a name armed but missing from
            the library still shows, marked, so it can be un-pressed. Nobody's carry list changes. */}
        <div className="wlsv-b__zone">
          <span className="wlsv-b__zonename">arms hooks</span>
          {hookLib === null ? (
            <span className="wlsv-b__said">reading the hook library…</span>
          ) : (
            (() => {
              const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
              if (!names.length) return <span className="wlsv-b__said">no hooks in the library yet</span>;
              return names.map((n) => {
                const h = (hookLib || []).find((x) => x.name === n);
                const on = armed.includes(n);
                return (
                  <button
                    type="button"
                    key={n}
                    className={`wlsv-b__switch${on ? " wlsv-b__switch--on" : ""}${h ? "" : " wlsv-b__switch--missing"}`}
                    disabled={!r.writable || savingCell === `${r.rowKey}:hooks`}
                    title={
                      h
                        ? `on ${h.on}${h.note ? ` — ${h.note}` : ""} · armed while this ${r.kind}'s run is open, dead the moment it closes`
                        : "not in the hook library — press to unarm"
                    }
                    onClick={() => {
                      const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                      onSet("hooks", next.length ? next.join(", ") : null);
                    }}
                  >
                    <i aria-hidden="true" />
                    {n}
                  </button>
                );
              });
            })()
          )}
        </div>
      </div>

      {/* LOOP CONTEXT — the document's own section is the single copy the harness reads.
          Commits on blur: one write, not one per keystroke. */}
      <label className="wlsv-b__loop">
        <span className="wlsv-b__zonename">loop context</span>
        <textarea
          key={`${r.rowKey}:loop:${loop || ""}`}
          className={loop ? "wlsv-b__looptext wlsv-b__looptext--set" : "wlsv-b__looptext"}
          disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
          defaultValue={loop || ""}
          placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
          rows={3}
          onBlur={(e) => onLoop(e.target.value)}
        />
        <span className="wlsv-b__said">
          stands in the loop like system context while this {r.kind}&apos;s run is open; retired the moment it
          closes. Saved into the document&apos;s own &ldquo;Loop context&rdquo; section
        </span>
      </label>
    </div>
  );
};

export default SkillEditorDials;
