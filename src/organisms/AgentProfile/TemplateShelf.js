import React, { useCallback, useEffect, useState } from "react";
import { hasTemplates, listTemplates, createTemplate, removeTemplate, createAgent } from "../../utils/hostAgents";
import "./TemplateShelf.scss";

// THE TEMPLATE SHELF (expert-agents) — create a template from an agent's shape, and SPAWN: a form
// asking only the blanks. The spawn makes a DEF, never a session (created, not running — the first
// chat is a choice made at the agent). Every refusal the host answers (known id, unresolvable
// project, claimed project) is shown in its own words — a refusal is surfaced, never retried past.
//
// It sits on the Agents & context page because that is where the agents live. It first shipped
// inside AgentPanel — a component nothing mounted — so the whole feature was in the bundle and
// reachable from nowhere; a surface is not built until a page renders it.
const TemplateShelf = ({ agents = [], onSpawned }) => {
  const [tpls, setTpls] = useState([]);
  const [spawning, setSpawning] = useState(null);
  const [spawn, setSpawn] = useState({ id: "", name: "", projectCode: "", cloneFrom: "" });
  const [spawnErr, setSpawnErr] = useState("");
  const [tplFrom, setTplFrom] = useState("");
  const [tplName, setTplName] = useState("");

  const refresh = useCallback(async () => {
    setTpls(hasTemplates() ? (await listTemplates()) || [] : []);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  if (!hasTemplates()) return null;
  return (
    <div className="tpl-shelf">
      <div className="tpl-shelf__head">templates · {tpls.length}</div>
      {tpls.map((t) => (
        <div key={t.name} className="tpl-shelf__tpl">
          <div className="tpl-shelf__row">
            <span className="tpl-shelf__name">{t.name}</span>
            {t.description ? <span className="tpl-shelf__desc">{t.description}</span> : null}
            <button type="button" className="tpl-shelf__spawn-btn" onClick={() => { setSpawning(spawning === t.name ? null : t.name); setSpawnErr(""); }}>
              {spawning === t.name ? "close" : "spawn"}
            </button>
            <button type="button" className="tpl-shelf__x" title={`remove template ${t.name}`} onClick={async () => { await removeTemplate(t.name); refresh(); }}>×</button>
          </div>
          {spawning === t.name && (
            <div className="tpl-shelf__form">
              <input placeholder="id — lowercase, dashes" value={spawn.id} onChange={(e) => setSpawn({ ...spawn, id: e.target.value })} />
              <input placeholder="display name (defaults to id)" value={spawn.name} onChange={(e) => setSpawn({ ...spawn, name: e.target.value })} />
              <input placeholder="projectCode — must resolve, must be unowned" value={spawn.projectCode} onChange={(e) => setSpawn({ ...spawn, projectCode: e.target.value })} />
              <select value={spawn.cloneFrom} onChange={(e) => setSpawn({ ...spawn, cloneFrom: e.target.value })}>
                <option value="">clone nothing</option>
                {agents.map((d) => (
                  <option key={d.id} value={d.id}>clone {d.id}'s field — corpora, hooks, chores</option>
                ))}
              </select>
              <button
                type="button"
                onClick={async () => {
                  setSpawnErr("");
                  const r = await createAgent({ template: t.name, id: spawn.id, name: spawn.name, projectCode: spawn.projectCode, cloneFrom: spawn.cloneFrom || undefined });
                  if (r && r.ok === false) { setSpawnErr(r.error || "refused"); return; }
                  setSpawning(null);
                  setSpawn({ id: "", name: "", projectCode: "", cloneFrom: "" });
                  refresh();
                  if (onSpawned) onSpawned();
                }}
              >
                create — def only, you open its first chat
              </button>
              {spawnErr ? <div className="tpl-shelf__err">{spawnErr}</div> : null}
            </div>
          )}
        </div>
      ))}
      <div className="tpl-shelf__new">
        <select value={tplFrom} onChange={(e) => setTplFrom(e.target.value)}>
          <option value="">＋ template from agent…</option>
          {agents.map((d) => (
            <option key={d.id} value={d.id}>{d.id}</option>
          ))}
        </select>
        {tplFrom && (
          <>
            <input placeholder="template name" value={tplName} onChange={(e) => setTplName(e.target.value)} />
            <button
              type="button"
              onClick={async () => {
                const r = await createTemplate(tplName, tplFrom);
                if (r && r.ok === false) { setSpawnErr(r.error || "refused"); return; }
                setTplFrom(""); setTplName(""); setSpawnErr("");
                refresh();
              }}
            >
              create template
            </button>
          </>
        )}
        {!spawning && spawnErr ? <div className="tpl-shelf__err">{spawnErr}</div> : null}
      </div>
    </div>
  );
};

export default TemplateShelf;
