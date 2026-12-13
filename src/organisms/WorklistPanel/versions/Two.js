import React, { useEffect, useRef, useState } from "react";
import { listDefs, listSkills, saveSkill, listHooks } from "../../../utils/hostAgents";
import { listJobs, hasHostJobs, saveJob } from "../../../utils/hostJobs";
import { skillDoc } from "../../AgentProfile/skillSources";
import {
  FIELDS,
  sourceChoices,
  UNITS,
  patchFor,
  summaryOf,
  toggleSource,
  toggleMember,
  usable,
} from "../../AgentChat/nudgeSettings";
import {
  PER_SKILL_NUDGE,
  workSettingsOf,
  patchFrontMatter,
  loopContextOf,
  patchLoopContext,
  hooksOf,
  milestonesOf,
} from "../defSettings";
import "./two.scss";

export const NAME = "prose";

// THE PAGE AS PROSE — "use a friendly, not a fucking form."
//
// Every prior dressing of this surface kept the form's skeleton: a label, a control, a help line,
// repeated down the page in rows or cards. This version throws the skeleton out. The settings are
// written as SENTENCES — the page reads like a plain-language description of how the house runs,
// and the values are live words inside those sentences: underline-edited numbers, pressable words
// for the toggles and sets. You read the policy and, where you disagree, you change the word.
//
// Same doors, same validation, same writes as the original (nudgeSettings.patchFor through
// window.systemview.nudge; per-skill front matter through patchFrontMatter + saveSkill/saveJob) —
// only the presentation is new. Sentences are hand-written for the fields we know; a FIELD this
// file has no sentence for still renders, as a generic line, so a new knob never silently vanishes.
const KNOWN_KEYS = [
  "on",
  "idleMin",
  "cooldownMin",
  "giveUpAfter",
  "ctxCeilingPct",
  "sources",
  "subagentIdleMin",
  "managers",
  "planStaleMin",
  "planAfterCompaction",
  "keepHours",
];
const SKILL_SENTENCE_KEYS = ["nudgeIdleMin", "nudgeCooldownMin", "nudgeCtxCeilingPct"];

const WorklistProse = ({ agentId = null, onOpenDoc }) => {
  // ── the chaser's knobs — same door, same fields, same validation as the band's cog ──
  const [settings, setSettings] = useState(null);
  const [kinds, setKinds] = useState(null);
  const [door, setDoor] = useState("asking");
  const [saving, setSaving] = useState("");
  // THE PICKS — per-project, the one run the chaser will nudge next. undefined = still asking /
  // old shell sent no map; a clock, refreshed on the band's 5s cadence. The knobs are NOT re-read
  // on that timer — a poll overwriting a field he is mid-edit on is the clobber the band never had.
  const [picks, setPicks] = useState(undefined);
  useEffect(() => {
    const api = typeof window !== "undefined" && window.systemview && window.systemview.nudge;
    if (!api || typeof api.read !== "function") {
      setDoor("absent");
      return undefined;
    }
    let alive = true;
    const apply = (r, first) => {
      if (!alive) return;
      const s = r && r.settings;
      if (first) {
        if (usable(s)) {
          setSettings(s);
          setKinds(Array.isArray(r.kinds) ? r.kinds : null);
          setDoor("present");
        } else setDoor("absent");
      }
      setPicks(r && r.picks && typeof r.picks === "object" ? r.picks : undefined);
    };
    Promise.resolve(api.read())
      .then((r) => apply(r, true))
      .catch(() => alive && setDoor("absent"));
    const t = setInterval(() => {
      Promise.resolve(api.read())
        .then((r) => apply(r, false))
        .catch(() => {});
    }, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const send = (patch) => {
    if (!patch) return;
    setSaving(Object.keys(patch)[0] || "");
    Promise.resolve(window.systemview.nudge.write(patch))
      .then((r) => {
        if (r && r.ok && usable(r.settings)) setSettings(r.settings);
        setSaving("");
      })
      .catch(() => setSaving(""));
  };

  // ── the roster — the managers' word list, and the eyes the skills are read through ──
  const [roster, setRoster] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve(listDefs())
      .then((list) => alive && setRoster((list || []).map((r) => r && r.id).filter(Boolean)))
      .catch(() => alive && setRoster([]));
    return () => {
      alive = false;
    };
  }, []);

  // ── which agent the skills list is read THROUGH — an enumeration door, never a scope: the
  // settings land in the skill's own document, one file for every agent that runs it. Seeds itself
  // so he never has to pick an agent just to see skills.
  const [agentSel, setAgentSel] = useState(agentId || "");
  const touchedRef = useRef(false);
  useEffect(() => {
    if (agentId && !touchedRef.current) setAgentSel((cur) => cur || agentId);
  }, [agentId]);
  useEffect(() => {
    if (!touchedRef.current && !agentId && Array.isArray(roster) && roster.length) {
      setAgentSel((cur) => cur || roster[0]);
    }
  }, [roster, agentId]);

  const [skills, setSkills] = useState(null); // null = door can't answer; [] = answered "none"
  const [skillsAsked, setSkillsAsked] = useState(false);
  useEffect(() => {
    if (!agentSel) {
      setSkills(null);
      setSkillsAsked(false);
      return undefined;
    }
    let alive = true;
    setSkillsAsked(false);
    Promise.resolve(listSkills(agentSel))
      .then((list) => {
        if (!alive) return;
        setSkills(list);
        setSkillsAsked(true);
      })
      .catch(() => {
        if (!alive) return;
        setSkills(null);
        setSkillsAsked(true);
      });
    return () => {
      alive = false;
    };
  }, [agentSel]);

  // Jobs are machine-wide — one list, no agent to pick.
  const [jobs, setJobs] = useState(null);
  useEffect(() => {
    if (!hasHostJobs()) {
      setJobs(null);
      return undefined;
    }
    let alive = true;
    Promise.resolve(listJobs())
      .then((list) => alive && setJobs(Array.isArray(list) ? list : []))
      .catch(() => alive && setJobs([]));
    return () => {
      alive = false;
    };
  }, []);

  // THE HOOK LIBRARY — the run-armed hooks are PRESSED from this, never typed.
  const [hookLib, setHookLib] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve(listHooks())
      .then((r) => alive && setHookLib((r && r.hooks) || []))
      .catch(() => alive && setHookLib([]));
    return () => {
      alive = false;
    };
  }, []);

  // ── per-definition edits, held until the save-back lands ──
  const [edited, setEdited] = useState({});
  const [savingCell, setSavingCell] = useState("");
  const [rowErr, setRowErr] = useState({});
  const [defSel, setDefSel] = useState("");

  const openSkill = (s) => typeof onOpenDoc === "function" && onOpenDoc(skillDoc(agentSel, s));
  const openJob = (j) =>
    typeof onOpenDoc === "function" &&
    onOpenDoc({
      kind: "job",
      jobId: j.id,
      path: j.dir ? `${j.dir}/job.md` : "",
      label: j.name && j.name !== j.id ? `${j.name} (${j.id})` : j.id,
      text: j.doc || "",
      orig: j.doc || "",
    });

  const textOf = (rowKey, orig) => (edited[rowKey] !== undefined ? edited[rowKey] : orig || "");
  const defRows = [
    ...(Array.isArray(skills) ? skills : []).map((s) => {
      const rowKey = `skill:${s.where}:${s.name}`;
      const text = textOf(rowKey, s.text);
      return {
        rowKey,
        kind: "skill",
        name: s.name,
        writable: s.writable !== false,
        text,
        parsed: workSettingsOf(text),
        save: (next) => saveSkill(agentSel, s.name, s.where, next),
        open: () => openSkill({ ...s, text }),
      };
    }),
    ...(Array.isArray(jobs) ? jobs : []).map((j) => {
      const rowKey = `job:${j.id}`;
      const text = textOf(rowKey, j.doc);
      return {
        rowKey,
        kind: "job",
        name: j.id,
        writable: true,
        text,
        parsed: workSettingsOf(text),
        save: (next) => saveJob({ id: j.id, doc: next }),
        open: () => openJob({ ...j, doc: text }),
      };
    }),
  ];

  // Patch one front-matter key in the definition's own text and save the whole document — the
  // document stays the single copy. Empty/false CLEARS the key back to the house rule.
  const commit = async (row, key, value) => {
    if (!row.writable) return;
    const cell = `${row.rowKey}:${key}`;
    const next = patchFrontMatter(row.text, key, value);
    if (next === row.text) return;
    setSavingCell(cell);
    setRowErr((e) => ({ ...e, [row.rowKey]: "" }));
    try {
      const res = await row.save(next);
      if (res && res.ok === false) throw new Error(res.error || "save refused");
      setEdited((m) => ({ ...m, [row.rowKey]: next }));
    } catch (err) {
      setRowErr((e) => ({ ...e, [row.rowKey]: err.message || "save failed" }));
    } finally {
      setSavingCell("");
    }
  };

  const commitLoop = async (row, body) => {
    if (!row.writable) return;
    const next = patchLoopContext(row.text, body);
    if (next === row.text) return;
    setSavingCell(`${row.rowKey}:loop`);
    setRowErr((e) => ({ ...e, [row.rowKey]: "" }));
    try {
      const res = await row.save(next);
      if (res && res.ok === false) throw new Error(res.error || "save refused");
      setEdited((m) => ({ ...m, [row.rowKey]: next }));
    } catch (err) {
      setRowErr((e) => ({ ...e, [row.rowKey]: err.message || "save failed" }));
    } finally {
      setSavingCell("");
    }
  };

  // ─────────────────────────── the words inside the sentences ───────────────────────────

  const choices = sourceChoices(kinds);
  const fieldOf = (key) => FIELDS.find((f) => f.key === key);

  // A NUMBER AS A WORD — underlined, sized to its digits, edited in place. Same write as the cog.
  const num = (key) => {
    const f = fieldOf(key);
    if (!f || !settings) return null;
    const v = settings[f.key];
    return (
      <span className={`p-tok${saving === key ? " p-tok--saving" : ""}`}>
        <input
          type="number"
          value={v}
          min={f.min}
          max={f.max}
          title={f.help}
          style={{ width: `${Math.max(2, String(v == null ? "" : v).length) + 2.6}ch` }}
          onWheel={(e) => e.currentTarget.blur()}
          onChange={(e) => send(patchFor(settings, f.key, e.target.value, choices))}
        />
      </span>
    );
  };

  // A CHOICE AS TWO WORDS — the live one emphasized, the other a press away. No checkbox anywhere.
  const either = (key, yesWord, noWord) => {
    const f = fieldOf(key);
    if (!f || !settings) return null;
    const cur = !!settings[key];
    const word = (val, label) => (
      <button
        type="button"
        className={`p-word${val === cur ? " p-word--on" : ""}`}
        title={f.help}
        onClick={() => val !== cur && send(patchFor(settings, key, val, choices))}
      >
        {label}
      </button>
    );
    return (
      <span className={`p-pair${saving === key ? " p-tok--saving" : ""}`}>
        {word(true, yesWord)}
        <i> · </i>
        {word(false, noWord)}
      </span>
    );
  };

  // A SET AS A LIST OF WORDS — the counted kinds, pressed on and off in the sentence itself.
  const sourceWords = () =>
    settings && (
      <span className={`p-setwords${saving === "sources" ? " p-tok--saving" : ""}`}>
        {choices.map((c) => (
          <button
            type="button"
            key={c.key}
            className={`p-word${(settings.sources || []).includes(c.key) ? " p-word--on" : " p-word--dim"}`}
            onClick={() => send(patchFor(settings, "sources", toggleSource(settings, c.key), choices))}
          >
            {c.label}
          </button>
        ))}
      </span>
    );

  const managerWords = () =>
    settings && (
      <span className={`p-setwords${saving === "managers" ? " p-tok--saving" : ""}`}>
        {(roster || []).map((id) => (
          <button
            type="button"
            key={id}
            className={`p-word${(settings.managers || []).includes(id) ? " p-word--on" : " p-word--dim"}`}
            onClick={() => send(patchFor(settings, "managers", toggleMember(settings, "managers", id), roster))}
          >
            {id}
          </button>
        ))}
        {/* a name set but gone from the roster still shows, marked — dropping it silently would
            rewrite his setting the next time he touched anything else here */}
        {(settings.managers || [])
          .filter((id) => roster && !roster.includes(id))
          .map((id) => (
            <button
              type="button"
              key={`gone-${id}`}
              className="p-word p-word--on p-word--gone"
              title="no such agent — press to take it back"
              onClick={() => send(patchFor(settings, "managers", toggleMember(settings, "managers", id), null))}
            >
              {id}
            </button>
          ))}
        {roster && !roster.length && <span className="p-faint">no agents defined to choose from</span>}
      </span>
    );

  // A FIELD THIS PAGE HAS NO SENTENCE FOR still gets a line — a new knob must never vanish.
  const strayLine = (f) => (
    <p key={f.key} className="p-stray">
      {f.kind === "toggle" && (
        <>
          {f.label}: {either(f.key, "yes", "no")}
        </>
      )}
      {UNITS[f.kind] !== undefined && (
        <>
          {f.label}: {num(f.key)} {UNITS[f.kind]}
        </>
      )}
      {f.kind === "sources" && (
        <>
          {f.label}: {sourceWords()}
        </>
      )}
      {(f.kind === "slots" || f.kind === "slot") && (
        <>
          {f.label}: {managerWords()}
        </>
      )}
      <span className="p-faint"> — {f.help}</span>
    </p>
  );
  const strays = FIELDS.filter((f) => !KNOWN_KEYS.includes(f.key));

  // ── per-skill numbers — uncontrolled, committed on blur/Enter; the faint placeholder IS the
  // house default, so what the skill actually uses is readable without scrolling up. ──
  const dflt = (k) => (settings && settings[k.defaultKey] != null ? settings[k.defaultKey] : null);
  const skillNum = (r, k) => {
    if (!k) return null;
    const raw = r.parsed.values[k.key];
    const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
    const def = dflt(k);
    const commitNum = (e) => {
      const v = String(e.target.value).trim();
      if (v === "") return commit(r, k.key, "");
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) return undefined;
      if (k.max != null) n = Math.min(k.max, n);
      if (k.min != null) n = Math.max(k.min, n);
      return commit(r, k.key, n);
    };
    return (
      <span className="p-tok">
        <input
          key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
          type="number"
          className={raw != null ? "p-num--own" : ""}
          min={k.min}
          max={k.max}
          disabled={disabled}
          defaultValue={raw == null ? "" : raw}
          placeholder={def == null ? "—" : String(def)}
          title={raw != null ? `its own — over the house ${def == null ? "rule" : `${def} ${k.unit}`}` : k.help}
          style={{ width: "5.2ch" }}
          onWheel={(e) => e.currentTarget.blur()}
          onBlur={commitNum}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
        />
      </span>
    );
  };

  const pickRows = picks
    ? Object.entries(picks)
        .filter(([, p]) => p)
        .map(([pc, p]) => ({
          project: pc,
          source: p.source || "",
          owner: p.owner || "",
          dueAt: Number(p.dueAt) || 0,
        }))
    : [];

  const sel = defRows.find((x) => x.rowKey === defSel) || defRows[0] || null;
  const skillExtras = PER_SKILL_NUDGE.filter((k) => !SKILL_SENTENCE_KEYS.includes(k.key));
  const byKey = (key) => PER_SKILL_NUDGE.find((k) => k.key === key);

  return (
    <div className="wlv-two-prose">
      <header className="p-lead">
        <h1>How work gets chased around here</h1>
        <p className="p-hint">
          Read it like a page, not a form. Every <span className="p-demo">underlined value</span> and every{" "}
          <span className="p-demoword">quiet word</span> is live — retype it or press it, and it saves itself.
        </p>
      </header>

      {/* ── the house rules — the chaser's defaults, written out as policy ── */}
      <section>
        <h2>The house rules</h2>
        {door === "asking" && <p className="p-absent">asking the shell…</p>}
        {door === "absent" && (
          <p className="p-absent">
            This shell has no nudge door yet — the harness half of it has not landed, so nothing set here would be
            read.
          </p>
        )}
        {door === "present" && settings && (
          <>
            <p>
              When a run with a source goes quiet with items left, its agent{" "}
              {either("on", "hears about it", "is left alone")}.
            </p>
            <p>
              The first word comes after {num("idleMin")} minutes of quiet, then another every {num("cooldownMin")}{" "}
              minutes, in cycles of {num("giveUpAfter")} — the last of a cycle is the final notice, then the count
              wraps and the chasing carries on until the run closes or is abandoned with a report attached.{" "}
              <span className="p-faint">A cycle of zero never nudges at all.</span>
            </p>
            <p>
              Past {num("ctxCeilingPct")}% of context fill the chaser holds its tongue, so a nudge never spends what
              the agent needs to finish.
            </p>
            <p>
              It only speaks up about runs from {sourceWords()} —{" "}
              <span className="p-faint">a session's own plan has no source and is never chased.</span>
            </p>
            <p>
              A subagent may sit silent for {num("subagentIdleMin")} minutes before whoever spawned it is told to
              look.{" "}
              <span className="p-faint">
                Silence is not a diagnosis — a thinking subagent is quiet and alive, so the word reports the elapsed
                time and never calls it stuck.
              </span>
            </p>
            {strays.map(strayLine)}
            <p className="p-sum">{summaryOf(settings, choices)}</p>
          </>
        )}
      </section>

      {/* ── your own list — a different clock from the run knobs, and it says so ── */}
      {door === "present" && settings && (
        <section>
          <h2>Your own list</h2>
          <p>
            Your top-level list may sit unchanged for {num("planStaleMin")} minutes before it pipes up about itself.{" "}
            <span className="p-faint">
              Being complete is no exemption — a finished list is not done, it is out of date. Idle holds it rather
              than triggering it, and zero keeps it quiet for good.
            </span>
          </p>
          <p>
            On the far side of a compaction — the one moment a summary has replaced your reasoning — it{" "}
            {either("planAfterCompaction", "says it again, contents and all", "stays quiet")}.
          </p>
          <p>
            Finished runs rest in the drawer for {num("keepHours")} hours before the janitor sweeps.{" "}
            <span className="p-faint">
              A run that died mid-list is never swept at any setting — where a procedure stopped is the record.
            </span>
          </p>
        </section>
      )}

      {/* ── who may hand work out — governance, not cadence, so it gets its own breath ── */}
      <section>
        <h2>Who may hand work out</h2>
        {door !== "present" ? (
          <p className="p-absent">No nudge door in this shell, so this cannot be read or set here.</p>
        ) : (
          <p>
            These agents may assign work to another — a correction or an assignment, either kind, to anybody:{" "}
            {managerWords()}. <span className="p-faint">None marked means nobody can.</span>
          </p>
        )}
      </section>

      {/* ── per skill — the definition speaks for itself, in its own document ── */}
      <section>
        <h2>Each skill speaks for itself</h2>
        <p className="p-faint p-scope">
          A skill or job may carry its own worklist manners in its own front matter — one file, shared by every agent
          that runs it. Anything left blank keeps the house rules above; the faint number in a blank is the rule it is
          actually using.
        </p>
        <p className="p-faint p-scope">
          The list is read through{" "}
          <select
            className="p-select"
            value={agentSel}
            onChange={(e) => {
              touchedRef.current = true;
              setAgentSel(e.target.value);
            }}
          >
            {(roster || []).map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
          's eyes — skills are the machine's; the pick only adds that agent's project-local ones, and jobs list
          regardless.
        </p>
        {agentSel && skillsAsked && skills === null && (
          <p className="p-absent">
            This shell's skills door can't answer for {agentSel} — an older harness, or no session.
          </p>
        )}
        {jobs === null && <p className="p-absent">This shell has no jobs door — jobs would list here.</p>}

        {defRows.length > 0 ? (
          <>
            <p className="p-index">
              {defRows.map((r, i) => {
                const own = PER_SKILL_NUDGE.some((k) => r.parsed.values[k.key] != null);
                const on = (defSel || defRows[0].rowKey) === r.rowKey;
                return (
                  <React.Fragment key={r.rowKey}>
                    {i > 0 && <span className="p-comma">, </span>}
                    <button
                      type="button"
                      className={`p-word p-name${on ? " p-name--on" : ""}`}
                      title={r.kind === "job" ? "a machine job" : "a skill"}
                      onClick={() => setDefSel(r.rowKey)}
                    >
                      {own && <span className="p-owndot" title="has manners of its own" />}
                      {r.name}
                      {r.kind === "job" && <sup className="p-kind">job</sup>}
                    </button>
                  </React.Fragment>
                );
              })}
            </p>

            {sel && (
              <div className="p-skill">
                <h3>
                  {sel.name}
                  <button type="button" className="p-open" onClick={sel.open}>
                    open its document →
                  </button>
                </h3>
                <p className="p-faint p-scope">
                  What's set here lands in the {sel.kind}'s own front matter — its settings, for every agent that runs
                  it.
                  {!sel.writable && " It ships with a kit: read it here, change it at its source."}
                </p>
                {rowErr[sel.rowKey] && <p className="p-err">the save was refused — {rowErr[sel.rowKey]}</p>}

                <p>
                  Its runs are{" "}
                  <span className={`p-pair${savingCell === `${sel.rowKey}:nudgeOff` ? " p-tok--saving" : ""}`}>
                    <button
                      type="button"
                      className={`p-word${sel.parsed.values.nudgeOff !== "true" ? " p-word--on" : ""}`}
                      disabled={!sel.writable || savingCell === `${sel.rowKey}:nudgeOff`}
                      onClick={() => commit(sel, "nudgeOff", null)}
                    >
                      chased like any other
                    </button>
                    <i> · </i>
                    <button
                      type="button"
                      className={`p-word${sel.parsed.values.nudgeOff === "true" ? " p-word--on" : ""}`}
                      disabled={!sel.writable || savingCell === `${sel.rowKey}:nudgeOff`}
                      onClick={() => commit(sel, "nudgeOff", true)}
                    >
                      never nudged
                    </button>
                  </span>
                  .{" "}
                  <span className="p-faint">
                    Never is a declared choice, stamped when each run opens — the run still shows and still closes the
                    ordinary ways.
                  </span>
                </p>
                <p>
                  It likes its first nudge after {skillNum(sel, byKey("nudgeIdleMin"))} minutes of quiet, another
                  every {skillNum(sel, byKey("nudgeCooldownMin"))} minutes, and none once the session is past{" "}
                  {skillNum(sel, byKey("nudgeCtxCeilingPct"))}% full.{" "}
                  <span className="p-faint">
                    Blanks keep the house rules — set 100% for a {sel.kind} that must be driven to the end even when
                    the session is nearly full.
                  </span>
                </p>
                {skillExtras.map((k) => (
                  <p key={k.key}>
                    {k.label}: {skillNum(sel, k)} {k.unit}. <span className="p-faint">{k.help}</span>
                  </p>
                ))}

                {milestonesOf(sel.text).length > 0 && (
                  <p>
                    It marks its road at{" "}
                    <span className="p-road">
                      {milestonesOf(sel.text).map((m, i) => (
                        <React.Fragment key={m}>
                          {i > 0 && <span className="p-arrow"> → </span>}
                          <span
                            className="p-post"
                            title={`declared by the ${sel.kind} itself — a run must carry an item with id="${m}"`}
                          >
                            {m}
                          </span>
                        </React.Fragment>
                      ))}
                    </span>
                    .{" "}
                    <span className="p-faint">
                      Its own fixed posts, declared in its document and read-only here — run-armed hooks can aim at
                      them.
                    </span>
                  </p>
                )}

                <p>
                  While a run of it is open, it arms{" "}
                  {hookLib === null ? (
                    <span className="p-faint">…reading the hook library</span>
                  ) : (
                    (() => {
                      const armed = hooksOf(sel.text);
                      const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
                      if (!names.length) return <span className="p-faint">nothing — the hook library is empty so far</span>;
                      return (
                        <span
                          className={`p-setwords${savingCell === `${sel.rowKey}:hooks` ? " p-tok--saving" : ""}`}
                        >
                          {names.map((n) => {
                            const h = (hookLib || []).find((x) => x.name === n);
                            const on = armed.includes(n);
                            return (
                              <button
                                type="button"
                                key={n}
                                className={`p-word${on ? " p-word--on" : " p-word--dim"}${h ? "" : " p-word--gone"}`}
                                disabled={!sel.writable || savingCell === `${sel.rowKey}:hooks`}
                                title={
                                  h
                                    ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}`
                                    : "not in the hook library — press to unarm"
                                }
                                onClick={() => {
                                  const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                                  commit(sel, "hooks", next.length ? next.join(", ") : null);
                                }}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </span>
                      );
                    })()
                  )}
                  .{" "}
                  <span className="p-faint">
                    Armed when the run opens, dead the moment it closes — press a name on or off; nobody's carry list
                    changes.
                  </span>
                </p>

                <p className="p-loopline">
                  And it carries this standing note on every turn of an open run — like system context, retired the
                  moment the run closes:
                </p>
                <textarea
                  key={`${sel.rowKey}:loop:${loopContextOf(sel.text) || ""}`}
                  className={`p-note${loopContextOf(sel.text) ? " p-note--set" : ""}`}
                  disabled={!sel.writable || savingCell === `${sel.rowKey}:loop`}
                  defaultValue={loopContextOf(sel.text) || ""}
                  placeholder={`nothing yet — e.g. "you are in planning mode: converge in the document, capture decisions as they land"`}
                  rows={3}
                  onBlur={(e) => commitLoop(sel, e.target.value)}
                />
                <p className="p-faint p-scope">
                  Saved into the document's own "Loop context" section — emptying it removes the section whole.
                </p>
              </div>
            )}
          </>
        ) : (agentSel && skillsAsked && Array.isArray(skills)) || Array.isArray(jobs) ? (
          <p className="p-absent">Nothing to list — no skills for this agent and no jobs on the machine.</p>
        ) : null}
      </section>

      {/* ── under watch right now — what the window can honestly read ── */}
      <section>
        <h2>Under watch right now</h2>
        {door === "absent" && (
          <p className="p-absent">No nudge door, so no picks to read — runs live in the chat band for now.</p>
        )}
        {door !== "absent" && picks === undefined && (
          <p className="p-absent">
            Run rows are derived from each session's event stream in the chat band — this shell sends no picks map,
            so there is no window door for runs yet.
          </p>
        )}
        {picks !== undefined && pickRows.length === 0 && (
          <p className="p-absent">Nothing — no run is being chased right now.</p>
        )}
        {pickRows.map((p) => {
          const eta = p.dueAt ? Math.ceil((p.dueAt - Date.now()) / 1000) : null;
          return (
            <p key={p.project} className="p-watch">
              In <strong>{p.project}</strong>, the next word goes to <strong>{p.owner || "—"}</strong>
              {p.source ? (
                <>
                  's <em className="p-src">{p.source}</em> run
                </>
              ) : (
                "'s run"
              )}{" "}
              —{" "}
              {eta == null ? (
                <span className="p-faint">no clock on it</span>
              ) : eta > 0 ? (
                <span className="p-eta">in about {eta}s</span>
              ) : (
                <span className="p-eta">due at the next idle tick</span>
              )}
              .
            </p>
          );
        })}
        {picks !== undefined && (
          <p className="p-faint p-scope">
            The full run rows — every open list, its items, its status line — live in the chat work band; the window
            has no door that lists them, so this page says only what the chaser reports.
          </p>
        )}
      </section>
    </div>
  );
};

export default WorklistProse;
