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
import "./one.scss";

export const NAME = "prose";

// PROSE — the settings page as sentences, not a form.
//
// Every knob the old page held in rows and cards is here as a word inside a sentence that says
// what the knob DOES: the numbers are fill-in blanks you click into, the toggles are a pair of
// words you press between, the sets are small pills living inside the line that explains them.
// The help text is gone because the sentence IS the help — a label + input + help-string triple
// was three fragments of one thought, and this page just writes the thought down.
//
// Same doors, same validation, same writes as WorklistPanel: window.systemview.nudge through
// patchFor for the defaults; the definition's own front matter through patchFrontMatter for the
// per-skill settings; the document's Loop context section through patchLoopContext. Nothing new
// can be set here that the other surface couldn't — only the reading changed.

// The sentences below name these keys; any FIELD the module grows later that no sentence has
// claimed yet renders in a trailing "Also" line, so a new knob is never silently unreachable.
const COVERED = new Set([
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

const PSN = {};
PER_SKILL_NUDGE.forEach((k) => {
  PSN[k.key] = k;
});
const PSN_NAMED = ["nudgeIdleMin", "nudgeCooldownMin", "nudgeCtxCeilingPct"];

const One = ({ projectCode, agentId = null, onOpenDoc }) => {
  // ── the chaser's defaults — same door as the band's cog ──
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
    // The picks are a clock and refresh; the knobs are read once — a poll overwriting the blank
    // he is mid-typing in is the clobber the band never had.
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

  // ── the roster — manager pills, and the door the skills list is read through ──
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

  // ── per-definition settings — skills seed themselves, the agent pick is only a refinement ──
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

  // The hook library — enumerable, so the hooks are PRESSED, never typed.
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

  // ── the sentence pieces — blanks, word-pairs and pills, all wired to the same writes ──

  const fieldOf = (key) => FIELDS.find((f) => f.key === key);

  // A fill-in blank: the number sits in the line, commits on blur or Enter — one write, never
  // one per keystroke, and patchFor still clamps and refuses a no-change write.
  const num = (key) => {
    const f = fieldOf(key);
    if (!f || !settings) return <span>—</span>;
    const cur = settings[key];
    const shown = cur == null ? "" : String(cur);
    return (
      <span className={`one-num${saving === key ? " one-num--saving" : ""}`} title={f.help}>
        <input
          key={`${key}:${shown}`}
          type="number"
          min={f.min}
          max={f.max}
          defaultValue={shown}
          style={{ width: `${Math.max(2, shown.length || 1) + 1.6}ch` }}
          onWheel={(e) => e.currentTarget.blur()}
          onBlur={(e) => send(patchFor(settings, key, e.target.value, sourceChoices(kinds)))}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
        />
      </span>
    );
  };

  // A pair of words to press between — the toggle, without the checkbox.
  const flip = (key, yesWord, noWord) => {
    const f = fieldOf(key);
    if (!f || !settings) return <span>—</span>;
    const val = !!settings[key];
    const word = (label, target) => (
      <button
        type="button"
        className={`one-word${val === target ? " one-word--on" : ""}${saving === key ? " one-word--saving" : ""}`}
        title={f.help}
        onClick={() => {
          if (val !== target) send(patchFor(settings, key, target, sourceChoices(kinds)));
        }}
      >
        {label}
      </button>
    );
    return (
      <span className="one-flip">
        {word(yesWord, true)}
        <i>·</i>
        {word(noWord, false)}
      </span>
    );
  };

  const sourcePills = () => (
    <span className="one-chips">
      {sourceChoices(kinds).map((c) => (
        <button
          type="button"
          key={c.key}
          className={`one-chip${(settings.sources || []).includes(c.key) ? " one-chip--on" : ""}`}
          onClick={() => send(patchFor(settings, "sources", toggleSource(settings, c.key), sourceChoices(kinds)))}
        >
          {c.label}
        </button>
      ))}
    </span>
  );

  const memberPills = (key) => {
    const cur = Array.isArray(settings[key]) ? settings[key] : [];
    return (
      <span className="one-chips">
        {(roster || []).map((id) => (
          <button
            type="button"
            key={id}
            className={`one-chip${cur.includes(id) ? " one-chip--on" : ""}`}
            onClick={() => send(patchFor(settings, key, toggleMember(settings, key, id), roster))}
          >
            {id}
          </button>
        ))}
        {/* a name set but gone from the roster still shows, marked — dropping it silently would
            rewrite his setting the next time he pressed anything else here */}
        {cur
          .filter((id) => roster && !roster.includes(id))
          .map((id) => (
            <button
              type="button"
              key={`gone-${id}`}
              className="one-chip one-chip--on one-chip--gone"
              onClick={() => send(patchFor(settings, key, toggleMember(settings, key, id), null))}
            >
              {id} — no such agent
            </button>
          ))}
        {roster && !roster.length ? <span className="one-dim">no agents defined to choose from</span> : null}
      </span>
    );
  };

  const slotSelect = (key) => (
    <select
      className="one-select"
      value={settings[key] || ""}
      onChange={(e) => send(patchFor(settings, key, e.target.value, sourceChoices(kinds)))}
    >
      <option value="">nobody</option>
      {settings[key] && roster && !roster.includes(settings[key]) ? (
        <option value={settings[key]}>{settings[key]} — no such agent</option>
      ) : null}
      {(roster || []).map((id) => (
        <option key={id} value={id}>
          {id}
        </option>
      ))}
    </select>
  );

  // Any field no sentence has claimed yet — rendered plainly so nothing is ever unreachable.
  const leftovers = FIELDS.filter((f) => !COVERED.has(f.key));
  const genericControl = (f) => {
    if (f.kind === "toggle") return flip(f.key, "on", "off");
    if (UNITS[f.kind] !== undefined)
      return (
        <>
          {num(f.key)}
          {UNITS[f.kind] ? ` ${UNITS[f.kind]}` : ""}
        </>
      );
    if (f.kind === "sources") return sourcePills();
    if (f.kind === "slots") return memberPills(f.key);
    if (f.kind === "slot") return slotSelect(f.key);
    return null;
  };

  // The per-skill blank: empty reads the default, which sits right there as the placeholder —
  // the value the skill actually USES is visible without scrolling up. A set value underlines
  // solid: an override you can see at a glance, and clear to fall back.
  const skillNum = (r, k) => {
    const raw = r.parsed.values[k.key];
    const def = settings && settings[k.defaultKey] != null ? settings[k.defaultKey] : null;
    const disabled = !r.writable || savingCell === `${r.rowKey}:${k.key}`;
    const shown = raw == null ? (def == null ? "" : String(def)) : String(raw);
    return (
      <span
        className={`one-num${raw != null ? " one-num--override" : ""}${savingCell === `${r.rowKey}:${k.key}` ? " one-num--saving" : ""}`}
        title={
          raw != null
            ? `its own — overrides the default (${def == null ? "unset" : `${def} ${k.unit}`}); clear it to fall back`
            : k.help
        }
      >
        <input
          key={`${r.rowKey}:${k.key}:${raw == null ? "" : raw}`}
          type="number"
          min={k.min}
          max={k.max}
          disabled={disabled}
          defaultValue={raw == null ? "" : raw}
          placeholder={def == null ? "—" : String(def)}
          style={{ width: `${Math.max(2, shown.length || 1) + 1.6}ch` }}
          onWheel={(e) => e.currentTarget.blur()}
          onBlur={(e) => {
            const v = String(e.target.value).trim();
            if (v === "") return commit(r, k.key, "");
            let n = Math.round(Number(v));
            if (!Number.isFinite(n)) return undefined;
            if (k.max != null) n = Math.min(k.max, n);
            if (k.min != null) n = Math.max(k.min, n);
            return commit(r, k.key, n);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
        />
      </span>
    );
  };

  const hookPills = (r) => {
    if (hookLib === null) return <span className="one-dim">(reading the hook library…)</span>;
    const armed = hooksOf(r.text);
    const names = [...new Set([...(hookLib || []).map((h) => h.name), ...armed])];
    if (!names.length) return <span className="one-dim">nothing — the hook library is empty</span>;
    return (
      <span className="one-chips">
        {names.map((n) => {
          const h = (hookLib || []).find((x) => x.name === n);
          const on = armed.includes(n);
          return (
            <button
              type="button"
              key={n}
              className={`one-chip${on ? " one-chip--on" : ""}${h ? "" : " one-chip--gone"}`}
              disabled={!r.writable || savingCell === `${r.rowKey}:hooks`}
              title={h ? `on ${h.on}${h.note ? ` — ${h.note}` : ""}` : "not in the hook library — press to unarm"}
              onClick={() => {
                const next = on ? armed.filter((x) => x !== n) : [...armed, n];
                commit(r, "hooks", next.length ? next.join(", ") : null);
              }}
            >
              {n}
            </button>
          );
        })}
      </span>
    );
  };

  const pickRows = picks
    ? Object.entries(picks)
        .filter(([, p]) => p)
        .map(([pc, p]) => ({ project: pc, source: p.source || "", owner: p.owner || "", dueAt: Number(p.dueAt) || 0 }))
    : [];

  const picked = defRows.find((x) => x.rowKey === defSel) || defRows[0];
  const extraPsn = PER_SKILL_NUDGE.filter((k) => !PSN_NAMED.includes(k.key));

  return (
    <div className="wlv-one-prose">
      <header className="one-hero">
        <div className="one-kicker">the worklist</div>
        <h1>How work gets chased.</h1>
        {door === "present" ? (
          <p className="one-standing">{summaryOf(settings, sourceChoices(kinds))}</p>
        ) : (
          <p className="one-standing one-standing--dim">
            {door === "asking"
              ? "asking the shell…"
              : "this shell has no nudge door yet — nothing set here would be read"}
          </p>
        )}
      </header>

      {/* ── the defaults, told as what they do — same fields, same door as the band's cog ── */}
      <section className="one-sect">
        <h2>The chase</h2>
        {door !== "present" ? (
          <p className="one-dim">
            {door === "asking"
              ? "Asking the shell…"
              : "The harness half of the nudge door hasn’t landed in this shell, so there is nothing to read or set here yet."}
          </p>
        ) : (
          <>
            <p>
              Chasing unfinished runs is {flip("on", "on", "off")}. A run that falls quiet is left alone for{" "}
              {num("idleMin")} minutes before its first nudge, then nudged again every {num("cooldownMin")} minutes
              until somebody comes back to it.
            </p>
            <p>
              Nudges come in cycles of {num("giveUpAfter")} — the last of each cycle is the final notice, then the
              count wraps and the chase carries on until the run closes, or is abandoned with a report attached. Zero
              never nudges.
            </p>
            <p>
              Past {num("ctxCeilingPct")}% context fill the chaser holds its tongue — a nudge there would spend what
              the agent needs to finish.
            </p>
            <p>
              Only runs born from {sourcePills()} count. Your own session plan has no source, and is never chased.
            </p>
            <p>
              A subagent may sit silent for {num("subagentIdleMin")} minutes before its owner is told to look. Silence
              is not a diagnosis — a subagent thinking is quiet and alive, so the nudge reports the time and never
              calls it stuck.
            </p>
          </>
        )}
      </section>

      {door === "present" && (
        <section className="one-sect">
          <h2>Your own list</h2>
          <p>
            Your top-level list may sit unchanged for {num("planStaleMin")} minutes before it says what it is — being
            complete is not an exemption; a finished list is not done, it is out of date. Zero keeps it quiet. After a
            compaction it {flip("planAfterCompaction", "repeats itself", "stays quiet")}, the one moment a summary has
            replaced your reasoning and the list is the only record left.
          </p>
          <p>
            Finished runs stay in the drawer for {num("keepHours")} hours before the janitor sweeps them out. A run
            that died mid-list is never swept, at any setting — where a procedure stopped is the record.
          </p>
        </section>
      )}

      {door === "present" && (
        <section className="one-sect">
          <h2>Who may hand out work</h2>
          <p>
            {memberPills("managers")}
          </p>
          <p className="one-aside">
            Press a name and that agent may assign work to any other — a correction, or an assignment. None pressed
            means nobody can. This is a who, not a when: it lives apart from the clocks above on purpose.
          </p>
          {leftovers.length > 0 && (
            <div className="one-also">
              {leftovers.map((f) => (
                <p key={f.key}>
                  Also: {f.label} is {genericControl(f)} — {f.help}
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── each skill, its own chase — written into the document’s own front matter ── */}
      <section className="one-sect">
        <h2>Each skill, its own chase</h2>
        <p className="one-aside">
          A setting here lands in the skill’s or job’s own document, so it holds for every agent that runs it — the
          skills are the machine’s, not any one agent’s. Blank means it reads the defaults above, shown faint right in
          the blank. Seen through{" "}
          <select
            className="one-select"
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
          — the pick only adds that agent’s project-local skills; jobs list regardless.
        </p>

        {agentSel && skillsAsked && skills === null && (
          <p className="one-dim">This shell’s skills door can’t answer for {agentSel} — an older harness, or no session.</p>
        )}
        {jobs === null && <p className="one-dim">This shell has no jobs door — jobs would list here too.</p>}

        {defRows.length > 0 ? (
          <>
            <div className="one-skills">
              {defRows.map((r) => {
                const over = PER_SKILL_NUDGE.some((k) => r.parsed.values[k.key] != null);
                const on = (defSel || defRows[0].rowKey) === r.rowKey;
                return (
                  <button
                    type="button"
                    key={r.rowKey}
                    className={`one-skillchip${on ? " one-skillchip--on" : ""}`}
                    onClick={() => setDefSel(r.rowKey)}
                    title={r.kind === "job" ? "a machine job" : "a skill"}
                  >
                    {over ? <span className="one-dot" title="has its own settings" /> : null}
                    {r.name}
                    {r.kind === "job" ? <span className="one-tag">job</span> : null}
                  </button>
                );
              })}
            </div>

            {picked && (
              <div className={`one-skill${picked.writable ? "" : " one-skill--ro"}`}>
                <h3>
                  {picked.name}
                  {picked.kind === "job" ? <span className="one-tag">job</span> : null}
                  <button type="button" className="one-link" onClick={picked.open}>
                    read its document →
                  </button>
                </h3>
                {!picked.writable && (
                  <p className="one-aside">A shipped kit — readable here, edited at its source.</p>
                )}
                {rowErr[picked.rowKey] ? <p className="one-err">the save was refused — {rowErr[picked.rowKey]}</p> : null}

                <p>
                  Runs of this {picked.kind} are{" "}
                  <span className="one-flip">
                    <button
                      type="button"
                      className={`one-word${picked.parsed.values.nudgeOff !== "true" ? " one-word--on" : ""}`}
                      disabled={!picked.writable || savingCell === `${picked.rowKey}:nudgeOff`}
                      onClick={() => commit(picked, "nudgeOff", null)}
                    >
                      chased
                    </button>
                    <i>·</i>
                    <button
                      type="button"
                      className={`one-word${picked.parsed.values.nudgeOff === "true" ? " one-word--on" : ""}`}
                      disabled={!picked.writable || savingCell === `${picked.rowKey}:nudgeOff`}
                      onClick={() => commit(picked, "nudgeOff", true)}
                    >
                      never nudged
                    </button>
                  </span>
                  {picked.parsed.values.nudgeOff === "true"
                    ? " — a declared choice, stamped when each run opens; the run still shows and still closes the ordinary ways."
                    : "."}{" "}
                  {PSN.nudgeIdleMin && PSN.nudgeCooldownMin && PSN.nudgeCtxCeilingPct ? (
                    <>
                      Its first nudge comes after {skillNum(picked, PSN.nudgeIdleMin)} minutes of quiet, then every{" "}
                      {skillNum(picked, PSN.nudgeCooldownMin)} minutes, and holds past{" "}
                      {skillNum(picked, PSN.nudgeCtxCeilingPct)}% full — a blank reads the default, shown faint; set
                      100 for a {picked.kind} that must be driven to the end even when the session is nearly full.
                    </>
                  ) : null}
                </p>
                {extraPsn.map((k) => (
                  <p key={k.key}>
                    Its {k.label} is {skillNum(picked, k)} {k.unit} — {k.help}
                  </p>
                ))}

                {milestonesOf(picked.text).length > 0 && (
                  <p>
                    Its fixed posts are{" "}
                    <span className="one-chips">
                      {milestonesOf(picked.text).map((m) => (
                        <span
                          key={m}
                          className="one-chip one-chip--ro"
                          title={`declared by the ${picked.kind} itself — a run must carry an item with id="${m}"`}
                        >
                          {m}
                        </span>
                      ))}
                    </span>{" "}
                    — declared in the document itself, read-only here; run-armed hooks can aim at them.
                  </p>
                )}

                <p>
                  While one of its runs is open it arms {hookPills(picked)} — armed when the run opens, dead the
                  moment it closes; nobody’s carry list is touched. Press a hook on or off.
                </p>

                <p className="one-loopline">
                  And it carries this standing text on every turn of an open run — like system context, retired the
                  moment the run closes. Saved into the document’s own “Loop context” section:
                </p>
                <textarea
                  key={`${picked.rowKey}:loop:${loopContextOf(picked.text) || ""}`}
                  className={`one-loop${loopContextOf(picked.text) ? " one-loop--set" : ""}`}
                  disabled={!picked.writable || savingCell === `${picked.rowKey}:loop`}
                  defaultValue={loopContextOf(picked.text) || ""}
                  placeholder="nothing yet — e.g. “you are in planning mode: converge in the document, capture decisions as they land”"
                  rows={3}
                  onBlur={(e) => commitLoop(picked, e.target.value)}
                />
              </div>
            )}
          </>
        ) : (agentSel && skillsAsked && Array.isArray(skills)) || Array.isArray(jobs) ? (
          <p className="one-dim">Nothing to list — no skills for this agent and no jobs on the machine.</p>
        ) : null}
      </section>

      {/* ── what the chaser has its eye on right now ── */}
      <section className="one-sect">
        <h2>Right now</h2>
        {door === "absent" && (
          <p className="one-dim">
            No nudge door in this shell, so nothing to read — the runs themselves live in the chat work band.
          </p>
        )}
        {door !== "absent" && picks === undefined && (
          <p className="one-dim">
            This shell sends no picks map. The full run rows are derived from each session’s event stream in the chat
            band — the window has no door that lists them, and this page won’t fake one.
          </p>
        )}
        {picks !== undefined && pickRows.length === 0 && (
          <p className="one-dim">Nothing is being chased right now — no project has a pick.</p>
        )}
        {pickRows.map((p) => {
          const eta = p.dueAt ? Math.ceil((p.dueAt - Date.now()) / 1000) : null;
          return (
            <p key={p.project} className="one-pick">
              In <strong>{p.project}</strong>, the chaser’s eye is on <strong>{p.owner || "a run"}</strong>
              {p.source ? (
                <>
                  ’s <em>{p.source}</em> run
                </>
              ) : null}{" "}
              —{" "}
              <span className="one-eta">
                {eta == null
                  ? "no nudge on the clock"
                  : eta > 0
                  ? `the next nudge is ~${eta}s away`
                  : "a nudge is due; the next idle tick carries it"}
              </span>
              .
            </p>
          );
        })}
        {picks !== undefined && pickRows.length > 0 && (
          <p className="one-aside">
            Only the chaser’s next pick per project shows here — every open list, its items and its status line live
            in the chat work band, derived from each session’s own events.
          </p>
        )}
      </section>
    </div>
  );
};

export default One;
