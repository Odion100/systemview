import React, { useEffect, useState } from "react";
import { PER_SKILL_NUDGE, hooksOf, milestonesOf, loopContextOf } from "../defSettings";
import "./skillEditor.scss";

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
// THE PER-SKILL EDITOR — the surface under the Worklist tab's Per-skill section, selector
// included. THE CONTRACT (it was documented in Original.js, retired when this one won):
//
//   rows       — EVERY definition; the SELECTOR IS PART OF THIS SURFACE, not chrome above it
//   selected   — the picked row's rowKey · onPick(rowKey) switches it
//   row        — the picked definition: { rowKey, kind ("skill"|"job"), name, where, writable,
//                text (the whole document), parsed (workSettingsOf(text)) }
//   defaults   — the chaser's settings (or null); PER_SKILL_NUDGE[i].defaultKey is the fallback
//                a blank field uses, so the value a skill ACTUALLY runs on stays visible
//   hookLib    — [{name, on, note}], [] when empty, null while the door answers
//   savingCell — "<rowKey>:<key>" while a write is in flight · err — this row's refusal
//   onSet      — (key, value|null) writes one front-matter key; null/"" CLEARS back to default
//   onLoop     — (text) writes the document's own "Loop context" section; "" removes it
//
// WHAT IT MUST KEEP, whatever it looks like: per skill for EVERY agent (never per agent); a
// definition carrying settings of its own is visible as such in the selector; blank shows the
// default faint and MEANS it; numbers commit on blur/Enter, never per keystroke; hooks are
// PRESSED off the library, never typed; milestones and shipped kits are read-only; absences and
// refusals are said in words.
export const NAME = "focus";


// How many of its OWN nudge settings a definition carries — the mark that lets you see, without
// opening each one, which definitions override the chaser and which just run on the defaults.
const ownNudge = (x) => PER_SKILL_NUDGE.filter((k) => x.parsed.values[k.key] != null);

// THE CHASE BAR — lifeline's track, pulled into this card. His call, 2026-12-13: "just use
// focus… you click on the nudge settings, right? And while you're on the nudge settings, it can
// show the lifeline bar… in the card." So the chase settings are no longer edited one lonely
// number at a time: landing on any of them shows the whole run's clock — quiet first, then the
// cooldown's repeat, then the ceiling that stops it — with the one you picked lit and every stop
// editable where it stands. The other concerns keep their single stage; a timeline is the right
// instrument for time and the wrong one for a hook.
const CHASE_SPOT = {
  nudgeIdleMin: { marker: "first", phrase: "sits quiet this long before the first nudge" },
  nudgeCooldownMin: { marker: "repeat", phrase: "then one nudge every so many minutes" },
  nudgeCtxCeilingPct: { marker: "stop", phrase: "nudging stops past this context fill" },
};

const SkillEditorFocus = ({
  house,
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
  const [pick, setPick] = useState("chase");
  // switching between the house and a definition re-aims the concern rail, since the two carry
  // different pages — landing on a page that does not exist here would show an empty stage.
  useEffect(() => {
    const houseIds = (house && house.groups ? house.groups : []).map((g) => g.id);
    if (selected === "__house__") { if (!houseIds.includes(pick)) setPick(houseIds[0] || "house"); }
    else if (houseIds.includes(pick)) setPick("chase");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  const [q, setQ] = useState("");
  const dflt = (k) => (defaults && defaults[k.defaultKey] != null ? defaults[k.defaultKey] : null);
  const saving = (key) => savingCell === `${r.rowKey}:${key}`;
  // THE HOUSE HAS NO DOCUMENT — when it is the selection there may be no definition at all
  // (a shell whose skills door answered empty), so every read off `r` is guarded.
  const milestones = r ? milestonesOf(r.text) : [];
  const armed = r ? hooksOf(r.text) : [];
  const loop = r ? loopContextOf(r.text) : "";
  const chased = r ? r.parsed.values.nudgeOff !== "true" : true;

  // ── the index reading for each concern: what it stands at RIGHT NOW, override vs default ──
  // THE READING, ONE RULE FOR ALL FOUR PAGES. His catch, and it is about consistency rather than
  // any single word: "you got nudge and then you got '5m quiet, then every 5m' — same colour.
  // Meanwhile milestone says 'none' and it's a different colour. That shit was stupid."
  //
  // So every page answers the same question the same way — DOES THIS DEFINITION CARRY ONE OF ITS
  // OWN? — in the same two treatments: carried reads in the accent, fallen-back or empty reads
  // faint and italic. And they are all SHORT: a reading is a glance, not a sentence. "5m quiet,
  // then every 5m" was a second label wearing the first one's colour.
  const summaryOf = (id) => {
    const carried = (text) => ({ text, tone: "set" });
    const fallback = (text) => ({ text, tone: "none" });
    if (id === "chase") {
      if (!chased) return carried("never");
      const own = ownNudge(r);
      if (!own.length) return fallback("defaults");
      const val = (key) => {
        const k = PER_SKILL_NUDGE.find((x) => x.key === key);
        const raw = k ? r.parsed.values[k.key] : null;
        return raw != null ? raw : null;
      };
      const idle = val("nudgeIdleMin");
      const cool = val("nudgeCooldownMin");
      // the numbers it actually overrides, terse — not a sentence about them
      if (idle != null && cool != null) return carried(`${idle}m · ${cool}m`);
      if (idle != null) return carried(`${idle}m first`);
      if (cool != null) return carried(`every ${cool}m`);
      return carried(`${own.length} of ${PER_SKILL_NUDGE.length}`);
    }
    if (id === "milestones") return milestones.length ? carried(`${milestones.length} posts`) : fallback("none");
    if (id === "hooks") {
      if (hookLib === null) return fallback("…");
      return armed.length ? carried(`${armed.length} armed`) : fallback("none");
    }
    if (id === "loop") return loop ? carried("set") : fallback("none");
    // the house's own pages answer the same shape
    const g = (house && house.groups ? house.groups : []).find((x) => x.id === id);
    return g ? fallback("") : fallback("none");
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
  // THE HOUSE IS THE FIRST LINE — his call: "you could bring default as one of the options in
  // here, the first one on top… we got default in a completely different tab, now it seems like
  // we can unify things. And who may assign is just one small thing that could live on the same
  // page." So the chaser's own settings are picked exactly like a skill: one selector, one stage,
  // and the two tabs that used to carry them are gone.
  const HOUSE = "__house__";
  const onHouse = selected === HOUSE;
  const sel = selected || (rows[0] && rows[0].rowKey);
  const needle = q.trim().toLowerCase();
  const hits = needle ? rows.filter((x) => x.name.toLowerCase().indexOf(needle) >= 0) : rows;
  const shown = needle ? rows.filter((x) => x.rowKey === sel || x.name.toLowerCase().indexOf(needle) >= 0) : rows;
  const groups = [
    { key: "skills", head: "skills", list: shown.filter((x) => x.kind !== "job") },
    { key: "jobs", head: "jobs", list: shown.filter((x) => x.kind === "job") },
  ].filter((g) => g.list.length > 0);

  // THE LINE SELECTOR, brought over from lifeline — his call: "the skill selected from the
  // lifeline is pretty cool… those components can be used inside focus… it could be the skill
  // selector and it can handle responsiveness because it can roll up to being on top, also go to
  // the side." Each definition is a miniature of the chase bar in the stage: three stops, lit
  // where that definition sets its own, an under-bar when something really rides its run.
  //
  // AND THE STOPS SAY WHAT THEY ARE — his words looking at them: "it has these dots, I'm not
  // sure what they mean." A mark nobody can read is decoration, so the rail carries a legend and
  // every line's title spells its own state out in a sentence.
  const lineOf = (x) => {
    const stops = PER_SKILL_NUDGE.map((k) => x.parsed.values[k.key] != null);
    const carries = hooksOf(x.text).length > 0 || !!loopContextOf(x.text);
    return { stops, own: stops.filter(Boolean).length, carries, off: x.parsed.values.nudgeOff === "true" };
  };
  const lineTitle = (x, d) => {
    const says = [`${x.name} — ${x.kind === "job" ? "a machine job" : "a skill"}`];
    says.push(
      d.off
        ? "never nudged — a declared choice"
        : d.own
          ? `${d.own} of ${d.stops.length} chase settings of its own: ${ownNudge(x).map((k) => k.label).join(", ")}`
          : "no chase settings of its own — all three use the defaults"
    );
    if (d.carries) says.push("carries hooks or loop context into every run");
    if (!x.writable) says.push("shipped kit — read-only here");
    return says.join(" · ");
  };
  const defRow = (x) => {
    const d = lineOf(x);
    const on = x.rowKey === sel;
    return (
      <button
        type="button"
        key={x.rowKey}
        aria-current={on ? "true" : undefined}
        className={`wlsv-c-focus__line${on ? " wlsv-c-focus__line--on" : ""}${x.kind === "job" ? " wlsv-c-focus__line--job" : ""}${x.writable ? "" : " wlsv-c-focus__line--ro"}`}
        title={lineTitle(x, d)}
        onClick={() => onPick(x.rowKey)}
      >
        <span className={`wlsv-c-focus__mini${d.off ? " wlsv-c-focus__mini--off" : ""}`} aria-hidden="true">
          <i className="wlsv-c-focus__minicap" />
          {d.stops.map((hit, i) => (
            <i key={PER_SKILL_NUDGE[i].key} className={`wlsv-c-focus__ministop${hit ? " wlsv-c-focus__ministop--set" : ""}`} />
          ))}
          {d.carries ? <i className="wlsv-c-focus__minicarry" /> : null}
        </span>
        <span className="wlsv-c-focus__linename">{x.name}</span>
        {x.kind === "job" ? <span className="wlsv-c-focus__linekind">job</span> : null}
        {!x.writable ? <span className="wlsv-c-focus__linekind wlsv-c-focus__linekind--ro">read-only</span> : null}
      </button>
    );
  };

  // (numStage — the one-number stage — retired when the three chase settings became ONE page:
  //  his call, "quiet first, cooldown, never above and all that could be in one page in focus.")
  // (nudgeOffStage — its own page once — folded into the chase page: chased-or-not and
  //  how-fast are one subject, his count of four selectors rather than five.)
  const milestonesStage = () => (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">
        <h3 className="wlsv-c-focus__stagetitle">
          Milestones <span className="wlsv-c-focus__ro">read-only</span>
        </h3>
        <p className="wlsv-c-focus__stagelead">
          the {r.kind}&apos;s own fixed posts, in the order a run passes them — declared in its
          document, never here
        </p>
      </div>
      {milestones.length > 0 ? (
        <div className="wlsv-c-focus__posts">
          {milestones.map((m, i) => (
            <span
              key={m}
              className="wlsv-c-focus__flag"
              title={`declared by the ${r.kind} itself — a run must carry an item with id="${m}"; run-armed hooks can aim at it`}
            >
              <i className="wlsv-c-focus__flagpost" aria-hidden="true" />
              <b>{i + 1}</b>
              {m}
            </span>
          ))}
        </div>
      ) : (
        <p className="wlsv-c-focus__empty">
          This {r.kind} declares no milestones — its runs have no fixed posts, so nothing can be
          aimed at one.
        </p>
      )}
      <p className="wlsv-c-focus__stagewhy">
        A run whose list misses a declared post is refused at the worklist door, naming the one it
        missed; carry <code>id=&quot;{milestones[0] || "<post>"}&quot;</code> on the item that
        reaches it. {armed.length > 0 ? `${armed.length} armed hook${armed.length === 1 ? "" : "s"} can aim at these.` : ""}
      </p>
    </div>
  );

  // HOOKS — small, armed-first, nothing to read. His direction: "you don't want to have to
  // scroll to see which hooks are on, and you don't need to read everything about the hooks in
  // this section… I like on/off, but these can be smaller things. The ones that are on move to
  // the top." The armed ones are lifted into their own band at the top, the library sits under
  // it, and each is a chip carrying its NAME only — the event and the note live on its title,
  // one hover away instead of three lines each.
  const hooksStage = () => {
    const lib = hookLib || [];
    const names = [...new Set([...lib.map((h) => h.name), ...armed])];
    const chip = (n) => {
      const h = lib.find((x) => x.name === n);
      const on = armed.includes(n);
      return (
        <button
          type="button"
          key={n}
          className={`wlsv-c-focus__hookchip${on ? " wlsv-c-focus__hookchip--on" : ""}${h ? "" : " wlsv-c-focus__hookchip--missing"}`}
          disabled={!r.writable || saving("hooks")}
          title={h ? `fires on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "armed by name, but the library has no such hook — it would fire nothing"}
          onClick={() => {
            const next = on ? armed.filter((x) => x !== n) : [...armed, n];
            onSet("hooks", next.length ? next.join(", ") : null);
          }}
        >
          <i className="wlsv-c-focus__hookdot" aria-hidden="true" />
          {n}
        </button>
      );
    };
    const off = names.filter((n) => !armed.includes(n)).sort((a, b) => a.localeCompare(b));
    return (
      <div className="wlsv-c-focus__stage">
        <div className="wlsv-c-focus__stagehead">
          <h3 className="wlsv-c-focus__stagetitle">Arms hooks</h3>
          <p className="wlsv-c-focus__stagelead">
            {hookLib === null
              ? "reading the hook library…"
              : names.length === 0
                ? "no hooks in the library yet — nothing to arm"
                : `${armed.length} armed of ${names.length}`}
          </p>
          {saving("hooks") ? <span className="wlsv-c-focus__saving">saving…</span> : null}
        </div>
        {names.length > 0 ? (
          <>
            {/* ARMED FIRST, AT THE TOP — what is ON is never below the fold. */}
            <div className="wlsv-c-focus__hookband">
              {armed.length > 0 ? (
                <div className="wlsv-c-focus__hookchips">{armed.map(chip)}</div>
              ) : (
                <p className="wlsv-c-focus__empty">None armed — this {r.kind}&apos;s runs carry no hooks.</p>
              )}
            </div>
            {off.length > 0 ? (
              <>
                <div className="wlsv-c-focus__hooklabel">the library — press to arm</div>
                <div className="wlsv-c-focus__hookchips wlsv-c-focus__hookchips--off">{off.map(chip)}</div>
              </>
            ) : null}
          </>
        ) : null}
        <p className="wlsv-c-focus__why">Pressed off the library, never typed. Armed while the run is open, dead when it closes.</p>
      </div>
    );
  };

  // ticks say "every turn" better than a sentence about it does.
  const loopStage = () => (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">
        <h3 className="wlsv-c-focus__stagetitle">Loop context</h3>
        <p className="wlsv-c-focus__stagelead">
          {loop
            ? "rides into every turn of this run, open → close"
            : "nothing rides the loop — this run carries no standing text"}
        </p>
      </div>
      <label className={`wlsv-c-focus__loopstrip${loop ? " wlsv-c-focus__loopstrip--set" : ""}`}>
        <i className="wlsv-c-focus__ticks" aria-hidden="true" />
        <textarea
          key={`${r.rowKey}:loop:${loop || ""}`}
          className="wlsv-c-focus__looptext"
          disabled={!r.writable || saving("loop")}
          defaultValue={loop || ""}
          placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
          rows={4}
          onBlur={(e) => onLoop(e.target.value)}
        />
      </label>
      <p className="wlsv-c-focus__stagewhy">
        Stands in the loop like system context while this {r.kind}&apos;s run is open, retired the
        moment it closes. Saved into the document&apos;s own “Loop context” section on blur —
        emptying it removes the heading. Every turn costs tokens: keep it to the standing
        instruction, not the briefing.
      </p>
    </div>
  );

  // ONE STATION ON THE BAR — the same control the single stage had, standing at its own stop.
  const station = (k) => {
    const raw = r.parsed.values[k.key];
    const def = dflt(k);
    const disabled = !r.writable || saving(k.key);
    const spot = CHASE_SPOT[k.key] || { marker: "first", phrase: k.help };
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
      <button
        type="button"
        key={k.key}
        className={`wlsv-c-focus__station${pick === k.key ? " wlsv-c-focus__station--on" : ""}`}
        onClick={() => setPick(k.key)}
      >
        <span className={`wlsv-c-focus__dot wlsv-c-focus__dot--${spot.marker}`} aria-hidden="true" />
        <span className="wlsv-c-focus__stname">{k.label}</span>
        <span className="wlsv-c-focus__stphrase">{spot.phrase}</span>
        <span className="wlsv-c-focus__stctl">
          <input
            key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
            type="number"
            onWheel={(e) => e.currentTarget.blur()}
            className={`wlsv-c-focus__stnum${raw != null ? " wlsv-c-focus__stnum--set" : ""}`}
            min={k.min}
            max={k.max}
            disabled={disabled}
            defaultValue={raw == null ? "" : raw}
            placeholder={def == null ? "—" : String(def)}
            aria-label={k.label}
            title={k.help}
            onClick={(e) => e.stopPropagation()}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
          />
          <em>{k.unit}</em>
        </span>
        <span className="wlsv-c-focus__ststate">
          {raw != null
            ? `overrides the default (${def == null ? "unset" : `${def} ${k.unit}`})`
            : def == null
              ? "no default set — the chaser decides"
              : `blank — uses the default, ${def} ${k.unit}`}
        </span>
      </button>
    );
  };

  const chaseBar = (k) => {
    // the local the restored cards expect — it lived in the stage this page absorbed
    const disabled = !r.writable || saving("nudgeOff");
    return (
    <div className="wlsv-c-focus__stage">
      <div className="wlsv-c-focus__stagehead">
        <h3 className="wlsv-c-focus__stagetitle">Nudge</h3>
        <p className="wlsv-c-focus__stagelead">
          {chased
            ? `the life of one ${r.name} run, left to right — each stop is editable where it stands; blank uses the house rules`
            : `this ${r.kind} declares its runs never nudged — the clock below is what it would do if chased`}
        </p>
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
      <div className={`wlsv-c-focus__bar${chased ? "" : " wlsv-c-focus__bar--off"}`}>
        <span className="wlsv-c-focus__barend">run opens</span>
        <div className="wlsv-c-focus__track">{PER_SKILL_NUDGE.map(station)}</div>
        <span className="wlsv-c-focus__barend">run closes</span>
      </div>
      <p className="wlsv-c-focus__stagewhy">{k ? k.help : "Each stop overrides the house rules for this definition's runs only; clear a field and it falls back."}</p>
    </div>
    );
  };

  const houseStage = () => {
    const g = (house && house.groups ? house.groups : []).find((x) => x.id === pick)
      || (house && house.groups ? house.groups[0] : null);
    if (!g) return <div className="wlsv-c-focus__stage" />;
    return (
      <div className="wlsv-c-focus__stage">
        <div className="wlsv-c-focus__stagehead">
          <h3 className="wlsv-c-focus__stagetitle">{g.label}</h3>
          <p className="wlsv-c-focus__stagelead">{g.lead}</p>
        </div>
        {house.door !== "present" || !house.settings ? (
          <p className="wlsv-c-focus__empty">
            This shell has no nudge door, so the house rules cannot be read or set here.
          </p>
        ) : (
          <div className="wlsv-c-focus__housefields">{g.fields.map(house.renderField)}</div>
        )}
      </div>
    );
  };

  const nudgeKey = PER_SKILL_NUDGE.find((k) => k.key === pick);
  const stage = onHouse
    ? houseStage()
    : pick === "chase" || nudgeKey
    ? chaseBar(nudgeKey)
    : pick === "milestones"
        ? milestonesStage()
        : pick === "hooks"
          ? hooksStage()
          : loopStage();

  return (
    <div className={`wlsv-c wlsv-c-focus${!r || r.writable ? "" : " wlsv-c-focus--ro"}`}>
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
        <nav className="wlsv-c-focus__concernrail">
          {/* FOUR PLAIN NAMES, his words exactly: "Nudge, milestone, armed hooks, loop context.
              Those are the options." Nudge is ONE page carrying both the cadence and whether the
              runs are chased at all — the fifth entry he counted out. */}
          {onHouse
            ? (house && house.groups ? house.groups : []).map((g) => concernItem({ id: g.id, label: g.label }))
            : (
              <>
                {concernItem({ id: "chase", label: "Nudge" })}
                {concernItem({ id: "milestones", label: "Milestone" })}
                {concernItem({ id: "hooks", label: "Armed hooks" })}
                {concernItem({ id: "loop", label: "Loop context" })}
              </>
            )}
        </nav>
        {stage}
        {/* THE SKILLS LIVE ON THE RIGHT — his correction: "put the selection of each skill on the
            right side of the focus card… that shit don't make sense how you got all the skills
            and jobs, I'm seeing the same bar." One rail of definitions, one rail of this
            definition's concerns, and they stop looking like the same list by not being in the
            same column. */}
        <nav className="wlsv-c-focus__index">
          <div className="wlsv-c-focus__indexhead">
            <span className="wlsv-c-focus__indexn">{rows.length} definitions</span>
            {/* THE LEGEND — because a mark nobody can read is decoration, not information. */}
            <span className="wlsv-c-focus__legend">
              <span className="wlsv-c-focus__mini" aria-hidden="true">
                <i className="wlsv-c-focus__minicap" />
                <i className="wlsv-c-focus__ministop wlsv-c-focus__ministop--set" />
                <i className="wlsv-c-focus__ministop" />
                <i className="wlsv-c-focus__ministop" />
              </span>
              a lit stop = a chase setting of its own; a dim one uses the default
            </span>
          </div>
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
            {/* THE HOUSE, FIRST AND APART — it is not one of the definitions, it is what they
                all fall back to, so it leads the rail and wears no miniature. */}
            <button
              type="button"
              aria-current={onHouse ? "true" : undefined}
              className={`wlsv-c-focus__line wlsv-c-focus__line--house${onHouse ? " wlsv-c-focus__line--on" : ""}`}
              title="the chaser's own settings — the defaults every run falls back to, and who may hand work out"
              onClick={() => onPick(HOUSE)}
            >
              <span className="wlsv-c-focus__linename">The house rules</span>
              <span className="wlsv-c-focus__linekind">defaults</span>
            </button>
            {groups.map((g) => (
              <div className="wlsv-c-focus__group" key={g.key}>
                <div className="wlsv-c-focus__grouphead wlsv-c-focus__grouphead--kind">
                  {g.head}
                  <span className="wlsv-c-focus__groupn">{g.list.length}</span>
                </div>
                <div className="wlsv-c-focus__linerail">{g.list.map(defRow)}</div>
              </div>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
};

export default SkillEditorFocus;
