import React, { useCallback, useEffect, useState } from "react";
import Markdown from "../../atoms/Markdown/Markdown";
import { useAppDark } from "../../atoms/appTheme";
import { hasTemplates, listTemplates, getTemplate, createTemplate, removeTemplate, createAgent, listDefs } from "../../utils/hostAgents";
import "./TemplateShelf.scss";

// THE TEMPLATES TAB (expert-agents) — spawning an agent is a deliberate, occasional act, so it
// gets a reading surface, not a strip: you SEE a template before you use it — its role doc, what
// composition travels with it (corpora, hooks, chores, subscriptions), and which blanks you are
// being asked to fill. It first shipped as four bare inputs crammed under the roster; his verdict
// ("dumb and stupid and ugly... you chose a template and you don't see what it says") is the
// reason this is a tab.
//
// The spawn makes a DEF, never a session (created, not running — the first chat is a choice made
// at the agent). Every refusal the host answers (known id, unresolvable project, claimed project)
// is shown in its own words — a refusal is surfaced, never retried past.

// What travels with a template, counted honestly off the def — absent lists say "none", never 0-chips.
const carriesOf = (def = {}) => [
  def.prompt ? "role doc" : null,
  Array.isArray(def.corpora) && def.corpora.length ? `${def.corpora.length} corpora` : null,
  Array.isArray(def.hooks) && def.hooks.length ? `${def.hooks.length} hooks` : null,
  Array.isArray(def.chores) && def.chores.length ? `${def.chores.length} chores` : null,
  Array.isArray(def.subscriptions) && def.subscriptions.length ? `${def.subscriptions.length} subscriptions` : null,
  Array.isArray(def.skills) && def.skills.length ? `${def.skills.length} skills` : null,
].filter(Boolean);

const TemplateShelf = ({ agents: agentsProp, onSpawned }) => {
  // The role doc rides the app's theme like every other document — the atom styles itself off the
  // prop, not off :root, so forgetting this renders a light document inside a dark window.
  const [dark] = useAppDark();
  const [tpls, setTpls] = useState([]);
  // The roster, for the clone and from-agent selects — the tab loads it itself so the page
  // threads nothing; a test may hand the list in as a prop instead.
  const [ownAgents, setOwnAgents] = useState(agentsProp || []);
  const agents = agentsProp || ownAgents;
  const [open, setOpen] = useState(null); // which template card is expanded
  const [full, setFull] = useState({}); // name -> the whole template record, fetched on expand
  const [spawning, setSpawning] = useState(null);
  const [spawn, setSpawn] = useState({ id: "", name: "", projectCode: "", cloneFrom: "" });
  const [spawnErr, setSpawnErr] = useState("");
  const [created, setCreated] = useState("");
  const [tplFrom, setTplFrom] = useState("");
  const [tplName, setTplName] = useState("");

  const refresh = useCallback(async () => {
    setTpls(hasTemplates() ? (await listTemplates()) || [] : []);
    if (!agentsProp) setOwnAgents((await listDefs()) || []);
  }, [agentsProp]);
  useEffect(() => { refresh(); }, [refresh]);

  const expand = async (name) => {
    if (open === name) { setOpen(null); return; }
    setOpen(name);
    if (!full[name] && typeof getTemplate === "function") {
      const rec = await getTemplate(name);
      if (rec) setFull((f) => ({ ...f, [name]: rec }));
    }
  };

  if (!hasTemplates()) return <div className="tpl-tab__none">The harness bridge is not here — templates live on the shell.</div>;
  return (
    <div className="tpl-tab">
      <div className="tpl-tab__intro">
        A template is an agent's SHAPE with the identity blanked — the role document and the carried
        composition travel; id, name and project are yours to fill. Spawning creates the DEF only:
        the new agent appears on the roster, and you open its first chat.
      </div>

      {tpls.map((t) => {
        const rec = full[t.name];
        const def = (rec && rec.def) || {};
        const carries = carriesOf(def);
        return (
          <div key={t.name} className={`tpl-tab__card${open === t.name ? " tpl-tab__card--open" : ""}`}>
            <button type="button" className="tpl-tab__head" onClick={() => expand(t.name)}>
              <span className="tpl-tab__name">{t.name}</span>
              {t.description ? <span className="tpl-tab__desc">{t.description}</span> : null}
              <span className="tpl-tab__disclose">{open === t.name ? "▾" : "▸"}</span>
            </button>

            {open === t.name && (
              <div className="tpl-tab__body">
                {!rec && <div className="tpl-tab__loading">reading the template…</div>}
                {rec && (
                  <>
                    <div className="tpl-tab__carries">
                      <span className="tpl-tab__carries-label">travels with it</span>
                      {carries.length ? carries.map((c) => <span key={c} className="tpl-tab__chip">{c}</span>) : <span className="tpl-tab__chip tpl-tab__chip--none">nothing beyond the def</span>}
                      <span className="tpl-tab__carries-label tpl-tab__carries-label--blanks">you fill</span>
                      <span className="tpl-tab__chip tpl-tab__chip--blank">id</span>
                      <span className="tpl-tab__chip tpl-tab__chip--blank">name</span>
                      <span className="tpl-tab__chip tpl-tab__chip--blank">project</span>
                    </div>

                    {def.prompt ? (
                      <div className="tpl-tab__doc">
                        <Markdown dark={dark}>{def.prompt}</Markdown>
                      </div>
                    ) : (
                      <div className="tpl-tab__loading">this template carries no role document</div>
                    )}

                    <div className="tpl-tab__actions">
                      <button type="button" className="tpl-tab__spawn-btn" onClick={() => { setSpawning(spawning === t.name ? null : t.name); setSpawnErr(""); setCreated(""); }}>
                        {spawning === t.name ? "close the form" : "spawn an agent from this"}
                      </button>
                      <button type="button" className="tpl-tab__x" title={`remove template ${t.name}`} onClick={async () => { await removeTemplate(t.name); setOpen(null); refresh(); }}>
                        remove template
                      </button>
                    </div>

                    {spawning === t.name && (
                      <div className="tpl-tab__form">
                        <label>
                          <span>Agent id</span>
                          <input placeholder="lowercase, dashes — the slot's name" value={spawn.id} onChange={(e) => setSpawn({ ...spawn, id: e.target.value })} />
                        </label>
                        <label>
                          <span>Display name</span>
                          <input placeholder="defaults to the id" value={spawn.name} onChange={(e) => setSpawn({ ...spawn, name: e.target.value })} />
                        </label>
                        <label>
                          <span>Project code</span>
                          <input placeholder="must resolve, and must not already have its agent" value={spawn.projectCode} onChange={(e) => setSpawn({ ...spawn, projectCode: e.target.value })} />
                        </label>
                        <label>
                          <span>Clone a field</span>
                          <select value={spawn.cloneFrom} onChange={(e) => setSpawn({ ...spawn, cloneFrom: e.target.value })}>
                            <option value="">clone nothing</option>
                            {agents.map((d) => (
                              <option key={d.id} value={d.id}>{d.id} — its corpora, hooks and chores, never its identity</option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="tpl-tab__create"
                          onClick={async () => {
                            setSpawnErr("");
                            const r = await createAgent({ template: t.name, id: spawn.id, name: spawn.name, projectCode: spawn.projectCode, cloneFrom: spawn.cloneFrom || undefined });
                            if (r && r.ok === false) { setSpawnErr(r.error || "refused"); return; }
                            setSpawning(null);
                            setCreated(spawn.id);
                            setSpawn({ id: "", name: "", projectCode: "", cloneFrom: "" });
                            refresh();
                            if (onSpawned) onSpawned();
                          }}
                        >
                          create — def only, you open its first chat
                        </button>
                        {spawnErr ? <div className="tpl-tab__err">{spawnErr}</div> : null}
                      </div>
                    )}
                    {created && !spawning ? <div className="tpl-tab__created">created {created} — it is on the roster now, not running; open its first chat from Agents & context</div> : null}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
      {!tpls.length && <div className="tpl-tab__none">No templates yet — make the first one from an agent below.</div>}

      <div className="tpl-tab__new">
        <span className="tpl-tab__new-label">＋ new template</span>
        <select value={tplFrom} onChange={(e) => setTplFrom(e.target.value)}>
          <option value="">from which agent's shape…</option>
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
        {!spawning && !tplFrom && spawnErr ? <div className="tpl-tab__err">{spawnErr}</div> : null}
      </div>
    </div>
  );
};

export default TemplateShelf;
