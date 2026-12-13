import React, { useEffect, useRef, useState } from "react";
import { listDefs, listSkills, saveSkill, listHooks } from "../../utils/hostAgents";
import { listJobs, hasHostJobs, saveJob } from "../../utils/hostJobs";
import { skillDoc } from "../AgentProfile/skillSources";
import {
  FIELDS,
  sourceChoices,
  UNITS,
  patchFor,
  summaryOf,
  toggleSource,
  toggleMember,
  usable,
} from "../AgentChat/nudgeSettings";
import { PER_SKILL_NUDGE, workSettingsOf, patchFrontMatter, loopContextOf, patchLoopContext, hooksOf, milestonesOf } from "./defSettings";
// THE FRESH VERSIONS — three complete rewrites of this ENTIRE page, authored by three parallel
// design agents given his words and a free hand ("try different versions of this entire shit…
// let them think for themselves"). All three independently landed on the same idea and the same
// name — "prose": the page talks instead of tabulating. The switcher below flips the WHOLE page.
import PageOne, { NAME as ONE_NAME } from "./versions/One";
import PageTwo, { NAME as TWO_NAME } from "./versions/Two";
import PageThree, { NAME as THREE_NAME } from "./versions/Three";
import "./styles.scss";

// THE PANEL IS TABBED, not one long scroll — the three sections are chips-as-tabs, so the chaser's
// knobs, the per-definition table and the live runs each get the whole pane instead of competing
// for one. Only the active section renders; the data hooks run on mount regardless, so switching
// tabs reveals what already loaded.
const SECTIONS = [
  { key: "chaser", label: "Defaults" },
  { key: "defs", label: "Per-skill" },
  { key: "assign", label: "Who may assign" },
  { key: "runs", label: "Live runs" },
];

// THE CHASER TAB IS GROUPED BY WHAT THE KNOB GOVERNS, not left as one undifferentiated column — a
// who-may-assign control sitting mid-stream between two timers was the "manager placement" that
// read wrong: it is a who-not-when decision and belongs apart from the cadence sliders. Three
// groups — the run cadence, who may assign (governance), and your own top-level list. Keys, not
// indices, so a FIELD reordered in nudgeSettings keeps its group; a field in NO group is a
// leftover and rides the cadence block rather than vanishing.
const CADENCE_KEYS = ["on", "idleMin", "cooldownMin", "giveUpAfter", "ctxCeilingPct", "sources", "subagentIdleMin"];
const GOVERNANCE_KEYS = ["managers"];
const DEFAULTLIST_KEYS = ["planStaleMin", "planAfterCompaction", "keepHours"];
const GROUPED = new Set([...CADENCE_KEYS, ...GOVERNANCE_KEYS, ...DEFAULTLIST_KEYS]);
const cadenceFields = FIELDS.filter((f) => CADENCE_KEYS.includes(f.key) || !GROUPED.has(f.key));
const governanceFields = FIELDS.filter((f) => GOVERNANCE_KEYS.includes(f.key));
const defaultListFields = FIELDS.filter((f) => DEFAULTLIST_KEYS.includes(f.key));

// THE WORKLIST PAGE — RFC-084 §the-worklist-facilitation-spine, the COMPLETE interface.
//
// The chat work band is the other surface, right under the chat and so the convenient one; this
// page carries everything. BOTH MAY CARRY THE SAME CONFIGURATIONS — the overlap is a feature, not
// a thing to engineer away: the chaser's knobs here are the SAME fields (nudgeSettings.FIELDS),
// the SAME validation (patchFor) and the SAME door (window.systemview.nudge) the band's cog
// writes through, so the two surfaces cannot disagree about what a knob is.
//
// THREE SECTIONS, EACH STATING ITS OWN ABSENCE (the band's discipline, kept):
//   • the chaser's knobs     — window.systemview.nudge, read/write, every field editable.
//   • per-definition settings — the four keys a skill's/job's OWN front matter may set
//     (loopContext, nudgeIdleMin, nudgeCooldownMin, remindAtObjectives — the definition carries
//     its own settings, the config layer provides defaults underneath). A row opens the document
//     itself through the page's tab machinery, because the SETTING lives in the document and
//     editing it anywhere else would be a second copy.
//   • live runs              — what the window can honestly read: the chaser's pick per project
//     off the nudge door. The full run rows are derived from each session's event stream in the
//     chat band; no window door lists them, and this section says so instead of faking one.
const WorklistPanel = ({ projectCode, agentId = null, onOpenDoc }) => {
  // THE ACTIVE SECTION — which of the three tabs is showing. Chaser first: it is the one with no
  // precondition (no agent to pick, no picks map), so it always has something to say.
  const [section, setSection] = useState("chaser");

  // PER-SKILL EDITS, held until the save-back lands. The per-definition settings live in the
  // skill's/job's OWN front matter, and this surface WORKS them there (RFC-084): on a change we
  // patch that definition's text and save the whole document, so there is never a second copy.
  // `edited[rowKey]` is the latest saved text, taking precedence over the list's original so the
  // row re-reads its new values without a full re-fetch. `savingCell` is "<rowKey>:<key>" while a
  // write is in flight; `rowErr` carries a refusal (a read-only kit, a down door) on its row.
  const [edited, setEdited] = useState({});
  const [savingCell, setSavingCell] = useState("");
  const [rowErr, setRowErr] = useState({});
  // WHICH SKILL is being configured — the skills are CHIPS you pick one of (his "skill chips as
  // tabs"), and the picked one's nudge settings show below. rowKey, or "" for none picked yet.
  const [defSel, setDefSel] = useState("");
  // THE LAYOUT IS HIS TO PICK — his direction after three rejected forms ("send agents to create
  // different versions of this page… have me be able to switch between them"): the per-skill
  // settings ship FOUR dressings of one DOM — current, ledger (v1), console (v2), sheet (v3) —
  // and this switch flips them live. Persisted so the one he likes stays.
  const [skillLayout, setSkillLayout] = useState(() => {
    try { return window.localStorage.getItem("sv.wlSkillLayout") || ""; } catch { return ""; }
  });
  const pickLayout = (v) => {
    setSkillLayout(v);
    try {
      if (v) window.localStorage.setItem("sv.wlSkillLayout", v);
      else window.localStorage.removeItem("sv.wlSkillLayout");
    } catch { /* the pick still holds for this session */ }
  };
  const LAYOUTS = [["", "current"], ["v1", "ledger"], ["v2", "console"], ["v3", "sheet"]];

  // ── THE CHASER'S OWN KNOBS — same door, same fields, same validation as the band's cog ──
  const [settings, setSettings] = useState(null);
  const [kinds, setKinds] = useState(null);
  const [door, setDoor] = useState("asking");
  const [saving, setSaving] = useState("");
  // THE PICKS — per-project, the one run the chaser will nudge next: { owner, source, dueAt }.
  // undefined = still asking / old shell sent no map; kept separate from settings because the
  // knobs are read once while the picks are a clock and go stale in seconds.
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
    // The picks refresh on the band's own cadence (5s); the knobs are NOT re-read on this timer —
    // a poll overwriting the field he is mid-edit on is the clobber the band never had.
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

  // THE ROSTER — the slots/slot fields' choice list AND the agent picker for the per-definition
  // table, read through the same door the Agents page uses.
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

  // ── PER-DEFINITION SETTINGS — which agent's skills the table reads ──
  // Seeded from the page's selection (the Agents view's agent carries over); his pick here wins
  // afterwards, so switching agents on the other view does not yank this table out from under him.
  const [agentSel, setAgentSel] = useState(agentId || "");
  const touchedRef = useRef(false);
  useEffect(() => {
    if (agentId && !touchedRef.current) setAgentSel((cur) => cur || agentId);
  }, [agentId]);
  // DO NOT MAKE HIM PICK AN AGENT TO SEE SKILLS — his point, and it is right: the skill set is the
  // MACHINE'S (every agent resolves the same `~/.claude/skills/`; only a project-local dir varies by
  // cwd), so gating the whole table behind "pick an agent" is a false distinction that left jobs
  // showing and skills blank. So the agent seeds itself to the first on the roster the moment one is
  // available — skills list on arrival — and the picker below stays only as a REFINEMENT, for the
  // rare project-local skill a particular agent's cwd adds. He can still switch; it is never a gate.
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

  // THE HOOK LIBRARY, for the arms-hooks PICKER — the hooks are enumerable, so nobody types a
  // name (his catch: "I can't believe you set it up with input where you got to actually type a
  // hook — that's crazy"). null = door not answered yet; [] = answered, library empty.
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

  // THE DOCUMENT IS THE SETTING, so a row opens the document — through the page's own tab
  // machinery (onOpenDoc), the same door the profile's chips use. Same payloads too: skillDoc for
  // a skill, and the job shape AgentProfile.openJobDoc builds, because a fourth hand-rolled copy
  // of either object is exactly how `readOnly` gets forgotten.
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
        // writable defaults TRUE when the harness says nothing (an old shell) — a shipped kit sends
        // writable:false, and those rows read but do not edit.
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

  // APPLY ONE WORKLIST SETTING TO ONE DEFINITION — patch its front matter, save the whole document,
  // keep the saved text so the row re-reads. A null/""/false value CLEARS the key (back to the
  // config layer's default). The host's refusal shape is shown on the row, never retried past.
  const commit = async (row, key, value) => {
    if (!row.writable) return;
    const cell = `${row.rowKey}:${key}`;
    const next = patchFrontMatter(row.text, key, value);
    if (next === row.text) return; // nothing changed — no write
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

  // THE LOOP CONTEXT SECTION — same save path as a front-matter key, different patcher: the body
  // section is the single copy the harness reads, and clearing the text removes the section whole.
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

  // ONE PER-SKILL NUDGE SETTING — a number that OVERRIDES the chaser default for this skill's runs.
  // When the skill has set nothing the field is empty and shows the chaser default as its
  // placeholder, so the value the skill actually USES is visible without leaving this tab. A set
  // value reads as an override (highlighted); clearing it removes the key and the skill falls back
  // to the default again. Commits on blur/Enter — one write, not one per keystroke. Read-only
  // (shipped) kits render disabled.
  const dflt = (k) => (settings && settings[k.defaultKey] != null ? settings[k.defaultKey] : null);
  const renderNudgeControl = (r, k) => {
    const raw = r.parsed.values[k.key];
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

  const pickRows = picks
    ? Object.entries(picks)
        .filter(([, p]) => p)
        .map(([pc, p]) => ({ project: pc, source: p.source || "", owner: p.owner || "", dueAt: Number(p.dueAt) || 0 }))
    : [];

  // ONE FIELD, ANY KIND — the knob render, lifted out of the map so the chaser's three groups can
  // each render their own slice of FIELDS without three copies of this ladder.
  const renderField = (f) => (
    <label className={`wl-panel__row${saving === f.key ? " wl-panel__row--saving" : ""}`} key={f.key}>
      <span className="wl-panel__label">{f.label}</span>
      {f.kind === "toggle" && (
        <input
          type="checkbox"
          checked={!!settings[f.key]}
          onChange={(e) => send(patchFor(settings, f.key, e.target.checked, sourceChoices(kinds)))}
        />
      )}
      {UNITS[f.kind] !== undefined && (
        <span className="wl-panel__num">
          <input
            type="number"
            onWheel={(e) => e.currentTarget.blur()}
            min={f.min}
            max={f.max}
            value={settings[f.key]}
            onChange={(e) => send(patchFor(settings, f.key, e.target.value, sourceChoices(kinds)))}
          />
          <em>{UNITS[f.kind]}</em>
        </span>
      )}
      {f.kind === "slot" && (
        <select
          className="wl-panel__slot"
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
      )}
      {f.kind === "slots" && (
        <span className="wl-panel__sources">
          {(roster || []).map((id) => (
            <button
              type="button"
              key={id}
              className={`wl-panel__src${(settings[f.key] || []).includes(id) ? " wl-panel__src--on" : ""}`}
              onClick={() => send(patchFor(settings, f.key, toggleMember(settings, f.key, id), roster))}
            >
              {id}
            </button>
          ))}
          {/* A NAME SET BUT NOT ON THE ROSTER STILL SHOWS, marked — dropping it silently
              would rewrite his setting the next time he touched anything else here. */}
          {(settings[f.key] || [])
            .filter((id) => roster && !roster.includes(id))
            .map((id) => (
              <button
                type="button"
                key={`gone-${id}`}
                className="wl-panel__src wl-panel__src--on wl-panel__src--gone"
                onClick={() => send(patchFor(settings, f.key, toggleMember(settings, f.key, id), null))}
              >
                {id} — no such agent
              </button>
            ))}
          {roster && !roster.length && <span className="wl-panel__none">no agents defined to choose from</span>}
        </span>
      )}
      {f.kind === "sources" && (
        <span className="wl-panel__sources">
          {sourceChoices(kinds).map((c) => (
            <button
              type="button"
              key={c.key}
              className={`wl-panel__src${(settings.sources || []).includes(c.key) ? " wl-panel__src--on" : ""}`}
              onClick={() => send(patchFor(settings, "sources", toggleSource(settings, c.key), sourceChoices(kinds)))}
            >
              {c.label}
            </button>
          ))}
        </span>
      )}
      <span className="wl-panel__help">{f.help}</span>
    </label>
  );

  return (
    <div className="wl-panel">
      {/* ── THE TABS — chips-as-tabs, one section at a time ── */}
      <div className="wl-panel__tabs" role="tablist">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={section === s.key}
            className={`wl-panel__tab${section === s.key ? " wl-panel__tab--on" : ""}`}
            onClick={() => setSection(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* ── DEFAULTS — the nudge settings a run uses when its skill overrides nothing ── */}
      {section === "chaser" && (
      <div className="wl-panel__section">
      <div className="wl-panel__head">
        Default nudge settings
        <span className="wl-panel__note">what every run uses unless its skill overrides it (Per-skill tab) — the same door the chat band's cog writes</span>
      </div>
      {door !== "present" ? (
        <div className="wl-panel__absent">
          {door === "asking"
            ? "asking the shell…"
            : "This shell has no nudge door yet — the harness half of it has not landed. Nothing here would be read."}
        </div>
      ) : (
        <div className="wl-panel__knobs">
          {/* run cadence — when and how often a run is nudged */}
          {cadenceFields.map(renderField)}

          {/* THE DEFAULT LIST'S OWN CLOCK — your top-level list, a different clock from the run
              knobs, grouped so the two live near each other. */}
          <div className="wl-panel__group">Your own top-level list</div>
          {defaultListFields.map(renderField)}

          <div className="wl-panel__foot">{summaryOf(settings, sourceChoices(kinds))}</div>
        </div>
      )}
      </div>
      )}

      {/* ── WHO MAY ASSIGN — governance, NOT a nudge cadence, so it has its own place ── */}
      {section === "assign" && (
      <div className="wl-panel__section">
      <div className="wl-panel__head">
        Who may assign work
        <span className="wl-panel__note">which agents may hand work to another — a correction or an assignment. Not a nudge setting; its own concern</span>
      </div>
      {door !== "present" ? (
        <div className="wl-panel__absent">No nudge door in this shell, so this cannot be read or set here.</div>
      ) : (
        <div className="wl-panel__knobs">{governanceFields.map(renderField)}</div>
      )}
      </div>
      )}

      {/* ── PER-SKILL / PER-JOB SETTINGS — the definition carries its own ── */}
      {section === "defs" && (
      <div className="wl-panel__section">
      <div className="wl-panel__head">
        Nudge settings, per skill
        <span className="wl-panel__note">
          the nudge cadence per skill — the chips are the skills; pick one and each value overrides the default
          (Defaults tab) for THAT skill's runs. Empty means it uses the default, shown greyed. Written into the
          skill's own front matter. (context-maintenance ships "never above 100" so it is nudged to completion.)
        </span>
      </div>
      <div className="wl-panel__agentpick">
        <span className="wl-panel__label">skills seen by</span>
        <select
          className="wl-panel__slot"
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
        <span className="wl-panel__help">skills are the machine's — this only changes which agent's project-local skills also show. Jobs list regardless</span>
      </div>
      {agentSel && skillsAsked && skills === null && (
        <div className="wl-panel__absent">This shell's skills door can't answer for {agentSel} — an older harness, or no session.</div>
      )}
      {jobs === null && <div className="wl-panel__absent">This shell has no jobs door — jobs would list here.</div>}
      {defRows.length > 0 ? (
        <>
          {/* THE SKILLS ARE THE CHIPS — pick one, configure it below (his "skill chips as tabs"). */}
          <div className="wl-panel__chips">
            {defRows.map((r) => {
              const over = PER_SKILL_NUDGE.some((k) => r.parsed.values[k.key] != null);
              const on = (defSel || defRows[0].rowKey) === r.rowKey;
              return (
                <button
                  type="button"
                  key={r.rowKey}
                  className={`wl-panel__chip${on ? " wl-panel__chip--on" : ""}${over ? " wl-panel__chip--set" : ""}`}
                  onClick={() => setDefSel(r.rowKey)}
                  title={r.kind === "job" ? "a machine job" : "a skill"}
                >
                  {over ? <span className="wl-panel__chipdot" title="has its own nudge settings" /> : null}
                  {r.name}
                  {r.kind === "job" ? <span className="wl-panel__kindtag">job</span> : null}
                </button>
              );
            })}
          </div>
          {(() => {
            const r = defRows.find((x) => x.rowKey === defSel) || defRows[0];
            return (
              <div className={`wl-panel__skillset${r.writable ? "" : " wl-panel__skillset--ro"}${skillLayout ? ` wl-panel__skillset--${skillLayout}` : ""}`}>
                {/* the version switch — four dressings of the same DOM; press to flip live */}
                <div className="wl-panel__layoutpick">
                  <span className="wl-panel__layoutword">layout</span>
                  {LAYOUTS.map(([v, name]) => (
                    <button
                      type="button"
                      key={name}
                      className={`wl-panel__layoutchip${skillLayout === v ? " wl-panel__layoutchip--on" : ""}`}
                      onClick={() => pickLayout(v)}
                    >{name}</button>
                  ))}
                </div>
                <div className="wl-panel__skilltitle">
                  Nudge settings for <strong>{r.name}</strong>
                  {/* PER SKILL, NOT PER AGENT — his catch ("why is it per skill per agent in the
                      UI if it's just per skill?"): the write lands in the skill document's own
                      front matter, one file shared by every agent that carries it. The agent
                      picker above is only the door the list is read through, so the scope is
                      said here or the dressing lies. */}
                  <span className="wl-panel__none"> — the {r.kind}&apos;s own settings, for every agent that runs it</span>
                  {!r.writable ? <span className="wl-panel__none"> · shipped kit, read-only here (edit at its source)</span> : null}
                  {rowErr[r.rowKey] ? <span className="wl-panel__roerr"> ✕ {rowErr[r.rowKey]}</span> : null}
                </div>
                {/* TWO CARDS, NOT ONE RULED PILE (his read of the first layout: "the way you set
                    that up was so whack"). The knobs group by what they govern — the CHASE (cadence
                    and whether this skill is chased at all), and WHAT THE OPEN RUN CARRIES (hooks,
                    standing context). Same fields, same writes; the grouping is the design. */}
                <div className="wl-panel__skillcards">
                <div className="wl-panel__skillcard">
                <div className="wl-panel__cardtitle">The chase<span className="wl-panel__cardsub">how this {r.kind}&apos;s runs are nudged — empty uses the default</span></div>
                {PER_SKILL_NUDGE.map((k) => (
                  <label className="wl-panel__skillrow" key={k.key}>
                    <span className="wl-panel__label">{k.label}</span>
                    {renderNudgeControl(r, k)}
                    <span className="wl-panel__help">{k.help}</span>
                  </label>
                ))}
                {/* NUDGE OFF — "this skill's runs are never nudged", the option that didn't exist
                    (his call 2026-12-12: "you can remove the nudge should be an option — but
                    that's not an option"). A declared choice stamped at each run's birth: the run
                    still shows and still closes the ordinary ways; it is simply never chased. */}
                <label className="wl-panel__skillrow">
                  <span className="wl-panel__label">nudges</span>
                  <span className="wl-panel__pills">
                    <button
                      type="button"
                      className={`wl-panel__pill${r.parsed.values.nudgeOff !== "true" ? " wl-panel__pill--on" : ""}`}
                      disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                      onClick={() => commit(r, "nudgeOff", null)}
                    >chased</button>
                    <button
                      type="button"
                      className={`wl-panel__pill${r.parsed.values.nudgeOff === "true" ? " wl-panel__pill--on" : ""}`}
                      disabled={!r.writable || savingCell === `${r.rowKey}:nudgeOff`}
                      onClick={() => commit(r, "nudgeOff", true)}
                    >never</button>
                  </span>
                  <span className="wl-panel__help">
                    never = this {r.kind}&apos;s runs are not nudged at all — a declared choice, stamped when each run opens; the run still shows and still closes the ordinary ways
                  </span>
                </label>
                </div>
                <div className="wl-panel__skillcard">
                <div className="wl-panel__cardtitle">While the run is open<span className="wl-panel__cardsub">armed when the run opens, retired the moment it closes</span></div>
                {/* MILESTONES, READ-ONLY — the skill's fixed posts, declared in ITS front matter
                    and validated at the worklist door; arbitrary to the skill, so nothing here
                    edits them (his read, confirmed). Shown because this surface displays the rest
                    of that front matter and a silent omission reads as "none declared" — and
                    because run-armed hooks aim at these moments (when: {step}). */}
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
                {/* RUN-ARMED HOOKS — the hooks this procedure arms for the life of its run (his
                    design 2026-12-12: "the worklist can automatically set up hooks as soon as the
                    worklist goes in a certain mode… that way I won't have to tell people to arm
                    hooks"). Opening the run arms them, closing disarms — nobody's carry list is
                    touched. Edited here, saved into the document's own front matter. */}
                <label className="wl-panel__skillrow">
                  <span className="wl-panel__label">arms hooks</span>
                  {/* A PICKER, NEVER A TYPED NAME — the library is enumerable, so the hooks are
                      offered as chips to press on and off (his catch: "you got to actually type a
                      hook — that's crazy"). A name armed in the front matter but missing from the
                      library still shows, marked, so it can be un-pressed rather than stranded. */}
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
                                commit(r, "hooks", next.length ? next.join(", ") : null);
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
                {/* LOOP CONTEXT — the procedure's own standing text (his design 2026-12-12: "while
                    you open a run like this, just like system context — context that always reads").
                    Edited HERE because this is the worklist settings surface he reaches for, and
                    saved into the document's own `## Loop context` section — the single copy the
                    harness reads. Commits on blur: one write, not one per keystroke. */}
                <label className="wl-panel__skillrow wl-panel__skillrow--loop">
                  <span className="wl-panel__label">loop context</span>
                  <textarea
                    key={`${r.rowKey}:loop:${loopContextOf(r.text) || ""}`}
                    className={`wl-panel__looptext${loopContextOf(r.text) ? " wl-panel__looptext--set" : ""}`}
                    disabled={!r.writable || savingCell === `${r.rowKey}:loop`}
                    defaultValue={loopContextOf(r.text) || ""}
                    placeholder="standing text this run carries on every turn — e.g. “you are in planning mode: converge in the document, capture decisions as they land”. Empty = none"
                    rows={3}
                    onBlur={(e) => commitLoop(r, e.target.value)}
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
          })()}
        </>
      ) : (
        (agentSel && skillsAsked && Array.isArray(skills)) || Array.isArray(jobs) ? (
          <div className="wl-panel__absent">Nothing to list — no skills for this agent and no jobs on the machine.</div>
        ) : null
      )}
      </div>
      )}

      {/* ── LIVE RUNS — what the window can honestly read ── */}
      {section === "runs" && (
      <div className="wl-panel__section">
      <div className="wl-panel__head">
        Live runs
        <span className="wl-panel__note">the chaser's next pick per project — the one run it will nudge</span>
      </div>
      {door === "absent" && (
        <div className="wl-panel__absent">No nudge door, so no picks to read — runs are read in the chat band; no window door yet.</div>
      )}
      {door !== "absent" && picks === undefined && (
        <div className="wl-panel__absent">
          Run rows are derived from each session's event stream in the chat band — this shell sends no picks map, so
          there is no window door for runs yet.
        </div>
      )}
      {picks !== undefined && pickRows.length === 0 && (
        <div className="wl-panel__absent">Nothing picked — no run is being chased right now.</div>
      )}
      {pickRows.length > 0 && (
        <table className="wl-panel__table">
          <thead>
            <tr>
              <th>project</th>
              <th>source</th>
              <th>run</th>
              <th>next nudge</th>
            </tr>
          </thead>
          <tbody>
            {pickRows.map((p) => {
              const eta = p.dueAt ? Math.ceil((p.dueAt - Date.now()) / 1000) : null;
              return (
                <tr key={p.project} className="wl-panel__pickrow">
                  <td>{p.project}</td>
                  <td>{p.source}</td>
                  <td>{p.owner}</td>
                  <td>{eta == null ? "—" : eta > 0 ? `~${eta}s` : "due — next idle tick"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {picks !== undefined && (
        <div className="wl-panel__legend">
          The full run rows — every open list, its items and its status line — are derived from each session's event
          stream and live in the chat work band; the window has no door that lists them, so this page shows only what
          the chaser reports.
        </div>
      )}
      </div>
      )}
    </div>
  );
};

// ── THE PAGE SWITCHER — original + three fresh pages, his pick persisted ──────────────────────
// Page-LEVEL, not a dressing of one section (his correction: "why did you redesign half the page
// and not the entire page?"). Each entry is a complete component on the same doors; the chips stay
// above whichever page is showing so he can always come back. Cleanup when he picks: the losers'
// files and this switch go, the winner becomes the page.
const PAGE_KEY = "sv.wlPageVersion";
const dedupe = (names) => {
  const seen = {};
  return names.map((n) => {
    seen[n] = (seen[n] || 0) + 1;
    return seen[n] > 1 ? `${n} ${["", "II", "III", "IV"][seen[n] - 1] || seen[n]}` : n;
  });
};
const labels = dedupe([ONE_NAME, TWO_NAME, THREE_NAME].map((n) => String(n || "untitled")));
// all three chose the same name, so the first wears it bare and the rest are numbered
const PAGES = [
  ["", "original", null],
  ["one", labels[0], PageOne],
  ["two", labels[1], PageTwo],
  ["three", labels[2], PageThree],
];

const WorklistSettings = (props) => {
  const [pageV, setPageV] = useState(() => {
    try { return window.localStorage.getItem(PAGE_KEY) || ""; } catch { return ""; }
  });
  const pick = (v) => {
    setPageV(v);
    try {
      if (v) window.localStorage.setItem(PAGE_KEY, v);
      else window.localStorage.removeItem(PAGE_KEY);
    } catch { /* the pick still holds for this session */ }
  };
  const entry = PAGES.find(([v]) => v === pageV) || PAGES[0];
  const Page = entry[2];
  return (
    <div className="wl-pages">
      <div className="wl-pages__switch">
        <span className="wl-pages__switchlabel">page</span>
        {PAGES.map(([v, label]) => (
          <button
            type="button"
            key={v || "original"}
            className={`wl-panel__chip${(pageV || "") === v ? " wl-panel__chip--on" : ""}`}
            onClick={() => pick(v)}
          >
            {label}
          </button>
        ))}
      </div>
      {Page ? <Page {...props} /> : <WorklistPanel {...props} />}
    </div>
  );
};

export default WorklistSettings;
