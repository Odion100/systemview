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
import { workSettingsOf, patchFrontMatter, patchLoopContext } from "./defSettings";
// THE PER-SKILL EDITOR — one design now. He flipped the four and picked: "just use focus."
// What focus is today is not what it was when he picked it: the selector is lifeline's line rail,
// the chase settings are lifeline's bar shown in the card, milestones are its numbered posts and
// loop context its ticked strip — the pieces he liked, living inside the shape he liked. The
// other three designs and the switch between them are gone; the contract they shared is
// documented at the top of SkillEditor.js.
import SkillEditor from "./skillviews/SkillEditor";
import "./styles.scss";

// THE PANEL IS TABBED, not one long scroll — the three sections are chips-as-tabs, so the chaser's
// knobs, the per-definition table and the live runs each get the whole pane instead of competing
// for one. Only the active section renders; the data hooks run on mount regardless, so switching
// tabs reveals what already loaded.
// TWO TABS GONE — his call: "we got default in a completely different tab, now it seems like we
// can unify things. And who may assign is just one small thing that could live on the same page."
// The house rules and who-may-assign are the first line of the per-skill selector now, picked the
// same way a skill is, so there is ONE surface for what a run obeys instead of three.
const SECTIONS = [
  { key: "defs", label: "Settings" },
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
  const [section, setSection] = useState("defs");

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
        <span className="wl-panel__sources wl-panel__sources--picked">
          {/* CHOSEN FIRST — the same move the armed hooks got, and for the same reason: with a
              long roster, who is actually a manager was a hunt through an alphabetical wall.
              His call: "managers could do something similar, that's easier to read." Selected
              names lift to the top band, the rest sit under it. */}
          {(() => {
            const on = (settings[f.key] || []);
            const live = (roster || []).filter((id) => on.includes(id));
            const gone = on.filter((id) => roster && !roster.includes(id));
            const off = (roster || []).filter((id) => !on.includes(id));
            const chip = (id, missing) => (
              <button
                type="button"
                key={missing ? `gone-${id}` : id}
                className={`wl-panel__src${on.includes(id) ? " wl-panel__src--on" : ""}${missing ? " wl-panel__src--gone" : ""}`}
                title={missing ? "set here, but no agent by that name — press to remove" : undefined}
                onClick={() => send(patchFor(settings, f.key, toggleMember(settings, f.key, id), missing ? null : roster))}
              >
                {id}{missing ? " — no such agent" : ""}
              </button>
            );
            return (
              <>
                <span className="wl-panel__pickedband">
                  {live.length || gone.length ? (
                    <>
                      {live.map((id) => chip(id, false))}
                      {gone.map((id) => chip(id, true))}
                    </>
                  ) : (
                    <span className="wl-panel__none">nobody — no agent may hand work to another</span>
                  )}
                </span>
                {off.length > 0 ? <span className="wl-panel__restband">{off.map((id) => chip(id, false))}</span> : null}
              </>
            );
          })()}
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
      {/* NO AGENT FILTER — his ruling, said twice ("it's per skill, right? It's not per skill per
          agent. So why is their agent filter up there?"): the settings are the SKILL's, one
          document for every agent that runs it, and a picker here dressed a global write as
          agent-scoped. The agent was only ever the enumeration door — agentSel still seeds itself
          silently from the roster so the list reads; nothing about it is his to choose. */}
      {agentSel && skillsAsked && skills === null && (
        <div className="wl-panel__absent">This shell's skills door can't answer for {agentSel} — an older harness, or no session.</div>
      )}
      {jobs === null && <div className="wl-panel__absent">This shell has no jobs door — jobs would list here.</div>}
      {/* THE HOUSE DOES NOT DEPEND ON A DEFINITION EXISTING — a shell with no skills still has
          house rules, and gating the whole surface on defRows meant they became unreachable the
          moment the skills door answered empty. */}
      {door !== "present" && defRows.length === 0 ? (
        <div className="wl-panel__absent">
          {door === "asking"
            ? "asking the shell…"
            : "This shell has no nudge door yet — the harness half of it has not landed. Nothing here would be read."}
        </div>
      ) : null}
      {defRows.length > 0 || door === "present" ? (
        <>
          {(() => {
            // "__house__" is a legitimate selection that matches no definition — the chaser's own
            // settings, picked from the same rail (his unification). The row handed over stays the
            // last real definition so every per-skill write still has a document behind it.
            const r = defRows.find((x) => x.rowKey === defSel) || defRows[0] || null;
            if (!r && defSel !== "__house__") return null;
            // THE PICK, NOT THE RESOLVED ROW — the house key ("__house__") matches no definition,
            // so handing `selected` the resolved row meant the house line could never read as
            // selected and its pages never opened.
            return (
              <SkillEditor
                house={{
                  door,
                  settings,
                  groups: [
                    { id: "house", label: "The house rules", lead: "what every run uses when its own procedure says nothing", fields: cadenceFields },
                    { id: "assign", label: "Who may hand work out", lead: "which agents may hand work to another — a correction or an assignment; not a cadence setting, its own concern", fields: governanceFields },
                    { id: "ownlist", label: "Your own list", lead: "the sourceless list this session keeps, and how long closed runs are kept", fields: defaultListFields },
                  ],
                  renderField,
                }}
                rows={defRows}
                selected={defSel || (defRows[0] && defRows[0].rowKey)}
                onPick={setDefSel}
                row={r}
                defaults={settings}
                hookLib={hookLib}
                savingCell={savingCell}
                err={rowErr[r.rowKey] || ""}
                onSet={(key, value) => commit(r, key, value)}
                onLoop={(t) => commitLoop(r, t)}
              />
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

export default WorklistPanel;
