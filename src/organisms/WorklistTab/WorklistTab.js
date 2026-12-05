import React, { useEffect, useState } from "react";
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
import { listDefs, listSkills } from "../../utils/hostAgents";
import { listJobs } from "../../utils/hostJobs";
import { skillDoc } from "../AgentProfile/skillSources";
import { WORKLIST_KEYS, settingsRows } from "./frontmatter";
import "./styles.scss";

// THE WORKLIST TAB in the agent context window — RFC-084's c-worklist-tab: "a first-class worklist
// surface in the agent context window — the more complete interface, where the per-job/skill
// settings and the machinery below are worked in full." The chat work band stays the convenient
// surface; BOTH may carry the same configurations — the overlap is the feature, not a thing to
// engineer away, so the knobs here are the SAME data modules the band's cog renders
// (nudgeSettings.js: FIELDS, patchFor, summaryOf), never a second copy of what a knob means.
//
// THREE SECTIONS, worst-grounded last:
//   1. The chaser's knobs in full — every field the band's cog has, through the same
//      window.systemview.nudge door, one changed field per write, no copy kept here.
//   2. Per-skill/job settings for the SELECTED agent — the four front-matter keys a definition may
//      declare (RFC-084: the definition carries its own settings). Read off the documents the
//      existing doors hand over; a row click opens the real document in the page's right panel,
//      because the front matter is edited WHERE IT LIVES, not in a second form that would drift.
//   3. Live runs — no host door lists live worklist runs (grep src/utils: there is none), so this
//      section shows the one live thing the nudge door really answers — the chaser's next pick per
//      project — and states the absence of the rest rather than faking a list.
//
// EACH SECTION STATES ITS OWN ABSENCE (the BandSettings rule): a shell can have any subset of
// these doors, and a section hiding behind another's answer is how a panel shows defaults that
// write nowhere.
const WorklistTab = ({ projectCode = "", agentId = null, onOpenDoc = null }) => {
  // ── the chaser's knobs — same door, same discipline as the band's cog ──
  const [settings, setSettings] = useState(null);
  const [kinds, setKinds] = useState(null);
  // the picks map rides the same read — undefined keeps "older shell, no map" distinct from
  // "the selector picks nothing", exactly the distinction useNudgeEta already leans on
  const [picks, setPicks] = useState(undefined);
  const [door, setDoor] = useState("asking");
  const [saving, setSaving] = useState("");
  useEffect(() => {
    const api = typeof window !== "undefined" && window.systemview && window.systemview.nudge;
    if (!api || typeof api.read !== "function") {
      setDoor("absent");
      return undefined;
    }
    let alive = true;
    const pull = () =>
      Promise.resolve(api.read())
        .then((r) => {
          if (!alive) return;
          const s = r && r.settings;
          if (usable(s)) {
            setSettings(s);
            setKinds(Array.isArray(r.kinds) ? r.kinds : null);
            setPicks(r.picks && typeof r.picks === "object" ? r.picks : undefined);
            setDoor("present");
          } else setDoor("absent");
        })
        .catch(() => alive && setDoor("absent"));
    pull();
    // the pick moves while nobody touches this page — same 5s cadence the nudge store polls on
    const t = setInterval(pull, 5000);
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

  // THE ROSTER — full records, because this panel needs two things off them: the id list the
  // managers switches offer, and the SELECTED agent's own projectCode (the picks map is keyed by
  // project, and the agent's project is the honest key — not necessarily the page's).
  const [defs, setDefs] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve(listDefs())
      .then((list) => alive && setDefs(Array.isArray(list) ? list : []))
      .catch(() => alive && setDefs([]));
    return () => {
      alive = false;
    };
  }, []);
  const roster = defs === null ? null : defs.map((r) => r && r.id).filter(Boolean);

  // ── the selected agent's skills + the machine's jobs, for the per-definition table ──
  // "asking" until the doors answer — null is the door's own word for "can't answer" (an old
  // harness), and a loading moment wearing that sentence would blame the harness for a promise
  // that has not resolved yet.
  const [skills, setSkills] = useState("asking");
  const [jobs, setJobs] = useState([]);
  useEffect(() => {
    let alive = true;
    if (!agentId) {
      setSkills("asking");
      return undefined;
    }
    Promise.all([listSkills(agentId), listJobs()]).then(([sk, jb]) => {
      if (!alive) return;
      setSkills(sk);
      setJobs(Array.isArray(jb) ? jb : []);
    });
    return () => {
      alive = false;
    };
  }, [agentId]);

  const openRow = (row) => {
    if (typeof onOpenDoc !== "function") return;
    if (row.kind === "skill") return onOpenDoc(skillDoc(agentId, row.skill));
    const j = row.job;
    // the same document shape AgentProfile's job rows open — the real file when the hub said
    // where it lives, so the tab survives a refresh as an address rather than a blob
    return onOpenDoc({
      kind: "job",
      jobId: j.id,
      path: j.dir ? `${j.dir}/job.md` : "",
      label: row.name,
      text: j.doc || "",
      orig: j.doc || "",
    });
  };

  const absence = (text) => <div className="worklist-tab__absent">{text}</div>;

  // the agent's own project — the key the picks map answers under
  const agentDef = agentId && defs ? defs.find((r) => r && r.id === agentId) : null;
  const pickKey = (agentDef && agentDef.projectCode) || projectCode || "";
  const pick = picks !== undefined ? picks[pickKey] || null : undefined;

  const rows = settingsRows(skills, jobs);

  return (
    <div className="worklist-tab">
      {/* ── 1 · THE DEFAULTS — every knob the chaser has, in full ── */}
      <div className="worklist-tab__section">
        <div className="worklist-tab__section-head">Worklist nudge — the defaults</div>
        <p className="worklist-tab__note">
          The chaser's own knobs — the same configuration the chat band's cog carries, both writing
          through the one door the harness reads. A run whose skill or job declares its own cadence
          (below) overrides these while it runs.
        </p>
        {door !== "present" ? (
          absence(
            door === "asking"
              ? "asking the shell…"
              : "This shell has no nudge door yet — the harness half of it has not landed. Nothing here would be read.",
          )
        ) : (
          <>
            {FIELDS.map((f) => (
              <label
                className={`worklist-tab__row${saving === f.key ? " worklist-tab__row--saving" : ""}`}
                key={f.key}
              >
                <span className="worklist-tab__label">{f.label}</span>
                {f.kind === "toggle" && (
                  <input
                    type="checkbox"
                    checked={!!settings[f.key]}
                    onChange={(e) => send(patchFor(settings, f.key, e.target.checked, sourceChoices(kinds)))}
                  />
                )}
                {UNITS[f.kind] !== undefined && (
                  <span className="worklist-tab__num">
                    <input
                      type="number"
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
                    className="worklist-tab__slot"
                    value={settings[f.key] || ""}
                    onChange={(e) => send(patchFor(settings, f.key, e.target.value, sourceChoices(kinds)))}
                  >
                    {/* EMPTY IS A REAL CHOICE AND THE DEFAULT — blank admits nobody, never anyone */}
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
                  <span className="worklist-tab__set">
                    {(roster || []).map((id) => (
                      <button
                        type="button"
                        key={id}
                        className={`worklist-tab__switch${(settings[f.key] || []).includes(id) ? " worklist-tab__switch--on" : ""}`}
                        onClick={() => send(patchFor(settings, f.key, toggleMember(settings, f.key, id), roster))}
                      >
                        {id}
                      </button>
                    ))}
                    {/* A NAME SET BUT GONE FROM THE ROSTER STILL SHOWS, marked — silently dropping
                        it would rewrite his setting the next time anything else here is touched */}
                    {(settings[f.key] || [])
                      .filter((id) => roster && !roster.includes(id))
                      .map((id) => (
                        <button
                          type="button"
                          key={`gone-${id}`}
                          className="worklist-tab__switch worklist-tab__switch--on worklist-tab__switch--gone"
                          onClick={() => send(patchFor(settings, f.key, toggleMember(settings, f.key, id), null))}
                        >
                          {id} — no such agent
                        </button>
                      ))}
                    {roster && !roster.length && (
                      <span className="worklist-tab__none">no agents defined to choose from</span>
                    )}
                  </span>
                )}
                {f.kind === "sources" && (
                  <span className="worklist-tab__set">
                    {sourceChoices(kinds).map((c) => (
                      <button
                        type="button"
                        key={c.key}
                        className={`worklist-tab__switch${(settings.sources || []).includes(c.key) ? " worklist-tab__switch--on" : ""}`}
                        onClick={() => send(patchFor(settings, "sources", toggleSource(settings, c.key), sourceChoices(kinds)))}
                      >
                        {c.label}
                      </button>
                    ))}
                  </span>
                )}
                <span className="worklist-tab__help">{f.help}</span>
              </label>
            ))}
            <div className="worklist-tab__foot">{summaryOf(settings, sourceChoices(kinds))}</div>
          </>
        )}
      </div>

      {/* ── 2 · PER-DEFINITION SETTINGS — the four keys a skill or job carries itself ── */}
      <div className="worklist-tab__section">
        <div className="worklist-tab__section-head">
          Per-skill & per-job settings{agentId ? ` — ${agentId}` : ""}
        </div>
        <p className="worklist-tab__note">
          A definition carries its own worklist settings as front matter —{" "}
          {WORKLIST_KEYS.map((k) => k.key).join(", ")}. Undeclared means the defaults above apply.
          Skills are the selected agent's own; jobs are the machine's. Click a row to open the
          document in the panel on the right — the front matter is edited where it lives.
        </p>
        {!agentId ? (
          absence("select an agent on the Agents & context tab — the skills here are the selected agent's own")
        ) : skills === "asking" ? (
          absence("reading the agent's skills…")
        ) : skills === null ? (
          absence("this harness cannot answer the skills door — per-skill settings cannot be read")
        ) : !rows.length ? (
          absence("no skills or jobs on this machine — nothing to carry a setting")
        ) : (
          <table className="worklist-tab__table">
            <thead>
              <tr>
                <th>definition</th>
                <th>kind</th>
                {WORKLIST_KEYS.map((k) => (
                  <th key={k.key} title={k.help}>
                    {k.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={`${r.kind}:${r.name}:${r.where || r.id || ""}`}
                  className={`worklist-tab__defrow${r.declared ? " worklist-tab__defrow--declared" : ""}`}
                  onClick={() => openRow(r)}
                  title="open the document in the right panel"
                >
                  <td className="worklist-tab__defname">{r.name}</td>
                  <td className="worklist-tab__defkind">{r.kind}</td>
                  {WORKLIST_KEYS.map((k) => (
                    <td
                      key={k.key}
                      className={r.values[k.key] == null ? "worklist-tab__cell--default" : "worklist-tab__cell--set"}
                    >
                      {r.values[k.key] == null
                        ? "—"
                        : `${r.values[k.key]}${k.unit && /^\d+$/.test(r.values[k.key]) ? ` ${k.unit}` : ""}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── 3 · LIVE RUNS — only what a door really answers ── */}
      <div className="worklist-tab__section">
        <div className="worklist-tab__section-head">Live runs</div>
        {door !== "present" ? (
          absence("no door in this shell lists live worklist runs — nothing is shown rather than a guess")
        ) : pick === undefined ? (
          absence(
            "this shell's nudge door predates the picks map, and no other door lists live runs — the full run list rides the chat work band",
          )
        ) : (
          <>
            {pick ? (
              <div className="worklist-tab__pick">
                <span className="worklist-tab__pick-source">{pick.source || pick.owner || "a run"}</span>
                <span className="worklist-tab__pick-due">
                  {Number(pick.dueAt) > Date.now()
                    ? `nudge due in ~${Math.ceil((Number(pick.dueAt) - Date.now()) / 1000)}s`
                    : "nudge due — next idle tick"}
                </span>
              </div>
            ) : (
              <div className="worklist-tab__absent">
                the chaser picks no run in {pickKey || "this project"} right now — nothing idle with steps left
              </div>
            )}
            <p className="worklist-tab__note">
              this is the chaser's view — the one run per project it would nudge next. No host door
              lists every live run yet; the full picture rides the chat work band.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default WorklistTab;
