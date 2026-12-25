import React, { useCallback, useEffect, useRef, useState } from "react";
import LoadedTenancy from "../LoadedTenancy/LoadedTenancy";
import { fillStyle } from "../../atoms/meterWidth";
import "./styles.scss";
import {
  hasAgents,
  listDefs,
  saveDef,
  removeDef,
  listDocs,
  listSkills,
  listSkillSources,
  createSkill,
  listHelp,
  docsList,
  liveSessions,
  refreshSession,
  agentRuns,
  contextStats,
  agentSubs,
  onDefsChanged,
} from "../../utils/hostAgents";
import { collections as loadCollections } from "../../utils/hostContext";
import { groupSkillsBySource, sourceCountLabel, skillDoc } from "./skillSources";
import SvSelect from "../../atoms/SvSelect/SvSelect";
import { raiseKeyed, clearKeyed } from "../../atoms/Banner/bannerStore";
import { carriesSkill as carriesSkillFn, nextSkills } from "../../utils/skillCarry";
import { carriedCorpora } from "../../utils/corpusCarry";

// THE AGENT PROFILE. One window where he sees and changes EVERYTHING feeding an agent.
// The rules this page runs on (all his):
//   - Docs open in the RIGHT panel (onOpenDoc lifts them) — code view + markdown, not textareas.
//   - A skill IS a doc that loads ON DEMAND; the always-loaded docs and the skills are one family,
//     split only by when they load. Both open in the same panel.
//   - Everything says WHAT it is and HOW it can be managed — and what can't be managed says how it
//     COULD be. Nothing sits unexplained.
//   - Unselecting the agent IS minimizing; no fold button.
//   - The knowledge counts filter the context section directly below.
const asList = (v) => (Array.isArray(v) ? v : []);

const ago = (ts) => {
  if (!ts) return "";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const AgentProfile = ({ onSelect, onOpenDoc, onFilterScope, urlAgent = null, urlDoc = null, selected = null } = {}) => {
  const available = hasAgents();
  const [defs, setDefs] = useState([]);
  const [live, setLive] = useState([]);
  const [runs, setRuns] = useState({});
  // which session is mid-re-init — the press disables itself rather than firing twice into a
  // session that is already being torn down and reopened
  const [reinitting, setReinitting] = useState(null);
  // the banner's action closes over this ref, so a card raised on one render still calls the
  // current handler rather than a stale copy of it
  const doReinitRef = useRef(() => {});
  const [sel, setSel] = useState(null); // selected agent record
  const [draft, setDraft] = useState(null); // editable copy
  // DEFINING AGENTS IS AN AREA, NOT A DOC LINK (his call, 2026-11-24). The chip by the roster
  // used to just open the help doc — a placeholder, since any doc is already clickable. Now it
  // the subscriptions rows, RESOLVED (title, size, spent, broken) by the host, and
  // refreshed the moment the defs dir moves — a subscribe appears here with no page refresh
  // (his rule: if you subscribe to something, it should just be there).
  const [subsRows, setSubsRows] = useState([]);
  const [subOpen, setSubOpen] = useState({}); // which subscription rows are unfolded to their note body
  const [cols, setCols] = useState([]);
  const [docs, setDocs] = useState(null); // null = harness can't answer yet
  const [skills, setSkills] = useState(null);
  // WHERE the skills came from — the sources, resolved by the host. Null = the harness can't answer
  // that door yet; the skills section then renders flat, exactly as it did before sources existed.
  const [skillSources, setSkillSources] = useState(null);
  const [saving, setSaving] = useState(false);
  const [armedDel, setArmedDel] = useState(false);
  // THE AUDIT VIEW (his ask: "I can see the list but I can't see enough"): what each MCP method
  // actually SAYS to the agent — description + parameters — pulled from the discovery index
  // (the same text findTool searches). Click a method name to read it.
  const [wiped, setWiped] = useState(null); // delete feedback line
  // THE CORPORA THE STORE KNOWS — read once, read-only here. Changing a corpus's audience is a
  // store operation and not a definition edit, so this surface reports and never writes.
  const [corpora, setCorpora] = useState([]);
  // NAMING HAPPENS IN THE PAGE, NOT IN A BROWSER DIALOG. `window.prompt` is not implemented in
  // Electron at all — so `+ new job` and `+ new skill` were dead on arrival, which is how he found
  // them. And this codebase had already settled the question: CodebaseNav's RowEdit note says a
  // prompt box "wears the OS's chrome instead of this app's, it blocks the page, and it covers the
  // very row it is asking about." Two reasons to avoid it and one that makes it impossible, and I
  // used it anyway. `null` means not naming; a string is what has been typed so far.
  const [newSkillIn, setNewSkillIn] = useState(null); // the source being created into, or null
  const [newSkillName, setNewSkillName] = useState("");
  // WHAT THIS AGENT PAYS EVERY TURN, before it is asked anything. The store's numbers answer
  // "is this note earning its place"; these layers are never retrieved, so frequency means
  // nothing and SIZE is the whole story.
  const [weight, setWeight] = useState(null);
  const [pageDocs, setPageDocs] = useState([]); // page-level docs — scoped to no agent, tagged by side
  // agent-side = Presence + System context: they load into EVERY agent, so they get their OWN
  // section ABOVE this agent's docs (his call — same presentation, but shown at the level they
  // actually live at).
  const everyAgentDocs = pageDocs.filter((d) => d.side === "agent");

  // WHICH JOB IS EXPANDED, and the runs read for it. ABOVE EVERY EARLY RETURN for the same reason
  // as the board below: this component returns JSX before its body ends, and a hook under that
  // point is skipped on that path — a crash, not a glitch.
  //
  // RUNS ARE READ WHEN A JOB IS OPENED, not for every job on mount: the record for a job that has
  // run a hundred times is a hundred files, and nobody is looking at them until they ask.
  const refresh = useCallback(async () => {
    // FOUR READS, NOT SEVEN. The hook library, the job list and the mcp-tools records went with
    // the sections that rendered them — a fetch whose result nothing draws is a round trip per
    // agent selection paid for nothing, and it is the kind of cost that survives a prune invisibly.
    const [list, ls, rs, cs, dl] = await Promise.all([
      listDefs(), liveSessions(), agentRuns(), loadCollections(), docsList(),
    ]);
    setDefs(list);
    setCorpora(asList(dl && dl.corpora).filter((c) => c && c.name));
    setLive(ls);
    setRuns(rs);
    setCols(cs);
    return list;
  }, []);

  // Page-level help — loaded once, scoped to no agent. Empty stays empty (old harness → the chip
  // just won't appear). URL restore rides here too: a `help:<key>` in the query reopens without
  // needing an agent selected, since help belongs to no agent.
  useEffect(() => {
    if (!available) return;
    listHelp().then((h) => {
      const list = h || [];
      setPageDocs(list);
      const want = restoreRef.current.doc;
      if (want && want.kind === "help" && typeof onOpenDoc === "function") {
        const hit = list.find((x) => x.key === want.key);
        if (hit) {
          restoreRef.current.doc = null;
          onOpenDoc({ kind: "help", key: hit.key, label: hit.label, where: hit.where, text: hit.text, orig: hit.text });
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available]);

  useEffect(() => {
    if (!available) return;
    refresh();
    const on = () => refresh();
    window.addEventListener("sv:botHub", on);
    return () => window.removeEventListener("sv:botHub", on);
  }, [available, refresh]);

  const close = () => {
    setSel(null);
    setDraft(null);
    setArmedDel(false);
    if (typeof onSelect === "function") onSelect(null);
  };

  // FOLLOW THE PAGE'S SELECTION (selection carries across tabs, his ask): an agent opened on the
  // Agents tab is selected here when you arrive. Change-guarded by a ref so closing by hand is
  // never fought; `defs` in the deps so a selection set before the roster loads applies after.
  const appliedSel = useRef(selected);
  useEffect(() => {
    if (selected === appliedSel.current) return;
    appliedSel.current = selected;
    if (!selected) return;
    if (draft && draft.id === selected) return;
    const rec = defs.find((d) => d.id === selected);
    if (rec) open(rec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, defs]);

  const open = async (rec) => {
    // Clicking the active agent again UNSELECTS it — that is the minimize (his call).
    if (draft && draft.id === rec.id) return close();
    setSel(rec);
    setDraft(JSON.parse(JSON.stringify(rec)));
    setArmedDel(false);
    setWiped(null);
    if (typeof onSelect === "function") onSelect(rec.id);
    const ds = await listDocs(rec.id);
    const [sk, ss] = await Promise.all([listSkills(rec.id), listSkillSources(rec.id)]);
    setDocs(ds);
    setSkills(sk);
    setSkillSources(ss);
    // URL RESTORE, second half: the doc named in the query string reopens once its content is
    // here. Consumed once — after that, clicks own the panel.
    const want = restoreRef.current.doc;
    if (want && typeof onOpenDoc === "function") {
      restoreRef.current.doc = null;
      if (want.kind === "def") {
        onOpenDoc(defDoc(rec));
      } else if (want.kind === "doc") {
        const hit = (ds || []).find((x) => x.key === want.key);
        if (hit) onOpenDoc({ kind: "doc", agentId: rec.id, key: hit.key, label: hit.label, where: hit.where, text: hit.text, orig: hit.text });
      } else {
        const hit = (sk || []).find((x) => x.name === want.name && x.where === want.where);
        if (hit) onOpenDoc(skillDoc(rec.id, hit));
      }
    }
  };

  // URL RESTORE, first half: the agent named in the query string opens itself once the defs are
  // here — a refresh lands where he was (his call). Consumed once.
  const restoreRef = useRef({ agent: urlAgent, doc: urlDoc });
  useEffect(() => {
    const want = restoreRef.current.agent;
    if (!want || sel || !defs.length) return;
    restoreRef.current.agent = null;
    const rec = defs.find((r) => r.id === want);
    if (rec) open(rec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defs]);

  // OPEN MEANS READ (his catch: "why wouldn't it load it on open?"). The page docs were fetched
  // once at mount, so a file changed by anyone else — a shell, another window, an agent — opened
  // stale. No poller: the click itself is the trigger, which is the moment that actually matters.
  const openPageDoc = async (d) => {
    if (typeof onOpenDoc !== "function") return;
    const fresh = (await listHelp()) || [];
    if (fresh.length) setPageDocs(fresh);
    const hit = fresh.find((x) => x.key === d.key) || d;
    onOpenDoc({ kind: "help", key: hit.key, label: hit.label, where: hit.where, text: hit.text, orig: hit.text });
  };

  const setDef = (patch) => setDraft((d) => ({ ...d, def: { ...d.def, ...patch } }));
  useEffect(() => {
    if (!draft || !draft.id) return undefined;
    let dead = false;
    const load = () => agentSubs(draft.id).then((r) => { if (!dead) setSubsRows(r); });
    load();
    const off = onDefsChanged(load);
    return () => { dead = true; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft && draft.id]);
  const dropSub = async (what) => {
    const keep = subsRows.filter((r) => r.what !== what).map(({ what: w, when, until, addedAt }) => ({ what: w, when, until, addedAt }));
    setSubsRows((cur) => cur.filter((r) => r.what !== what)); // the screen moves NOW; the watcher confirms
    await saveDef({ id: draft.id, name: draft.name, subscriptions: keep });
  };

  // THE PHYSICAL FILE (his ask: "where's the physical document?"). Every def-backed section —
  // tools, mcp wiring, gating — is really ~/.autobot/agents/<id>.json. The ▤ opens that file
  // itself in the doc panel, raw and editable — the alternative view, always available.
  const defDoc = (rec) => ({
    kind: "def",
    agentId: rec.id,
    label: `${rec.id}.json`,
    where: `~/.autobot/agents/${rec.id}.json`,
    language: "json",
    text: JSON.stringify(rec, null, 2),
    orig: JSON.stringify(rec, null, 2),
  });
  const openDefFile = () => typeof onOpenDoc === "function" && sel && onOpenDoc(defDoc(sel));

  const save = async () => {
    setSaving(true);
    try {
      // Hand the whole record back so every field round-trips; the harness normalizes.
      await saveDef({ id: draft.id, name: draft.name, ...draft.def, projectCode: draft.projectCode, cwd: draft.cwd, permissionMode: draft.permissionMode, def: undefined });
      const list = await refresh();
      const fresh = list.find((r) => r.id === draft.id);
      if (fresh) {
        setSel(fresh);
        setDraft(JSON.parse(JSON.stringify(fresh)));
      }
    } finally {
      setSaving(false);
    }
  };

  // THE OFFER FOLLOWS YOU OUT OF THE PAGE. A stale agent matters while you are reading its chat,
  // not only while you happen to be standing on its profile — so it rides the app's one message
  // channel (Banner) instead of being a second floating card designed from scratch. Keyed, so it
  // updates in place rather than stacking one per re-render; sticky, because an offer that times
  // out is an offer missed.
  //
  // ABOVE THE EARLY RETURN ON PURPOSE: every hook in this component has to run on every render or
  // the hook order changes the first time `available` flips.
  const staleSig = live
    .filter((x) => x.stale)
    .map((x) => `${x.key}:${asList(x.staleParts).join(",")}`)
    .join("|");
  // Re-measured whenever the selected agent changes — and after a save, since editing a doc is
  // the one act that moves these numbers.
  useEffect(() => {
    let gone = false;
    (async () => {
      const st = draft ? await contextStats(draft.id) : null;
      if (!gone) setWeight(st && st.weight ? st.weight : null);
    })();
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft && draft.id, saving]);

  useEffect(() => {
    const stale = live.filter((x) => x.stale);
    if (!stale.length) {
      clearKeyed("agent-stale");
      return;
    }
    const x = stale[0];
    const parts = asList(x.staleParts);
    raiseKeyed(
      "agent-stale",
      "warn",
      `${x.agentName || x.projectCode} is running the definition it opened with`,
      parts.length ? `changed since it started — ${parts.join(", ")}` : "",
      { sticky: true, action: { label: "re-init", run: () => doReinitRef.current(x.key) } },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staleSig]);

  if (!available)
    return (
      <div className="agent-profile agent-profile--empty">
        <p>Agent management is a harness capability — open this inside the SystemView browser.</p>
      </div>
    );

  const d = draft && draft.def ? draft.def : {};
  const agentNotes = draft ? cols.find((c) => c.collection === `ctx-agent-${draft.id}`) : null;
  const projectNotes = draft && draft.projectCode ? cols.find((c) => c.collection === `ctx-project-${draft.projectCode}`) : null;
  const systemNotes = cols.find((c) => c.collection === "ctx-system");
  // THE OTHER HALF OF THE RETRIEVED LAYER. The counts above are NOTES; a `context()` answer is
  // notes AND corpus chunks, and this page showed only the first — so the section named for the
  // context store was reporting half of what the store answers from. Audience ∪ pin, through the
  // one shared rule (`utils/corpusCarry`), so this and the Agents tab cannot disagree.
  const myCorpora = carriedCorpora(corpora, d);
  const dirty = sel && draft && JSON.stringify(sel) !== JSON.stringify(draft);

  const doReinit = async (key) => {
    setReinitting(key);
    try {
      await refreshSession(key);
      // read the roster back rather than assuming it worked — the new session reports its own
      // composition, so `stale` clearing is the proof, not an optimistic local flip
      setLive((await liveSessions()) || []);
    } finally {
      setReinitting(null);
    }
  };

  doReinitRef.current = doReinit;

  // ---- CONTEXT HOOKS -------------------------------------------------------------------------
  // EVERY HOOK IS SHOWN TO EVERY AGENT. Writing one makes it exist for everybody; the switch is
  // per agent, exactly like a skill — so you never re-create the same hook on four profiles and
  // then own four copies that drift. Carrying is the agent's own list.
  // A SWITCH TAKES EFFECT WHEN YOU PRESS IT. Everything else on this page is a form field that
  // Save commits — but a button reading "enabled" is not a field, it is a claim about the world,
  // and leaving it sitting in an unsaved draft meant he enabled three hooks, re-initialized, and
  // watched them come back disabled. Correctly: nothing had been written.
  //
  // It saves against the LAST SAVED record, not the draft, so flipping one switch never quietly
  // commits unrelated edits someone is still making above it. Only the hooks field moves.
  // every field a `when` may use on this event: its own, then the ambient set — and the preset
  // values a field declares, so the surface OFFERS them instead of asking anyone to type from memory
  // `when` is stored as an object; the editor works in ROWS because that is what a human edits.
  // The two shapes convert here and nowhere else.
  // DUPLICATE — a new draft wearing an existing hook's everything. His card: per-agent fire rates
  // are the whole answer to "don't let the agents I ignore work as often as the ones I use daily",
  // and that means one hook copied per agent — which until now meant authoring from scratch.
  // `wasName: ""` makes the save a CREATE, and the name is pre-filled to the first free
  // `<name>-copy[-n]` so a lazy save can never land on the original and overwrite it. Everything
  // still goes through the same writing door with all its refusals.

  const liveOf = (id) => live.filter((s) => s.agentId === id);
  const selLive = draft ? liveOf(draft.id) : [];
  // STALE = still wearing the composition it opened under. An agent's system prompt is built
  // once, at open, from presence + the system context + this doc, and the SDK takes it at query
  // time — so saving any of them changes NOTHING for a session already running, and a compaction
  // does not help either (it rewrites the conversation, not the prompt). Re-init is the only
  // route in, which is why it belongs on this page: right under the docs you just edited.
  const staleLive = selLive.filter((x) => x.stale);
  const selRuns = draft ? runs[draft.id] : null;

  // WHAT THE RUNNING SESSION REPORTS IT ACTUALLY LOADED — a running session's init message first,
  // else the last recorded run's. This is the REPORT half of the skills section: the definition says
  // what the agent carries, and this says what the live session came up holding. It survived the
  // prune because it is an OBSERVATION of what was fed, which is what this page is for — the
  // `disallowedTools` editing it used to feed went to the Agents tab with the Tools section.
  const caps = (selLive.find((x) => x.capabilities) || {}).capabilities || (selRuns && selRuns.capabilities) || null;

  const skillEnabled = caps ? new Set(asList(caps.skills).map((s) => s.name || String(s))) : null;

  // WHICH SKILLS THE AGENT CARRIES — def.skills, a list of names. Two truths live on each chip:
  // this one is the CHOICE (edited here, saved through the definition door, lands at the next
  // re-init); the gray --off above is the REPORT (what the running session actually loaded).
  // Absent or empty list = carries ALL — today's behavior, so every existing def keeps working.
  // The carry rule (empty = all, and the collapse back to it) is ONE definition in skillCarry.js,
  // shared with the template studio, because a second copy of that collapse drifts silently.
  const defSkills = asList(d.skills);
  const carriesSkill = (name) => carriesSkillFn(defSkills, name);
  const toggleSkill = (name) => {
    const next = nextSkills(defSkills, (skills || []).map((s) => s.name), name);
    setDef({ skills: next });
  };

  // ONE ROW PER SOURCE. Which skill belongs to which source, what an unresolved source means, and
  // when a source can't fire are all decided in ./skillSources as a pure function — the markup
  // below only draws what it is handed, and the rules are testable without a DOM.
  const skillRows = skills === null ? [] : groupSkillsBySource(skills, skillSources);

  // THE FORM OPENS WHERE THE ROW IS. One shared editor rendered under the whole list meant that
  // clicking edit on the first of ten hooks opened a box ten rows below it — you edit up here and
  // read the result off-screen. Built once, MOUNTED at the row being edited, so a hook expands in
  // place. A new hook is the one case with no row to expand: that one stays under the list, beside
  // the + button that made it.
  // THE JOB THE DRAFT POINTS AT, if it points at one. Everything the form needs to ask about a job
  // comes off its own record: the `requires:` its document declares, and the fact that it IS a job.
  // THE BOARD'S ROWS, ONE PER LINE ON THE DEFINITION — joined to what the disk said about each.
  // The LINES come from the draft (editable, saved with everything else); `done` and `at` come from
  // `agentBoard`, which read them off closed run records. A line just added has no state yet and
  // says so rather than rendering as not-done, which would read as a verdict about work nobody has
  // asked for yet.
  // THE CHORE BOARD HAS NO DRAFT. His report, 2026-10-12, and he is right that the whole shape was
  // wrong rather than one string being wrong: *"the button popping up underneath and everything is
  // just awkward… a remove button being there before you even — is it saved? so why can I remove it
  // if it's not saved?"*
  //
  // Nothing about a chore line needs staging. It is two enum values; there is no draft worth
  // holding, no partial state to protect, and nothing it can break. Staging bought one thing — a
  // Save press — and cost four: a line that looked identical saved and unsaved, a remove button on
  // something that did not exist yet, a Save appearing from nowhere underneath, and a row that
  // reported "saved" about a draft.
  //
  // SCOPED TO `chores` ON PURPOSE. definitions.save() MERGES (it spreads the previous record and
  // its def before the input), so writing this one field cannot carry along unsaved edits to the
  // doc, the tools or the skills — which is exactly the bug a whole-draft save would introduce
  // here. And chores are not composed into any system prompt, so this write leaves every live
  // session fresh rather than stale (see composedStamp in sessions.cjs).
  // HOW MUCH OF ITS THINKING THIS AGENT SHOWS BY DEFAULT — `def.thinking = {display, budget}`, what
  // a session opens on; the chat header's `think:` chip overrides it for one session. It sits on the
  // gating row and behaves like gating: a SESSION setting, staged on the draft, written by Save,
  // applied at the next session. `display` null = the whole stream, which is why "full" stages `{}`
  // rather than a value — the record has no word for it, and `{}` is what clears a stored one.
  const thinking = d.thinking && typeof d.thinking === "object" ? d.thinking : {};
  const stageThinking = (patch) => {
    const next = { ...thinking, ...patch };
    const rec = {};
    if (["summarized", "highlights", "omitted"].includes(next.display)) rec.display = next.display;
    if (next.budget != null && next.budget !== "" && Number.isFinite(Number(next.budget))) rec.budget = Number(next.budget);
    setDef({ thinking: rec });
  };

  // RESET — his ask, 2026-10-13: *"if you did it already then I say fuck yeah, I want to reset it.
  // For example, we could be using that to test job path check over and over."*
  //
  // It writes a FLOOR, it does not delete anything. `done` is derived from closed runs, so the two
  // obvious implementations both lie: clearing the stamp resets nothing (the closed run record still
  // reports its time), and deleting the run record would destroy the evidence that the work happened
  // in order to change a tick. The run stays; it simply stops counting from now on.
  // A NEW LINE DEFAULTS TO THE FIRST SKILL ON THE MACHINE rather than to empty: an empty `what` is
  // a line that can never check off, and `cleanChores` would drop it on save without saying so.
  // A NEW LINE IS WRITTEN IMMEDIATELY, so it must name something real: `choreLine` drops a line
  // with an empty `what`, which with no staging would mean the press appears to do nothing. With
  // nothing on the machine to name there is no line to add, and saying so beats a silent no-op.
  // WHAT THE BOARD IS FOR, in one line, and it was the one thing missing: a board exists to say
  // how much is outstanding. The `chores` verb has always reported exactly this to an agent; the
  // surface made a human count the rows.

  // A JOB OPENS IN THE RIGHT PANEL, exactly like an agent doc or a skill — `onOpenDoc` lifts it and
  // `DocPanel` renders it as markdown. READ-ONLY on purpose: a job is authored through
  // `job-authoring` and `jobsWrite`, which is what puts the six parts in it; an editable textarea
  // here is an invitation to a job that is un-assignable or whose result nobody can check. The flag
  // is honoured in two places — the panel shows no save control, and `saveOpenDoc` refuses — so
  // there is no path from this page to a write the engine would have to reject.
  // THE SHAPE OF A JOB, not a job. Every heading here is one a reader has to be able to find at
  // 3am — what it is for, what it must be given, how to do it, what it hands over, what it must
  // never do, what to do when unsure. `requires:` is front matter because that is the only place
  // the harness reads it from; leaving it out of the seed is how a job ships un-assignable.

  const createSkillHere = async (row) => {
    const name = String(newSkillName || "").trim();
    if (!name) {
      raiseKeyed("skill-new", "A skill name is lowercase letters, digits and dashes.");
      return;
    }
    const r = await createSkill(draft.id, name, row.where || "user");
    if (r && r.error) {
      raiseKeyed("skill-new", `The skill was not created: ${r.error}`);
      return;
    }
    clearKeyed("skill-new");
    setNewSkillIn(null);
    // The sources re-read with the list: a brand-new skill lands in one of them, and the source
    // that was unresolved a second ago now resolves.
    const [list, srcs] = await Promise.all([listSkills(draft.id), listSkillSources(draft.id)]);
    setSkills(list);
    setSkillSources(srcs);
    if (r && r.skill && typeof onOpenDoc === "function") onOpenDoc(skillDoc(draft.id, r.skill));
  };



  // The rate as TWO controls — kind, and the duration when the kind is a cooldown.

  return (
    <div className="agent-profile">
      {/* The roster — every defined agent. Click opens; clicking the active one closes (that IS
          minimize). Green dot = running right now. */}
      <div className="agent-profile__roster">
        {/* ONE ROW, ALWAYS (his call): the agent chips scroll sideways inside this strip instead
            of wrapping. Defining agents moved to its own tab (the Agents tab, the dossier studio);
            this profile is the CONTEXT view now — pills pick whose context to read. */}
        <div className="agent-profile__roster-scroll">
          {defs.map((r) => (
            <button
              key={r.id}
              className={`agent-profile__chip${draft && draft.id === r.id ? " agent-profile__chip--on" : ""}`}
              onClick={() => open(r)}
            >
              <span className={`agent-profile__dot${liveOf(r.id).length ? " agent-profile__dot--live" : ""}`} />
              {r.name}
            </button>
          ))}
          {!defs.length && <span className="agent-profile__none">No agents defined yet.</span>}
        </div>
      </div>

      {wiped && <div className="agent-profile__wiped">{wiped}</div>}

      {draft && (
        <div className="agent-profile__body">
          <div className="agent-profile__head">
            <div>
              <div className="agent-profile__name">
                {draft.name}
                {selLive.length > 0 && <span className="agent-profile__live-tag">running now</span>}
              </div>
              <div className="agent-profile__sub">
                {draft.projectCode || "no project"}
                {draft.cwd ? ` · ${draft.cwd}` : ""}
              </div>
              {/* GATING, PROMINENT (his call) — whether this agent must ASK before acting. It read
                  as a mystery word buried in the sub line; now it's a control that says what it
                  means. Rides the definition; applies at the agent's next session. */}
              <div className="agent-profile__gating">
                <span className="agent-profile__gating-label">gating</span>
                {/* Same closed look as before (his call: "the look is very good already") — only
                    the click changed: it opens OUR menu, not the browser's. */}
                <SvSelect
                  value={draft.permissionMode || ""}
                  onChange={(v) => setDraft((dr) => ({ ...dr, permissionMode: v || null }))}
                  options={[
                    { value: "", label: "shell default" },
                    { value: "default", label: "asks first" },
                    { value: "acceptEdits", label: "auto-accepts edits" },
                    { value: "plan", label: "plan only — no changes" },
                    { value: "bypassPermissions", label: "open — never asks", hot: true },
                  ]}
                />
                <span className="agent-profile__gating-note">must it ask before acting? · applies at next session</span>
              </div>
              {/* THINKING, BESIDE GATING — the other session setting (his: *"wouldn't it be next to
                  gating at the top?"*). How much of its reasoning a session shows by default; the
                  chat header's `think:` chip overrides it for the session it is in. */}
              <div className="agent-profile__gating agent-profile__thinking">
                <span className="agent-profile__gating-label">thinking</span>
                <SvSelect
                  value={thinking.display || ""}
                  onChange={(v) => stageThinking({ display: v || null })}
                  options={[
                    { value: "", label: "full — the whole reasoning" },
                    { value: "highlights", label: "highlights — the turning points" },
                    { value: "summarized", label: "summary — one line per thought" },
                    { value: "omitted", label: "off — only what is done" },
                  ]}
                />
                {/* THE BUDGET RESTS ON ITS DEFAULT AND SAYS SO. Unset, the SDK runs `adaptive` — the
                    model picks how much to think, turn by turn — and that is a WORD, not a number,
                    so this is a text field reading "adaptive", never an empty number box: the first
                    one filled itself with 1024 the moment he brushed its spinner, turning "no cap"
                    into a cap he never chose. Type a number to cap it; clear it (or ×) and it reads
                    adaptive again. */}
                <span className="agent-profile__thinking-cap">
                  <input
                    type="text"
                    inputMode="numeric"
                    className={`agent-profile__thinking-budget${thinking.budget == null ? " agent-profile__thinking-budget--adaptive" : ""}`}
                    placeholder="adaptive"
                    defaultValue={thinking.budget != null ? thinking.budget : ""}
                    key={`budget-${thinking.budget == null ? "adaptive" : thinking.budget}`}
                    title="Thinking tokens per turn. Adaptive = the model decides; type a number to cap it"
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      const cur = thinking.budget == null ? "" : String(thinking.budget);
                      if (v === cur) return;
                      if (v === "") { stageThinking({ budget: null }); return; }
                      // THE API'S FLOOR IS 1024 thinking tokens; anything under it is refused at the
                      // call, so it is refused here — put the old value back and say why, never
                      // clamp to a number he did not type.
                      if (!/^\d+$/.test(v) || Number(v) < 1024) {
                        e.target.value = cur;
                        raiseKeyed("thinking-budget", `A thinking budget is at least 1024 tokens — "${v}" was not kept.`);
                        return;
                      }
                      stageThinking({ budget: v });
                    }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  />
                  {thinking.budget != null && (
                    <button
                      type="button"
                      className="agent-profile__thinking-reset"
                      title="Back to adaptive — the model decides"
                      onClick={() => stageThinking({ budget: null })}
                    >
                      ×
                    </button>
                  )}
                </span>
                <span className="agent-profile__gating-note">how much of its reasoning shows · applies at next session</span>
              </div>
              <div className="agent-profile__sub">
                {selRuns ? `${selRuns.runs} recorded session${selRuns.runs === 1 ? "" : "s"} · last active ${ago(selRuns.lastActive)}` : "no recorded sessions"}
                {selLive.length > 0 && ` · live in ${selLive.map((s) => s.projectCode).join(", ")}`}
              </div>
              {/* OFFERED, NEVER AUTOMATIC — same etiquette as a commit. Saving presence.md makes
                  every live session stale at once, and restarting one mid-turn to deliver a
                  paragraph is a worse bug than the paragraph arriving late. So it is stated, and
                  it is a press. The conversation is kept: re-init resumes the same sdk session. */}
              {staleLive.map((x) => (
                <div className="agent-profile__stale" key={x.key}>
                  <span className="agent-profile__stale-icon">!</span>
                  <div className="agent-profile__stale-body">
                    <div className="agent-profile__stale-title">Running an older definition</div>
                    <div className="agent-profile__stale-note">
                      This session opened before these changed. Re-init restarts it on the current
                      docs — same conversation, nothing lost.
                    </div>
                    {asList(x.staleParts).length > 0 && (
                      <div className="agent-profile__stale-parts">
                        {asList(x.staleParts).map((n) => (
                          <span className="agent-profile__stale-chip" key={n}>{n}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="agent-profile__stale-btn"
                    disabled={reinitting === x.key}
                    onClick={() => doReinit(x.key)}
                  >
                    {reinitting === x.key ? "re-initing…" : "re-init"}
                  </button>
                </div>
              ))}
            </div>
            <div className="agent-profile__head-actions">
              <button
                className="agent-profile__filelink agent-profile__filelink--head"
                title={`The whole definition on disk — ~/.autobot/agents/${draft.id}.json`}
                onClick={openDefFile}
              >
                ▤ file
              </button>
              {dirty && (
                <button className="agent-profile__save" onClick={save} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </button>
              )}
              {armedDel ? (
                <>
                  <button
                    className="agent-profile__del agent-profile__del--confirm"
                    onClick={async () => {
                      const name = draft.name;
                      const n = selRuns ? selRuns.runs : 0;
                      const notes = agentNotes ? agentNotes.count : 0;
                      await removeDef(draft.id);
                      close();
                      setWiped(`Deleted ${name} — definition, ${notes} agent note${notes === 1 ? "" : "s"}, and ${n} recorded session${n === 1 ? "" : "s"} wiped.`);
                      refresh();
                    }}
                  >
                    {selLive.length ? "Confirm delete (running!)" : "Confirm delete"}
                  </button>
                  <button className="agent-profile__cancel" onClick={() => setArmedDel(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button className="agent-profile__del" onClick={() => setArmedDel(true)}>
                  Delete
                </button>
              )}
            </div>
          </div>

          {/* LOADED — RFC-097 slice 2, what this agent's context actually CONTAINS right now: held
              beside touched, each row with its raw-fact age. It sits under the head because it is
              about the agent as it is RUNNING, not about how it is defined, and the definition half
              moved to the Agents tab.

              TENANCY IS THE READING, named directly — his ConceptTable ruling 2026-12-25 cancelled
              the Ledger|Lifelines|Tenancy convergence rather than deciding it (*"that outweighs
              everything I said before because it's just annoying trying to choose"*), so the switch
              and the two readings that lost are deleted. Tenancy survives because the Cliff view
              mounts it too. It draws its own `loaded` head with the agent and the census, which is
              why there is no wrapper here: the switch's `.agent-profile__loaded` div was styled by
              nothing (checked, not assumed) and only ever existed to carry the variation control. */}
          <LoadedTenancy agent={draft.id} />


          {/* THE DOCS — one family, split by WHEN they load. Always-loaded first, then the skills
              (on demand). Click any of them: it opens in the right panel for reading and editing. */}
          {/* EVERY-AGENT LEVEL — above this agent's own docs, because that's the level they live
              at (his call). Presence says WHERE an agent is; System context says HOW to act. One
              file each, harness-injected into every session: editing here edits for all of them. */}
          {everyAgentDocs.length > 0 && (
            <div className="agent-profile__section">
              <div className="agent-profile__section-head">Every agent</div>
              <div className="agent-profile__hint">
                <b>Presence</b> = where an agent is (the harness, the browser, the app it's
                attached to). <b>System context</b> = how to act here. One file each, injected at
                session start — edit either and it changes for every agent's next session.
              </div>
              <div className="agent-profile__docs">
                {everyAgentDocs.map((d) => (
                  <button
                    key={d.key}
                    className="agent-profile__doc-chip agent-profile__doc-chip--shared"
                    title={`Loads into every agent — ${d.where}`}
                    onClick={() => openPageDoc(d)}
                  >
                    <span className="agent-profile__doc-ico">▤</span>
                    {d.label}
                    {!d.text && <span className="agent-profile__doc-empty">nothing written yet</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="agent-profile__section">
            <div className="agent-profile__section-head">This agent</div>
            <div className="agent-profile__hint">
              Injected at session start, every session. <b>agent doc</b> = this agent's standing
              instructions, stored in its definition, follows it anywhere. <b>CLAUDE.md</b> = the
              project's standing instructions, in the repo, applies to any agent working there.
            </div>
            {docs === null ? (
              <div className="agent-profile__none">The harness can't answer yet — relaunch the browser to arm the docs API.</div>
            ) : (
              <div className="agent-profile__docs">
                {docs.map((doc) => (
                  <button
                    key={doc.key}
                    className="agent-profile__doc-chip"
                    onClick={() =>
                      typeof onOpenDoc === "function" &&
                      onOpenDoc({ kind: "doc", agentId: draft.id, key: doc.key, label: doc.label, where: doc.where, text: doc.text, orig: doc.text })
                    }
                  >
                    <span className="agent-profile__doc-ico">▤</span>
                    {doc.label}
                    {!doc.text && <span className="agent-profile__doc-empty">nothing written yet</span>}
                  </button>
                ))}
                {!docs.length && <span className="agent-profile__none">Nothing written yet.</span>}
              </div>
            )}
          </div>

          {/* THE BILL. Everything above this point is a document that loads on EVERY TURN for the
              life of a session — so a paragraph nobody needed is the most expensive writing in the
              system. Shown here, next to the docs themselves, because that is where someone can
              act on it. Tokens are estimated (~4 chars each); the decision this informs is "is
              this too long", which does not turn on the third digit. */}
          {weight && weight.rows && weight.rows.length > 0 && (
            <div className="agent-profile__section">
              <div className="agent-profile__section-head">Always loaded — what every turn costs</div>
              <div className="agent-profile__weights">
                {weight.rows
                  .filter((r) => !r.missing)
                  .sort((a, b) => b.tokens - a.tokens)
                  .map((r) => (
                    <div className="agent-profile__weight" key={r.key}>
                      <span className="agent-profile__weight-name">{r.label}</span>
                      <span className="agent-profile__weight-scope">{r.scope}</span>
                      <span className="agent-profile__weight-bar">
                        <span
                          className="agent-profile__weight-fill"
                          style={fillStyle(r.tokens, weight.rows[0].tokens || 1)}
                        />
                      </span>
                      <span className="agent-profile__weight-tok">{r.tokens.toLocaleString()}</span>
                    </div>
                  ))}
                <div className="agent-profile__weight agent-profile__weight--total">
                  <span className="agent-profile__weight-name">every turn</span>
                  <span className="agent-profile__weight-scope" />
                  <span className="agent-profile__weight-bar" />
                  <span className="agent-profile__weight-tok">≈{weight.totalTokens.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}

          <div className="agent-profile__section">
            <div className="agent-profile__section-head">Skills — docs loaded on demand</div>
            <div className="agent-profile__hint">
              Shared files (user level or the project's <code>.claude/skills</code>) — editing one
              edits it for every agent that uses it. The agent carries only each skill's name and
              description all session; the <b>description is the trigger</b>, the body loads when it
              fires. Click to read and edit — or just to read, where the source is read-only. Grouped
              by <b>source</b>: each header says whether a skill there is yours to edit, whether the
              folder is even on disk, and whether the Skill tool can discover it at all. The little
              box picks which skills <b>this agent</b> carries — that one works on every skill,
              read-only included; no exclusions means all of them, and a change lands at the next
              re-init.
            </div>
            {/* GROUPED BY SOURCE, under one roof. The skills are not one pile: some you authored and
                own, some ship with the CLI and are yours to read only, some sit in a folder the Skill
                tool never looks at. Each source states its own terms in a header above its chips —
                not in a second section elsewhere on the page, because the question "can I edit this,
                and will it fire" is about the skill you are looking at. */}
            {skills === null ? (
              <div className="agent-profile__none">The harness can't answer yet — relaunch the browser to arm the skills API.</div>
            ) : (
              <>
                {skillRows.map((row) => (
                  <div className="agent-profile__source" key={row.name || "_flat"}>
                    {/* An unheaded row is the old harness answering skills but not sources — it
                        renders as the flat list that was always here. */}
                    {row.name && (
                      <div className={`agent-profile__source-head agent-profile__source-head--${row.status}`}>
                        <span className="agent-profile__source-name">{row.name}</span>
                        <span
                          className={`agent-profile__source-mode${row.writable ? "" : " agent-profile__source-mode--ro"}`}
                          title={
                            row.writable
                              ? "yours to edit — a skill here saves from the doc panel"
                              : "read-only — open any of these to read it in full; the write is refused"
                          }
                        >
                          {row.writable ? "writable" : "read-only"}
                        </span>
                        {/* ABSENT, not empty. The folder is not on disk right now — "0 skills" would
                            describe a folder that exists and holds nothing, which is a different
                            fact. The shipped source is keyed to the CLI version and a content hash,
                            so it really does vanish across an upgrade; the row stays to say so. */}
                        <span className={`agent-profile__source-count${row.unresolved ? " agent-profile__source-count--absent" : ""}`}>
                          {sourceCountLabel(row)}
                        </span>
                        {row.claimed !== null && (
                          <span className="agent-profile__source-count" title="the source reported a different count than the skills listed here">
                            source says {row.claimed}
                          </span>
                        )}
                        {/* VISIBLE BUT INERT is the failure this says out loud: the files are here
                            and readable, and the Skill tool will never discover them, so nothing in
                            this group can fire. A row that looked armed while being inert was the bug. */}
                        {!row.discoverable && (
                          <span
                            className="agent-profile__source-inert"
                            title="the Skill tool does not discover this folder — these are readable, but none of them can fire"
                          >
                            can't fire — not discovered
                          </span>
                        )}
                        {row.note && <span className="agent-profile__source-note">{row.note}</span>}
                        {row.pattern && (
                          <span
                            className="agent-profile__source-pattern"
                            title={row.dirs.length ? `resolved to:\n${row.dirs.join("\n")}` : "nothing on disk matches this right now"}
                          >
                            {row.pattern}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="agent-profile__docs">
                      {row.skills.map((s) => {
                        // Three truths on one chip, kept apart: `excluded` is the CHOICE (def.skills
                        // says this agent doesn't carry it — strikethrough, hollow toggle),
                        // `liveMissing` is the REPORT (the running session didn't load it — the
                        // existing gray), and `ro` is the source's TERMS (read it, don't edit it).
                        const excluded = !carriesSkill(s.name);
                        const liveMissing = skillEnabled && !skillEnabled.has(s.name);
                        const ro = s.writable === false;
                        return (
                          <button
                            key={`${s.where}:${s.name}`}
                            className={`agent-profile__doc-chip${liveMissing ? " agent-profile__doc-chip--off" : ""}${excluded ? " agent-profile__doc-chip--excluded" : ""}${ro ? " agent-profile__doc-chip--ro" : ""}`}
                            title={`${s.description || ""}${ro ? " — read-only: open to read it in full, editing is refused" : ""}${liveMissing ? " — the running session did not load this; re-init to pick up changes" : ""}`}
                            onClick={() => typeof onOpenDoc === "function" && onOpenDoc(skillDoc(draft.id, s))}
                          >
                            {/* THE CONTROL — its own click target; the rest of the chip opens the
                                doc. It stays live on a read-only skill on purpose: carrying is the
                                only lever you have over a skill you cannot edit. */}
                            <span
                              className={`agent-profile__skill-toggle${excluded ? " agent-profile__skill-toggle--off" : ""}`}
                              role="checkbox"
                              aria-checked={!excluded}
                              title={
                                excluded
                                  ? "not carried — click to carry it; applies at the agent's next re-init"
                                  : "carried — click to stop carrying it; applies at the agent's next re-init"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSkill(s.name);
                              }}
                            >
                              {excluded ? "" : "✓"}
                            </span>
                            <span className="agent-profile__doc-ico">◈</span>
                            <span className="agent-profile__skill-name">{s.name}</span>
                            {ro && <span className="agent-profile__skill-ro" title="read-only — the write is refused">read-only</span>}
                            <span className="agent-profile__doc-where">{s.where}</span>
                          </button>
                        );
                      })}
                      {/* THE CREATE BUTTON BELONGS TO THE WRITABLE SOURCE — his catch, 2026-10-13:
                          *"I don't know why this button to create a new skill is all the way on the
                          bottom, not by the skills that you actually create. It's by the skills that
                          are synced read only."* Exactly: it sat after the whole `skillRows` map, so
                          it rendered beneath the last group — which is a read-only synced folder a
                          create button can never write to. A verb next to the thing it cannot act on
                          is a worse lie than a missing button. It now sits in the group it writes
                          into, and renders nowhere else. */}
                      {row.writable && newSkillIn !== (row.where || "user") && (
                        <button
                          className="agent-profile__doc-chip agent-profile__doc-chip--new"
                          title={`Create a new skill in "${row.name}" — ${row.note || "yours to edit"}`}
                          onClick={() => { setNewSkillIn(row.where || "user"); setNewSkillName(""); }}
                        >
                          <span className="agent-profile__doc-ico">＋</span>
                          new skill
                        </button>
                      )}
                      {row.writable && newSkillIn === (row.where || "user") && (
                        <span className="agent-profile__newrow">
                          <input
                            className="agent-profile__hookform-input"
                            autoFocus
                            placeholder="skill name — lowercase, dashes"
                            value={newSkillName}
                            onChange={(e) => setNewSkillName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setNewSkillIn(null);
                              if (e.key === "Enter") createSkillHere(row);
                            }}
                          />
                          <button type="button" className="agent-profile__hook-btn" onClick={() => createSkillHere(row)}>create</button>
                          <button type="button" className="agent-profile__hook-btn" onClick={() => setNewSkillIn(null)}>cancel</button>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                <div className="agent-profile__docs">
                  {!skills.length && <span className="agent-profile__none">No skill files found for this agent's homes.</span>}
                </div>
              </>
            )}
          </div>

          {/* THE DEFINITION SECTIONS MOVED TO THE AGENTS TAB — and the measurement is why, not a
              preference. The Agents tab renders sixteen sections and EIGHT of them were the same
              subjects this surface was rendering over the same `def` fields: Hooks, Skills, Tools,
              Chores, Jobs, Subscriptions, MCP servers, and the doc stack (there under the label
              `Loop context`, which is why a label-match audit could not see that one at all).

              Jobs and Hooks were worse than duplicated — they were TWO IMPLEMENTATIONS of one
              subject, both live: this file had its own while TemplateStudioB imports
              `sections/JobsSection` and `sections/HooksEditor`, the WAVE-2 replacements. Two
              editors over one `def` field is how a surface starts disagreeing with itself.

              SO SIX REGIONS LEFT HERE — Jobs, Chores, Hooks, Tools, the per-axis MCP tool groups
              and MCP servers. What stays is what an agent is FED and how that is OBSERVED: the
              always-loaded pair with what every turn costs, Skills (a doc loaded on demand, which
              is a loaded layer before it is a definition entry), the loaded rows at the top, the
              knowledge counts with the subscriptions, and the universal store below.

              The line to hold if this is ever reversed: a definition says what an agent CAN DO,
              and this page says what it was GIVEN. Tools and MCP servers are capability; jobs and
              chores are work; hooks are armed on the definition. None of the four is context. */}

          {/* KNOWLEDGE — the retrieved layer (context() pulls these while working). The counts
              FILTER the context section directly below — this section leads into it. */}
          <div className="agent-profile__section agent-profile__section--last">
            <div className="agent-profile__section-head">Knowledge feeding this agent</div>
            <div className="agent-profile__hint">
              The context store — notes retrieved on demand while working, never injected wholesale.
              Click a count to filter the section below to that scope. The corpora below are the
              other half of the same answer: a <code>context()</code> reply is notes AND corpus
              chunks, so a page showing only note counts was reporting half of what the store
              answers from.
            </div>
            <div className="agent-profile__knows">
              <button className="agent-profile__know" onClick={() => typeof onFilterScope === "function" && onFilterScope("agent")}>
                <span className="agent-profile__know-n">{agentNotes ? agentNotes.count : 0}</span> agent notes
              </button>
              <button className="agent-profile__know" onClick={() => typeof onFilterScope === "function" && onFilterScope("project")}>
                <span className="agent-profile__know-n">{projectNotes ? projectNotes.count : 0}</span> project notes
              </button>
              <button className="agent-profile__know" onClick={() => typeof onFilterScope === "function" && onFilterScope("system")}>
                <span className="agent-profile__know-n">{systemNotes ? systemNotes.count : 0}</span> system notes
              </button>
            </div>

            {/* CORPORA — crystallized knowledge, the shelf beside the notes. READ-ONLY HERE and
                deliberately: a corpus's audience is a store operation, not a definition edit, and
                the Agents tab owns the pin. What this is for is seeing WHAT ARRIVES and whether it
                is still true.

                STALE IS THE REASON THIS SECTION EARNS ITS PLACE, not the file count. A stale chunk
                is one that has drifted from the file on disk, which means the corpus answers
                confidently from a world that no longer exists — exactly the failure a reader of
                this page would want to catch and the only one no other surface here reports.

                `via` is shown because how a corpus arrives is a different fact from whether it
                does: `everyone`/a named slot is the audience, a pin is this definition's extra. */}
            <div className="agent-profile__corpora">
              <div className="agent-profile__subs-head">
                Corpora — crystallized knowledge · {myCorpora.length} carried
                {myCorpora.some((c) => c.stale > 0) ? (
                  <span className="agent-profile__corpus-warn">
                    {" · "}
                    {myCorpora.reduce((n, c) => n + (Number(c.stale) || 0), 0)} chunks have drifted from disk
                  </span>
                ) : null}
              </div>
              {myCorpora.length === 0 && (
                <div className="agent-profile__none">
                  None — and that is a real state, not a missing read: no corpus names this agent&apos;s
                  slot and none is audienced to everyone.
                </div>
              )}
              {myCorpora.map((c) => (
                <div key={c.name} className="agent-profile__corpus">
                  <span className="agent-profile__corpus-name">{c.name}</span>
                  {c.unknown ? (
                    <span className="agent-profile__corpus-warn">
                      pinned, and the store does not know it — this pin reaches nothing
                    </span>
                  ) : (
                    <>
                      <span className="agent-profile__corpus-n">
                        {c.files} file{c.files === 1 ? "" : "s"} · {c.chunks} chunk
                        {c.chunks === 1 ? "" : "s"}
                      </span>
                      {Number(c.stale) > 0 ? (
                        <span className="agent-profile__corpus-warn">{c.stale} stale</span>
                      ) : null}
                      {c.kind === "working" ? (
                        <span className="agent-profile__corpus-tag">working — somebody&apos;s scratch shelf</span>
                      ) : null}
                    </>
                  )}
                  <span className="agent-profile__corpus-via">
                    {c.via === "pin" ? "pinned on the definition" : "by audience"}
                  </span>
                </div>
              ))}
            </div>

            {/* SUBSCRIPTIONS — context this agent chose to have DELIVERED UNASKED.
                These rows are LENSES, exactly like the counts above them (his point, made twice):
                clicking one filters the context table below to that note's scope and reveals the
                note itself — you read the real context where context lives, not a preview card.
                Delete ends the preference; the content survives. */}
            <div className="agent-profile__subs">
              <div className="agent-profile__subs-head">Subscriptions — delivered unasked · click one to see it below</div>
              {subsRows.length === 0 && (
                <div className="agent-profile__empty">none — the agent subscribes itself (subscribe in its context tools)</div>
              )}
              {subsRows.map((r) => {
                const nm = /^note:(.+)@([a-zA-Z0-9._:-]+)$/.exec(r.what || "");
                const scopeKey = nm ? (nm[2] === "system" ? "system" : nm[2].startsWith("project:") ? "project" : "agent") : null;
                const unfolded = !!subOpen[r.what];
                return (
                  <div
                    className={`agent-profile__sub${r.broken ? " agent-profile__sub--broken" : ""}${nm ? " agent-profile__sub--click" : ""}${unfolded ? " agent-profile__sub--open" : ""}`}
                    key={r.what}
                    role={nm ? "button" : undefined}
                    title={unfolded ? "Fold the note" : "Read the note right here"}
                    // THE ROW READS ITSELF (his catch: "you can't even read the description") — the
                    // host already resolves each row's full body; a click unfolds it IN PLACE and
                    // still works the lens below (his earlier ruling: these rows are lenses).
                    onClick={() => {
                      setSubOpen((o) => ({ ...o, [r.what]: !o[r.what] }));
                      if (nm && typeof onFilterScope === "function") onFilterScope(scopeKey, nm[1]);
                    }}
                  >
                    <span className="agent-profile__sub-title">⚡ {r.title || r.what}</span>
                    <span className="agent-profile__sub-when">{(r.when || []).join(" + ")}</span>
                    <span className="agent-profile__sub-gate">
                      {r.until && r.until.turns
                        ? `${r.spent}/${r.until.turns} spent`
                        : r.until && r.until.run
                        ? `until ${r.until.run} closes`
                        : r.until && r.until.untilTs
                        ? `until ${new Date(r.until.untilTs).toISOString().slice(0, 10)}`
                        : "7d"}
                    </span>
                    {r.broken && <span className="agent-profile__sub-dead">target gone</span>}
                    <button
                      type="button"
                      className="agent-profile__hook-btn agent-profile__hook-btn--del"
                      title="End this subscription — the content survives in the store"
                      onClick={(e) => { e.stopPropagation(); dropSub(r.what); }}
                    >
                      delete
                    </button>
                    {unfolded && (
                      <div className="agent-profile__sub-body" onClick={(e) => e.stopPropagation()}>
                        {r.body || (r.broken ? "the target is gone — nothing to read" : "the host answered no body for this note")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgentProfile;
