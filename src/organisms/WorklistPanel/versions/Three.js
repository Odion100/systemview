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
import "./three.scss";

export const NAME = "prose";

// THE PAGE SPEAKS ITS SETTINGS AS SENTENCES — "friendly, not a form." There is no grid of labelled
// rows anywhere on it: every knob is a word or a number INSIDE a sentence that says what the knob
// does, and pressing the word or editing the number IS the write. The sentence is the help text,
// the label and the control at once, so nothing has to be cross-read. Same doors, same validation,
// same patchers as the band's cog and the base panel — only the way it reads is new.
const C = "wlv-three-prose";

// The keys the prose below speaks in its own words. A field added to FIELDS later lands in the
// postscript at the end of the defaults section rather than vanishing — same discipline as the
// base panel's "a field in no group rides the cadence block".
const SPOKEN = new Set([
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
]);

const ThreeProse = ({ projectCode, agentId = null, onOpenDoc }) => {
  // ── THE CHASER'S KNOBS — window.systemview.nudge, read once; picks re-read on the 5s clock ──
  const [settings, setSettings] = useState(null);
  const [kinds, setKinds] = useState(null);
  const [door, setDoor] = useState("asking");
  const [saving, setSaving] = useState("");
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
    // Picks are a clock; the knobs are NOT re-read on it — a poll overwriting a mid-edit field is
    // the clobber the band never had.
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

  // ── THE ROSTER — the managers' choices, and the enumeration door the skills list reads through ──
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

  // WHICH AGENT the skills are listed through — a refinement, never a gate: the skill set is the
  // machine's, only a project-local dir varies by cwd, so the first roster entry seeds itself.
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

  const [skills, setSkills] = useState(null);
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

  // THE HOOK LIBRARY — enumerable, so hooks are PRESSED on and off, never typed.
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

  // ── PER-DEFINITION EDITS, held until the save-back lands ──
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
        where: s.where || "",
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
        where: "machine",
        writable: true,
        text,
        parsed: workSettingsOf(text),
        save: (next) => saveJob({ id: j.id, doc: next }),
        open: () => openJob({ ...j, doc: text }),
      };
    }),
  ];

  // Patch ONE front-matter key in the definition's own text and save the whole document —
  // null/""/false CLEARS the key (back to the default underneath). Refusals land on the passage.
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

  // ── THE SENTENCE PARTS — the inline controls the prose is written around ──

  const field = (key) => FIELDS.find((f) => f.key === key);
  const line = (keys = []) => `${C}__line${keys.includes(saving) ? ` ${C}__line--saving` : ""}`;

  // A number IN the sentence — the chaser's own, controlled, each change validated by patchFor.
  const num = (key, w = 4) => {
    const f = field(key);
    if (!f || !settings) return null;
    return (
      <input
        type="number"
        className={`${C}__num`}
        style={{ width: `${w}ch` }}
        min={f.min}
        max={f.max}
        value={settings[f.key]}
        title={f.help}
        onWheel={(e) => e.currentTarget.blur()}
        onChange={(e) => send(patchFor(settings, f.key, e.target.value, sourceChoices(kinds)))}
      />
    );
  };

  // A toggle AS A PHRASE — press the words and the sentence changes what it says.
  const phrase = (key, onText, offText) => {
    const f = field(key);
    if (!f || !settings) return null;
    return (
      <button
        type="button"
        className={`${C}__phrase`}
        title={`${f.help} — press to change`}
        onClick={() => send(patchFor(settings, key, !settings[key], sourceChoices(kinds)))}
      >
        {settings[key] ? onText : offText}
      </button>
    );
  };

  // The run kinds as pressable words — lit counts, dim does not.
  const sourceWords = () =>
    settings ? (
      <span className={`${C}__words`}>
        {sourceChoices(kinds).map((c) => (
          <button
            type="button"
            key={c.key}
            className={`${C}__word${(settings.sources || []).includes(c.key) ? ` ${C}__word--on` : ""}`}
            onClick={() => send(patchFor(settings, "sources", toggleSource(settings, c.key), sourceChoices(kinds)))}
          >
            {c.label}
          </button>
        ))}
      </span>
    ) : null;

  // A set-of-agents field as pressable names. A name set but gone from the roster still shows,
  // marked — dropping it silently would rewrite his setting behind his back.
  const memberWords = (key) =>
    settings ? (
      <span className={`${C}__words`}>
        {(roster || []).map((id) => (
          <button
            type="button"
            key={id}
            className={`${C}__word${(settings[key] || []).includes(id) ? ` ${C}__word--on` : ""}`}
            onClick={() => send(patchFor(settings, key, toggleMember(settings, key, id), roster))}
          >
            {id}
          </button>
        ))}
        {(settings[key] || [])
          .filter((id) => roster && !roster.includes(id))
          .map((id) => (
            <button
              type="button"
              key={`gone-${id}`}
              className={`${C}__word ${C}__word--on ${C}__word--gone`}
              onClick={() => send(patchFor(settings, key, toggleMember(settings, key, id), null))}
            >
              {id} — no such agent
            </button>
          ))}
      </span>
    ) : null;

  // A FIELD THE PROSE DOES NOT KNOW YET — rendered generically in the postscript so a new knob in
  // FIELDS surfaces here the day it lands instead of vanishing.
  const genericControl = (f) => {
    if (!settings) return null;
    if (f.kind === "toggle") return phrase(f.key, "on", "off");
    if (UNITS[f.kind] !== undefined)
      return (
        <>
          {num(f.key)} {UNITS[f.kind]}
        </>
      );
    if (f.kind === "slot")
      return (
        <select
          className={`${C}__sel`}
          value={settings[f.key] || ""}
          onChange={(e) => send(patchFor(settings, f.key, e.target.value, sourceChoices(kinds)))}
        >
          <option value="">nobody</option>
          {settings[f.key] && roster && !roster.includes(settings[f.key]) ? (
            <option value={settings[f.key]}>{settings[f.key]} — no such agent</option>
          ) : null}
          {(roster || []).map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      );
    if (f.kind === "slots") return memberWords(f.key);
    if (f.kind === "sources") return sourceWords();
    return null;
  };
  const leftovers = FIELDS.filter((f) => !SPOKEN.has(f.key));

  // ── PER-SKILL sentence parts ──

  const dflt = (k) => (settings && settings[k.defaultKey] != null ? settings[k.defaultKey] : null);

  // A skill's own number — a fill-in blank in the sentence. Empty shows the default it reads as the
  // placeholder; a set value is its own and reads solid. Commits on blur/Enter, one write.
  const skillNum = (r, k, w = 4) => {
    const raw = r.parsed.values[k.key];
    const def = dflt(k);
    const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
    const commitNum = (e) => {
      const v = String(e.target.value).trim();
      if (v === "") return commit(r, k.key, "");
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) return;
      if (k.max != null) n = Math.min(k.max, n);
      if (k.min != null) n = Math.max(k.min, n);
      return commit(r, k.key, n);
    };
    return (
      <input
        key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
        type="number"
        className={`${C}__num${raw != null ? ` ${C}__num--own` : ` ${C}__num--blank`}`}
        style={{ width: `${w}ch` }}
        min={k.min}
        max={k.max}
        disabled={disabled}
        defaultValue={raw == null ? "" : raw}
        placeholder={def == null ? "—" : String(def)}
        title={raw != null ? `its own — the default underneath is ${def == null ? "unset" : `${def} ${k.unit}`}` : k.help}
        onBlur={commitNum}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.target.blur();
        }}
        onWheel={(e) => e.currentTarget.blur()}
      />
    );
  };

  // The parenthetical after a skill number — says out loud whether the value is its own or the
  // default's, so the fallback the run actually uses is never a secret.
  const ann = (r, k) => {
    const raw = r.parsed.values[k.key];
    const def = dflt(k);
    return raw == null ? (
      <span className={`${C}__aside`}> (blank — it reads the default)</span>
    ) : (
      <span className={`${C}__aside`}> (its own; the default is {def == null ? "unset" : `${def} ${k.unit}`})</span>
    );
  };

  // Does this definition say anything of its own? Marks its name in the index.
  const hasOwnVoice = (r) =>
    PER_SKILL_NUDGE.some((k) => r.parsed.values[k.key] != null) ||
    r.parsed.values.nudgeOff === "true" ||
    hooksOf(r.text).length > 0 ||
    !!loopContextOf(r.text);

  const selRow = defRows.find((x) => x.rowKey === defSel) || defRows[0] || null;

  const pickRows = picks
    ? Object.entries(picks)
        .filter(([, p]) => p)
        .map(([pc, p]) => ({ project: pc, source: p.source || "", owner: p.owner || "", dueAt: Number(p.dueAt) || 0 }))
    : [];

  // ── THE PAGE — one scroll, five passages, no grid anywhere ──
  return (
    <div className={C}>
      <header className={`${C}__top`}>
        <h2 className={`${C}__title`}>The chase, in plain words</h2>
        <p className={`${C}__standing`}>
          {door === "present"
            ? summaryOf(settings, sourceChoices(kinds))
            : door === "asking"
              ? "asking the shell…"
              : "this shell has no nudge door yet"}
        </p>
        <p className={`${C}__lead`}>
          Every underlined word and number below is a setting — press or edit it where it stands, and it saves as
          you go. Same doors as the chat band&apos;s cog, so the two surfaces can never disagree.
        </p>
      </header>

      {/* ── HOW EVERY RUN IS CHASED — the defaults, spoken ── */}
      <section className={`${C}__passage`}>
        <h3 className={`${C}__h`}>How every run is chased</h3>
        <p className={`${C}__sub`}>the defaults — what a run uses when its own procedure says nothing</p>
        {door !== "present" ? (
          <p className={`${C}__absent`}>
            {door === "asking"
              ? "Still asking the shell…"
              : "This shell has no nudge door yet — the harness half of it has not landed, so nothing set here would be read."}
          </p>
        ) : (
          <>
            <p className={line(["on"])}>
              Unfinished runs {phrase("on", "are chased", "are left alone")}
              {settings.on
                ? " — when one goes quiet with items left, its agent is told."
                : " — nobody is nudged about anything, however long a run sits."}
            </p>
            <p className={line(["idleMin", "cooldownMin", "giveUpAfter"])}>
              A run gets its first nudge after {num("idleMin")} minutes of quiet, then another every {num("cooldownMin")}{" "}
              minutes, in rounds of {num("giveUpAfter", 3.5)} — the last of a round is the final notice, then the count
              wraps and it keeps going until the run closes or is abandoned with a report attached. A round of zero never
              nudges at all.
            </p>
            <p className={line(["ctxCeilingPct"])}>
              The chaser holds its tongue once a session is more than {num("ctxCeilingPct", 3.5)}% full — a nudge there
              would spend what the agent needs to finish.
            </p>
            <p className={line(["sources"])}>
              Only runs born from {sourceWords()} count.{" "}
              <span className={`${C}__aside`}>
                dim kinds are off — press a word to change it. Your own top-level plan has no source and is never chased.
              </span>
            </p>
            <p className={line(["subagentIdleMin"])}>
              A subagent may work in silence for {num("subagentIdleMin")} minutes before its owner is told to look —
              silence is not a diagnosis, so the nudge reports the elapsed time and never calls it stuck.
            </p>
            <p className={line(["planStaleMin", "planAfterCompaction"])}>
              Your own top-level list speaks up after {num("planStaleMin")} minutes unchanged — zero keeps it quiet, and
              being finished is no exemption, a finished list is just out of date. After a compaction it{" "}
              {phrase("planAfterCompaction", "says it again", "stays quiet")}.{" "}
              <span className={`${C}__aside`}>
                that is the one moment a summary has replaced the reasoning and the list is the only record left — but it
                arrives as a turn nobody asked for.
              </span>
            </p>
            <p className={line(["keepHours"])}>
              Finished runs rest in the drawer for {num("keepHours")} hours before the janitor sweeps them — the one
              knob here that deletes something. A run that died mid-list is never swept at any setting; where a procedure
              stopped is the record.
            </p>
            {leftovers.length > 0 && (
              <div className={`${C}__postscript`}>
                <p className={`${C}__sub`}>and the newer knobs, not yet given a sentence of their own:</p>
                {leftovers.map((f) => (
                  <p className={line([f.key])} key={f.key}>
                    {f.label}: {genericControl(f)} <span className={`${C}__aside`}>{f.help}</span>
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* ── HANDING WORK AROUND — governance, apart from the cadence on purpose ── */}
      <section className={`${C}__passage`}>
        <h3 className={`${C}__h`}>Handing work around</h3>
        <p className={`${C}__sub`}>who may assign work to another agent — a correction or an assignment; not a nudge setting, its own concern</p>
        {door !== "present" ? (
          <p className={`${C}__absent`}>No nudge door in this shell, so this cannot be read or set here.</p>
        ) : roster !== null && !roster.length && !(settings.managers || []).length ? (
          <p className={`${C}__line`}>No agents are defined yet, so there is nobody to pick.</p>
        ) : (
          <p className={line(["managers"])}>
            These agents may hand work to another: {memberWords("managers")}{" "}
            <span className={`${C}__aside`}>
              press a name on or off — any of them can assign either kind to anybody, and none lit means nobody can.
            </span>
          </p>
        )}
      </section>

      {/* ── EACH PROCEDURE, AT ITS OWN PACE — per SKILL, for every agent that runs it ── */}
      <section className={`${C}__passage`}>
        <h3 className={`${C}__h`}>Each procedure, at its own pace</h3>
        <p className={`${C}__sub`}>
          a skill or job may carry its own settings in its own document — one file, shared by every agent that runs
          it; anything left blank reads the defaults above
        </p>
        <p className={`${C}__seenby`}>
          listing skills as{" "}
          <select
            className={`${C}__sel`}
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
          </select>{" "}
          sees them — skills are the machine&apos;s; this only adds that agent&apos;s project-local ones, and jobs list
          regardless.
        </p>
        {agentSel && skillsAsked && skills === null && (
          <p className={`${C}__absent`}>This shell&apos;s skills door can&apos;t answer for {agentSel} — an older harness, or no session.</p>
        )}
        {jobs === null && <p className={`${C}__absent`}>This shell has no jobs door — jobs would list here.</p>}
        {defRows.length > 0 ? (
          <>
            <div className={`${C}__index`}>
              {defRows.map((r) => {
                const on = selRow && selRow.rowKey === r.rowKey;
                return (
                  <button
                    type="button"
                    key={r.rowKey}
                    className={`${C}__ix${on ? ` ${C}__ix--on` : ""}`}
                    onClick={() => setDefSel(r.rowKey)}
                    title={r.kind === "job" ? "a machine job" : "a skill"}
                  >
                    {hasOwnVoice(r) ? <span className={`${C}__ixdot`} title="says something of its own" /> : null}
                    {r.name}
                    {r.kind === "job" ? <span className={`${C}__ixtag`}>job</span> : null}
                  </button>
                );
              })}
            </div>
            {selRow && (
              <article className={`${C}__story${selRow.writable ? "" : ` ${C}__story--ro`}`}>
                <p className={`${C}__line`}>
                  <strong className={`${C}__name`}>{selRow.name}</strong> is{" "}
                  {selRow.kind === "job" ? "a machine job" : "a skill"}, and what follows is its own say — written into
                  its document, for every agent that runs it.{" "}
                  <button type="button" className={`${C}__open`} onClick={selRow.open}>
                    read the document →
                  </button>
                </p>
                {!selRow.writable && (
                  <p className={`${C}__aside`}>It ships in a kit, so it is read-only here — edit it at its source.</p>
                )}
                {rowErr[selRow.rowKey] ? <p className={`${C}__err`}>couldn&apos;t save — {rowErr[selRow.rowKey]}</p> : null}

                <p className={`${C}__line`}>
                  Its runs{" "}
                  <button
                    type="button"
                    className={`${C}__phrase`}
                    disabled={!selRow.writable || savingCell === `${selRow.rowKey}:nudgeOff`}
                    title="press to change — a declared choice, stamped when each run opens"
                    onClick={() => commit(selRow, "nudgeOff", selRow.parsed.values.nudgeOff === "true" ? null : true)}
                  >
                    {selRow.parsed.values.nudgeOff === "true" ? "are never nudged" : "are chased like any other"}
                  </button>
                  {selRow.parsed.values.nudgeOff === "true" ? (
                    <span className={`${C}__aside`}>
                      {" "}
                      — stamped at each run&apos;s birth; the run still shows and still closes the ordinary ways.
                    </span>
                  ) : (
                    "."
                  )}
                </p>
                <p className={`${C}__line`}>
                  They sit {skillNum(selRow, PER_SKILL_NUDGE[0])} minutes quiet before the first nudge
                  {ann(selRow, PER_SKILL_NUDGE[0])}, then hear another every {skillNum(selRow, PER_SKILL_NUDGE[1])} minutes
                  {ann(selRow, PER_SKILL_NUDGE[1])}.
                </p>
                <p className={`${C}__line`}>
                  Nudging stops once the session passes {skillNum(selRow, PER_SKILL_NUDGE[2], 3.5)}% full
                  {ann(selRow, PER_SKILL_NUDGE[2])} — 100 drives it to the very end regardless of fill, which is how
                  context-maintenance gets its last item to trigger the compaction.
                </p>

                {milestonesOf(selRow.text).length > 0 && (
                  <p className={`${C}__line`}>
                    Along the way it promises{" "}
                    <span className={`${C}__words`}>
                      {milestonesOf(selRow.text).map((m) => (
                        <span
                          key={m}
                          className={`${C}__post`}
                          title={`declared by the ${selRow.kind} itself — a run must carry an item with id="${m}"`}
                        >
                          {m}
                        </span>
                      ))}
                    </span>{" "}
                    <span className={`${C}__aside`}>
                      — its own fixed posts, declared in its document and read-only here; run-armed hooks can aim at them.
                    </span>
                  </p>
                )}

                <p className={`${C}__line`}>
                  While one of its runs is open, these hooks stand armed:{" "}
                  {hookLib === null ? (
                    <span className={`${C}__aside`}>reading the hook library…</span>
                  ) : (
                    (() => {
                      const armed = hooksOf(selRow.text);
                      const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
                      if (!names.length) return <span className={`${C}__aside`}>none — the hook library is empty.</span>;
                      return (
                        <span className={`${C}__words`}>
                          {names.map((n) => {
                            const h = (hookLib || []).find((x) => x.name === n);
                            const on = armed.includes(n);
                            return (
                              <button
                                type="button"
                                key={n}
                                className={`${C}__word${on ? ` ${C}__word--on` : ""}${h ? "" : ` ${C}__word--gone`}`}
                                disabled={!selRow.writable || savingCell === `${selRow.rowKey}:hooks`}
                                title={h ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "not in the hook library — press to unarm"}
                                onClick={() => {
                                  const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                                  commit(selRow, "hooks", next.length ? next.join(", ") : null);
                                }}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </span>
                      );
                    })()
                  )}{" "}
                  <span className={`${C}__aside`}>
                    press to arm or disarm — armed when the run opens, dead the moment it closes; nobody&apos;s carry list
                    is touched.
                  </span>
                </p>

                <p className={`${C}__line ${C}__line--loop`}>
                  And it carries this standing word into every turn of its run
                  <span className={`${C}__aside`}> — like system context, alive only while the run is:</span>
                </p>
                <textarea
                  key={`${selRow.rowKey}:loop:${loopContextOf(selRow.text) || ""}`}
                  className={`${C}__loop${loopContextOf(selRow.text) ? ` ${C}__loop--set` : ""}`}
                  disabled={!selRow.writable || savingCell === `${selRow.rowKey}:loop`}
                  defaultValue={loopContextOf(selRow.text) || ""}
                  placeholder="nothing yet — write it here, e.g. “you are in planning mode: converge in the document, capture decisions as they land”"
                  rows={3}
                  onBlur={(e) => commitLoop(selRow, e.target.value)}
                />
                <p className={`${C}__aside`}>
                  saved into the document&apos;s own “Loop context” section when you click away — emptying it removes the
                  section whole.
                </p>
              </article>
            )}
          </>
        ) : (agentSel && skillsAsked && Array.isArray(skills)) || Array.isArray(jobs) ? (
          <p className={`${C}__absent`}>Nothing to list — no skills for this agent and no jobs on the machine.</p>
        ) : null}
      </section>

      {/* ── ON THE CLOCK RIGHT NOW — what the window can honestly read ── */}
      <section className={`${C}__passage`}>
        <h3 className={`${C}__h`}>On the clock right now</h3>
        <p className={`${C}__sub`}>the chaser&apos;s next pick per project — the one run it will nudge</p>
        {door === "absent" && (
          <p className={`${C}__absent`}>No nudge door, so no picks to read — runs are read in the chat band; no window door yet.</p>
        )}
        {door !== "absent" && picks === undefined && (
          <p className={`${C}__absent`}>
            This shell sends no picks map — the full run rows are derived from each session&apos;s event stream in the
            chat band, and there is no window door for runs yet.
          </p>
        )}
        {picks !== undefined && pickRows.length === 0 && (
          <p className={`${C}__line`}>Nothing — no run is being chased right now.</p>
        )}
        {pickRows.map((p) => {
          const eta = p.dueAt ? Math.ceil((p.dueAt - Date.now()) / 1000) : null;
          return (
            <p key={p.project} className={`${C}__line`}>
              In <strong className={`${C}__name`}>{p.project}</strong>
              {projectCode && p.project === projectCode ? " (this window)" : ""}, the next nudge goes to{" "}
              <strong className={`${C}__name`}>{p.owner || "—"}</strong> for its <em>{p.source || "—"}</em> run —{" "}
              {eta == null ? "no clock on it" : eta > 0 ? `due in ~${eta}s` : "due now, on the next idle tick"}.
            </p>
          );
        })}
        {picks !== undefined && (
          <p className={`${C}__aside`}>
            The full run rows — every open list, its items, its status line — live in the chat work band, derived from
            each session&apos;s event stream; this page shows only what the chaser reports.
          </p>
        )}
      </section>
    </div>
  );
};

export default ThreeProse;
