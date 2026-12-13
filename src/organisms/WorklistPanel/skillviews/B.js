import React from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./b.scss";

// DIALS — the per-skill editor as ONE instrument, top to bottom: a KEY RACK that selects the
// definition, the nameplate that says whose face you are reading, the gauge band for the chase, and
// a lower CONSOLE of bays for what the open run carries. The selector is not chrome bolted above the
// design — it is the instrument's own bank of keys (his correction, 2026-12-13: "why do you keep
// leaving out improving the agent selection pills as a part of this thing?"), and the bays exist so
// hooks, milestones and loop context stop being a pile trailing the gauges.
//
// The contract is Original.js's, and every line of its BEHAVIOR block is kept: the rack LIGHTS the
// definitions that carry settings of their own; a job is a squared machine key in its own bank, a
// skill a round one; the picked key is pressed and its name is repeated on the nameplate; the rack
// wraps and then scrolls, so 15+ entries never clip; per skill for EVERY agent; blank means "uses
// the default", shown faint ON the face (the ghost arc and the tick ARE the fallback the skill
// actually runs on); a set value reads as an override (live arc, strong number, a "back to…" word);
// numbers commit on blur/Enter, never per keystroke; hooks are PRESSED off the library, never typed;
// milestones and shipped kits are read-only; absences and refusals are said in words.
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

// Does this definition carry nudge settings of ITS OWN — the one thing the rack must say at a
// glance, so you can see which documents override without opening each one.
const carriesOwn = (x) => PER_SKILL_NUDGE.some((k) => x.parsed.values[k.key] != null);

// ── THE KEY RACK — the selector, in the instrument's own language ──
// Two banks, because the kinds are not interchangeable: round rubber keys for skills, squared
// machine keys for jobs, each bank engraved with its name. A lamp on the key is lit when that
// definition sets a gauge of its own, hollow when it declares itself never nudged, dark when it just
// rides the defaults. The rack WRAPS and then scrolls inside its bezel — it can never clip.
const Rack = ({ rows, selected, onPick }) => {
  const picked = selected || (rows[0] && rows[0].rowKey);
  const lit = rows.filter(carriesOwn).length;
  const banks = [
    { kind: "skill", caption: "skills", items: rows.filter((x) => x.kind === "skill") },
    { kind: "job", caption: "jobs", items: rows.filter((x) => x.kind === "job") },
  ].filter((b) => b.items.length);
  return (
    <div className="wlsv-b__rack">
      <div className="wlsv-b__rackhead">
        <span className="wlsv-b__engrave">select</span>
        <span className="wlsv-b__count">
          {rows.length} definition{rows.length === 1 ? "" : "s"} ·{" "}
          {lit ? `${lit} lit — ${lit === 1 ? "it carries" : "they carry"} gauge settings of ${lit === 1 ? "its" : "their"} own` : "none carries gauge settings of its own yet"}
        </span>
      </div>
      {banks.map((b) => (
        <div className={`wlsv-b__bank wlsv-b__bank--${b.kind}`} key={b.kind}>
          <span className="wlsv-b__banklabel">{b.caption}</span>
          <div className="wlsv-b__keys">
            {b.items.map((x) => {
              const on = picked === x.rowKey;
              const own = carriesOwn(x);
              const off = x.parsed.values.nudgeOff === "true";
              return (
                <button
                  type="button"
                  key={x.rowKey}
                  aria-pressed={on}
                  className={`wlsv-b__key${on ? " wlsv-b__key--on" : ""}${own ? " wlsv-b__key--own" : ""}${off ? " wlsv-b__key--off" : ""}`}
                  onClick={() => onPick && onPick(x.rowKey)}
                  title={`${x.kind === "job" ? "a machine job" : `a skill${x.where ? ` from ${x.where}` : ""}`}${
                    own ? " — carries gauge settings of its own" : " — rides the defaults on every gauge"
                  }${off ? " · declared never nudged" : ""}${x.writable ? "" : " · shipped kit, read-only here"}`}
                >
                  <i className="wlsv-b__lamp" aria-hidden="true" />
                  <span className="wlsv-b__keyname">{x.name}</span>
                  {x.kind === "job" ? <em className="wlsv-b__keytag">job</em> : null}
                  {x.writable ? null : <em className="wlsv-b__keytag">kit</em>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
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

const SkillEditorDials = ({ rows = [], selected, onPick, row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const chased = r.parsed.values.nudgeOff !== "true";
  const milestones = milestonesOf(r.text);
  const armed = hooksOf(r.text);
  const loop = loopContextOf(r.text);
  const libNames = hookLib === null ? [] : [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
  // a name armed but absent from the library — said in words in the bay, never hidden
  const strays = hookLib === null ? [] : armed.filter((n) => !(hookLib || []).some((h) => h.name === n));
  return (
    <div className={`wlsv-b wlsv-b--dials${r.writable ? "" : " wlsv-b--ro"}`}>
      {/* THE SELECTOR IS THE INSTRUMENT'S OWN RACK — part of this design, not chrome above it */}
      <Rack rows={rows} selected={selected} onPick={onPick} />

      {/* THE NAMEPLATE — whose faces the band below is reading. It repeats the picked key's name,
          which is how the rack and the band read as one panel. */}
      <div className="wlsv-b__plate">
        <span className="wlsv-b__engrave">reading</span>
        <strong>{r.name}</strong>
        {/* PER SKILL, NOT PER AGENT — the write lands in the skill document's own front matter,
            one file shared by every agent that carries it. */}
        <span className="wlsv-b__platenote">the {r.kind}&apos;s own settings, for every agent that runs it</span>
        {!r.writable ? (
          <span className="wlsv-b__platenote">shipped kit, read-only here (edit at its source)</span>
        ) : null}
        {err ? <span className="wlsv-b__err">✕ {err}</span> : null}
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

      {/* ── THE LOWER CONSOLE — what the open run carries, in bays of the same instrument: a switch
          bank for the hooks, an etched plate for the milestones, a tape for the loop context ── */}
      <div className="wlsv-b__rule">
        while the run is open
        <span>armed when the run opens, retired the moment it closes</span>
      </div>
      <div className="wlsv-b__console">
        {/* RUN-ARMED HOOKS — pressed off the library, never typed; a name armed but missing from
            the library still shows, marked, so it can be un-pressed. Nobody's carry list changes. */}
        <section className="wlsv-b__bay wlsv-b__bay--hooks">
          <div className="wlsv-b__bayhead">
            <span className="wlsv-b__engrave">arms hooks</span>
            <span className="wlsv-b__gauge">
              {hookLib === null ? "reading the library…" : `${armed.length} of ${libNames.length} armed`}
            </span>
          </div>
          <div className="wlsv-b__switches">
            {hookLib === null ? (
              <span className="wlsv-b__said">reading the hook library…</span>
            ) : !libNames.length ? (
              <span className="wlsv-b__said">no hooks in the library yet — nothing to arm</span>
            ) : (
              libNames.map((n) => {
                const h = (hookLib || []).find((x) => x.name === n);
                const on = armed.includes(n);
                return (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={on}
                    className={`wlsv-b__switch${on ? " wlsv-b__switch--on" : ""}${h ? "" : " wlsv-b__switch--missing"}`}
                    disabled={!r.writable || savingCell === `${r.rowKey}:hooks`}
                    title={
                      h
                        ? `${h.note ? `${h.note} · ` : ""}armed while this ${r.kind}'s run is open, dead the moment it closes — nobody's carry list changes`
                        : "not in the hook library — press to unarm"
                    }
                    onClick={() => {
                      const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                      onSet("hooks", next.length ? next.join(", ") : null);
                    }}
                  >
                    <i className="wlsv-b__lamp" aria-hidden="true" />
                    <span className="wlsv-b__switchname">{n}</span>
                    <em className="wlsv-b__switchon">{h ? h.on : "not in the library"}</em>
                  </button>
                );
              })
            )}
          </div>
          <div className="wlsv-b__baysaid">
            {strays.length
              ? `${strays.length} armed name${strays.length === 1 ? " is" : "s are"} not in the library — press to unarm`
              : "pressed on or off here; nobody’s carry list changes"}
          </div>
        </section>

        {/* MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front matter and
            validated at the worklist door; run-armed hooks aim at them. */}
        <section className="wlsv-b__bay wlsv-b__bay--posts">
          <div className="wlsv-b__bayhead">
            <span className="wlsv-b__engrave">milestones</span>
            <span className="wlsv-b__gauge">{milestones.length ? `${milestones.length} declared` : "none declared"}</span>
          </div>
          <div className="wlsv-b__flags">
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
              <span className="wlsv-b__said">this {r.kind} declares no fixed posts</span>
            )}
          </div>
          <div className="wlsv-b__baysaid">
            etched by the {r.kind}&apos;s own document — read-only here; armed hooks can aim at them
          </div>
        </section>

        {/* LOOP CONTEXT — the document's own section is the single copy the harness reads.
            Commits on blur: one write, not one per keystroke. */}
        <section className="wlsv-b__bay wlsv-b__bay--loop">
          <div className="wlsv-b__bayhead">
            <span className="wlsv-b__engrave">loop context</span>
            <span className={`wlsv-b__gauge${loop ? " wlsv-b__gauge--live" : ""}`}>
              <i className="wlsv-b__lamp" aria-hidden="true" />
              {loop ? "riding every turn of this run" : "none — nothing rides the loop"}
            </span>
          </div>
          <textarea
            key={`${r.rowKey}:loop:${loop || ""}`}
            className={loop ? "wlsv-b__looptext wlsv-b__looptext--set" : "wlsv-b__looptext"}
            disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
            defaultValue={loop || ""}
            placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
            rows={3}
            onBlur={(e) => onLoop(e.target.value)}
          />
          <div className="wlsv-b__baysaid">
            stands in the loop like system context while this {r.kind}&apos;s run is open; retired the moment it
            closes. Saved into the document&apos;s own “Loop context” section
          </div>
        </section>
      </div>
    </div>
  );
};

export default SkillEditorDials;
