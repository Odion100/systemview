import React from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";

// THE ORIGINAL PER-SKILL EDITOR, extracted whole from WorklistPanel so the alternative designs
// plug into the same seam. THE CONTRACT every design in this folder implements:
//
//   rows       — EVERY definition, in order: the SKILL SELECTOR is part of this design, not
//                chrome above it (his correction, 2026-12-13: "why do you keep leaving out
//                improving the agent selection pills as a part of this thing?"). The design owns
//                the pills and the editor as one surface; only the design SWITCH sits above.
//   selected   — the picked row's rowKey
//   onPick     — (rowKey) switches which definition is being configured
//   row        — the picked definition: { rowKey, kind ("skill"|"job"), name, where, writable,
//                text (the whole document), parsed (workSettingsOf(text)) }
//   defaults   — the chaser's settings object (or null); PER_SKILL_NUDGE[i].defaultKey reads the
//                fallback a blank field uses, so the value a skill ACTUALLY runs on stays visible
//   hookLib    — the hook library [{name, on, note}], [] when empty, null while the door answers
//   savingCell — "<rowKey>:<key>" while a write is in flight ("" otherwise)
//   err        — this row's save refusal, "" or absent when none
//   onSet      — (key, value|null) writes one front-matter key; null/"" CLEARS back to default
//   onLoop     — (text) writes the document's own "Loop context" section; "" removes it
//
// BEHAVIOR EVERY DESIGN KEEPS, whatever it looks like: a definition with settings of its own is
// marked in the selector (so you can see which carry overrides without opening each); a job is
// distinguishable from a skill; per skill for EVERY agent (never per
// agent); blank shows the default faint and means "uses it"; a set value reads as an override;
// numbers commit on blur/Enter, never per keystroke; hooks are PRESSED off the library, never
// typed; milestones and shipped kits are read-only; absences and refusals are said in words.
export const NAME = "original";

const SkillEditorOriginal = ({ rows = [], selected, onPick, row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const dflt = (k) => (defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null);
  const renderNudgeControl = (k) => {
    const raw = r.parsed.values[k.key];
    const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
    const commitNum = (e) => {
      const v = String(e.target.value).trim();
      if (v === "") return onSet(k.key, "");
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) return undefined;
      if (k.max != null) n = Math.min(k.max, n);
      if (k.min != null) n = Math.max(k.min, n);
      return onSet(k.key, n);
    };
    const def = dflt(k);
    return (
      <span className="wl-panel__nudgecell">
        <input
          key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
          type="number"
          onWheel={(e) => e.currentTarget.blur()}
          className={`wl-panel__defnum${raw != null ? " wl-panel__defnum--override" : ""}`}
          min={k.min}
          max={k.max}
          disabled={disabled}
          defaultValue={raw == null ? "" : raw}
          placeholder={def == null ? "—" : String(def)}
          title={raw != null ? `overrides the default (${def == null ? "unset" : `${def} ${k.unit}`})` : k.help}
          onBlur={commitNum}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
        />
        <em className="wl-panel__nudgeunit">{k.unit}</em>
      </span>
    );
  };

  return (
    <div className={`wl-panel__skillset${r.writable ? "" : " wl-panel__skillset--ro"}`}>
      {/* THE SELECTOR, part of the surface — the baseline keeps exactly the chips it always had,
          so "original" stays an honest comparison rather than a redesign in disguise. */}
      <div className="wl-panel__chips">
        {rows.map((x) => {
          const over = PER_SKILL_NUDGE.some((k) => x.parsed.values[k.key] != null);
          const on = (selected || (rows[0] && rows[0].rowKey)) === x.rowKey;
          return (
            <button
              type="button"
              key={x.rowKey}
              className={`wl-panel__chip${on ? " wl-panel__chip--on" : ""}${over ? " wl-panel__chip--set" : ""}`}
              onClick={() => onPick(x.rowKey)}
              title={x.kind === "job" ? "a machine job" : "a skill"}
            >
              {over ? <span className="wl-panel__chipdot" title="has its own nudge settings" /> : null}
              {x.name}
              {x.kind === "job" ? <span className="wl-panel__kindtag">job</span> : null}
            </button>
          );
        })}
      </div>
      <div className="wl-panel__skilltitle">
        Nudge settings for <strong>{r.name}</strong>
        {/* PER SKILL, NOT PER AGENT — the write lands in the skill document's own front matter,
            one file shared by every agent that carries it. */}
        <span className="wl-panel__none"> — the {r.kind}&apos;s own settings, for every agent that runs it</span>
        {!r.writable ? <span className="wl-panel__none"> · shipped kit, read-only here (edit at its source)</span> : null}
        {err ? <span className="wl-panel__roerr"> ✕ {err}</span> : null}
      </div>
      <div className="wl-panel__skillcards">
        <div className="wl-panel__skillcard">
          <div className="wl-panel__cardtitle">The chase<span className="wl-panel__cardsub">how this {r.kind}&apos;s runs are nudged — empty uses the default</span></div>
          {PER_SKILL_NUDGE.map((k) => (
            <label className="wl-panel__skillrow" key={k.key}>
              <span className="wl-panel__label">{k.label}</span>
              {renderNudgeControl(k)}
              <span className="wl-panel__help">{k.help}</span>
            </label>
          ))}
          {/* NUDGE OFF — "this skill's runs are never nudged": a declared choice stamped at each
              run's birth; the run still shows and still closes the ordinary ways. */}
          <label className="wl-panel__skillrow">
            <span className="wl-panel__label">nudges</span>
            <span className="wl-panel__pills">
              <button
                type="button"
                className={`wl-panel__pill${r.parsed.values.nudgeOff !== "true" ? " wl-panel__pill--on" : ""}`}
                disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                onClick={() => onSet("nudgeOff", null)}
              >chased</button>
              <button
                type="button"
                className={`wl-panel__pill${r.parsed.values.nudgeOff === "true" ? " wl-panel__pill--on" : ""}`}
                disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                onClick={() => onSet("nudgeOff", true)}
              >never</button>
            </span>
            <span className="wl-panel__help">
              never = this {r.kind}&apos;s runs are not nudged at all — a declared choice, stamped when each run opens; the run still shows and still closes the ordinary ways
            </span>
          </label>
        </div>
        <div className="wl-panel__skillcard">
          <div className="wl-panel__cardtitle">While the run is open<span className="wl-panel__cardsub">armed when the run opens, retired the moment it closes</span></div>
          {/* MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front matter and
              validated at the worklist door; run-armed hooks aim at them (when: {step}). */}
          {milestonesOf(r.text).length > 0 && (
            <div className="wl-panel__skillrow">
              <span className="wl-panel__label">milestones</span>
              <span className="wl-panel__pills">
                {milestonesOf(r.text).map((m) => (
                  <span key={m} className="wl-panel__pill wl-panel__pill--ro" title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}"`}>{m}</span>
                ))}
              </span>
              <span className="wl-panel__help">
                the {r.kind}&apos;s own fixed posts, declared in its document — read-only here; run-armed hooks can aim at them
              </span>
            </div>
          )}
          {/* RUN-ARMED HOOKS — pressed off the library, never typed; a name armed but missing
              from the library still shows, marked, so it can be un-pressed. */}
          <label className="wl-panel__skillrow">
            <span className="wl-panel__label">arms hooks</span>
            <span className="wl-panel__pills wl-panel__hookpick">
              {hookLib === null ? (
                <span className="wl-panel__none">reading the hook library…</span>
              ) : (
                (() => {
                  const armed = hooksOf(r.text);
                  const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
                  if (!names.length) return <span className="wl-panel__none">no hooks in the library yet</span>;
                  return names.map((n) => {
                    const h = (hookLib || []).find((x) => x.name === n);
                    const on = armed.includes(n);
                    return (
                      <button
                        type="button"
                        key={n}
                        className={`wl-panel__pill${on ? " wl-panel__pill--on" : ""}${h ? "" : " wl-panel__pill--missing"}`}
                        disabled={!r.writable || savingCell === `${r.rowKey}:hooks`}
                        title={h ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "not in the hook library — press to unarm"}
                        onClick={() => {
                          const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                          onSet("hooks", next.length ? next.join(", ") : null);
                        }}
                      >
                        {n}
                      </button>
                    );
                  });
                })()
              )}
            </span>
            <span className="wl-panel__help">
              armed while this {r.kind}&apos;s run is open, dead the moment it closes — press a hook on or off; nobody&apos;s carry list changes
            </span>
          </label>
          {/* LOOP CONTEXT — the document's own section is the single copy the harness reads.
              Commits on blur: one write, not one per keystroke. */}
          <label className="wl-panel__skillrow wl-panel__skillrow--loop">
            <span className="wl-panel__label">loop context</span>
            <textarea
              key={`${r.rowKey}:loop:${loopContextOf(r.text) || ""}`}
              className={`wl-panel__looptext${loopContextOf(r.text) ? " wl-panel__looptext--set" : ""}`}
              disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
              defaultValue={loopContextOf(r.text) || ""}
              placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
              rows={3}
              onBlur={(e) => onLoop(e.target.value)}
            />
            <span className="wl-panel__help">
              stands in the loop like system context while this {r.kind}&apos;s run is open; retired the moment it closes. Saved
              into the document&apos;s own “Loop context” section
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};

export default SkillEditorOriginal;
