import React, { useEffect, useState } from "react";
import { docsList, docsPlan, docsIndex, docsDrop, docsSearch, saveCorpus, pickPath, docsPreview, hasDocs, listDefs } from "../../utils/hostAgents";
import "./styles.scss";

// THE CORPORA SURFACE. His index, on his screen.
//
// The whole reason this panel exists is in one line of the RFC: *chunking is normally invisible,
// which is exactly why RAG rots.* A pipeline whose cuts nobody has ever looked at cannot be
// corrected, and a wrong chunk answers with the same confidence as a right one. So the dry run is
// not a debugging aid here — it is the main view, and indexing is the thing you do after reading it.
//
// Every button calls the SAME function in docs.cjs that the `docsPlan` / `docsIndex` MCP tools call.
// One implementation, two doors — the cuts he judges are the cuts an agent gets.

const fmtWhen = (iso) => {
  if (!iso) return "never indexed";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const BLANK = { name: "", kind: "permanent", root: "", glob: "**/*.md", exclude: "", agents: "everyone", treatment: "" };

// RFC-078 §2.6 — the derived baseline a registry-fed corpus earns by construction. Shown here so
// the form can say what already prints under every answer; the words themselves live in docs.cjs
// (treatmentOf), and this copy is display-only.
const DERIVED_NOTE = "auto-generated from this project's registered documents — work history, not doctrine";

// WHO CARRIES IT, as a word. `kind` says how long a corpus lives; `agents` says whose unscoped
// search reads it, and they were one field until a question about report subtypes came back
// carrying a bookkeeping corpus above this system's own chapters. "everyone" is a string, a named
// audience is a list, and the panel speaks both so the row can be read at a glance.
const audienceLabel = (a) =>
  a === "everyone" || a === undefined || a === null ? "everyone" : (Array.isArray(a) ? a : [a]).join(", ") || "named only";

// The name is a suggestion, not a demand — a folder called `SystemLynx` becomes `systemlynx`.
const nameFrom = (p) => String(p || "").split("/").filter(Boolean).pop().replace(/\.(md|markdown)$/i, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");

export default function CorporaPanel() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);      // corpus name whose plan is open
  const [plan, setPlan] = useState(null);      // the dry run for `open`
  const [maxChars, setMaxChars] = useState(2200);
  const [busy, setBusy] = useState("");
  const [say, setSay] = useState("");
  const [editing, setEditing] = useState(null); // BLANK-shaped draft, or null
  const [showChunk, setShowChunk] = useState({}); // "source#n" -> true
  // ASKING IS THE POINT. The corpora list says what is embedded; this says what it ANSWERS — the
  // same call `docs()` makes for an agent, so what he reads here is what they get.
  const [q, setQ] = useState("");
  const [hits, setHits] = useState(null); // null = not asked; [] = asked, nothing matched
  const [asking, setAsking] = useState(false);
  // PICK, THEN TICK. The form used to be corpora.json with labels on it — a root to type and a glob
  // to get right, where a typo matches nothing and the corpus is silently empty. Now the files it
  // found are the form: uncheck what you do not want, and the unchecked ones become the excludes.
  // ONE PIECE OF STATE, not two. These were `found` and `picked` as separate useStates, set one
  // after the other inside an async function — and React 17 does NOT batch updates after an
  // `await`, so it rendered in between with the list present and the selection still null, and
  // `picked.size` took the whole window to a white screen. Two values that must always agree are
  // one value.
  const [sel, setSel] = useState(null); // { all: [rel], on: Set<rel> } — or null before a pick
  const [scanning, setScanning] = useState(false);

  const refresh = async () => {
    const r = await docsList();
    if (!r) return setErr("The corpora live in the harness — open this inside the SystemView browser.");
    if (r.error) return setErr(r.error);
    setErr("");
    setRows(r.corpora || []);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ask = async (corpus) => {
    const text = q.trim();
    if (!text) { setHits(null); return; }
    setAsking(true);
    const r = await docsSearch({ q: text, limit: 8, ...(corpus ? { corpus } : {}) });
    setAsking(false);
    if (!r) return setSay("the document index is a harness capability — open this in the SystemView browser");
    if (r.error) return setSay(r.error);
    setSay("");
    setHits(r.results || []);
  };

  const scan = async (draft) => {
    if (!draft.root) return;
    setScanning(true);
    const r = await docsPreview({ root: draft.root, glob: draft.glob || "**/*.md" });
    setScanning(false);
    if (r.error) return setSay(r.error);
    const files = r.files || [];
    setSel({ all: files, on: new Set(files) });
  };

  // One file or a whole folder — the same flow, because "add this document" is the common case and
  // it should not require understanding a pattern language.
  const pick = async (kind) => {
    const r = await pickPath(kind);
    if (r.unavailable) return setSay("the file picker is a harness capability — open this in the SystemView browser");
    if (r.canceled || !r.path) return;
    if (kind === "file") {
      const parts = r.path.split("/");
      const file = parts.pop();
      const root = parts.join("/");
      const draft = { ...(editing || BLANK), root, glob: file, name: (editing && editing.name) || nameFrom(file) };
      setEditing(draft);
      setSel({ all: [file], on: new Set([file]) });
      return;
    }
    const draft = { ...(editing || BLANK), root: r.path, glob: "**/*.md", name: (editing && editing.name) || nameFrom(r.path) };
    setEditing(draft);
    scan(draft);
  };

  const readCuts = async (name, mc) => {
    setBusy(`plan:${name}`);
    const r = await docsPlan(name, { maxChars: mc || maxChars });
    setBusy("");
    if (!r || r.error) return setSay((r && r.error) || "could not read the cuts");
    setOpen(name);
    setPlan(r.plan);
    setSay("");
  };

  const runIndex = async (name) => {
    setBusy(`index:${name}`);
    const r = await docsIndex(name);
    setBusy("");
    if (r.error) return setSay(r.error);
    const x = r.result || {};
    setSay(`${x.corpus}: ${x.indexed} embedded · ${x.skipped} unchanged${x.changedFiles ? ` · ${x.changedFiles} files changed` : ""}${x.removed ? ` · ${x.removed} removed` : ""}`);
    refresh();
  };

  // DELETE IS ONE ACT, because it was two and they did not add up to it. `drop` removed the embedded
  // chunks; removing the corpus from the config was a THIRD button hidden inside the edit form. So
  // deleting a corpus meant row → drop, row → edit, form → remove from config, and the button on the
  // row that looked like delete left a corpus still listed, still pointed at its folder, one press
  // from coming back. His words after doing exactly that: *"I don't want it dropping it only, remove
  // it from the vector but not disconnect it from some configuration."*
  //
  // The files are never touched by either half, which is what makes one confirm honest.
  const runDelete = async (name, chunks) => {
    if (!window.confirm(
      `Delete the corpus "${name}"?\n\n` +
      `${chunks ? `Its ${chunks} embedded chunks go, and it` : "It"} is removed from the config — it stops being a corpus.\n\n` +
      `The files on disk are not touched.`
    )) return;
    setBusy(`drop:${name}`);
    let dropped = 0;
    if (chunks) {
      const d = await docsDrop(name);
      if (d.error) { setBusy(""); return setSay(d.error); }
      dropped = d.dropped || 0;
    }
    // EVEN IF THE DROP FOUND NOTHING. A corpus whose chunks are already gone is the exact state that
    // sent him looking for a delete in the first place — the config entry is the thing that outlives.
    const r = await saveCorpus({ name, remove: true });
    setBusy("");
    if (r.error) return setSay(r.error);
    setSay(`deleted ${name}${dropped ? ` — ${dropped} chunks dropped` : ""}`);
    if (open === name) { setOpen(null); setPlan(null); }
    refresh();
  };

  // EVERY AGENT THAT EXISTS, so the audience is a set of CHECKBOXES rather than a name he has to
  // spell. A slot typed by hand is a corpus published to nobody, and it would look identical to
  // one published correctly.
  const [slots, setSlots] = useState([]);
  useEffect(() => {
    let dead = false;
    (async () => {
      const defs = await listDefs();
      if (!dead) setSlots((defs || []).map((d) => d.id || d.slot || d.projectCode).filter(Boolean).sort());
    })();
    return () => { dead = true; };
  }, []);

  const save = async () => {
    const d = editing;
    // A REGISTRY-FED CORPUS HAS NO ROOT TO DEMAND — the registry is its feed, and the harness
    // keeps that feed whatever this form sends (RFC-078 §2.6: one fact, no second copy).
    if (!d.name.trim() || (!d.registry && !String(d.root || "").trim())) return setSay("a corpus needs a name and a root");
    setBusy("save");
    // THE UNTICKED FILES ARE THE EXCLUDES. An exact path is a valid pattern that matches only
    // itself, so nothing here needs him to write one — the list he just read IS the config.
    const dropped = sel ? sel.all.filter((f) => !sel.on.has(f)) : [];
    const typed = String(d.exclude || "").split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
    const r = await saveCorpus({
      name: d.name.trim(),
      kind: d.kind,
      ...(d.registry
        ? {}
        : {
            root: d.root.trim(),
            glob: d.glob.trim() || "**/*.md",
            exclude: [...new Set([...dropped, ...typed])],
          }),
      agents: d.agents,
      // always sent, even empty — an empty string is how a statement is taken back
      treatment: String(d.treatment || "").trim(),
    });
    setBusy("");
    if (r.error) return setSay(r.error);
    setEditing(null);
    setSel(null);
    setSay(`saved ${d.name} — ${sel ? sel.on.size : "all"} file(s). Read the cuts, then index.`);
    refresh();
  };

  if (!hasDocs() && !rows)
    return (
      <div className="corpora corpora--empty">
        <h3>Document corpora</h3>
        <p>{err || "The corpora are a harness capability — open this inside the SystemView browser to manage them."}</p>
      </div>
    );

  return (
    <div className="corpora">
      <div className="corpora__head">
        <h3>Document corpora</h3>
        <div className="corpora__headnote">
          What is embedded, how it was cut, and what has drifted since. <b>Read the cuts before you index</b> —
          chunking is invisible once it is done, and a wrong chunk answers as confidently as a right one.
        </div>
        <button className="corpora__add" onClick={() => setEditing({ ...BLANK })}>+ corpus</button>
      </div>

      {/* ONE QUESTION FIELD, the same shape the notes surface uses — because from his side it is the
          same question ("what can be pulled here?") even though the door underneath is the other one. */}
      <div className="corpora__query">
        <input
          className="corpora__q"
          value={q}
          placeholder="Ask the documentation — the same answer an agent gets…"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask(open || undefined)}
        />
        <button onClick={() => ask(open || undefined)} disabled={asking}>{asking ? "asking…" : "Search"}</button>
        {hits !== null ? <button className="corpora__ghost" onClick={() => { setHits(null); setQ(""); }}>Clear</button> : null}
      </div>
      {open && hits !== null ? <div className="corpora__scoped">searching <b>{open}</b> only — clear the open corpus to search all of them</div> : null}

      {hits !== null ? (
        <div className="corpora__hits">
          {!hits.length ? (
            <div className="corpora__none">
              Nothing matched that question. Empty means nothing matched <i>that phrasing</i> — not that it is
              undocumented. Try the angle you would use with a person.
            </div>
          ) : null}
          {hits.map((h, i) => (
            <div className="corpora__hit" key={`${h.corpus}:${h.source}:${h.line}:${i}`}>
              <div className="corpora__hitwhere">
                <span className="corpora__hitscore">{typeof h.score === "number" ? h.score.toFixed(2) : ""}</span>
                <b>{h.source}</b>
                {h.headingPath && h.headingPath.length ? <span className="corpora__path">{h.headingPath.join("  ›  ")}</span> : null}
                {h.part ? <span className="corpora__part">{h.part}</span> : null}
                <span className="corpora__hitcorpus">{h.corpus}</span>
                {/* STALE IS SAID OUT LOUD. A chunk whose file has moved on still answers, and
                    nothing about the answer looks old unless something says so. */}
                {h.stale ? <span className="corpora__stale">the file has changed since this was indexed</span> : null}
              </div>
              <pre className="corpora__text">{h.text}</pre>
            </div>
          ))}
        </div>
      ) : null}

      {err ? <div className="corpora__err">{err}</div> : null}
      {say ? <div className="corpora__say">{say}</div> : null}

      {editing ? (
        <div className="corpora__form">
          {/* STEP ONE IS A BUTTON, not a text field. Adding one document is the common case and it
              must not require understanding a pattern language. A REGISTRY-FED corpus has nothing
              to pick — its files are the project's registered documents, and offering a folder
              picker here would be offering to break that. */}
          {editing.registry ? (
            <div className="corpora__pick">
              <span className="corpora__fed">machine-fed</span>
              <span className="corpora__picked">
                fed by the <b>{editing.registry}</b> registry — its files are that project's registered documents
              </span>
            </div>
          ) : (
            <div className="corpora__pick">
              <button onClick={() => pick("file")}>Choose a document…</button>
              <button onClick={() => pick("dir")}>Choose a folder…</button>
              {editing.root ? (
                <span className="corpora__picked">
                  {editing.root}
                  {editing.glob && editing.glob !== "**/*.md" ? <b>/{editing.glob}</b> : <i> · all markdown, any depth</i>}
                </span>
              ) : (
                <span className="corpora__hint">pick one file, or a folder and tick what you want from it</span>
              )}
            </div>
          )}

          {scanning ? <div className="corpora__hint">looking…</div> : null}

          {/* WHAT IT FOUND IS THE FORM. Untick and it becomes an exclude — no glob to get right, and
              nothing silently matching nothing. */}
          {sel ? (
            sel.all.length ? (
              <div className="corpora__files">
                <div className="corpora__fileshead">
                  {sel.on.size} of {sel.all.length} selected
                  <button className="corpora__ghost" onClick={() => setSel({ ...sel, on: new Set(sel.all) })}>all</button>
                  <button className="corpora__ghost" onClick={() => setSel({ ...sel, on: new Set() })}>none</button>
                </div>
                <div className="corpora__filelist">
                  {sel.all.map((f) => (
                    <label key={f} className={sel.on.has(f) ? "" : "is-off"}>
                      <input
                        type="checkbox"
                        checked={sel.on.has(f)}
                        onChange={() => {
                          const next = new Set(sel.on);
                          if (next.has(f)) next.delete(f);
                          else next.add(f);
                          setSel({ ...sel, on: next });
                        }}
                      />
                      {f}
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="corpora__nochunks">no markdown found in there</div>
            )
          ) : null}

          <div className="corpora__formrow">
            <label>call it<input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="systemview-docs" /></label>
            <label>kind
              <select value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value })}>
                <option value="permanent">permanent — it outlives the task that made it</option>
                <option value="working">working — an agent's scratch, droppable</option>
              </select>
            </label>
          </div>

          {/* RFC-078 §2.6 — THE TREATMENT: his statement on how to read hits from this shelf.
              It prints at the bottom of any retrieval answer carrying this corpus's hits —
              instructions where the results are, not metadata in a manual. A registry-fed corpus
              already carries a derived baseline nobody authored; what he writes here prints on
              top of it. Saved into the same corpora.json entry everything else on this form is. */}
          <div className="corpora__formrow corpora__formrow--treatment">
            <label className="corpora__treatlabel">
              treatment — how to read hits from this shelf
              <input
                value={editing.treatment || ""}
                onChange={(e) => setEditing({ ...editing, treatment: e.target.value })}
                placeholder="e.g. the vendor's word — quote it, never paraphrase it"
              />
            </label>
            <div className="corpora__treatnote">
              {editing.registry
                ? `This corpus is machine-fed, so every answer already says "${DERIVED_NOTE}" — whatever you write here prints on top of that line.`
                : "Prints at the bottom of any retrieval answer that carries this corpus's hits. Leave it empty to say nothing."}
            </div>
          </div>

          {/* WHO CARRIES IT — a separate question from how long it lives, and the one that was
              missing. A search that names no corpus reads only the ones its agent carries, so
              this decides whether a bookkeeping corpus can answer a question about reports.
              It is never a wall: anyone naming the corpus reads it regardless, and a search that
              holds one back says so. Only shown for a permanent corpus, because a working one is
              invisible unless somebody names it whatever this says. */}
          {editing.kind === "permanent" && (
            <div className="corpora__formrow corpora__formrow--audience">
              <div className="corpora__audience">
                <span className="corpora__audience-what">carried by</span>
                {/* PILLS, NOT CHECKBOXES. A checkbox is a form control for a question with an
                    answer you submit; this is a state you toggle and read at a glance, and the
                    same shape already says "what this card owes" on the board. Eight real boxes
                    also stacked their labels and turned one line into a second form. */}
                <button
                  type="button"
                  className={`corpora__slot${editing.agents === "everyone" ? " is-on" : ""}`}
                  onClick={() => setEditing({ ...editing, agents: "everyone" })}
                >
                  every agent
                </button>
                {slots.length === 0 && <i className="corpora__audience-what">no agents found</i>}
                {slots.map((slot) => {
                  const on = editing.agents !== "everyone" && (Array.isArray(editing.agents) ? editing.agents : []).includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`corpora__slot${on ? " is-on" : ""}`}
                      title={on ? `${slot} carries this — press to take it off` : `give ${slot} this corpus`}
                      onClick={() => {
                        const cur = editing.agents === "everyone" || !Array.isArray(editing.agents) ? [] : editing.agents;
                        setEditing({ ...editing, agents: on ? cur.filter((x) => x !== slot) : [...cur, slot] });
                      }}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              <div className="corpora__audience-note">
                Naming a corpus reads it whatever this says — the scope is a default, not a wall,
                and a search that holds one back names it so you can go and look.
              </div>
            </div>
          )}

          <div className="corpora__formacts">
            <button onClick={save} disabled={busy === "save" || (!editing.registry && !editing.root)}>{busy === "save" ? "saving…" : "save"}</button>
            <button className="corpora__ghost" onClick={() => { setEditing(null); setSel(null); }}>cancel</button>
          </div>
        </div>
      ) : null}

      <table className="corpora__table">
        <thead>
          <tr><th>corpus</th><th>kind</th><th>carried by</th><th>files</th><th>chunks</th><th>stale</th><th>last indexed</th><th /></tr>
        </thead>
        <tbody>
          {(rows || []).map((c) => (
            <tr key={c.name} className={open === c.name ? "is-open" : ""}>
              <td>
                <button className="corpora__name" onClick={() => (open === c.name ? (setOpen(null), setPlan(null)) : readCuts(c.name))}>{c.name}</button>
                {/* RFC-078 §2.6 — A MACHINE-FED CORPUS READS APART FROM THE AUTHORED HANDBOOKS,
                    keyed off the same `registry` flag that feeds it: one fact, no second copy. */}
                {c.registry ? (
                  <div className="corpora__root corpora__root--registry">
                    <span className="corpora__fed">machine-fed</span> from the <b>{c.registry}</b> registry — work history, not doctrine
                  </div>
                ) : (
                  <div className="corpora__root">{c.root}<span className="corpora__glob">{c.glob}</span></div>
                )}
                {c.treatment ? <div className="corpora__treatment">“{c.treatment}”</div> : null}
              </td>
              <td><span className={`corpora__kind corpora__kind--${c.kind}`}>{c.kind}</span></td>
              {/* A WORKING CORPUS HAS NO AUDIENCE TO SHOW — it is invisible unless somebody names
                  it, whatever its field says, and printing a carrier list beside it would
                  describe a reach it does not have. */}
              <td>
                {c.kind === "permanent" ? (
                  <span className={`corpora__aud-chip${c.agents === "everyone" ? " corpora__aud-chip--all" : ""}`}>
                    {audienceLabel(c.agents)}
                  </span>
                ) : (
                  <span className="corpora__aud-chip corpora__aud-chip--none">named only</span>
                )}
              </td>
              {/* MATCHED vs INDEXED. Showing only what is embedded made a corpus he had just
                  defined read as 0 files — which says "nothing there" and means "not indexed yet". */}
              <td>
                {typeof c.matched === "number" && c.matched !== c.files ? (
                  <span className="corpora__pending">{c.matched} matched<i>{c.files} indexed</i></span>
                ) : (
                  c.files
                )}
              </td>
              <td>{c.chunks || <span className="corpora__ok">not indexed</span>}</td>
              {/* STALENESS IS THE NUMBER THAT MATTERS. A corpus whose files have moved on is still
                  answering, and nothing about the answer looks old. */}
              <td>{c.stale ? <span className="corpora__stale">{c.stale}</span> : <span className="corpora__ok">—</span>}</td>
              <td className="corpora__when">{fmtWhen(c.lastIndexed)}</td>
              {/* The BUTTONS flex, not the cell. `display:flex` on a <td> takes it out of the
                  table layout entirely — it stops sharing the row's height and border, which is
                  exactly what it looked like: two columns side by side that never agreed. */}
              <td className="corpora__actcell">
                <div className="corpora__acts">
                <button onClick={() => readCuts(c.name)} disabled={busy === `plan:${c.name}`}>{busy === `plan:${c.name}` ? "…" : "read the cuts"}</button>
                <button onClick={() => runIndex(c.name)} disabled={busy === `index:${c.name}`}>{busy === `index:${c.name}` ? "indexing…" : c.chunks ? "re-index" : "index"}</button>
                <button className="corpora__ghost" onClick={() => setEditing({ name: c.name, kind: c.kind, root: c.root || "", glob: c.glob || "**/*.md", exclude: "", agents: c.agents === undefined ? "everyone" : c.agents, treatment: c.treatment || "", ...(c.registry ? { registry: c.registry } : {}) })}>edit</button>
                {/* ALWAYS OFFERED, unlike the old `drop` which hid itself once the chunks were gone —
                    leaving a corpus that could not be deleted from the row it was listed on. */}
                <button className="corpora__danger" onClick={() => runDelete(c.name, c.chunks)} disabled={busy === `drop:${c.name}`}>delete</button>
                </div>
              </td>
            </tr>
          ))}
          {rows && !rows.length ? (
            <tr><td colSpan={7} className="corpora__none">No corpora yet. A corpus is a root, a glob and what to leave out — and excludes are not garnish: the first real dry run pulled 261 chunks of RFCs and scratch notes into a "reference" corpus.</td></tr>
          ) : null}
        </tbody>
      </table>

      {plan && open ? (
        <div className="corpora__plan">
          <div className="corpora__planhead">
            <b>{plan.corpus}</b> — the cuts, nothing embedded
            <span className="corpora__totals">
              {plan.totals.files} files · {plan.totals.chunks} chunks · biggest {plan.totals.biggest}
              {plan.totals.split ? ` · ${plan.totals.split} split` : ""}
              {plan.totals.overMax ? ` · ${plan.totals.overMax} over max` : ""}
              {plan.totals.empty ? ` · ${plan.totals.empty} files produced nothing` : ""}
            </span>
            <label className="corpora__max">
              maxChars
              <input
                type="number"
                onWheel={(e) => e.currentTarget.blur()}
                value={maxChars}
                min={400}
                step={100}
                onChange={(e) => setMaxChars(Number(e.target.value) || 2200)}
                onBlur={() => readCuts(open, maxChars)}
              />
              <span className="corpora__hint">change it and re-read — this is how you tune the cuts</span>
            </label>
          </div>
          {plan.files.map((f) => (
            <div key={f.source} className="corpora__file">
              <div className="corpora__filehead">
                {f.source}
                <span className="corpora__filemeta">{f.chunks.length} chunks · {f.bytes}b · {f.hash}</span>
              </div>
              {!f.chunks.length ? (
                <div className="corpora__nochunks">nothing survived the cut — every heading here is shorter than the minimum body</div>
              ) : null}
              {f.chunks.map((c, n) => {
                const key = `${f.source}#${n}`;
                return (
                  <div key={key} className="corpora__chunk">
                    <button className="corpora__chunkhead" onClick={() => setShowChunk({ ...showChunk, [key]: !showChunk[key] })}>
                      <span className="corpora__chars">{c.chars}</span>
                      {c.part ? <span className="corpora__part">{c.part}</span> : null}
                      <span className="corpora__path">{c.headingPath.length ? c.headingPath.join("  ›  ") : "(preamble)"}</span>
                    </button>
                    {showChunk[key] ? <pre className="corpora__text">{c.text}</pre> : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
