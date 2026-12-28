import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useHistory, useLocation } from "react-router-dom";
import PageHeader from "../../organisms/PageHeader/PageHeader";
import AgentNav from "../../organisms/AgentNav/AgentNav";
import AgentProfile from "../../organisms/AgentProfile/AgentProfile";
import TemplateStudioB from "../../organisms/TemplateStudioB/TemplateStudioB";
import TemplateStudioC from "../../organisms/TemplateStudioC/TemplateStudioC";
import StudioSwitch, { loadStudio, saveStudio } from "./StudioSwitch";
import ContextManager from "../../organisms/ContextManager/ContextManager";
import CallStats from "../../organisms/CallStats/CallStats";
import CenterTabs, { useOpenByPath } from "../../organisms/CenterTabs/CenterTabs";
import StartSwitch from "../../organisms/StartTab/StartSwitch";
import DocPanel from "../../organisms/DocPanel/DocPanel";
import CodePane from "../../organisms/CodePane/CodePane";
import { getTabs, subscribeTabs, openTab, focusTab, closeTab, fileKey } from "../SystemView/tabsStore";
import { buildRoute, tabPc } from "../SystemView/tabRoutes";
import { centerKindTab } from "./centerKind";
import { fileForDoc } from "./openAs";
import { langOfPath } from "../SystemView/SystemView";
import { saveDoc, saveSkill, saveDef, saveHelp, getDef, listSkills, listDocs, listHelp } from "../../utils/hostAgents";
import { saveJob, getJob } from "../../utils/hostJobs";
import { skillDoc } from "../../organisms/AgentProfile/skillSources";
import rehydrateDoc from "./rehydrateDoc";
import useOpenedFile from "../../organisms/DocPanel/useOpenedFile";
import Board from "../../organisms/Board/Board";
import HowWeWork from "../../organisms/HowWeWork/HowWeWork";
import DashboardSwitch from "../../organisms/DashboardSwitch/DashboardSwitch";
import WorklistPanel from "../../organisms/WorklistPanel/WorklistPanel";
import ConceptViewSwitch, { ConceptViewToggle, readPick, writePick } from "../../organisms/ConceptViewSwitch/ConceptViewSwitch";
import LoadedContextRail from "../../organisms/LoadedContextRail/LoadedContextRail";
import StoreClock from "../../organisms/StoreClock/StoreClock";
import useWallPanel from "../../organisms/WallPanel/useWallPanel";
import WallTab from "../../organisms/WallPanel/WallTab";
import "./styles.scss";
import "./docarea.scss";

// ONE PAGE, THREE PANELS (his design): the navigator on the left (the same one Specs
// has), the agent profile + context store in the middle, and the RIGHT panel is where documents
// open for editing — click a doc or a skill in the profile and it lands there on the code
// view/markdown machinery. Same expandable-panel rhythm as Specs.
//
// THE URL REMEMBERS WHERE HE IS (his call: "I'm tired of refreshing and not being where I am").
// ?agent=<id>&doc=doc:<key>|skill:<where>:<name>&scope=<scope> — selection, the open document,
// and the knowledge filter all round-trip through the query string, so a refresh lands exactly
// where he left. Same URL-backed discipline Specs already runs on.
const Context = ({ params = null }) => {
  // Same reason as the code page: this tree stays mounted while you are over on Specs, so the
  // address comes in as a prop when there is no match to read it from.
  const matched = useParams();
  const { projectCode } = params || matched;
  const history = useHistory();
  const location = useLocation();

  // Read once at mount — these seed the restore; live state owns itself afterwards.
  const seed = useMemo(() => {
    const p = new URLSearchParams(location.search);
    const rawDoc = p.get("doc");
    let doc = null;
    if (rawDoc) {
      const [kind, a, b] = rawDoc.split(":");
      doc = kind === "skill" ? { kind: "skill", where: a, name: b } : kind === "def" ? { kind: "def" } : kind === "help" ? { kind: "help", key: a } : { kind: "doc", key: a };
    }
    return { agent: p.get("agent"), doc, scope: p.get("scope"), view: p.get("view") };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PAGE LEVEL, NOT A CHIP AT THE BOTTOM. His correction after the store's statistics
  // panel landed in the scope row: store stats belong beside the store because they are ABOUT the
  // store, but "are these tools being used properly" is about the system and you should not have to
  // scroll past a notes list to reach it. URL-backed like everything else on this page.
  // STICKY, HIS ASK (2026-12-11: "the tabs are still not sticky"): the URL wins when it names a
  // view (deep links keep working); otherwise the tab he was last on, remembered across visits —
  // leaving the page and coming back lands where he left, not back on Agents.
  const [view, setView] = useState(() => {
    const ok = (v) => ["agents", "context", "stats", "worklist", "concepts"].includes(v);
    if (ok(seed.view)) return seed.view;
    try { const last = localStorage.getItem("sv.ctx.view"); if (ok(last)) return last; } catch { /* storage off */ }
    return "agents";
  });
  // WHICH READING OF THE CONCEPT SET IS UP. It lives here rather than in ConceptViewSwitch because
  // the control and the view are no longer siblings — the circle rides the tab row above and the
  // reading renders below it — and a component owning both would need a portal to reach the row.
  // Read once at mount and written on every press, so a flip survives the bundle self-swap.
  const [conceptView, setConceptView] = useState(() => readPick());
  // ONE SELECTED AGENT FOR THE WHOLE PAGE (his ask, same day: "the selection should be across
  // tabs"). The Agents dossier, the Context profile, Statistics and the Worklist all read and
  // write this one id — select on any tab, switch, and you are still on that agent. Remembered
  // like the view, so coming back to the page lands on the same agent too.
  const [agentId, setAgentId] = useState(() => {
    if (seed.agent) return seed.agent;
    try { return localStorage.getItem("sv.ctx.agent") || null; } catch { return null; }
  });
  // WHICH STUDIO HE IS LOOKING AT. Read once at mount and written on every flip — the switcher
  // is the review, so the surface has to still be the one he chose when he comes back to it.
  const [studio, setStudio] = useState(() => loadStudio());
  const pickStudio = (id) => setStudio(saveStudio(id));
  const pickAgent = (id) => {
    setAgentId(id);
    try { id ? localStorage.setItem("sv.ctx.agent", id) : localStorage.removeItem("sv.ctx.agent"); } catch { /* storage off */ }
  };
  // THE SAME TABS, THE SAME STATE (his correction, twice, 2026-10-15: *"it needs to actually be
  // the same component everywhere — meaning the same state"*). This view subscribes to the SAME
  // tabsStore the Code page's center runs on: a document opened here is a tab there and vice
  // versa — one open set per project, two hosts. Documents WITH a real path open as FILE tabs
  // through the machine door in the real CodePane; documents with a SAVE DOOR instead
  // of a file — the def prompt, the def record, skills, jobs, help — ride as kind "agentdoc",
  // rendered by DocPanel with the door they always had.
  const tabsPc = projectCode || "@none";
  const [tabsState, setTabsState] = useState(() => getTabs(tabsPc));
  useEffect(() => {
    setTabsState(getTabs(tabsPc));
    return subscribeTabs(tabsPc, setTabsState);
  }, [tabsPc]);
  const pane = tabsState.panes[0];
  const [activeKey, setActiveKey] = useState(null);
  // Blob CONTENT is session state — the store persists the open set (addresses), never text. A
  // persisted agentdoc tab seen after a reload asks to be reopened from the profile.
  const [blobDocs, setBlobDocs] = useState({});
  const doc = (activeKey && blobDocs[activeKey]) || null;
  const activeTab = pane.tabs.find((t) => t.key === activeKey) || null;
  const docKeyOf = (d) =>
    `agentdoc:${d.kind}:${d.agentId || ""}:${d.kind === "skill" ? `${d.where}:${d.name}` : d.kind === "def" ? "def" : d.jobId || d.key || d.name || ""}`;
  const closeKey = (k) => {
    const nextKey = closeTab(tabsPc, k);
    setBlobDocs((cur) => { const { [k]: _gone, ...rest } = cur; return rest; });
    setActiveKey(nextKey || null);
    setUrl((p) => p.delete("doc"));
  };
  // A STANDING TAB BRINGS ITS DOCUMENT BACK (his card). Blob content is session state by design —
  // text belongs to its door, not to the tab store — so after a refresh an agentdoc tab stood there
  // with nothing in it. Now the address is re-read through the same doors the profile uses; a tab
  // that still cannot be resolved falls through to the pane's honest line rather than a blank.
  // `tried` makes this once-per-tab: a door that answers null must not be asked again every paint.
  const triedRef = useRef({});
  useEffect(() => {
    const standing = pane.tabs.filter(
      (tb) => tb.kind === "agentdoc" && tb.adoc && !blobDocs[tb.key] && !triedRef.current[tb.key]
    );
    if (!standing.length) return;
    let live = true;
    standing.forEach((tb) => {
      triedRef.current[tb.key] = true;
      rehydrateDoc(
        { ...tb.adoc, key: tb.adoc.docKey || tb.adoc.key },
        { getDef, listSkills, listDocs, listHelp, getJob, skillDoc }
      ).then((d) => {
        if (live && d) setBlobDocs((cur) => (cur[tb.key] ? cur : { ...cur, [tb.key]: d }));
      });
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane.tabs, projectCode]);

  // With tabs standing but nothing focused (a reload), land on the last tab this page can render.
  useEffect(() => {
    if (activeKey || !pane.tabs.length) return;
    const last = [...pane.tabs].reverse().find((t) => t.kind === "file" || t.kind === "agentdoc");
    if (last) setActiveKey(last.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane.tabs.length]);
  const plusDoor = useOpenByPath(tabsPc);
  const [focus, setFocus] = useState(() => (seed.scope ? { scope: seed.scope, n: 1 } : null));
  const [saving, setSaving] = useState(false);

  // THE DOCUMENT AREA IS A PANEL, WITH A PANEL'S MANNERS — on the EXTRACTED RFC-052 engine
  // (organisms/WallPanel), the same hook the Code page's nav and scratchpad run on. His correction,
  // twice in one day: first *"it's not resizable… you've got to be able to close it… the same
  // behavior the scratch pad has"*, then — after a hand-rolled copy shipped glitchy and off the
  // wall — *"we do it on the navigation tab as well… it should be componentized."* Collapsing never
  // closes tabs; the store keeps the open set.
  const rowRef = useRef(null);
  const { open: docOpen, setOpen: setDocOpen, w: docW, setW: setDocW, startDrag: docDrag, startPull: docPull } =
    useWallPanel({
      // the scratchpad's exact numbers — right-side panels, one feel (his: "this should be
      // universal… look how far the mouse stretches before it pulls"): min 22 made the reopen
      // gate sit a quarter of the row away.
      name: "ctxDoc", side: "right", rowRef, defaultW: 44, min: 15, max: 60, collapseAt: 9,
      pullGuard: (e) => !!(e.target.closest && e.target.closest(".agent-chat")),
    });
  // THE DOCUMENT PANEL STARTS CLOSED EVERY TIME YOU COME TO THIS PAGE. `useWallPanel` remembers
  // `open` in localStorage, which is right for a scratchpad and wrong here: he came back to the
  // Agents page with a document still fully open from last time, and the agents were behind it with
  // nothing to say so — *"you won't know that the agent stuff is hidden behind the document."* The
  // width still persists; only the open state is reset on mount. Opening a document (a click, or a
  // `?doc=` restore) still opens the panel — that is a deliberate act, not a leftover.
  useEffect(() => {
    setDocOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // One writer for the query string — replace, not push, so back still leaves the page cleanly.
  const setUrl = (mut) => {
    const p = new URLSearchParams(window.location.search);
    mut(p);
    const s = p.toString();
    history.replace(`${window.location.pathname}${s ? `?${s}` : ""}`);
  };

  // One resolver for every page (see useOpenedFile) — a file clicked anywhere on this page opens
  // as a FILE TAB in the shared store, machine-addressed when it has no project.
  // THE CHAT'S BOARD ICON ASKS THIS PAGE FIRST (his report, 2026-10-17: the links above the chat
  // "don't open up on the agent page… just open up the document display wherever it is"). Same
  // offer/handled contract the file door uses; only silence navigates.
  useEffect(() => {
    const onKind = (e) => {
      const d = (e && e.detail) || {};
      // HOW THIS WORKS RIDES THE SAME DOOR. Handling only `board` here meant the chat's new 🧭
      // navigated this page away to /specs — which is exactly the complaint that produced the
      // offer-first contract in the first place. Both kinds are one-per-project and both render
      // in this page's document display, so both are hosted.
      // `cliff` JOINS THEM for the same reason, and it is the one that most needs hosting: it is
      // opened from the context drawer, which lives in the chat on THIS page — navigating to
      // /specs to show it would take him off the page he opened it from, which is the exact
      // complaint the offer-first contract exists to answer.
      // THE DECISION IS `centerKind.js`'s — out of this effect so it can be tested, the same move
      // `openAs.js` made for the same reason. Read its header for the defect that put it there:
      // one guard comparing `projectCode` for every kind alike sent him to another project's page
      // whenever the chat band was not the page's own, which is what made the cliff page look empty.
      const offer = centerKindTab(d, { projectCode, tabsPc });
      if (!offer) return;
      d.handled = true;
      openTab(tabsPc, offer);
      // AND BRING IT TO FRONT — opening a tab you then have to go find is adding, not opening
      // (his catch: "it just adds the tab"). This page's active is local state, so the door sets it.
      setActiveKey(offer.key);
      setDocOpen(true);
    };
    window.addEventListener("sv:openCenterKind", onKind);
    return () => window.removeEventListener("sv:openCenterKind", onKind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode, tabsPc]);

  useOpenedFile(projectCode, (f) => {
    const file = {
      machine: !!f.machine || !f.projectCode || undefined,
      projectCode: f.machine ? "" : f.projectCode || projectCode || "",
      path: f.path,
      serviceId: f.serviceId || undefined,
      language: f.language || langOfPath(f.path),
      lines: f.lines || null,
    };
    const k = fileKey(file);
    // NAVIGATING TO A FILE PUTS IT RIGHT OF WHERE YOU ARE — new or already open, it moves to sit
    // immediately after the tab you are leaving (his rule, the same one the Code page follows).
    openTab(tabsPc, { key: k, kind: "file", file }, { beside: getTabs(tabsPc).panes[0].active, move: true });
    focusTab(tabsPc, k);
    setActiveKey(k);
    setDocOpen(true); // a clicked file is asking for the panel
  });

  // ONE DOC-OPENER FOR EVERY VIEW ON THIS PAGE. It was the profile's inline prop until the
  // worklist view needed the same machinery — a skill or job row there opens the same document
  // through the same tabs, and a second copy of this routing is exactly how `readOnly` or the
  // beside-rule gets forgotten in one of them.
  const openAgentDoc = (next) => {
    // IF IT IS A FILE, POINT AT THE FILE. *"You can pull up that file and
    // that will work everywhere."* Presence, the system context and the CLAUDE.md stack
    // carry their path in `where`; a SKILL carries `path` and a JOB is `<dir>/job.md` —
    // all of them open as machine-file tabs in the real CodePane and save through the
    // machine door.
    //
    // THE POINT IS NOT TIDINESS, IT IS THAT AN ADDRESS SURVIVES AND A BLOB DOES NOT.
    // An agentdoc tab holds its text in this page's memory while the store persists
    // only the open set, so a refresh or a back/forward restored the TAB and had
    // nothing to put in it — *"the document is gone"*, under a hint telling him to
    // reopen it from the profile. A path is re-read, so there is nothing to restore.
    // What is left behind a save door is only what has no file: the definition prompt
    // and the def record.
    const filePath = fileForDoc(next);
    if (filePath) {
      const file = { machine: true, projectCode: "", path: filePath, language: langOfPath(filePath) };
      const k = fileKey(file);
      if (k === activeKey) return closeKey(k); // SAME CHIP STILL TOGGLES (his call)
      // right of where you are, moving it over if it was already open (his rule)
      openTab(tabsPc, { key: k, kind: "file", file }, { beside: getTabs(tabsPc).panes[0].active, move: true });
      focusTab(tabsPc, k);
      setActiveKey(k);
      setDocOpen(true); // opening a document is asking for the panel
      setUrl((p) => p.delete("doc"));
      return;
    }
    const k = docKeyOf(next);
    if (k === activeKey) return closeKey(k);
    setDocOpen(true);
    setBlobDocs((cur) => ({ ...cur, [k]: next }));
    // THE ADDRESS HAS TO BE ENOUGH TO FIND IT AGAIN — it carried only agentId/kind/label,
    // which cannot locate a skill (needs name+where), a doc or help page (needs key) or
    // a job (needs jobId). Those are what make a standing tab rehydratable after a
    // refresh instead of a pane that can only say "reopen it from the profile".
    openTab(tabsPc, {
      key: k,
      kind: "agentdoc",
      adoc: {
        agentId: next.agentId,
        kind: next.kind,
        label: next.label || next.name || next.key,
        name: next.name,
        where: next.where,
        docKey: next.key,
        jobId: next.jobId,
      },
    });
    focusTab(tabsPc, k);
    setActiveKey(k);
    setUrl((p) =>
      p.set("doc", next.kind === "skill" ? `skill:${next.where}:${next.name}` : next.kind === "def" ? "def:file" : next.kind === "help" ? `help:${next.key}` : `doc:${next.key}`)
    );
  };

  const saveOpenDoc = async () => {
    // A read-only doc (a shipped skill — readable in full, not yours to change) has no save control
    // in the panel; this is the second lock, so no other path can reach a write the host refuses.
    if (!doc || doc.readOnly) return;
    setSaving(true);
    try {
      let res;
      if (doc.kind === "def") {
        // THE RAW DEFINITION FILE — parsed and handed back whole (saveDef normalizes). A JSON
        // typo throws before anything is written; the panel stays dirty so nothing is lost.
        const rec = JSON.parse(doc.text);
        res = await saveDef({ id: rec.id, name: rec.name, ...(rec.def || {}), projectCode: rec.projectCode, cwd: rec.cwd, permissionMode: rec.permissionMode, def: undefined });
        window.dispatchEvent(new CustomEvent("sv:botHub")); // the profile re-reads on this signal
      } else if (doc.kind === "skill") {
        res = await saveSkill(doc.agentId, doc.name, doc.where, doc.text);
      } else if (doc.kind === "job") {
        // A JOB IS SAVED FROM HERE NOW (2026-10-13). It used to return early, on the argument that
        // `job-authoring` into `jobsWrite` is what guarantees the six parts are in it — and that
        // argument confused AUTHORING with TYPING. He went to write one and found no way in: *"maybe
        // I got one from somewhere else and I copy and paste it, or write it myself."* Refusing the
        // paste did not make any job better written; it just meant every job on the machine had to
        // come through an agent.
        //
        // The host still refuses a save with an empty document (`jobs.save`: "a job needs its
        // document — job.json is a projection of it, not a substitute"), and `requires:` is still
        // read out of the front matter rather than typed anywhere else. So the guarantees that were
        // real are still real; what is gone is a lock that only stopped him.
        res = await saveJob({ id: doc.jobId, doc: doc.text });
        window.dispatchEvent(new CustomEvent("sv:botHub"));
      } else if (doc.kind === "help") {
        // page-level help — scoped to no agent, one shared file
        res = await saveHelp(doc.key, doc.text);
      } else {
        res = await saveDoc(doc.agentId, doc.key, doc.text);
      }
      if (res && res.ok === false) throw new Error(res.error || "save failed");
      setBlobDocs((cur) => (activeKey && cur[activeKey] ? { ...cur, [activeKey]: { ...cur[activeKey], orig: cur[activeKey].text } } : cur));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="system-viewer" data-sv="page">
      <PageHeader projectCode={projectCode} current="context" />
      {/* The engine measures THE ROW — the one container whose rect stands still while the panel
          resizes. It sat on .ctx-center for a day, which SHRINKS as the panel grows, so the math
          went negative over the document: instant collapse, dead pulls — his "doesn't resize and
          close properly", root cause. */}
      <div className="row" ref={rowRef}>
        <AgentNav projectCode={projectCode} />
        <div className="center-panel ctx-center">
          <div className="ctx-page">
            <div className="ctx-page__views">
              {[["agents", "Agents"], ["context", "Context"], ["stats", "Statistics"], ["worklist", "Worklist"], ["concepts", "Concepts"]].map(([k, label]) => (
                <button
                  key={k}
                  className={`ctx-page__view${view === k ? " ctx-page__view--on" : ""}`}
                  onClick={() => {
                    setView(k);
                    try { localStorage.setItem("sv.ctx.view", k); } catch { /* storage off */ }
                    setUrl((p) => (k === "agents" ? p.delete("view") : p.set("view", k)));
                  }}
                >
                  {label}
                </button>
              ))}
              {/* THE CIRCLE RIDES THIS ROW, PUSHED HARD RIGHT — his correction 2026-12-25: *"put
                  that shit in the same row as all the tabs… and push it all the way to the right.
                  So this page can have its fucking space without the extra row."* It is the page
                  that decides it only draws on Concepts (*"obviously the icon would only show when
                  you're in the concepts page, right?"*), under the same condition as the view
                  itself, so the two can never disagree about whether they are on screen. */}
              {view === "concepts" && (
                <ConceptViewToggle
                  pick={conceptView}
                  onToggle={(next) => {
                    setConceptView(next);
                    writePick(next);
                  }}
                />
              )}
            </div>

            {view === "stats" && <CallStats projectCode={projectCode} agentId={agentId} />}

            {/* CONCEPTS — the whole concept set as the graph it is (RFC-097 d2: its own view, not a
                section of the per-agent profile, because the browser is not per-agent). Conditional
                like stats: it keeps no url-seeded state a remount would replay, and it reads the
                registry fresh when he opens it. */}
            {/* THE WORKLIST VIEW — RFC-084's spine, the COMPLETE interface. The chat band's cog
                stays the convenient one; both write through the same doors, so the overlap is a
                feature. Rows here open documents through the SAME openAgentDoc the profile uses —
                a skill's or job's worklist settings live in its own front matter, so the edit
                surface IS the document. Conditional like stats, not display:none like the profile:
                this view keeps no url-seeded doc state a remount would wrongly replay.

                ONE SHAPE NOW: the agent-column variation (B) was dropped after he chose this
                page-level panel — same discipline as Workforce A/B/C, keep the one he uses. The
                panel carries its own section tabs internally; it is no longer a single scroll. */}
            {view === "worklist" && (
              <WorklistPanel projectCode={projectCode} agentId={agentId} onOpenDoc={openAgentDoc} />
            )}

            {/* CONCEPTS — RFC-097's browser, over the WHOLE set rather than the selected agent's
                (its d2: the browser is not per-agent). Conditional like stats and the worklist: it
                keeps no url-seeded state a remount would replay, and it reads one door.

                TWO READINGS ARE MOUNTED HERE behind a toggle, and the toggle is PERMANENT — his
                ruling after looking: the orrery stays, the constellation went, and a plain table
                joined it, because "it's not enough to see the graph. You've got to also see a
                regular table." They answer different questions over one set. */}
            {/* NO `agent` — the concept set is not per-agent, and the one reading that was has its
                own page now (the `cliff` tab above). Passing a selection in here is what grew the
                cliff column on a table of concepts in the first place. */}
            {view === "concepts" && <ConceptViewSwitch pick={conceptView} />}

            {/* AGENTS — the DEFINITION surface, standing on its own (RFC: definition vs context
                split). Hidden-not-unmounted like the profile below, so a tab switch keeps the open
                dossier and its dirty edits. It opens docs and skills through the SAME side panel the
                profile uses — one doc-opener for the whole page. */}
            {/* AGENTS — the agent, WHOLE: what it IS and what it is CARRYING. RFC-102 §C split the
                page on GENERAL vs PER-AGENT rather than on definition vs context, because the thing
                that made a control unfindable was a system-wide number sitting on a per-agent
                surface. Everything about ONE agent is here, where the agent already is; everything
                about the store is on Context.
                Hidden-not-unmounted like the profile always was, so a tab switch keeps the open
                dossier and its dirty edits. */}
            <div style={view === "agents" ? undefined : { display: "none" }}>
              <StudioSwitch pick={studio} onPick={pickStudio} />
              {/* KEYED ON THE PICK, so a flip remounts instead of handing C the dossier B had open.
                  The two studios do not share a shape: B takes the page's doc-opener and agent
                  selection, C carries its own rail and answers only "something changed". Letting
                  React reconcile across them would hand one variant the other's state and make
                  the comparison a lie. */}
              <div key={studio}>
                {studio === "c" ? (
                  <TemplateStudioC />
                ) : (
                  <TemplateStudioB projectCode={projectCode} onOpenDoc={openAgentDoc} selected={agentId} onSelect={pickAgent} />
                )}
              </div>
              {/* WHAT THIS AGENT IS FED AND HOW IT IS OBSERVED — the pills, recorded and live
                  sessions, knowledge counts, resolved subscriptions. It was on the Context tab and
                  moved here unchanged: moving a surface and redesigning it in the same motion is
                  how the asked-for change becomes unmeasurable. */}
              <AgentProfile
                projectCode={projectCode}
                urlAgent={seed.agent}
                urlDoc={seed.doc}
                selected={agentId}
                onSelect={(id) => {
                  pickAgent(id);
                  // tabs STAND across agent switches now — each doc carries its own agentId, so
                  // saving still lands on the right agent; closing is the tab's ✕, not a side effect
                  setUrl((p) => {
                    if (id) p.set("agent", id);
                    else {
                      p.delete("agent");
                      p.delete("doc");
                    }
                  });
                }}
                onOpenDoc={openAgentDoc}
                onFilterScope={(scope, note) => {
                  setFocus((f) => ({ scope, note: note || null, n: (f ? f.n : 0) + 1 }));
                  setUrl((p) => p.set("scope", scope));
                }}
              />
              {/* THIS AGENT'S LOADED CONTEXT, DRAWN FROM THE PAGE'S OWN ADDRESS — RFC-102 §C's
                  sharp half. The rail has only ever been a `cliff:<agent>` centre tab, and the two
                  document hosts do not even draw the same thing for it: Documentation mounts
                  `LoadedTenancy` bare, so the ledger|rows|clocks switch does not exist on /specs and
                  the `expires` dial (clocks only) was reachable by NO url anywhere. Measured in
                  headless Chrome against the served bundle 2026-12-27, which also refuted the RFC's
                  own sentence that nothing reached a cliff tab by url — `/specs/<agent>?tab=cliff`
                  has always landed with the tab open and ten dials drawn.
                  Here the agent IS the address: `?view=agents&agent=<slot>` restores the reading
                  with no press, and the tab stays exactly where it was for anyone who prefers it.
                  KEYED BY THE AGENT, so switching selection is a new reading rather than one
                  instance re-pointing underneath its own loaded rows. */}
              {agentId ? (
                <div className="ctx-loaded">
                  <div className="ctx-store__head">
                    Loaded context
                    <span className="ctx-store__note">what {agentId} is holding, what it has touched, and where its last compaction fell</span>
                  </div>
                  <LoadedContextRail key={agentId} agent={agentId} />
                </div>
              ) : null}
            </div>

            {/* CONTEXT — THE STORE, and nothing about one agent. RFC-102 §C: the expiry window is
                one file for every shell, the corpora and who carries each, the concept set (its own
                view beside this one since RFC-097 d2). The per-agent readings that used to sit here
                are on Agents now.
                HIDDEN, NOT UNMOUNTED for the same reason the profile is: gating on `view` with a
                conditional threw the panel away on every tab switch and remounting re-read the
                MOUNT-TIME url seed. A tab is state you keep, not a component you destroy. */}
            <div style={view === "context" ? undefined : { display: "none" }}>
            {/* THE ONE GENERAL CONTROL THIS SPLIT MOVES. Same number the clocks rail turns, same
                door, so there is one value and no copy to keep in step. */}
            <StoreClock />
            {/* SEPARATE SECTION, close but distinguished (his call): a rule and its own label —
                this store searches universally, across every scope, not just the selected agent. */}
            <div className="ctx-store">
              <div className="ctx-store__head">
                Context store
                <span className="ctx-store__note">searches all scopes — not tied to the selected agent</span>
              </div>
              <ContextManager projectCode={projectCode} agentId={agentId} focus={focus} />
            </div>
            </div>
          </div>
        </div>
        {/* Drag handle: content ⇄ documents. Drag past the edge to collapse; double-click resets. */}
        {pane.tabs.length > 0 && docOpen && (
          <div
            className="panel-divider"
            title="Drag to resize · double-click to reset"
            onMouseDown={docDrag}
            onDoubleClick={() => setDocW(44)}
          />
        )}
        {pane.tabs.length > 0 && !docOpen && (
          <div className="wall-dock wall-dock--slot-1">
            <WallTab side="right" label="Documents" onPull={docPull} onOpen={() => setDocOpen(true)} />
          </div>
        )}
        {pane.tabs.length > 0 && docOpen && (
          <div
            // shrink 1, not 0 — nav can hold 45% and this 60%: past 100% the row used to shove this
            // panel's right edge (and its × buttons) off-screen; under pressure it gives, to its 320px floor
            className="ctx-docarea"
            style={{ flex: `0 1 ${docW}%`, maxWidth: `${docW}%` }}
          >
            {/* THE ONE STRIP — the same CenterTabs the Code page mounts, over the same store. This
                host's meaning: active is local state, a click on a kind this page can render
                focuses it, anything else routes to the Code page where that kind lives. */}
            <CenterTabs
              tabsPc={tabsPc}
              tabs={pane.tabs}
              isActive={(t) => t.key === activeKey}
              onOpen={(t) => {
                // board joined the renderable kinds with the 14-lane land, but this list wasn't
                // told — so clicking a board tab navigated to the Code page while the render
                // branch below sat unreachable (his catch). One list, kept beside the branches.
                if (t.kind === "file" || t.kind === "agentdoc" || t.kind === "board" || t.kind === "how" || t.kind === "dash" || t.kind === "start" || t.kind === "cliff") {
                  focusTab(tabsPc, t.key);
                  setActiveKey(t.key);
                  return;
                }
                history.push(buildRoute(t, tabsPc, ""));
              }}
              afterClose={(nextKey, closed) => {
                if (closed) setBlobDocs((cur) => { const { [closed.key]: _gone, ...rest } = cur; return rest; });
                setActiveKey(nextKey || null);
              }}
              plus={plusDoor}
              onCollapse={() => setDocOpen(false)}
            />
            {activeTab && activeTab.kind === "file" && (
              <div className="ctx-docarea__body">
                <CodePane file={activeTab.file} onClose={() => closeKey(activeTab.key)} />
              </div>
            )}
            {activeTab && activeTab.kind === "agentdoc" && (doc ? (
              <DocPanel
                doc={doc}
                saving={saving}
                onChange={(text) => setBlobDocs((cur) => (cur[activeTab.key] ? { ...cur, [activeTab.key]: { ...cur[activeTab.key], text } } : cur))}
                onSave={saveOpenDoc}
                onClose={() => closeKey(activeTab.key)}
              />
            ) : (
              <div className="ctx-docarea__hint">
                this document's content lives behind its save door — reopen it from the profile on the left
              </div>
            ))}
            {/* CLAIMING A KIND MEANS DRAWING IT. This page tells `sv:openCenterKind` it has
                handled `dash`, so if it did not render one the press would open a tab here that
                shows nothing — worse than not claiming it, because the door would look broken
                rather than absent. */}
            {activeTab && activeTab.kind === "dash" && (
              <div className="context-page__howpane">
                <DashboardSwitch />
              </div>
            )}
            {/* CLAIMING A KIND MEANS DRAWING IT — the `+` opens `start`, so this page must show
                one or the button would open a tab that renders nothing. */}
            {activeTab && activeTab.kind === "start" && (
              <div className="context-page__howpane">
                {/* KEYED BY THE TAB, so two new tabs are two pages rather than one instance
                    re-rendered — the same fix the Code side needed for the same reason. */}
                <StartSwitch key={activeTab.key} projectCode={tabsPc} onClose={() => closeKey(activeTab.key)} />
              </div>
            )}
            {activeTab && activeTab.kind === "how" && (
              <div className="context-page__howpane">
                <HowWeWork />
              </div>
            )}
            {activeTab && activeTab.kind === "board" && (
              <div className="doc-board">
                <Board projectCode={tabsPc} chrome="pane" />
              </div>
            )}
            {/* THE CLIFF PAGE, AS A DOCUMENT — his design 2026-12-25: the icon in the context drawer
                opens this, and the table that used to sit in the drawer is gone because this is
                where that reading lives now. It is the WHOLE page, mounted unchanged; moving a
                surface and redesigning it in the same motion is how the asked-for change becomes
                unmeasurable.

                AGENT-SCOPED, and `tabPc` is what says which — the key is `cliff:<agent>`, so two
                agents are two tabs rather than one tab that silently re-points when the selection
                changes underneath it. */}
            {activeTab && activeTab.kind === "cliff" && (
              <div className="context-page__howpane">
                <LoadedContextRail key={activeTab.key} agent={tabPc(activeTab, tabsPc) || agentId} />
              </div>
            )}
            {activeTab && activeTab.kind !== "file" && activeTab.kind !== "agentdoc" && activeTab.kind !== "board" && activeTab.kind !== "cliff" && (
              <div className="ctx-docarea__hint">
                this tab lives on the Code page —{" "}
                <button type="button" onClick={() => history.push(buildRoute(activeTab, tabsPc, ""))}>open it there</button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default Context;
