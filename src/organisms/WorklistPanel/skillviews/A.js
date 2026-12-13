import React from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./a.scss";

// THE LIFELINE — the per-skill settings drawn as the run's OWN LIFE: a swimlane from "run opens"
// to "run closes", and every setting edited at the point on the track where it acts. THREE PARTS,
// one instrument, all of it this design's:
//
//   1. THE LINES (the selector) — every definition as a miniature of the diagram below it: a short
//      track whose three stops light up for the cadence settings that definition carries, a bar
//      under it when its runs carry something while open, a square cap for a job and a round one
//      for a skill. Picking a line draws its full life underneath; the picked one notches into it.
//      (His correction, said three times: the pills are PART of the redesign, not chrome above it.)
//   2. THE CHASE LANE — the nudge clock as the timeline it is: quiet-first at the first marker, the
//      cooldown as repeating pulses, the context ceiling as the stop.
//   3. THE CARRIED BAND — what the run arms at birth and retires at death, as RAILS spanning
//      open→close: the milestone posts in the order a run passes them; the hooks that are ON the
//      line versus the ones still on the library shelf below it; the loop context strip, ticked
//      once per turn it rides. Position carries the meaning — nothing is a bare pile of chips.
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

// ── WHAT ONE LINE IN THE SELECTOR KNOWS ABOUT ITSELF ──
// The glance requirement, answered from the row itself: which of the three cadence stops it sets
// (the override marker), whether its runs are chased at all, and whether anything rides along for
// the run's life. Every one of these is also said in words in the line's title.
const readLine = (x) => {
  const stops = PER_SKILL_NUDGE.map((k) => x.parsed.values[k.key] != null);
  const own = stops.filter(Boolean).length;
  const hooks = hooksOf(x.text).length;
  const posts = milestonesOf(x.text).length;
  const loop = !!loopContextOf(x.text);
  return { stops, own, hooks, posts, loop, off: x.parsed.values.nudgeOff === "true", carries: hooks > 0 || loop };
};

const lineTitle = (x, d) => {
  const says = [x.kind === "job" ? "a machine job" : "a skill"];
  if (x.where) says.push(x.where);
  says.push(d.off ? "never nudged — a declared choice" : d.own ? `${d.own} of ${d.stops.length} cadence settings of its own` : "no cadence settings of its own — all three use the defaults");
  if (d.hooks) says.push(`arms ${d.hooks} hook${d.hooks === 1 ? "" : "s"} while its run is open`);
  if (d.loop) says.push("carries loop context");
  if (d.posts) says.push(`${d.posts} milestone post${d.posts === 1 ? "" : "s"}`);
  if (!x.writable) says.push("shipped kit, read-only here");
  return says.join(" · ");
};

const SkillEditorLifeline = ({ rows = [], selected, onPick, row: r, defaults, hookLib, savingCell = "", err = "", onSet, onLoop }) => {
  const dflt = (k) => (defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null);
  const off = r.parsed.values.nudgeOff === "true";
  const milestones = milestonesOf(r.text);
  const sel = selected || (rows[0] && rows[0].rowKey);
  const own = rows.filter((x) => PER_SKILL_NUDGE.some((k) => x.parsed.values[k.key] != null)).length;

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

  // ── THE LINES — the selector, in this design's own language: each definition is the diagram
  //    below it, shrunk. They wrap and the rail scrolls, so fifteen read as well as three. ──
  const renderLines = () => (
    <div className="wlsv-a__lines">
      <div className="wlsv-a__lineshead">
        <span className="wlsv-a__linesname">the lines</span>
        <span className="wlsv-a__linessub">
          {rows.length === 1
            ? "one definition — its life is drawn below"
            : `${rows.length} definitions · ${own === 0 ? "none carry cadence settings of their own yet" : `${own} carry cadence settings of their own`} — pick one and its life is drawn below`}
        </span>
      </div>
      <div className="wlsv-a__linerail">
        {rows.map((x) => {
          const d = readLine(x);
          const on = sel === x.rowKey;
          return (
            <button
              type="button"
              key={x.rowKey}
              aria-current={on ? "true" : undefined}
              className={`wlsv-a__line${on ? " wlsv-a__line--on" : ""}${x.kind === "job" ? " wlsv-a__line--job" : ""}${x.writable ? "" : " wlsv-a__line--ro"}`}
              title={lineTitle(x, d)}
              onClick={() => onPick(x.rowKey)}
            >
              {/* THE MINIATURE — the same three stops as the track below, lit where this
                  definition sets its own; the under-bar is the carried band, present only when
                  something really rides the run. A job's opening post is square: machine-run. */}
              <span className={`wlsv-a__mini${d.off ? " wlsv-a__mini--off" : ""}`} aria-hidden="true">
                <i className="wlsv-a__minicap" />
                {d.stops.map((s, i) => (
                  <i key={PER_SKILL_NUDGE[i].key} className={`wlsv-a__ministop${s ? " wlsv-a__ministop--set" : ""}`} />
                ))}
                {d.carries ? <i className="wlsv-a__minicarry" /> : null}
              </span>
              <span className="wlsv-a__linename">{x.name}</span>
              {x.kind === "job" ? <span className="wlsv-a__linekind">job</span> : null}
              {!x.writable ? <span className="wlsv-a__linekind wlsv-a__linekind--ro">read-only</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={`wlsv-a${r.writable ? "" : " wlsv-a--ro"}`}>
      {renderLines()}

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
              how long any of it exists. Three rails inside it, each one a span of the whole life:
              the posts a run passes, what is armed over it, what it carries into every turn. */}
          <div className="wlsv-a__lane wlsv-a__lane--carry">
            <div className="wlsv-a__lanehead">
              <span className="wlsv-a__lanename">carried while open</span>
              <span className="wlsv-a__lanesub">armed when the run opens, retired the moment it closes</span>
            </div>
            <div className="wlsv-a__band">
              {/* RAIL ONE: MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front
                  matter and validated at the worklist door. Laid out ALONG the life in the order
                  a run passes them, which is the order the document declares. */}
              <div className="wlsv-a__rail wlsv-a__rail--posts">
                <span className="wlsv-a__railname">
                  milestones <em>{`the ${r.kind}'s own fixed posts, in the order a run passes them — read-only here`}</em>
                </span>
                {milestones.length > 0 ? (
                  <div className="wlsv-a__posts">
                    {milestones.map((m, i) => (
                      <span
                        key={m}
                        className="wlsv-a__flag"
                        title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}"; run-armed hooks can aim at it`}
                      >
                        <i className="wlsv-a__flagpost" aria-hidden="true" />
                        <b>{i + 1}</b>
                        {m}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="wlsv-a__railempty">
                    {`this ${r.kind} declares no milestones — its runs have no fixed posts, so nothing can be aimed at one. They are declared in the document itself, never here`}
                  </div>
                )}
              </div>

              {/* RAIL TWO: RUN-ARMED HOOKS — ON the line is armed for the run's whole life; the
                  shelf UNDER it is the library. Pressed, never typed: a hook moves between the
                  two, and a name armed but gone from the library stays on the line, marked, so it
                  can be pressed back off. */}
              <div className="wlsv-a__rail wlsv-a__rail--hooks">
                <span className="wlsv-a__railname">
                  arms hooks <em>on the line = armed open → close · below the line = in the library, press to arm</em>
                </span>
                {hookLib === null ? (
                  <div className="wlsv-a__railempty">reading the hook library…</div>
                ) : (
                  (() => {
                    const armed = hooksOf(r.text);
                    const lib = hookLib || [];
                    const names = [...new Set([...lib.map((h) => h.name), ...armed])];
                    if (!names.length) {
                      return (
                        <div className="wlsv-a__railempty">
                          no hooks in the library yet — nothing to arm. A hook is written once and pressed on here
                        </div>
                      );
                    }
                    const hookBtn = (n) => {
                      const h = lib.find((x) => x.name === n);
                      const on = armed.includes(n);
                      return (
                        <button
                          type="button"
                          key={n}
                          className={`wlsv-a__hook${on ? " wlsv-a__hook--on" : ""}${h ? "" : " wlsv-a__hook--missing"}`}
                          disabled={!r.writable || savingCell === `${r.rowKey}:hooks`}
                          title={h ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "not in the hook library — press to unarm"}
                          onClick={() => {
                            const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                            onSet("hooks", next.length ? next.join(", ") : null);
                          }}
                        >
                          {n}
                          {h ? <em>{h.on}</em> : <em>not in the library</em>}
                        </button>
                      );
                    };
                    const shelf = names.filter((n) => !armed.includes(n));
                    return (
                      <>
                        <div className="wlsv-a__onwire">
                          {armed.length ? (
                            armed.map(hookBtn)
                          ) : (
                            <span className="wlsv-a__none">none armed — this {r.kind}&apos;s runs carry no hooks</span>
                          )}
                        </div>
                        <div className="wlsv-a__shelf">
                          {shelf.length ? (
                            shelf.map(hookBtn)
                          ) : (
                            <span className="wlsv-a__none">the library is empty of anything else — every hook it has is armed</span>
                          )}
                        </div>
                        <span className="wlsv-a__said">
                          {`armed while this ${r.kind}'s run is open, dead the moment it closes — nobody's carry list changes`}
                        </span>
                      </>
                    );
                  })()
                )}
              </div>

              {/* RAIL THREE: LOOP CONTEXT — the strip that rides every turn, ticked once per turn
                  down its edge. The document's own section is the single copy the harness reads,
                  and it commits on blur: one write, not one per keystroke. */}
              <label className="wlsv-a__rail wlsv-a__rail--loop">
                <span className="wlsv-a__railname">
                  loop context <em>rides into every turn, open → close · empty = none</em>
                </span>
                <span className={`wlsv-a__loopstrip${loopContextOf(r.text) ? " wlsv-a__loopstrip--set" : ""}`}>
                  <i className="wlsv-a__ticks" aria-hidden="true" />
                  <textarea
                    key={`${r.rowKey}:loop:${loopContextOf(r.text) || ""}`}
                    className="wlsv-a__looptext"
                    disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
                    defaultValue={loopContextOf(r.text) || ""}
                    placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
                    rows={3}
                    onBlur={(e) => onLoop(e.target.value)}
                  />
                </span>
                <span className="wlsv-a__said">
                  {`stands in the loop like system context while this ${r.kind}'s run is open; retired the moment it closes. Saved into the document's own "Loop context" section`}
                </span>
              </label>
            </div>
            <div className="wlsv-a__bandfoot">all three exist only between the posts — the run closing retires every one of them</div>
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
