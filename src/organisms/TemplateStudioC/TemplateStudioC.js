import React, { useCallback, useEffect, useState } from "react";
import Markdown from "../../atoms/Markdown/Markdown";
import CodeEditor from "../../atoms/CodeView/CodeEditor";
import SvSelect from "../../atoms/SvSelect/SvSelect";
import { useAppDark } from "../../atoms/appTheme";
import {
  hasTemplates,
  listTemplates,
  getTemplate,
  saveTemplate,
  createTemplate,
  removeTemplate,
  createAgent,
  listDefs,
  listHooks,
} from "../../utils/hostAgents";
import { collections as loadCollections } from "../../utils/hostContext";
import { PERIODS, PERMISSION_MODES, draftOf, mergeDraft, shapeOf, subParse, subExpiry } from "./profileModel";
import "./TemplateStudioC.scss";

// TEMPLATE STUDIO, VARIANT C — THE PROFILE DOSSIER.
//
// His reframe is the whole design: "instead of thinking of templates, think of PROFILES. This is
// the manager profile… create new profiles based on all profiles. But you could edit it right
// there… these are neat little expands… if this is mapped out nicely."
//
// So: a rail of profiles, each wearing its genome — what its shape carries, counted honestly off
// the record. Open one and it is MAPPED OUT: five facet cards whose collapsed headers are already
// the map (the role document and its size, the corpora, the hooks, the chores, the carried
// subscriptions), each a neat little expand that opens into its own in-place editor. Edits gather
// into one dirty-tracked save that round-trips the WHOLE record — a def field this surface never
// heard of survives untouched. Profiles derive from profiles; agents are MINTED from a profile,
// and a mint makes a DEF only (created, not running — the first chat is a choice made at the
// agent). Every refusal the host answers is shown in its own words, never retried past, and never
// resets what was typed.
const CLONE_NOTE = " — its corpora, hooks and chores, never its identity";

const TemplateStudioC = ({ onSpawned } = {}) => {
  // The role doc rides the app's theme like every other document — the atom styles itself off the
  // prop, not off :root.
  const [dark] = useAppDark();
  const [tpls, setTpls] = useState([]);
  const [genomes, setGenomes] = useState({}); // name -> shapeOf(draftOf(record)) for the rail strip
  const [agents, setAgents] = useState([]);
  const [cols, setCols] = useState([]); // vector-store collections — the corpora picker's truth
  const [hookLib, setHookLib] = useState([]); // the hook library — the hooks picker's truth

  const [sel, setSel] = useState(null);
  const [rec, setRec] = useState(null); // the WHOLE loaded record — what a save merges back into
  const [draft, setDraft] = useState(null); // the working copy of the fields this studio owns
  const [baseline, setBaseline] = useState(""); // draftOf(rec) at load — dirty is a comparison, not a flag
  const [openFacets, setOpenFacets] = useState({});
  const [docMode, setDocMode] = useState("preview");
  const [saveErr, setSaveErr] = useState("");

  const [mintOpen, setMintOpen] = useState(false);
  const [mint, setMint] = useState({ id: "", name: "", projectCode: "", cloneFrom: "" });
  const [mintErr, setMintErr] = useState("");
  const [minted, setMinted] = useState("");

  const [newFrom, setNewFrom] = useState("");
  const [newName, setNewName] = useState("");
  const [newErr, setNewErr] = useState("");
  const [deriveName, setDeriveName] = useState("");
  const [deriveErr, setDeriveErr] = useState("");
  const [armedRemove, setArmedRemove] = useState(false);

  const refresh = useCallback(async () => {
    if (!hasTemplates()) return;
    const [ts, ds, cs, hk] = await Promise.all([listTemplates(), listDefs(), loadCollections(), listHooks()]);
    const list = ts || [];
    setTpls(list);
    setAgents(ds || []);
    setCols(cs || []);
    setHookLib((hk && hk.hooks) || []);
    // The rail's genome strips — counted off each RECORD, the same arithmetic the dossier uses,
    // so the glance and the map can never disagree. Profiles are few; this is a handful of reads.
    const recs = await Promise.all(list.map((t) => getTemplate(t.name)));
    const g = {};
    list.forEach((t, i) => {
      if (recs[i]) g[t.name] = shapeOf(draftOf(recs[i]));
    });
    setGenomes(g);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Re-read the record and re-baseline off what the host actually kept — WITHOUT collapsing the
  // expands the user has open (a save that folds the page is a save you learn to avoid).
  const reload = useCallback(async (name) => {
    const r = await getTemplate(name);
    if (!r) return;
    setRec(r);
    const d = draftOf(r);
    setDraft(d);
    setBaseline(JSON.stringify(d));
  }, []);

  const openProfile = useCallback(
    async (name) => {
      setSel(name);
      setRec(null);
      setDraft(null);
      setOpenFacets({});
      setDocMode("preview");
      setSaveErr("");
      setMintOpen(false);
      setMintErr("");
      setMinted("");
      setDeriveName("");
      setDeriveErr("");
      setArmedRemove(false);
      await reload(name);
    },
    [reload],
  );

  const dirty = !!draft && JSON.stringify(draft) !== baseline;
  const edit = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggleIn = (key, value) =>
    setDraft((d) => ({
      ...d,
      [key]: d[key].includes(value) ? d[key].filter((x) => x !== value) : [...d[key], value],
    }));
  const toggleFacet = (k) => setOpenFacets((o) => ({ ...o, [k]: !o[k] }));

  const save = async () => {
    setSaveErr("");
    const r = await saveTemplate(sel, mergeDraft(rec, draft));
    if (r && r.ok === false) {
      setSaveErr(r.error || "the save was refused");
      return;
    }
    await reload(sel);
    refresh();
  };
  const discard = () => {
    setDraft(JSON.parse(baseline));
    setSaveErr("");
  };

  const doMint = async () => {
    setMintErr("");
    const r = await createAgent({
      template: sel,
      id: mint.id,
      name: mint.name,
      projectCode: mint.projectCode,
      cloneFrom: mint.cloneFrom || undefined,
    });
    // A refusal is surfaced in the host's own words — never retried past, and the answers stand.
    if (r && r.ok === false) {
      setMintErr(r.error || "refused");
      return;
    }
    setMinted(mint.id);
    setMint({ id: "", name: "", projectCode: "", cloneFrom: "" });
    setMintOpen(false);
    if (typeof onSpawned === "function") onSpawned();
  };

  const doNewProfile = async () => {
    setNewErr("");
    const r = await createTemplate(newName, newFrom);
    if (r && r.ok === false) {
      setNewErr(r.error || "refused");
      return;
    }
    const made = newName;
    setNewFrom("");
    setNewName("");
    await refresh();
    openProfile(made);
  };

  // "Create new profiles based on all profiles" — a derive copies the SAVED record under a new
  // name through the same whole-record save. Unsaved edits stay here, and the panel says so.
  const doDerive = async () => {
    const name = deriveName.trim();
    if (!name) {
      setDeriveErr("a derived profile needs a name");
      return;
    }
    if (tpls.some((t) => t.name === name)) {
      setDeriveErr(`"${name}" already exists — derive under a new name`);
      return;
    }
    const r = await saveTemplate(name, { ...rec, def: { ...rec.def } });
    if (r && r.ok === false) {
      setDeriveErr(r.error || "refused");
      return;
    }
    setDeriveName("");
    setDeriveErr("");
    await refresh();
    openProfile(name);
  };

  const doRemove = async () => {
    if (!armedRemove) {
      setArmedRemove(true);
      return;
    }
    await removeTemplate(sel);
    setSel(null);
    setRec(null);
    setDraft(null);
    setArmedRemove(false);
    refresh();
  };

  if (!hasTemplates())
    return <div className="tstc tstc--bare">The harness bridge is not here — profiles live on the shell.</div>;

  const shape = draft ? shapeOf(draft) : [];
  const facetBody = {
    doc: draft && (
      <>
        <div className="tstc__doc-modes">
          <button
            type="button"
            className={`tstc__mode${docMode === "preview" ? " tstc__mode--on" : ""}`}
            onClick={() => setDocMode("preview")}
          >
            preview
          </button>
          <button
            type="button"
            className={`tstc__mode${docMode === "edit" ? " tstc__mode--on" : ""}`}
            onClick={() => setDocMode("edit")}
          >
            edit
          </button>
        </div>
        {docMode === "edit" ? (
          <div className="tstc__doc-edit">
            <CodeEditor value={draft.prompt} language="markdown" dark={dark} onChange={(v) => edit({ prompt: v })} />
          </div>
        ) : draft.prompt ? (
          <div className="tstc__doc-preview">
            <Markdown dark={dark}>{draft.prompt}</Markdown>
          </div>
        ) : (
          <div className="tstc__empty">No role document yet — edit writes the first one.</div>
        )}
      </>
    ),
    corpora: draft && (
      <>
        <div className="tstc__note">
          The store's collections — a checked one travels into every agent minted from this profile.
        </div>
        {cols.map((c) => (
          <label key={c.collection} className="tstc__pick">
            <input
              type="checkbox"
              checked={draft.corpora.includes(c.collection)}
              onChange={() => toggleIn("corpora", c.collection)}
            />
            <span className="tstc__pick-name">{c.collection}</span>
            <span className="tstc__pick-meta">{c.count != null ? `${c.count} records` : ""}</span>
          </label>
        ))}
        {draft.corpora
          .filter((name) => !cols.some((c) => c.collection === name))
          .map((name) => (
            <div key={name} className="tstc__orphan">
              <span className="tstc__pick-name">{name}</span>
              <span className="tstc__pick-meta">carried, but not in the store here</span>
              <button type="button" className="tstc__x" onClick={() => toggleIn("corpora", name)}>
                drop
              </button>
            </div>
          ))}
        {!cols.length && !draft.corpora.length && (
          <div className="tstc__empty">The store lists no collections here.</div>
        )}
      </>
    ),
    hooks: draft && (
      <>
        <div className="tstc__note">
          The hook library — a checked one is carried, so it can fire for agents minted from this
          profile.
        </div>
        {hookLib.map((h) => (
          <label key={h.name} className="tstc__pick">
            <input
              type="checkbox"
              checked={draft.hooks.includes(h.name)}
              onChange={() => toggleIn("hooks", h.name)}
            />
            <span className="tstc__pick-name">{h.name}</span>
            <span className="tstc__pick-meta">{h.on ? `on ${h.on}` : ""}</span>
          </label>
        ))}
        {draft.hooks
          .filter((name) => !hookLib.some((h) => h.name === name))
          .map((name) => (
            <div key={name} className="tstc__orphan">
              <span className="tstc__pick-name">{name}</span>
              <span className="tstc__pick-meta">carried, but not in the library here</span>
              <button type="button" className="tstc__x" onClick={() => toggleIn("hooks", name)}>
                drop
              </button>
            </div>
          ))}
        {!hookLib.length && !draft.hooks.length && <div className="tstc__empty">The library lists no hooks here.</div>}
      </>
    ),
    chores: draft && (
      <>
        {draft.chores.map((c, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="tstc__chore">
            <input
              value={c.what}
              placeholder="what must happen, named so a run can close it…"
              onChange={(e) => {
                // read the value BEFORE the updater runs — a pooled event is empty by then
                const what = e.target.value;
                setDraft((d) => ({
                  ...d,
                  chores: d.chores.map((row, j) => (j === i ? { ...row, what } : row)),
                }));
              }}
            />
            <SvSelect
              value={c.period || "daily"}
              options={PERIODS.map((p) => ({ value: p, label: p }))}
              onChange={(p) =>
                setDraft((d) => ({
                  ...d,
                  chores: d.chores.map((row, j) => (j === i ? { ...row, period: p } : row)),
                }))
              }
            />
            <button
              type="button"
              className="tstc__x"
              onClick={() => setDraft((d) => ({ ...d, chores: d.chores.filter((_, j) => j !== i) }))}
            >
              drop
            </button>
          </div>
        ))}
        <button
          type="button"
          className="tstc__add"
          onClick={() => setDraft((d) => ({ ...d, chores: [...d.chores, { what: "", period: "daily" }] }))}
        >
          ＋ add a chore
        </button>
        <div className="tstc__note">
          The lines are the profile's; done/not-done is a query over closed runs — nothing here can
          tick one by hand.
        </div>
      </>
    ),
    subs: draft && (
      <>
        {draft.subscriptions.map((s, i) => {
          const p = subParse(s.what);
          return (
            // eslint-disable-next-line react/no-array-index-key
            <div key={i} className="tstc__sub">
              <span className="tstc__sub-label" title={p.raw}>
                {p.label || p.raw}
              </span>
              <span className="tstc__pick-meta">
                {[p.scope && `@${p.scope}`, (s.when || []).join(", "), subExpiry(s.until)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <button
                type="button"
                className="tstc__x"
                onClick={() =>
                  setDraft((d) => ({ ...d, subscriptions: d.subscriptions.filter((_, j) => j !== i) }))
                }
              >
                drop
              </button>
            </div>
          );
        })}
        {!draft.subscriptions.length && <div className="tstc__empty">No subscriptions travel with this profile.</div>}
        <div className="tstc__note">
          A subscription is authored in the context store — here you only choose which ones travel.
        </div>
      </>
    ),
  };

  return (
    <div className="tstc">
      <aside className="tstc__rail">
        <div className="tstc__rail-head">
          <span className="tstc__rail-title">Profiles</span>
          <span className="tstc__rail-sub">
            An agent's shape with the identity blanked — read it, edit it right here, derive new
            profiles from it, mint agents off it.
          </span>
        </div>

        {tpls.map((t) => {
          const g = genomes[t.name] || [];
          const worn = g.filter((f) => f.n);
          return (
            <button
              key={t.name}
              type="button"
              className={`tstc__row${sel === t.name ? " tstc__row--on" : ""}`}
              onClick={() => openProfile(t.name)}
            >
              <span className="tstc__row-name">{t.name}</span>
              {t.description ? <span className="tstc__row-desc">{t.description}</span> : null}
              <span className="tstc__genome">
                {worn.length
                  ? worn.map((f) => (
                      <span key={f.key} className="tstc__gene">
                        {f.key === "doc" ? "role doc" : `${f.n} ${f.label}`}
                      </span>
                    ))
                  : "a bare shape"}
              </span>
            </button>
          );
        })}
        {!tpls.length && (
          <div className="tstc__empty tstc__empty--rail">
            No profiles yet — lift the first one off an agent below.
          </div>
        )}

        <div className="tstc__new">
          <span className="tstc__new-label">＋ new profile</span>
          <SvSelect
            className="tstc__new-from"
            value={newFrom}
            options={[
              { value: "", label: "from which agent's shape…" },
              ...agents.map((d) => ({ value: d.id, label: d.id })),
            ]}
            onChange={(v) => setNewFrom(v)}
          />
          {newFrom && (
            <>
              <input
                placeholder="profile name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <button type="button" className="tstc__add" onClick={doNewProfile}>
                lift the shape — identity blanks itself
              </button>
            </>
          )}
          {newErr ? <div className="tstc__refusal">{newErr}</div> : null}
        </div>
      </aside>

      <section className="tstc__dossier">
        {!sel && (
          <div className="tstc__none">
            Pick a profile to map it out — its role document, what travels with it, and the blanks a
            mint will ask you to fill.
          </div>
        )}
        {sel && !draft && <div className="tstc__none">reading the profile…</div>}

        {sel && draft && (
          <>
            <header className="tstc__head">
              <div className="tstc__title-row">
                <h2 className="tstc__title">{sel}</h2>
                <SvSelect
                  className="tstc__perm"
                  value={draft.permissionMode}
                  options={PERMISSION_MODES.map((m) => ({
                    value: m,
                    label: m,
                    hot: m === "bypassPermissions",
                  }))}
                  onChange={(m) => edit({ permissionMode: m })}
                />
              </div>
              <input
                className="tstc__desc"
                value={draft.description}
                placeholder="one line on what this profile is for"
                onChange={(e) => edit({ description: e.target.value })}
              />
              <div className="tstc__blanks">
                <span className="tstc__blanks-label">identity travels blank — a mint fills</span>
                <span className="tstc__blank">id</span>
                <span className="tstc__blank">name</span>
                <span className="tstc__blank">project</span>
                <button
                  type="button"
                  className="tstc__mint-toggle"
                  onClick={() => {
                    setMintOpen(!mintOpen);
                    setMinted("");
                  }}
                >
                  {mintOpen ? "close minting" : "mint an agent"}
                </button>
              </div>

              {mintOpen && (
                <div className="tstc__mint">
                  <div className="tstc__note">
                    A mint makes a DEF only — the agent appears on the roster, not running; its
                    first chat is a choice made at the agent.
                  </div>
                  <label>
                    <span>agent id</span>
                    <input
                      placeholder="lowercase, dashes — the slot's name"
                      value={mint.id}
                      onChange={(e) => setMint({ ...mint, id: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>display name</span>
                    <input
                      placeholder="defaults to the id"
                      value={mint.name}
                      onChange={(e) => setMint({ ...mint, name: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>project code</span>
                    <input
                      placeholder="must resolve, and must not already have its agent"
                      value={mint.projectCode}
                      onChange={(e) => setMint({ ...mint, projectCode: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>clone a field</span>
                    <SvSelect
                      value={mint.cloneFrom}
                      options={[
                        { value: "", label: "clone nothing" },
                        ...agents.map((d) => ({ value: d.id, label: `${d.id}${CLONE_NOTE}` })),
                      ]}
                      onChange={(v) => setMint({ ...mint, cloneFrom: v })}
                    />
                  </label>
                  <button type="button" className="tstc__mint-go" onClick={doMint}>
                    mint — def only, you open its first chat
                  </button>
                  {mintErr ? <div className="tstc__refusal">{mintErr}</div> : null}
                </div>
              )}
              {minted && !mintOpen ? (
                <div className="tstc__minted">
                  minted {minted} — on the roster now, not running; open its first chat from Agents
                  &amp; context
                </div>
              ) : null}
            </header>

            <div className="tstc__facets">
              {shape.map((f) => (
                <section
                  key={f.key}
                  className={`tstc__facet${openFacets[f.key] ? " tstc__facet--open" : ""}`}
                >
                  <button type="button" className="tstc__facet-head" onClick={() => toggleFacet(f.key)}>
                    <span className="tstc__facet-label">{f.label}</span>
                    <span className={`tstc__facet-sum${f.n ? "" : " tstc__facet-sum--none"}`}>{f.sum}</span>
                    <span className="tstc__facet-disclose">{openFacets[f.key] ? "▾" : "▸"}</span>
                  </button>
                  {openFacets[f.key] && <div className="tstc__facet-body">{facetBody[f.key]}</div>}
                </section>
              ))}
            </div>

            {dirty && (
              <div className="tstc__savebar">
                <span className="tstc__savebar-note">unsaved edits to {sel}</span>
                <button type="button" className="tstc__discard" onClick={discard}>
                  discard
                </button>
                <button type="button" className="tstc__save" onClick={save}>
                  save the profile
                </button>
              </div>
            )}
            {saveErr ? <div className="tstc__refusal">{saveErr}</div> : null}

            <footer className="tstc__foot">
              <div className="tstc__derive">
                <span className="tstc__foot-label">derive a profile from this one</span>
                <input
                  placeholder="the new profile's name"
                  value={deriveName}
                  onChange={(e) => setDeriveName(e.target.value)}
                />
                <button type="button" className="tstc__add" onClick={doDerive}>
                  derive — copies the saved profile
                </button>
                {deriveErr ? <div className="tstc__refusal">{deriveErr}</div> : null}
              </div>
              <button type="button" className="tstc__remove" onClick={doRemove}>
                {armedRemove ? `sure? remove ${sel}` : "remove this profile"}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
};

export default TemplateStudioC;
