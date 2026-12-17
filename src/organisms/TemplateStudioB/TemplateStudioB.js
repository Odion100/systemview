import React, { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "../../atoms/Markdown/Markdown";
import SvSelect from "../../atoms/SvSelect/SvSelect";
import AccountPanel from "./AccountPanel";
import Terminal from "../Terminal/Terminal";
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
  getDef,
  saveDef,
  removeDef,
  listHooks,
  listSkills,
  listSkillSources,
  createSkill,
  listTools,
  listDocs,
  listHelp,
  docsList,
  readAuth,
  startSignIn,
} from "../../utils/hostAgents";
import { skillDoc } from "../AgentProfile/skillSources";
import { records as loadRecords } from "../../utils/hostContext";
import { carriesSkill, nextSkills } from "../../utils/skillCarry";
import JobsSection from "./sections/JobsSection";
import HooksEditor from "./sections/HooksEditor";
import CompactionBar from "../../molecules/CompactionBar/CompactionBar";
import "./TemplateStudioB.scss";

// What each level means, in the summary line — the same three the harness composes into the prompt.
const VERBOSITY_SUMMARY = {
  terse: "as few words as carry the answer",
  brief: "the answer, then a short why",
  full: "reasoning and what was measured",
};

// THE DOSSIER STUDIO (variant B). The surface holds two kinds of thing and the WORDS are load-
// bearing — a TEMPLATE is a reusable shape with the identity blanked; an AGENT is a live def. The
// rail lists Templates on top, Agents below; opening either maps it as a dossier, not a form: a
// rail card wearing an honest composition fingerprint, and the open thing mapped as NUMBERED
// SECTIONS — description, role document, loop context, corpora, hooks, skills, tools, chores, jobs,
// subscriptions, permissions, thinking, mcp servers, spawn. Collapsed, each is a summary line, so it reads as a
// table of contents of the shape. Open, each one edits IN PLACE. One sticky bar saves the WHOLE
// record back (load → replace only what an editor owns → save whole), so fields no editor here
// knows about survive untouched — and the bar NAMES what it saves: "update the agent" for a live
// def, "save the template" for a shape, because saying "profile" over an agent read as confusing.
//
// The spawn keeps its contract: createAgent makes a DEF only (created, not running — the first
// chat is a choice made at the agent); every refusal the host answers is shown verbatim, never
// retried past, and never resets what was typed.

const PERIODS = ["daily", "weekly", "monthly"];
const MODES = ["default", "acceptEdits", "plan", "bypassPermissions"];

const deep = (v) => JSON.parse(JSON.stringify(v));
const asList = (v) => (Array.isArray(v) ? v : []);

// A selection is KIND + KEY — a template by name, or a live AGENT by id — so the two never collide
// when they share a name. Stored as "<kind>::<key>"; parsed where the bare name or the kind is
// needed (load/save route by kind: a template through getTemplate/saveTemplate, an agent through
// getDef/saveDef). The dossier's editors are identical for both: a template record and an agent
// record both carry the composition under `.def` plus `permissionMode` at the top.
const LAST_SEL = "tsb:lastSel"; // the last-opened selection, so the tab never lands on a blank dossier
const selKey = (kind, key) => `${kind}::${key}`;
const parseSel = (s) => {
  const i = String(s || "").indexOf("::");
  return i < 0 ? { kind: "template", key: String(s || "") } : { kind: s.slice(0, i), key: s.slice(i + 2) };
};

// A chore line may be a bare string or { what, period, count } — read all, write back only what
// changed. `count` (times per period, his "twice weekly") is carried only when >1, so a once-per-
// period line stays exactly { what, period } and nothing on disk changes shape.
export const choreView = (c) => {
  const base =
    typeof c === "string" ? { what: c, period: "weekly" } : { what: (c && c.what) || "", period: (c && c.period) || "weekly" };
  const count = Math.min(30, Math.max(1, Math.floor(Number(c && c.count) || 1)));
  return count > 1 ? { ...base, count } : base;
};

// A tool name is shown friendly: an MCP tool `mcp__<server>__<tool>` reads as its tool with the
// server as a tag (the server segment itself can carry underscores, so split on the LAST `__`); a
// built-in reads as itself.
export const toolMeta = (name) => {
  const n = String(name || "");
  if (!n.startsWith("mcp__")) return { label: n, server: "" };
  const rest = n.slice(5);
  const i = rest.lastIndexOf("__");
  return i < 0 ? { label: rest, server: "" } : { label: rest.slice(i + 2), server: rest.slice(0, i) };
};

// A subscription's `what` is an address — "note:<slug>@<scope>" — shown as its parts, never edited here.
export const subParts = (s) => {
  const w = String((s && s.what) || "");
  const m = /^(\w+):(.+)@([^@]+)$/.exec(w);
  return m ? { kind: m[1], slug: m[2], scope: m[3] } : { kind: "", slug: w, scope: "" };
};

// The fingerprint a rail card wears — counted honestly off the def; absent lists appear as nothing.
export const fingerprintOf = (rec) => {
  const def = (rec && rec.def) || {};
  const words = def.prompt ? String(def.prompt).split(/\s+/).filter(Boolean).length : 0;
  const count = (list, one, many) => (asList(list).length ? `${asList(list).length} ${asList(list).length === 1 ? one : many}` : null);
  return [
    words ? `${words}-word doc` : null,
    count(def.corpora, "corpus", "corpora"),
    count(def.hooks, "hook", "hooks"),
    count(def.chores, "chore", "chores"),
    count(def.subscriptions, "sub", "subs"),
  ].filter(Boolean);
};

// One numbered expand. Collapsed it is a summary line — the dossier's table of contents.
const Section = ({ num, label, summary, open, onToggle, children }) => (
  <div className={`tsb__sec${open ? " tsb__sec--open" : ""}`}>
    <button type="button" className="tsb__sec-head" onClick={onToggle} aria-expanded={open}>
      <span className="tsb__sec-num">{num}</span>
      <span className="tsb__sec-label">{label}</span>
      {!open && <span className="tsb__sec-summary">{summary}</span>}
      <span className="tsb__sec-disclose">{open ? "▾" : "▸"}</span>
    </button>
    {open && <div className="tsb__sec-body">{children}</div>}
  </div>
);

const TemplateStudioB = ({ onOpenDoc, autoSelect = true, selected = null, onSelect } = {}) => {
  const [dark] = useAppDark();
  const [tpls, setTpls] = useState(null); // null = still asking, [] = answered "none"
  const [recs, setRecs] = useState({}); // name -> the whole record, as saved
  const [drafts, setDrafts] = useState({}); // name -> the record being edited (whole, deep copy)
  const [defs, setDefs] = useState([]); // the roster, for deriving and cloneFrom
  const [corpora, setCorpora] = useState([]); // corpus names the store knows
  const [hookLib, setHookLib] = useState([]); // the hook library — { name, on }
  const [skillLib, setSkillLib] = useState([]); // the skills known here — { name, description, where/source }
  const [skillSrcs, setSkillSrcs] = useState([]); // where skills come from — { name, writable, discoverable, count }
  const [skillNew, setSkillNew] = useState(null); // inline "+ new skill" name, or null when closed
  const [newSrv, setNewSrv] = useState({ name: "", url: "" }); // the add-an-MCP-server blanks
  const [toolLib, setToolLib] = useState(null); // null = still asking; { selectable, always, source }
  // ALWAYS-ON ROWS UNFOLD TO THEIR METHOD CALLS (his ask 2026-12-12): one server per row, the row
  // expandable to what each method actually says — the same discovery-index text findTool searches.
  const [alwaysOpen, setAlwaysOpen] = useState({});
  const [alwaysIndex, setAlwaysIndex] = useState({});
  const [tickOpen, setTickOpen] = useState({}); // tickable tool rows unfold the same way (his catch: not only the uncheckable ones)
  const [srvOpen, setSrvOpen] = useState({}); // the MCP-servers section's harness rows
  useEffect(() => {
    let dead = false;
    loadRecords("mcp-tools")
      .then((r) => {
        if (dead) return;
        const idx = {};
        ((r && r.records) || []).forEach((rec) => {
          if (rec.meta && rec.meta.kind === "mcp" && rec.meta.callable) idx[rec.meta.callable] = rec.text;
        });
        setAlwaysIndex(idx);
      })
      .catch(() => {});
    return () => { dead = true; };
  }, []);
  // THE SYSTEM'S OWN AUTO-COMPACTION NUMBERS (his catch 2026-12-12: "where's the default? It just
  // says default as the placeholder and it's empty"). The door is the same one the chat panel
  // reads — the harness owns the values — so the defaults shown here are the live ones, never a
  // copy baked into this file. null = door absent or still asking; the UI then says so instead of
  // inventing a number.
  // SIGNING IN OPENS A TERMINAL IN THE MAIN PANE, not in the rail — `setup-token` prints a URL to
  // read and waits for a code pasted back, and the rail is 300px. It does NOT touch the selection
  // model: one flag short-circuits the dossier, so an agent stays open underneath it.
  const [signIn, setSignIn] = useState(null);
  const beginSignIn = useCallback(async () => {
    const r = await startSignIn();
    setSignIn(r && r.ok ? r : { error: (r && r.error) || "could not start a sign-in" });
  }, []);
  const [compactSys, setCompactSys] = useState(null);
  useEffect(() => {
    let dead = false;
    const door = typeof window !== "undefined" && window.systemview && window.systemview.compaction;
    if (!door || !door.read) return undefined;
    door
      .read()
      .then((r) => {
        if (!dead && r && r.settings && typeof r.settings === "object") setCompactSys(r.settings);
      })
      .catch(() => {});
    return () => { dead = true; };
  }, []);
  const [docLib, setDocLib] = useState(null); // the open AGENT's doc stack — [{every}] + [{this}]; null = none/loading
  const [sel, setSel] = useState(null);
  const [secs, setSecs] = useState({ doc: true });
  const [docEdit, setDocEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [spawn, setSpawn] = useState({ id: "", name: "", projectCode: "", cloneFrom: "" });
  const [spawnErr, setSpawnErr] = useState("");
  const [created, setCreated] = useState("");
  const [dupOpen, setDupOpen] = useState(false);
  const [dupName, setDupName] = useState("");
  const [armedDel, setArmedDel] = useState(false);
  const [ready, setReady] = useState(false); // the roster has finished loading — so auto-select sees the FINAL lists

  const refresh = useCallback(async () => {
    if (!hasTemplates()) return;
    const list = (await listTemplates()) || [];
    setTpls(list);
    const pairs = await Promise.all(list.map(async (t) => [selKey("template", t.name), await getTemplate(t.name)]));
    // Merge, never replace — agent records loaded on open live in the same map and must survive a refresh.
    setRecs((m) => ({ ...m, ...Object.fromEntries(pairs.filter(([, r]) => r)) }));
    const defList = (await listDefs()) || [];
    setDefs(defList);
    const dl = await docsList();
    // KEEP THE WHOLE CORPUS OBJECT, not just the name — `agents` is the audience (who carries it:
    // "everyone" or a list of slots). def.corpora is only the EXPLICIT pin; the true carried set is
    // audience ∪ pin, and showing only def.corpora read "carries none" for every agent (his catch).
    setCorpora(asList(dl && dl.corpora).filter((c) => c && c.name));
    const hk = await listHooks();
    setHookLib(asList(hk && hk.hooks));
    // SKILLS ARE SHARED FILES, not per-agent state (SDK + system + project), so the set is listed
    // off a reference agent — the global skills are the same for everyone, and a template is not
    // tied to one agent. A profile carries NAMES (def.skills, opt-out: empty = all); which skills
    // exist where a spawned agent lands is the project's, not the template's to fix.
    const ref = (defList[0] && defList[0].id) || "";
    setSkillLib(asList(await listSkills(ref)));
    setSkillSrcs(asList(await listSkillSources(ref))); // where those skills come from — writable, discoverable, count
    // TOOLS — the SELECTABLE universe is listed off a reference agent too (the SDK set is the same
    // for everyone; the harness tools that ride regardless come back under `always`).
    setToolLib(await listTools(ref));
    setReady(true); // lists are final now — auto-select may run against them
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  // LAND ON SOMETHING, NEVER A BLANK PAGE (his call). Once the roster has loaded and nothing is
  // open, select the last thing opened if it still exists, else the top agent, else the top
  // template. Runs once — a mid-session close is his to make and is left alone. ABOVE the early
  // return so the hook order is unconditional; its callback closes over `open` (defined below) and
  // runs only after render, so the reference resolves.
  // FOLLOW THE PAGE'S SELECTION IN (the other half of selection-across-tabs): an agent picked on
  // the Context tab opens here too. Applied only when `selected` CHANGES — a ref guards it, so
  // closing the dossier by hand is never fought by a re-open of the same id.
  const appliedSel = useRef(selected);
  useEffect(() => {
    if (selected === appliedSel.current) return;
    appliedSel.current = selected;
    if (!selected || !ready) return;
    const k = selKey("agent", selected);
    if (sel !== k && defs.some((d) => d.id === selected)) open("agent", selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, ready, defs]);

  const didDefault = useRef(false);
  useEffect(() => {
    if (!autoSelect || didDefault.current || sel || !ready) return; // wait for the FINAL lists
    if (!defs.length && !(tpls && tpls.length)) return; // nothing to land on at all
    didDefault.current = true;
    // the page's selection outranks this tab's own memory — land on the agent the page holds
    if (selected && defs.some((d) => d.id === selected)) { open("agent", selected); return; }
    let last = null;
    try { last = localStorage.getItem(LAST_SEL); } catch { /* storage off */ }
    const stillThere = (k) => {
      if (!k) return false;
      const p = parseSel(k);
      return p.kind === "agent" ? defs.some((d) => d.id === p.key) : (tpls || []).some((t) => t.name === p.key);
    };
    if (stillThere(last)) {
      const p = parseSel(last);
      open(p.kind, p.key);
    } else if (defs.length) {
      open("agent", defs[0].id);
    } else {
      open("template", tpls[0].name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, defs, tpls]);

  if (!hasTemplates()) return <div className="tsb__none">The harness bridge is not here — templates live on the shell.</div>;

  const cur = sel ? parseSel(sel) : null; // { kind, key } of the open selection
  const draft = sel ? drafts[sel] : null;
  const savedRec = sel ? recs[sel] : null;
  const dirtyOf = (key) => !!(drafts[key] && recs[key] && JSON.stringify(drafts[key]) !== JSON.stringify(recs[key]));
  const dirty = sel ? dirtyOf(sel) : false;

  // Open a TEMPLATE (by name) or a live AGENT (by id). Same dossier either way — only where the
  // record is loaded from and saved to differs, and that is routed by kind.
  const open = async (kind, key) => {
    const k = selKey(kind, key);
    if (sel === k) {
      setSel(null); // clicking the open one again closes the dossier — the minimize
      if (kind === "agent" && typeof onSelect === "function") onSelect(null);
      return;
    }
    setSel(k);
    // THE PAGE'S ONE SELECTION (his ask: selection carries across tabs) — an agent opened here is
    // the agent the Context/Statistics/Worklist tabs land on. Templates are this tab's own.
    if (kind === "agent" && typeof onSelect === "function") onSelect(key);
    // remember the last thing OPENED, so arriving at this tab lands on it rather than a blank page
    try { localStorage.setItem(LAST_SEL, k); } catch { /* storage off — default to the top agent */ }
    setSecs({ doc: true });
    setDocEdit(false);
    setSaveErr("");
    setSpawnErr("");
    setCreated("");
    setArmedDel(false);
    setDupOpen(false);
    setDocLib(null); // a template carries no doc stack; an agent's loads below
    let rec = recs[k];
    if (!rec) {
      rec = kind === "agent" ? await getDef(key) : await getTemplate(key);
      if (rec) setRecs((m) => ({ ...m, [k]: rec }));
    }
    if (rec && !drafts[k]) setDrafts((m) => ({ ...m, [k]: deep(rec) }));
    // AN AGENT HAS A DOC STACK — the every-agent docs (presence, system context) plus its own
    // (agent doc + the CLAUDE.md stack at its cwd). A template has neither (no identity, no cwd),
    // so only an agent loads it. null stays for a template, which the section reads as "n/a".
    if (kind === "agent") {
      const [docs, help] = await Promise.all([listDocs(key), listHelp()]);
      const every = asList(help).filter((h) => h && h.side === "agent"); // presence + system context
      setDocLib({ every, mine: asList(docs) });
    }
  };

  // Every editor goes through these two, so only owned fields are ever replaced — the rest of the
  // record rides through a save untouched.
  const patchDraft = (patch) => setDrafts((m) => ({ ...m, [sel]: { ...m[sel], ...patch } }));
  const patchDef = (patch) => setDrafts((m) => ({ ...m, [sel]: { ...m[sel], def: { ...(m[sel].def || {}), ...patch } } }));
  const setDefList = (key, arr) =>
    setDrafts((m) => {
      const def = { ...(m[sel].def || {}) };
      if (arr && arr.length) def[key] = arr;
      else delete def[key]; // an emptied list leaves no key behind, so untouched stays untouched
      return { ...m, [sel]: { ...m[sel], def } };
    });

  const saveWhole = async () => {
    setSaving(true);
    setSaveErr("");
    // An AGENT saves its whole record back through saveDef (identity and all round-trip); a TEMPLATE
    // through saveTemplate by name. Both take the whole draft, so a field no editor here owns survives.
    const r = cur.kind === "agent" ? await saveDef(drafts[sel]) : await saveTemplate(cur.key, drafts[sel]);
    setSaving(false);
    if (r && r.ok === false) {
      setSaveErr(r.error || "the save was refused");
      return;
    }
    setRecs((m) => ({ ...m, [sel]: deep(drafts[sel]) }));
  };
  const discard = () => {
    setDrafts((m) => ({ ...m, [sel]: deep(recs[sel]) }));
    setSaveErr("");
  };

  // THE SPAWN, from EITHER a template or an agent (his call — on an agent you shouldn't have to cut
  // a template first; a direct spawn should just work). A template spawns through createAgent
  // directly. An agent is a FULL clone — role document, skills, corpora and all — which createAgent's
  // own clone-from-agent cannot do (it copies only corpora/hooks/chores). So we cut a working
  // template from the agent, spawn from it, and remove it in one gesture: full shape, no leftover.
  const doSpawn = async () => {
    setSpawnErr("");
    setCreated("");
    if (cur.kind === "agent") {
      const tmp = `clone-${String(cur.key).replace(/[^a-z0-9-]/gi, "")}-${Date.now().toString(36)}`.slice(0, 48).toLowerCase();
      const t = await createTemplate(tmp, cur.key);
      if (t && t.ok === false) { setSpawnErr(t.error || "could not cut the working template"); return; }
      const tname = (t && t.name) || tmp;
      const r = await createAgent({ template: tname, id: spawn.id, name: spawn.name, projectCode: spawn.projectCode });
      await removeTemplate(tname); // the working template is a means, not a thing we keep
      if (r && r.ok === false) { setSpawnErr(r.error || "refused"); return; }
    } else {
      const r = await createAgent({
        template: cur.key,
        id: spawn.id,
        name: spawn.name,
        projectCode: spawn.projectCode,
        cloneFrom: spawn.cloneFrom || undefined,
      });
      if (r && r.ok === false) { setSpawnErr(r.error || "refused"); return; }
    }
    setCreated(spawn.id);
    setSpawn({ id: "", name: "", projectCode: "", cloneFrom: "" });
    refresh();
  };

  const def = (draft && draft.def) || {};
  const toggleSec = (k) => setSecs((s) => ({ ...s, [k]: !s[k] }));

  // THINKING — `def.thinking = { display, budget }`, what a session opens on (the chat's think: chip
  // overrides per session). display null = the whole stream, so "full" clears it rather than storing
  // a word for it; budget null = adaptive, and the API floor is 1024 tokens.
  const thinking = def.thinking && typeof def.thinking === "object" ? def.thinking : {};
  const setThinking = (patch) => {
    const next = { ...thinking, ...patch };
    const rec = {};
    if (["summarized", "highlights", "omitted"].includes(next.display)) rec.display = next.display;
    if (next.budget != null && next.budget !== "" && Number.isFinite(Number(next.budget)) && Number(next.budget) >= 1024) rec.budget = Number(next.budget);
    patchDef({ thinking: rec });
  };

  // AUTO-COMPACTION OVERRIDE (his ask 2026-12-12): a PARTIAL override of the global default —
  // only the fields set here move; blank = the system default. The hooks never carry the number:
  // they do arithmetic on pctToAutoCompact (distance in points to the soft line), derived from
  // whatever this resolves to. One concept, one field — there is no `near` boolean beside it.
  // HOW MUCH THE AGENT SAYS. Named levels rather than a slider: a number reaches the model as
  // nothing it can act on, where each of these is a sentence it can follow. Blank means UNSET —
  // the agent keeps whatever it did before this control existed, which is why it is not a default.
  const verbosity = String(def.verbosity || "");
  const compactionDef = def.compaction && typeof def.compaction === "object" ? def.compaction : {};
  const setCompaction = (patch) => {
    const next = { ...compactionDef, ...patch };
    const rec = {};
    for (const k of ["softPct", "hardPct"]) {
      const v = next[k];
      if (v != null && v !== "" && Number.isFinite(Number(v))) rec[k] = Number(v);
    }
    if (next.on === false) rec.on = false;
    patchDef({ compaction: Object.keys(rec).length ? rec : undefined });
  };
  // EFFECTIVE thresholds — the override where set, the live system number otherwise. The hard
  // ceiling never renders below the soft line because the harness floors it there; the bar says
  // what the harness will actually do, not what was typed.
  const compactOff = compactionDef.on === false;
  const effSoft = compactionDef.softPct != null ? Number(compactionDef.softPct) : compactSys ? compactSys.softPct : null;
  const effHardRaw = compactionDef.hardPct != null ? Number(compactionDef.hardPct) : compactSys ? compactSys.hardPct : null;
  const effHard = effHardRaw != null && effSoft != null ? Math.max(effHardRaw, effSoft) : effHardRaw;

  // CORPORA — the honest carried set is audience ∪ pin, not just def.corpora (his catch: every
  // agent read "carries none" because def.corpora is empty, while the store scopes corpora to them
  // by AUDIENCE). `corpora` now holds the whole corpus { name, agents } — agents is "everyone" or a
  // slot list. An agent's slot is its projectCode (what the store scopes to); a template has none,
  // so only "everyone" corpora ride its spawns.
  const corpusNames = corpora.map((c) => c.name);
  const corpusSlot = cur && cur.kind === "agent" ? (draft && (draft.projectCode || draft.id)) || cur.key : "";
  const audienceCarries = (c) =>
    !!c && (c.agents === "everyone" || (Array.isArray(c.agents) && !!corpusSlot && c.agents.includes(corpusSlot)));
  // what the STORE already gives this one (read-only here — changing a corpus's audience is a store
  // operation, not a def edit), and the PINNABLE rest (def.corpora is an explicit extra carry).
  const storeCarried = corpora.filter(audienceCarries);
  const pinRows = [
    ...corpora.filter((c) => !audienceCarries(c)),
    ...asList(def.corpora)
      .filter((n) => !corpusNames.includes(n))
      .map((name) => ({ name, unknown: true })),
  ];
  const hookNames = hookLib.map((h) => h.name);
  const hookRows = [
    ...hookLib,
    ...asList(def.hooks)
      .filter((n) => !hookNames.includes(n))
      .map((name) => ({ name, unknown: true })),
  ];
  const skillNames = skillLib.map((s) => s.name);
  const skillRows = [
    ...skillLib,
    ...asList(def.skills)
      .filter((n) => !skillNames.includes(n))
      .map((name) => ({ name, unknown: true })),
  ];
  // the collapse-to-all needs every name the toggle could land on — listed plus any carried-but-unlisted
  const skillAll = [...new Set([...skillNames, ...asList(def.skills)])];
  // whose id a doc/skill opens under — the open agent, else the reference agent the shared libraries
  // were listed against (skills are global files; the id only picks which project source resolves).
  const refAgent = (cur && cur.kind === "agent" ? cur.key : defs[0] && defs[0].id) || "";
  // open a doc/skill in the page's side panel — the SAME panel the context profile uses, so editing
  // a skill or reading a doc is one surface. Absent when the host has no panel (TSB mounted bare).
  const canOpen = typeof onOpenDoc === "function";
  const openSkill = (s) => canOpen && onOpenDoc(skillDoc(refAgent, s));
  // CREATE a skill into the writable USER source (always present, global), then open it to write —
  // skills are shared files, so a new one is everyone's, not pinned to this selection. Name-in-place.
  const doCreateSkill = async () => {
    const name = String(skillNew || "").trim();
    if (!name) return;
    const r = await createSkill(refAgent, name, "user", `# ${name}\n\n`);
    if (r && r.ok === false) { setSaveErr(r.error || "could not create the skill"); return; }
    setSkillNew(null);
    await refresh();
    if (r && r.skill && canOpen) onOpenDoc(skillDoc(refAgent, r.skill));
  };

  // TOOLS — same opt-out rule as skills (empty def.tools = all). The selectable universe is the
  // SDK's real set minus the harness tools that ride regardless; those are shown as `always`, never
  // tickable. The toggle universe (`toolAll`) MUST be the whole selectable set, or the first
  // exclusion would materialize a short list and silently strip every tool it omitted.
  const selectableTools = asList(toolLib && toolLib.selectable);
  const alwaysTools = asList(toolLib && toolLib.always);
  const toolRows = [
    ...selectableTools.map((name) => ({ name, ...toolMeta(name) })),
    ...asList(def.tools)
      .filter((n) => !selectableTools.includes(n))
      .map((name) => ({ name, ...toolMeta(name), unknown: true })),
  ];
  const toolAll = [...new Set([...selectableTools, ...asList(def.tools)])];

  const docWords = def.prompt ? String(def.prompt).split(/\s+/).filter(Boolean).length : 0;
  const modeOpts = (MODES.includes(draft && draft.permissionMode) ? MODES : [draft && draft.permissionMode, ...MODES].filter(Boolean)).map(
    (v) => ({ value: v, label: v, hot: v === "bypassPermissions" }),
  );

  return (
    <div className="tsb">
      {/* ── THE RAIL: agents on top, templates below — click EITHER to open the dossier ── */}
      <div className="tsb__rail">
        <AccountPanel auth={readAuth} onSignIn={beginSignIn} signingIn={!!(signIn && signIn.ok)} />
        <div className="tsb__intro">Open an agent or template to configure, spawn, or cut a template.</div>

        {/* The lists scroll on their own — the rail never runs the page off, however many agents
            or templates there are. The intro above stays put. AGENTS ON TOP (the live things you
            configure most), TEMPLATES below (the reusable shapes). */}
        <div className="tsb__rail-scroll">
          <div className="tsb__railhead">Agents</div>
          {!defs.length && <div className="tsb__quiet">no agents on the roster</div>}
          {defs.map((d) => {
            const k = selKey("agent", d.id);
            const fp = fingerprintOf(d);
            return (
              <button
                key={d.id}
                type="button"
                className={`tsb__card tsb__card--agent${sel === k ? " tsb__card--open" : ""}`}
                onClick={() => open("agent", d.id)}
              >
                <span className="tsb__card-name">
                  {d.id}
                  {d.name && d.name !== d.id ? <span className="tsb__card-sub"> · {d.name}</span> : null}
                  {dirtyOf(k) ? <span className="tsb__card-dirty" title="unsaved edits">●</span> : null}
                </span>
                {d.def && d.def.description ? <span className="tsb__card-desc">{d.def.description}</span> : null}
                <span className="tsb__card-fp">
                  {fp.length ? fp.map((c) => <span key={c} className="tsb__fp-chip">{c}</span>) : <span className="tsb__fp-chip tsb__fp-chip--none">carries nothing</span>}
                </span>
              </button>
            );
          })}

          <div className="tsb__railhead">Templates</div>
          {tpls === null && <div className="tsb__quiet">reading the shelf…</div>}
          {tpls && !tpls.length && <div className="tsb__quiet">No templates yet — open an agent above and cut one from its shape.</div>}
          {(tpls || []).map((t) => {
            const k = selKey("template", t.name);
            const rec = recs[k];
            const fp = fingerprintOf(rec);
            return (
              <button
                key={t.name}
                type="button"
                className={`tsb__card${sel === k ? " tsb__card--open" : ""}`}
                onClick={() => open("template", t.name)}
              >
                <span className="tsb__card-name">
                  {t.name}
                  {dirtyOf(k) ? <span className="tsb__card-dirty" title="unsaved edits">●</span> : null}
                </span>
                {(rec && rec.def && rec.def.description) || t.description ? (
                  <span className="tsb__card-desc">{(rec && rec.def && rec.def.description) || t.description}</span>
                ) : null}
                {rec ? (
                  <span className="tsb__card-fp">
                    {fp.length ? fp.map((c) => <span key={c} className="tsb__fp-chip">{c}</span>) : <span className="tsb__fp-chip tsb__fp-chip--none">carries nothing yet</span>}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── THE DOSSIER: the open profile, mapped as numbered expands ────────────────────────── */}
      <div className="tsb__main">
        {!sel && (
          <div className="tsb__blank">
            <div className="tsb__blank-title">Open a template or an agent</div>
            <div className="tsb__blank-sub">
              Either one maps out as numbered sections — read it collapsed, edit it in place, save it whole.
              A template spawns a new agent; an agent you configure in place, or cut a template from.
            </div>
          </div>
        )}

        {signIn && (
          <div className="tsb__signin">
            <div className="tsb__signin-head">
              <b>Signing in</b>
              <span className="tsb__quiet">
                authorise in the browser it opens, then paste the code back here. Nothing else on this page is
                affected — what you had open is still open underneath.
              </span>
              <button type="button" className="tsb__acct-btn" onClick={() => setSignIn(null)}>
                close
              </button>
            </div>
            {signIn.error ? (
              <div className="tsb__quiet">{signIn.error}</div>
            ) : (
              <Terminal projectCode={signIn.projectCode} sessionId={signIn.sessionId} height={300} />
            )}
          </div>
        )}

        {sel && !draft && <div className="tsb__quiet">reading {cur.key}…</div>}

        {sel && draft && (
          <>
            <div className="tsb__head">
              <div className="tsb__head-id">
                <h2 className="tsb__title">
                  {cur.key}
                  <span className={`tsb__kind tsb__kind--${cur.kind}`}>{cur.kind === "agent" ? "agent" : "template"}</span>
                </h2>
                <div className="tsb__head-desc">{def.description || "no one-line description yet — section 02"}</div>
              </div>
              <div className="tsb__head-acts">
                {/* An AGENT cuts a PROFILE from its shape (createTemplate); a profile DUPLICATES. Both
                    open the same little name-and-go panel below. */}
                <button type="button" className="tsb__btn" onClick={() => { setDupOpen(!dupOpen); setDupName(""); }}>
                  {cur.kind === "agent" ? "cut a template from it" : "duplicate"}
                </button>
                <button
                  type="button"
                  className={`tsb__btn tsb__btn--danger${armedDel ? " tsb__btn--armed" : ""}`}
                  onClick={async () => {
                    if (!armedDel) {
                      setArmedDel(true);
                      return;
                    }
                    if (cur.kind === "agent") await removeDef(cur.key);
                    else await removeTemplate(cur.key);
                    setSel(null);
                    setDrafts((m) => {
                      const n = { ...m };
                      delete n[sel];
                      return n;
                    });
                    refresh();
                  }}
                >
                  {armedDel ? "press again to remove" : cur.kind === "agent" ? "remove agent" : "remove template"}
                </button>
              </div>
            </div>
            {dupOpen && (
              <div className="tsb__dup">
                <span className="tsb__dup-label">
                  {cur.kind === "agent"
                    ? "a template cut from this agent's shape — its composition, identity blanked"
                    : "a new template based on this one, as saved"}
                </span>
                <input placeholder="template name" value={dupName} onChange={(e) => setDupName(e.target.value)} />
                <button
                  type="button"
                  className="tsb__btn"
                  onClick={async () => {
                    setSaveErr("");
                    const r =
                      cur.kind === "agent"
                        ? await createTemplate(dupName, cur.key)
                        : await saveTemplate(dupName, savedRec || draft);
                    if (r && r.ok === false) {
                      setSaveErr(r.error || "refused");
                      return;
                    }
                    setDupOpen(false);
                    setDupName("");
                    refresh();
                  }}
                >
                  {cur.kind === "agent" ? "cut the template" : "create it"}
                </button>
              </div>
            )}

            <Section
              num="01"
              label="Description"
              summary={def.description || "none — the one-liner the rail and the roster wear"}
              open={!!secs.desc}
              onToggle={() => toggleSec("desc")}
            >
              <input
                className="tsb__desc-edit"
                placeholder="one line — what this is for"
                value={def.description || ""}
                onChange={(e) => patchDef({ description: e.target.value })}
              />
            </Section>

            <Section
              num="02"
              label="Role document"
              summary={docWords ? `${docWords} words, rendered below — the always-loaded "who you are"` : "none — a spawn from this arrives with no doc"}
              open={!!secs.doc}
              onToggle={() => toggleSec("doc")}
            >
              <div className="tsb__doc-tools">
                <button type="button" className="tsb__btn" onClick={() => setDocEdit(!docEdit)}>
                  {docEdit ? "preview" : "edit"}
                </button>
                {docEdit && <span className="tsb__hint">markdown — it becomes def.prompt, loaded on every turn</span>}
              </div>
              {docEdit ? (
                <textarea
                  className="tsb__doc-edit"
                  value={def.prompt || ""}
                  onChange={(e) => patchDef({ prompt: e.target.value })}
                  spellCheck={false}
                />
              ) : def.prompt ? (
                <div className="tsb__doc-read">
                  <Markdown dark={dark}>{def.prompt}</Markdown>
                </div>
              ) : (
                <div className="tsb__quiet">no role document yet — press edit to write one</div>
              )}
            </Section>

            <Section
              num="03"
              label="Loop context"
              summary={
                cur && cur.kind === "agent"
                  ? docLib
                    ? `${docLib.every.length + docLib.mine.length} documents in the loop — presence, system context, this agent's doc and its CLAUDE.md stack`
                    : "reading…"
                  : "n/a — a template has no identity or cwd, so no loop-context stack beyond the role document above"
              }
              open={!!secs.docs}
              onToggle={() => toggleSec("docs")}
            >
              {cur && cur.kind !== "agent" ? (
                <div className="tsb__quiet">
                  a template has no identity or cwd, so no doc stack — the role document above is all a spawn carries in.
                </div>
              ) : !docLib ? (
                <div className="tsb__quiet">reading the doc stack…</div>
              ) : (
                <>
                  <div className="tsb__hint">
                    every document that feeds this agent — the ones every agent gets (presence, system context) and its own
                    (its role doc as a file, and the CLAUDE.md stack at its cwd). The arrow opens each in the panel to read or edit.
                  </div>
                  {!canOpen && <div className="tsb__quiet">no document panel here — open the Agents tab in the window to read these</div>}
                  {docLib.every.map((h) => (
                    <div key={`help:${h.key}`} className="tsb__doc-row">
                      <span className="tsb__doc-name">{h.label || h.key}</span>
                      <span className="tsb__doc-tag">every agent</span>
                      {canOpen ? (
                        <button type="button" className="tsb__tick-open" title="open in the panel"
                          onClick={() => onOpenDoc({ kind: "help", key: h.key, label: h.label, where: h.where, text: h.text, orig: h.text })}>
                          ›
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {docLib.mine.map((d) => (
                    <div key={`doc:${d.key}`} className="tsb__doc-row">
                      <span className="tsb__doc-name">{d.label || d.key}</span>
                      {d.where ? <span className="tsb__doc-tag">{String(d.where).split("/").slice(-2).join("/")}</span> : null}
                      {canOpen ? (
                        <button type="button" className="tsb__tick-open" title="open in the panel"
                          onClick={() => onOpenDoc({ kind: "doc", agentId: cur.key, key: d.key, label: d.label, where: d.where, text: d.text, orig: d.text })}>
                          ›
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {!docLib.every.length && !docLib.mine.length && <div className="tsb__quiet">no documents resolved for this agent</div>}
                </>
              )}
            </Section>

            <Section
              num="04"
              label="Corpora"
              summary={
                storeCarried.length || asList(def.corpora).length
                  ? `carries ${storeCarried.length + asList(def.corpora).filter((n) => !storeCarried.some((c) => c.name === n)).length} — ${storeCarried.length} via the store, ${asList(def.corpora).length} pinned`
                  : `carries none — ${corpora.length} known to the store`
              }
              open={!!secs.corpora}
              onToggle={() => toggleSec("corpora")}
            >
              {/* THE TRUE CARRY, in two parts (his catch — def.corpora alone read "none" for every
                  agent). The store scopes corpora by AUDIENCE; those ride regardless and are shown
                  read-only, like the always-on tools. def.corpora is an EXTRA pin on top. */}
              <div className="tsb__always">
                <span className="tsb__always-label">
                  {cur.kind === "agent" ? "carried via the store — scoped to this agent, or to everyone" : "rides every spawn — scoped to everyone in the store"}
                </span>
                {storeCarried.length ? (
              <div className="tsb__ticks">
                    {storeCarried.map((c) => (
                      <span key={c.name} className="tsb__tick tsb__tick--on tsb__tick--fixed">
                        <span className="tsb__tick-name">{c.name}</span>
                        <span className="tsb__tick-on">{c.agents === "everyone" ? "everyone" : "scoped"}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="tsb__always-list">
                    {cur.kind === "agent" ? "nothing in the store is scoped to this agent" : "no everyone-scoped corpora"}
                  </span>
                )}
              </div>
              <div className="tsb__hint">pin a corpus to carry it on top of what the store scopes — a pinned corpus rides the spawn by name</div>
              {!pinRows.length && <div className="tsb__quiet">nothing left to pin — the store already scopes them all here</div>}
              <div className="tsb__ticks">
                {pinRows.map((c) => {
                  const on = asList(def.corpora).includes(c.name);
                  return (
                    <label key={c.name} className={`tsb__tick${on ? " tsb__tick--on" : ""}`}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          setDefList(
                            "corpora",
                            on ? asList(def.corpora).filter((n) => n !== c.name) : [...asList(def.corpora), c.name],
                          )
                        }
                      />
                      <span className="tsb__tick-name">{c.name}</span>
                      {c.unknown && <span className="tsb__tick-flag">not in this store</span>}
                    </label>
                  );
                })}
              </div>
            </Section>

            <Section
              num="05"
              label="Hooks"
              summary={
                asList(def.hooks).length
                  ? `carries ${asList(def.hooks).length} of ${hookRows.length} in the library — ${asList(def.hooks).join(", ")}`
                  : `carries none — ${hookLib.length} in the library`
              }
              open={!!secs.hooks}
              onToggle={() => toggleSec("hooks")}
            >
              {/* ONE checkbox list (his call): each line's tick CARRIES the hook onto this def, and
                  its arrow unfolds in place to edit / duplicate / delete the library hook. Carrying
                  is per-def (setDefList), authoring is the library's (HooksEditor → saveHook); a save
                  re-reads the library so a new or renamed hook shows up ticked. */}
              <HooksEditor
                carried={asList(def.hooks)}
                onToggleCarry={(name) =>
                  setDefList(
                    "hooks",
                    asList(def.hooks).includes(name)
                      ? asList(def.hooks).filter((n) => n !== name)
                      : [...asList(def.hooks), name],
                  )
                }
                onChanged={refresh}
              />
            </Section>

            <Section
              num="06"
              label="Skills"
              summary={
                asList(def.skills).length
                  ? `carries ${asList(def.skills).length} of ${skillRows.length} — ${asList(def.skills).join(", ")}`
                  : `carries ALL ${skillRows.length} known — no list means every skill`
              }
              open={!!secs.skills}
              onToggle={() => toggleSec("skills")}
            >
              <div className="tsb__hint">
                skills are shared files at three levels — the SDK's, system, and a project's. With
                NO list it carries them all; tick to narrow it, and clearing the selection means all again (there
                is no "none"). Future skills arrive carried automatically while the list is empty.
              </div>
              {!skillRows.length && <div className="tsb__quiet">no skills known here</div>}
              <div className="tsb__ticks">
                {skillRows.map((s) => {
                  const on = carriesSkill(asList(def.skills), s.name);
                  // the TICK toggles carry; the ARROW opens the skill's body in the side panel to
                  // read or edit (his call — clicking the row checks it on/off, the arrow is the
                  // separate "show me what it is"). Only a known skill has a file to open.
                  return (
                    <div key={s.name} className="tsb__tick-row">
                      <label className={`tsb__tick${on ? " tsb__tick--on" : ""}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setDefList("skills", nextSkills(asList(def.skills), skillAll, s.name))}
                        />
                        <span className="tsb__tick-name">{s.name}</span>
                        {s.where ? <span className="tsb__tick-on">{s.where}</span> : null}
                        {s.unknown && <span className="tsb__tick-flag">not found here</span>}
                      </label>
                      {canOpen && !s.unknown ? (
                        <button type="button" className="tsb__tick-open" title="open this skill in the panel" onClick={() => openSkill(s)}>
                          ›
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {/* WHERE skills come from, and a way to make one — a source that resolved to nothing is
                  a different fact from "no skills", so the sources are shown in their own right. */}
              {skillSrcs.length ? (
                <div className="tsb__srcs">
                  <span className="tsb__srcs-label">sources</span>
                  {skillSrcs.map((s) => (
                    <span key={s.name} className="tsb__src" title={s.pattern || ""}>
                      {s.name}
                      <span className="tsb__src-meta">
                        {s.unresolved ? "not here" : `${s.count || 0}`}
                        {s.writable ? " · writable" : ""}
                      </span>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="tsb__srcs-new">
                {skillNew == null ? (
                  <button type="button" className="tsb__btn" onClick={() => setSkillNew("")}>+ new skill</button>
                ) : (
                  <>
                    <input
                      autoFocus
                      className="tsb__srcs-name"
                      placeholder="skill name — created in the user source, opens to write"
                      value={skillNew}
                      onChange={(e) => setSkillNew(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") doCreateSkill(); if (e.key === "Escape") setSkillNew(null); }}
                    />
                    <button type="button" className="tsb__btn tsb__btn--go" onClick={doCreateSkill}>create</button>
                    <button type="button" className="tsb__btn" onClick={() => setSkillNew(null)}>cancel</button>
                  </>
                )}
              </div>
            </Section>

            <Section
              num="07"
              label="Tools"
              summary={
                asList(def.tools).length
                  ? `carries ${asList(def.tools).length} of ${toolRows.length} — ${asList(def.tools).map((n) => toolMeta(n).label).join(", ")}`
                  : `carries ALL ${toolRows.length} selectable — no list means every tool`
              }
              open={!!secs.tools}
              onToggle={() => toggleSec("tools")}
            >
              <div className="tsb__hint">
                the tools an agent may call. A template with NO list carries them all; tick to narrow it, and
                clearing the selection means all again (there is no "none"). Narrowing pins the set — a tool left
                unticked is one the agent cannot reach.
              </div>
              {alwaysTools.length ? (
                <div className="tsb__always">
                  <span className="tsb__always-label">always on — the harness appends these to every agent, listed or not</span>
                  {/* GROUPED BY SERVER, and the server is NAMED: the old list showed only toolMeta's
                      bare tool label, so systemlynx's `call`/`services` read as nameless verbs and
                      the server looked absent — "I don't see systemlynx" (his catch, 2026-12-11).
                      An always-on MCP server is still a server you are looking at; it says so. */}
                  {(() => {
                    const builtin = [];
                    const byServer = new Map();
                    for (const n of alwaysTools) {
                      const m = toolMeta(n);
                      if (m.server) {
                        if (!byServer.has(m.server)) byServer.set(m.server, []);
                        byServer.get(m.server).push({ name: n, label: m.label });
                      } else builtin.push({ name: n, label: m.label });
                    }
                    // HIS TOOLS FIRST (his order): systemview leads, then the rest of the
                    // harness's own servers, then foreign MCP (claude.ai's), and Claude Code's
                    // built-ins last — named as Claude Code's so nobody wonders whose they are.
                    const HARNESS = new Set(["worklist", "discovery", "systemlynx", "context", "systemview"]);
                    const rankOf = (srv) => (srv === "systemview" ? 0 : HARNESS.has(srv) ? 1 : 2);
                    const rows = [...byServer.entries()]
                      .map(([server, tools]) => ({ key: server, server, tools, rank: rankOf(server) }))
                      .sort((a, b) => a.rank - b.rank || a.server.localeCompare(b.server));
                    if (builtin.length) rows.push({ key: "built-in", server: "built-in \u00b7 Claude Code's own", tools: builtin });
                    // ONE SERVER PER ROW, EXPANDABLE TO ITS METHOD CALLS (his ask): the summary keeps
                    // the old look (named server + its verbs), the fold shows what each method says
                    // to the agent — read from the discovery index, never asserted by this surface.
                    return rows.map((row) => {
                      const openRow = !!alwaysOpen[row.key];
                      return (
                        <div key={row.key} className={`tsb__always-row${openRow ? " tsb__always-row--open" : ""}`}>
                          <button
                            type="button"
                            className="tsb__always-srv"
                            onClick={() => setAlwaysOpen((o) => ({ ...o, [row.key]: !o[row.key] }))}
                            title={openRow ? "Fold the method calls" : "Show this server's method calls"}
                          >
                            <span className="tsb__always-caret">{openRow ? "\u25be" : "\u25b8"}</span>
                            <span className="tsb__always-srv-name">{row.server}</span>
                            <span className="tsb__always-srv-tools">{row.tools.map((t) => t.label).join(", ")}</span>
                          </button>
                          {openRow && (
                            <div className="tsb__always-methods">
                              {row.tools.map((t) => (
                                <div key={t.name} className="tsb__always-method">
                                  <span className="tsb__always-method-name">{t.label}</span>
                                  <span className="tsb__always-method-desc">
                                    {alwaysIndex[t.name] ||
                                      "not in the discovery index yet — it fills when discovery reindexes (a session touching findTool refreshes it)"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              ) : null}
              {toolLib === null && <div className="tsb__quiet">waiting on the harness for the tool set…</div>}
              {toolLib && !toolRows.length && <div className="tsb__quiet">the harness reports no selectable tools</div>}
              <div className="tsb__ticks">
                {/* THE ROW IS THE SERVER (his design): claude's built-ins are one row like every
                    other server — his servers first — and expanding a row shows its tickable
                    tools. A tool's description rides under its name when the discovery index
                    carries one; absent stays absent. */}
                {(() => {
                  const groups = new Map();
                  for (const t of toolRows) {
                    const key = t.server || "claude";
                    if (!groups.has(key)) groups.set(key, []);
                    groups.get(key).push(t);
                  }
                  const HARNESS = new Set(["worklist", "discovery", "systemlynx", "context", "systemview"]);
                  const rank = (k) => (k === "systemview" ? 0 : HARNESS.has(k) ? 1 : k === "claude" ? 3 : 2);
                  const rows = [...groups.entries()]
                    .map(([server, tools]) => ({ server, tools, rank: rank(server) }))
                    .sort((a, b) => a.rank - b.rank || a.server.localeCompare(b.server));
                  return rows.map((g) => {
                    const openG = !!tickOpen[g.server];
                    const carried = g.tools.filter((t) => carriesSkill(asList(def.tools), t.name)).length;
                    return (
                      <div key={g.server} className="tsb__toolgrp">
                        <button
                          type="button"
                          className="tsb__always-srv"
                          onClick={() => setTickOpen((o) => ({ ...o, [g.server]: !o[g.server] }))}
                          title={openG ? "Fold this server's tools" : "Show this server's tools"}
                        >
                          <span className="tsb__always-caret">{openG ? "\u25be" : "\u25b8"}</span>
                          <span className="tsb__always-srv-name">{g.server}</span>
                          <span className="tsb__always-srv-tools">
                            {carried}/{g.tools.length} carried
                          </span>
                        </button>
                        {openG && (
                          <div className="tsb__toolgrp-tools">
                            {g.tools.map((t) => {
                              const on = carriesSkill(asList(def.tools), t.name);
                              const desc = alwaysIndex[t.name];
                              return (
                                <div key={t.name} className="tsb__toolrow">
                                  <label className={`tsb__tick${on ? " tsb__tick--on" : ""}`}>
                                    <input
                                      type="checkbox"
                                      checked={on}
                                      onChange={() => setDefList("tools", nextSkills(asList(def.tools), toolAll, t.name))}
                                    />
                                    <span className="tsb__tick-name">{t.label}</span>
                                    {t.unknown && <span className="tsb__tick-flag">not in the SDK set</span>}
                                  </label>
                                  {desc ? <div className="tsb__toolrow-desc">{desc}</div> : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </Section>

            <Section
              num="08"
              label="Chores"
              summary={
                asList(def.chores).length
                  ? asList(def.chores).map((c) => choreView(c).what).filter(Boolean).join(" · ") || `${asList(def.chores).length} lines`
                  : "none — the standing list starts empty"
              }
              open={!!secs.chores}
              onToggle={() => toggleSec("chores")}
            >
              <div className="tsb__hint">standing procedures, due again each period — ticked off only by a real run closing, never by hand</div>
              {asList(def.chores).map((c, i) => {
                const v = choreView(c);
                const write = (patch) => {
                  const merged = { what: v.what, period: v.period, ...(v.count > 1 ? { count: v.count } : {}), ...patch };
                  if (!(Number(merged.count) > 1)) delete merged.count; // once-per-period writes no count field
                  const next = asList(def.chores).slice();
                  next[i] = merged;
                  setDefList("chores", next);
                };
                return (
                  <div key={i} className="tsb__chore">
                    <input
                      placeholder="what — e.g. walk the specs"
                      value={v.what}
                      onChange={(e) => write({ what: e.target.value })}
                    />
                    <SvSelect
                      value={v.period}
                      onChange={(p) => write({ period: p })}
                      options={PERIODS.map((p) => ({ value: p, label: p }))}
                    />
                    {/* times per period — his "twice weekly"; 1 writes no field */}
                    <input
                      type="number"
                      min={1}
                      max={30}
                      onWheel={(e) => e.currentTarget.blur()}
                      className="tsb__chore-count"
                      title="how many times per period — twice weekly, three times a month"
                      value={v.count || 1}
                      onChange={(e) => write({ count: Math.min(30, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
                    />
                    <button
                      type="button"
                      className="tsb__x"
                      title="remove this chore"
                      onClick={() => setDefList("chores", asList(def.chores).filter((_, j) => j !== i))}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                className="tsb__btn"
                onClick={() => setDefList("chores", [...asList(def.chores), { what: "", period: "weekly" }])}
              >
                + chore
              </button>
            </Section>

            <Section
              num="09"
              label="Jobs"
              summary="procedures the agent may run, unattended — list, open, create"
              open={!!secs.jobs}
              onToggle={() => toggleSec("jobs")}
            >
              <JobsSection onOpenDoc={onOpenDoc} />
            </Section>

            <Section
              num="10"
              label="Subscriptions"
              summary={
                asList(def.subscriptions).length
                  ? `${asList(def.subscriptions).length} notes delivered unasked — most templates should carry few`
                  : "none — notes are findable without being delivered"
              }
              open={!!secs.subs}
              onToggle={() => toggleSec("subs")}
            >
              <div className="tsb__hint">
                each row is a note DELIVERED at a moment, inherited from the agent this shape was cut from — prune what a
                fresh agent should not be born carrying
              </div>
              {!asList(def.subscriptions).length && <div className="tsb__quiet">no subscriptions travel with this one</div>}
              {asList(def.subscriptions).map((s, i) => {
                const p = subParts(s);
                const ts = s && s.until && s.until.untilTs;
                const expired = ts && ts < Date.now();
                return (
                  <div key={i} className="tsb__sub">
                    <span className="tsb__sub-slug" title={String((s && s.what) || "")}>{p.slug || "(unreadable address)"}</span>
                    {p.scope ? <span className="tsb__sub-scope">@{p.scope}</span> : null}
                    <span className="tsb__sub-when">{asList(s && s.when).join(", ") || "—"}</span>
                    {ts ? (
                      <span className={`tsb__sub-until${expired ? " tsb__sub-until--dead" : ""}`}>
                        {expired ? "expired" : `until ${new Date(ts).toLocaleDateString()}`}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="tsb__x"
                      title="this note will not ride the spawn"
                      onClick={() => setDefList("subscriptions", asList(def.subscriptions).filter((_, j) => j !== i))}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </Section>

            <Section
              num="11"
              label="Permissions"
              summary={`${draft.permissionMode || "default"}${draft.permissionMode === "bypassPermissions" ? " — nothing asks first" : ""}`}
              open={!!secs.perm}
              onToggle={() => toggleSec("perm")}
            >
              <div className="tsb__hint">the mode every agent spawned from this starts with — bypassPermissions means nothing asks first</div>
              <SvSelect value={draft.permissionMode || "default"} onChange={(v) => patchDraft({ permissionMode: v })} options={modeOpts} />
            </Section>

            <Section
              num="12"
              label="Thinking"
              summary={`${thinking.display || "full"}${thinking.budget != null ? ` · ${thinking.budget} tokens` : " · adaptive budget"}`}
              open={!!secs.think}
              onToggle={() => toggleSec("think")}
            >
              <div className="tsb__hint">how much reasoning a session opens on — the chat's think: chip still overrides it per session. Takes effect next session.</div>
              <div className="tsb__think">
                <label>
                  <span>how much to show</span>
                  <SvSelect
                    value={thinking.display || ""}
                    onChange={(v) => setThinking({ display: v || undefined })}
                    options={[
                      { value: "", label: "full — the whole stream" },
                      { value: "summarized", label: "summarized" },
                      { value: "highlights", label: "highlights" },
                      { value: "omitted", label: "omitted — none shown" },
                    ]}
                  />
                </label>
                <label>
                  <span>budget (tokens)</span>
                  <input
                    type="number"
                    min={1024}
                    step={1024}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="adaptive"
                    value={thinking.budget != null ? thinking.budget : ""}
                    onChange={(e) => setThinking({ budget: e.target.value === "" ? null : e.target.value })}
                  />
                </label>
              </div>
            </Section>

            <Section
              num="13"
              label="Verbosity"
              summary={verbosity ? `${verbosity} — ${VERBOSITY_SUMMARY[verbosity]}` : "unset — whatever it did before"}
              open={!!secs.verb}
              onToggle={() => toggleSec("verb")}
            >
              <div className="tsb__hint">
                how much this agent says back. Blank changes nothing — it is the absence of an instruction, not a
                default. Takes effect next session.
              </div>
              <label className="tsb__verbosity">
                <span>length</span>
                <SvSelect
                  value={verbosity}
                  onChange={(v) => patchDef({ verbosity: v || undefined })}
                  options={[
                    { value: "", label: "unset — say nothing about length" },
                    { value: "terse", label: "terse — as few words as carry the answer" },
                    { value: "brief", label: "brief — the answer, then a short why" },
                    { value: "full", label: "full — reasoning and what was measured" },
                  ]}
                />
              </label>
            </Section>

            <Section
              num="14"
              label="Auto-compaction"
              summary={
                compactOff
                  ? "OFF for this agent"
                  : compactionDef.softPct != null || compactionDef.hardPct != null
                  ? `this agent — soft ${effSoft != null ? effSoft + "%" : "?"} · hard ${effHard != null ? effHard + "%" : "?"}`
                  : compactSys
                  ? `system default — soft ${compactSys.softPct}% · hard ${compactSys.hardPct}%`
                  : "system default"
              }
              open={!!secs.compact}
              onToggle={() => toggleSec("compact")}
            >
              <div className="tsb__hint">
                this agent's own thresholds over the system default. Hooks fire on the DISTANCE to
                these lines (pctToAutoCompact ≤ 5 = within 5 points, wherever the line sits) —
                never on a copied number, so moving these touches no hook. Takes effect at the next
                usage reading.
              </div>
              <div className={`tsb__compact${compactOff ? " tsb__compact--off" : ""}`}>
                {effSoft != null && effHard != null ? (
                  <CompactionBar
                    soft={effSoft}
                    hard={effHard}
                    softDefault={compactionDef.softPct == null}
                    hardDefault={compactionDef.hardPct == null}
                    off={compactOff}
                  />
                ) : (
                  <div className="tsb__quiet">system defaults not readable in this shell — blank fields still ride them</div>
                )}
                <div className="tsb__compact-controls">
                  <label>
                    <span>soft line %</span>
                    {/* THE RUNAWAY STEPPER, CURED (his catch: "it just started running on its
                        own, going up and up — you got some kind of race"): no race — Chromium
                        increments a FOCUSED, hovered number input on WHEEL, so the press that
                        focused it plus trackpad inertia reads as self-running. Wheel blurs. */}
                    <input
                      type="number"
                      min={1}
                      max={100}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder={compactSys ? `${compactSys.softPct} — system default` : "system default"}
                      value={compactionDef.softPct != null ? compactionDef.softPct : ""}
                      onChange={(e) => setCompaction({ softPct: e.target.value === "" ? null : e.target.value })}
                    />
                  </label>
                  <label>
                    <span>hard ceiling %</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder={compactSys ? `${compactSys.hardPct} — system default` : "system default"}
                      value={compactionDef.hardPct != null ? compactionDef.hardPct : ""}
                      onChange={(e) => setCompaction({ hardPct: e.target.value === "" ? null : e.target.value })}
                    />
                  </label>
                  {/* on/off is a binary, so it is two pills — not a menu that has to escape the card */}
                  <div className="tsb__compact-onoff" role="group" aria-label="auto-compaction on or off">
                    <span>auto-compaction</span>
                    <div className="tsb__compact-pills">
                      <button
                        type="button"
                        className={`tsb__compact-pill${!compactOff ? " tsb__compact-pill--on" : ""}`}
                        onClick={() => setCompaction({ on: undefined })}
                      >
                        on — default
                      </button>
                      <button
                        type="button"
                        className={`tsb__compact-pill${compactOff ? " tsb__compact-pill--on" : ""}`}
                        onClick={() => setCompaction({ on: false })}
                      >
                        off for this agent
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Section>

            <Section
              num="15"
              label="MCP servers"
              summary={
                asList(def.mcpServers).length
                  ? `${asList(def.mcpServers).length} wired — ${asList(def.mcpServers).map((m) => m && m.name).filter(Boolean).join(", ")}`
                  : "none — the agent gets only the harness's own servers"
              }
              open={!!secs.mcp}
              onToggle={() => toggleSec("mcp")}
            >
              <div className="tsb__hint">
                extra MCP servers this agent (or a spawn from it) wires in, beyond the harness's own. A
                url (http…) is a remote server; anything else is a command to launch one. Loads at the next session.
              </div>
              {/* NAME THE HARNESS'S OWN — they ride every session (RFC-055) and are not def-wired, so
                  this section was empty for everyone and read as "no MCP servers at all" (his catch,
                  2026-12-11: "there are none on anybody"). They are not editable here — the Context
                  tab shows them live with connection status — but the surface must not deny they exist. */}
              <div className="tsb__always">
                <span className="tsb__always-label">always on — the harness's own, wired into every session (manage on the Context tab)</span>
                {/* ONE ROW PER SERVER, EXPANDABLE TO ITS METHODS (his ask: "one row that said
                    SystemView that I could expand") — built from the live always-on tool set and
                    the discovery index, so the rows say what actually rides, never a typed list. */}
                {(() => {
                  const byServer = new Map();
                  for (const n of alwaysTools) {
                    const m = toolMeta(n);
                    if (!m.server) continue;
                    if (!byServer.has(m.server)) byServer.set(m.server, []);
                    byServer.get(m.server).push({ name: n, label: m.label });
                  }
                  const HARNESS = new Set(["worklist", "discovery", "systemlynx", "context", "systemview"]);
                  const rows = [...byServer.entries()]
                    .map(([server, tools]) => ({ server, tools, rank: server === "systemview" ? 0 : HARNESS.has(server) ? 1 : 2 }))
                    .sort((a, b) => a.rank - b.rank || a.server.localeCompare(b.server));
                  if (!rows.length)
                    return <span className="tsb__always-list">waiting on the harness for the tool set\u2026</span>;
                  return rows.map((row) => {
                    const openRow = !!srvOpen[row.server];
                    return (
                      <div key={row.server} className={`tsb__always-row${openRow ? " tsb__always-row--open" : ""}`}>
                        <button
                          type="button"
                          className="tsb__always-srv"
                          onClick={() => setSrvOpen((o) => ({ ...o, [row.server]: !o[row.server] }))}
                          title={openRow ? "Fold the method calls" : "Show this server's method calls"}
                        >
                          <span className="tsb__always-caret">{openRow ? "\u25be" : "\u25b8"}</span>
                          <span className="tsb__always-srv-name">{row.server}</span>
                          <span className="tsb__always-srv-tools">{row.tools.map((t) => t.label).join(", ")}</span>
                        </button>
                        {openRow && (
                          <div className="tsb__always-methods">
                            {row.tools.map((t) => (
                              <div key={t.name} className="tsb__always-method">
                                <span className="tsb__always-method-name">{t.label}</span>
                                <span className="tsb__always-method-desc">
                                  {alwaysIndex[t.name] ||
                                    "not in the discovery index yet — it fills when discovery reindexes (a session touching findTool refreshes it)"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
              {asList(def.mcpServers).map((m, i) => {
                const val = (m && (m.url || m.command)) || "";
                return (
                  <div key={i} className="tsb__srv">
                    <span className="tsb__srv-name">{(m && m.name) || "(unnamed)"}</span>
                    <span className="tsb__srv-val" title={val}>{val}</span>
                    <span className="tsb__srv-kind">{m && m.url ? "remote" : "command"}</span>
                    <button
                      type="button"
                      className="tsb__x"
                      title="unwire this server"
                      onClick={() => setDefList("mcpServers", asList(def.mcpServers).filter((_, j) => j !== i))}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
              <div className="tsb__srv-add">
                {/* value captured BEFORE the functional setter — a synthetic event read lazily inside
                    the updater is nulled, which left the blanks empty and the button stuck disabled */}
                <input
                  placeholder="name"
                  value={newSrv.name}
                  onChange={(e) => { const v = e.target.value; setNewSrv((s) => ({ ...s, name: v })); }}
                />
                <input
                  placeholder="url (http…) or a command to launch one"
                  value={newSrv.url}
                  onChange={(e) => { const v = e.target.value; setNewSrv((s) => ({ ...s, url: v })); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && newSrv.name.trim() && newSrv.url.trim()) document.getElementById("tsb-srv-add").click(); }}
                />
                <button
                  id="tsb-srv-add"
                  type="button"
                  className="tsb__btn tsb__btn--go"
                  disabled={!newSrv.name.trim() || !newSrv.url.trim()}
                  onClick={() => {
                    const name = newSrv.name.trim();
                    const v = newSrv.url.trim();
                    const entry = /^https?:\/\//.test(v) ? { name, url: v } : { name, command: v };
                    setDefList("mcpServers", [...asList(def.mcpServers), entry]);
                    setNewSrv({ name: "", url: "" });
                  }}
                >
                  wire it
                </button>
              </div>
            </Section>

            {/* ── the launch: an ACTION, not a config section. BOTH a template and an agent spawn a
                   new agent here (his call — on an agent you don't have to cut a template first). An
                   agent spawn is a FULL clone (doSpawn cuts a working template under the hood, so the
                   role document and skills travel, not just corpora/hooks/chores). An agent ALSO
                   keeps the explicit "cut a template" for a reusable shape. ── */}
            <div className={`tsb__launch${secs.spawn ? " tsb__launch--open" : ""}`}>
              <button type="button" className="tsb__launch-head" onClick={() => toggleSec("spawn")} aria-expanded={!!secs.spawn}>
                <span className="tsb__launch-icon">＋</span>
                <span className="tsb__launch-text">
                  <span className="tsb__launch-title">Spawn an agent</span>
                  <span className="tsb__launch-sub">
                    {cur.kind === "agent"
                      ? "a full clone of this agent — its role document, skills, corpora and all — under a new identity"
                      : "from this template — creates a def only, the agent appears on the roster, not running"}
                  </span>
                </span>
                <span className="tsb__launch-disclose">{secs.spawn ? "close" : "fill the blanks ▸"}</span>
              </button>
              {secs.spawn && (
                <div className="tsb__launch-body">
                  <div className="tsb__hint">
                    {cur.kind === "agent"
                      ? "the new agent carries this one's whole shape; the blanks below are the identity it needs of its own."
                      : "the blanks are the identity this template left open."}{" "}
                    Creating makes a DEF: the agent appears on the roster, not running — its first chat is a choice made at the agent.
                  </div>
                  <div className="tsb__spawn">
                    <label>
                      <span>agent id</span>
                      <input
                        placeholder="lowercase, dashes — the slot's name"
                        value={spawn.id}
                        onChange={(e) => setSpawn({ ...spawn, id: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>display name</span>
                      <input
                        placeholder="defaults to the id"
                        value={spawn.name}
                        onChange={(e) => setSpawn({ ...spawn, name: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>project code</span>
                      <input
                        placeholder="must resolve, and must not already have its agent"
                        value={spawn.projectCode}
                        onChange={(e) => setSpawn({ ...spawn, projectCode: e.target.value })}
                      />
                    </label>
                    {cur.kind === "agent" ? null : (
                      <label>
                        <span>clone a field</span>
                        <SvSelect
                          value={spawn.cloneFrom}
                          onChange={(v) => setSpawn({ ...spawn, cloneFrom: v })}
                          options={[
                            { value: "", label: "clone nothing" },
                            ...defs.map((d) => ({ value: d.id, label: `${d.id} — its composition, never its identity` })),
                          ]}
                        />
                      </label>
                    )}
                    <button type="button" className="tsb__btn tsb__btn--go" onClick={doSpawn}>
                      create — def only, you open its first chat
                    </button>
                    {spawnErr ? <div className="tsb__err">{spawnErr}</div> : null}
                    {created && !spawnErr ? (
                      <div className="tsb__created">
                        created {created} — on the roster now, not running; open its first chat from the roster
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
              {cur.kind === "agent" ? (
                <div className="tsb__launch-alt">
                  <span className="tsb__hint">want a reusable shape rather than a one-off copy? cut a template, then spawn many from it.</span>
                  <button type="button" className="tsb__btn" onClick={() => { setDupOpen(true); setDupName(""); }}>
                    cut a template from it
                  </button>
                </div>
              ) : null}
            </div>

            {/* the save affordance is ALWAYS present with a profile open — muted when clean, amber when
                dirty — so editing a section visibly persists rather than leaving the human unsure it saved */}
            <div className={`tsb__savebar${dirty || saveErr ? " tsb__savebar--dirty" : ""}`}>
              <span className="tsb__savebar-note">
                {saveErr
                  ? saveErr
                  : dirty
                    ? `unsaved edits to ${cur.key} — the whole record saves back, untouched fields and all`
                    : `edits to any section save to ${cur.key} — the whole record, untouched fields and all`}
              </span>
              <button type="button" className="tsb__btn" onClick={discard} disabled={!dirty}>
                discard
              </button>
              <button type="button" className="tsb__btn tsb__btn--go" disabled={saving || !dirty} onClick={saveWhole}>
                {saving ? "saving…" : dirty ? (cur.kind === "agent" ? "update the agent" : "save the template") : "saved"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default TemplateStudioB;
