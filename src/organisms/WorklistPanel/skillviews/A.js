import React from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./a.scss";

// THE LIFELINE — the per-skill settings drawn as the run's OWN LIFE: a swimlane from "run opens"
// to "run closes", and every setting edited at the point on the track where it acts. The chase
// lane is a timeline — quiet-first at the first marker, the cooldown as repeating pulses, the
// context ceiling as the stop — and the carry lane is a band spanning open→close holding what the
// run arms at birth and retires at death (hooks, the fixed milestone posts, the loop context it
// rides every turn). Not a form and not sentences: a diagram you edit in place.
//
// Same contract as Original.js: per skill for EVERY agent; blank shows the default faint and means
// "uses it"; a set value reads as an override; numbers commit on blur/Enter; hooks are pressed off
// the library; milestones and shipped kits are read-only; absences and refusals are said in words.
export const NAME = "lifeline";

// Where each nudge key sits on the track, and the story it tells there.
const STATION = {
  nudgeIdleMin: { marker: "first", phrase: "sits quiet this long before the first nudge" },
  nudgeCooldownMin: { marker: "repeat", phrase: "then one nudge every so many minutes" },
  nudgeCtxCeilingPct: { marker: "stop", phrase: "nudging stops past this context fill" },
};

const SkillEditorLifeline = ({ row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const dflt = (k) => (defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null);
  const off = r.parsed.values.nudgeOff === "true";
  const milestones = milestonesOf(r.text);

  const station = (k) => {
    const raw = r.parsed.values[k.key];
    const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
    const def = dflt(k);
    const commitNum = (e) => {
      const v = String(e.target.value).trim();
      if (v === "") return onSet(k.key, "");
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) return undefined;
      if (k.max != null) n = Math.min(k.max, n);
      if (k.min != null) n = Math.max(k.min, n);
      return onSet(k.key, n);
    };
    const spot = STATION[k.key] || { marker: "first", phrase: k.help };
    return (
      <div className="wlsv-a__station" key={k.key}>
        <span className={`wlsv-a__dot wlsv-a__dot--${spot.marker}`} aria-hidden="true" />
        <span className="wlsv-a__stname">{k.label}</span>
        <span className="wlsv-a__stphrase">{spot.phrase}</span>
        <span className="wlsv-a__stctl">
          <input
            key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
            type="number"
            onWheel={(e) => e.currentTarget.blur()}
            className={`wlsv-a__num${raw != null ? " wlsv-a__num--set" : ""}`}
            min={k.min}
            max={k.max}
            disabled={disabled}
            defaultValue={raw == null ? "" : raw}
            placeholder={def == null ? "—" : String(def)}
            aria-label={k.label}
            title={k.help}
            onBlur={commitNum}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
          />
          <em>{k.unit}</em>
        </span>
        <span className="wlsv-a__ststate">
          {raw != null
            ? `overrides the default (${def == null ? "unset" : `${def} ${k.unit}`})`
            : def == null
              ? "no default set — the chaser decides"
              : `blank — uses the default, ${def} ${k.unit}`}
        </span>
      </div>
    );
  };

  return (
    <div className={`wlsv-a${r.writable ? "" : " wlsv-a--ro"}`}>
      <div className="wlsv-a__head">
        <span className="wlsv-a__title">
          The life of a <strong>{r.name}</strong> run
        </span>
        {/* PER SKILL, NOT PER AGENT — the write lands in the skill document's own front matter,
            one file shared by every agent that carries it. */}
        <span className="wlsv-a__sub">{`the ${r.kind}'s own settings, for every agent that runs it`}</span>
        {!r.writable ? <span className="wlsv-a__sub">shipped kit, read-only here (edit at its source)</span> : null}
        {err ? <span className="wlsv-a__err">✕ {err}</span> : null}
      </div>

      <div className="wlsv-a__life">
        <div className="wlsv-a__post wlsv-a__post--open">
          <span>run opens</span>
        </div>

        <div className="wlsv-a__lanes">
          {/* LANE ONE: THE CHASE — the nudge clock laid out as the timeline it is. */}
          <div className={`wlsv-a__lane wlsv-a__lane--chase${off ? " wlsv-a__lane--off" : ""}`}>
            <div className="wlsv-a__lanehead">
              <span className="wlsv-a__lanename">the chase</span>
              <span className="wlsv-a__lanesub">{`how this ${r.kind}'s runs are nudged — empty uses the default`}</span>
              {/* NUDGE OFF — "this skill's runs are never nudged": a declared choice stamped at
                  each run's birth; the run still shows and still closes the ordinary ways. */}
              <span className="wlsv-a__switch">
                <button
                  type="button"
                  className={`wlsv-a__switchbtn${!off ? " wlsv-a__switchbtn--on" : ""}`}
                  disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                  onClick={() => onSet("nudgeOff", null)}
                >
                  chased
                </button>
                <button
                  type="button"
                  className={`wlsv-a__switchbtn${off ? " wlsv-a__switchbtn--on" : ""}`}
                  disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                  title={`never = this ${r.kind}'s runs are not nudged at all — a declared choice, stamped when each run opens`}
                  onClick={() => onSet("nudgeOff", true)}
                >
                  never
                </button>
              </span>
            </div>
            {off ? (
              <div className="wlsv-a__offsaid">
                {`never nudged — a declared choice, stamped when each run opens; the run still shows and still closes the ordinary ways. The clock below is kept, unused, until this reads chased again`}
              </div>
            ) : null}
            <div className="wlsv-a__track">{PER_SKILL_NUDGE.map(station)}</div>
          </div>

          {/* LANE TWO: CARRIED WHILE OPEN — one band spanning open→close, because that is exactly
              how long any of it exists. */}
          <div className="wlsv-a__lane wlsv-a__lane--carry">
            <div className="wlsv-a__lanehead">
              <span className="wlsv-a__lanename">carried while open</span>
              <span className="wlsv-a__lanesub">armed when the run opens, retired the moment it closes</span>
            </div>
            <div className="wlsv-a__band">
              <div className="wlsv-a__carry">
                {/* RUN-ARMED HOOKS — pressed off the library, never typed; a name armed but
                    missing from the library still shows, marked, so it can be un-pressed. */}
                <div className="wlsv-a__cluster">
                  <span className="wlsv-a__clusterlabel">
                    arms hooks <em>pressed off the library</em>
                  </span>
                  <span className="wlsv-a__pills">
                    {hookLib === null ? (
                      <span className="wlsv-a__none">reading the hook library…</span>
                    ) : (
                      (() => {
                        const armed = hooksOf(r.text);
                        const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
                        if (!names.length) return <span className="wlsv-a__none">no hooks in the library yet</span>;
                        return names.map((n) => {
                          const h = (hookLib || []).find((x) => x.name === n);
                          const on = armed.includes(n);
                          return (
                            <button
                              type="button"
                              key={n}
                              className={`wlsv-a__pill${on ? " wlsv-a__pill--on" : ""}${h ? "" : " wlsv-a__pill--missing"}`}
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
                  <span className="wlsv-a__said">
                    {`armed while this ${r.kind}'s run is open, dead the moment it closes — nobody's carry list changes`}
                  </span>
                </div>

                {/* MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front matter
                    and validated at the worklist door; run-armed hooks aim at them. */}
                {milestones.length > 0 && (
                  <div className="wlsv-a__cluster">
                    <span className="wlsv-a__clusterlabel">
                      milestones <em>fixed posts on the run</em>
                    </span>
                    <span className="wlsv-a__pills">
                      {milestones.map((m) => (
                        <span
                          key={m}
                          className="wlsv-a__flag"
                          title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}"`}
                        >
                          ⚑ {m}
                        </span>
                      ))}
                    </span>
                    <span className="wlsv-a__said">
                      {`the ${r.kind}'s own posts, declared in its document — read-only here; run-armed hooks can aim at them`}
                    </span>
                  </div>
                )}
              </div>

              {/* LOOP CONTEXT — the document's own section is the single copy the harness reads.
                  Commits on blur: one write, not one per keystroke. */}
              <label className="wlsv-a__cluster wlsv-a__cluster--loop">
                <span className="wlsv-a__clusterlabel">
                  loop context <em>rides every turn, open → close</em>
                </span>
                <textarea
                  key={`${r.rowKey}:loop:${loopContextOf(r.text) || ""}`}
                  className={`wlsv-a__looptext${loopContextOf(r.text) ? " wlsv-a__looptext--set" : ""}`}
                  disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
                  defaultValue={loopContextOf(r.text) || ""}
                  placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
                  rows={3}
                  onBlur={(e) => onLoop(e.target.value)}
                />
                <span className="wlsv-a__said">
                  {`stands in the loop like system context while this ${r.kind}'s run is open; retired the moment it closes. Saved into the document's own "Loop context" section`}
                </span>
              </label>
            </div>
          </div>
        </div>

        <div className="wlsv-a__post wlsv-a__post--close">
          <span>run closes</span>
        </div>
      </div>
    </div>
  );
};

export default SkillEditorLifeline;
