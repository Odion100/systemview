import React, { useEffect, useContext, useMemo, useRef, useState } from "react";
import { useHistory } from "react-router-dom";
import ServiceContext from "../../ServiceContext";
import "./styles.scss";
import "../WallPanel/styles.scss";
import { Client, markCredentialed } from "../../systemClient";
import {
  hostProjects,
  HOST_MARK,
  removeHostProject,
  canPickThenName,
  pickFolderOnly,
  putHostProject,
  renameHostProject,
  migrateConnectedProjects,
  hostFileProviders,
  hostProjectEntry } from "../../utils/hostProject";
import { listHusks, addHusk, removeHusk, reconcileHusks, huskEntry } from "../../utils/husks";
import { tabOrder, used as rankUsed, ran as rankRan, prune, dropAt, readRanks, writeRanks } from "../AgentChat/tabOrder";
import CodebaseNav from "../CodebaseNav/CodebaseNav";
import { useDockOrder, orderProjects, isNavDocked, pinId, setNavDocked, placeInDock } from "../AgentChat/navDock";
import { liveSessions } from "../../utils/hostAgents";
import { useAppDark } from "../../atoms/appTheme";

const SystemNav = ({
  projectCode,
  serviceId,
  moduleName,
  methodName,
  onCollapse,
  openFile,
  onOpenFile = () => {},
  // a pointer from a document: expand to it and highlight it, but never select it.
  reveal = null,
}) => {
  const [serviceStatus, setServiceStatus] = useState({});
  const [pickErr, setPickErr] = useState("");
  // ＋ NAMES A PROJECT. That is all it does.
  //
  // Three flows died here before this one — a text box before the picker, a text box after it, and
  // an in-place rename on a card that had already been registered. All three were the same mistake:
  // treating "add a project" as "add a folder". His model is the one that works, because a project
  // is a NAME and everything else attaches to it:
  //
  //   > *"that plus button, it just lets you name a project, right? … name the project right there
  //   > at the top, input pops up, boom, project pops up right under."*
  //
  // Nothing is registered anywhere when you name one — it is a husk until a folder or a service
  // attaches. Abandon the input and it never existed.
  // Double-clicking a project's name edits it in place (see CodebaseNav) — this holds which one.
  const [renaming, setRenaming] = useState(null);
  // AGENTS IS A TAB IN THIS STRIP, beside Projects (his call: "we already have a
  // navigation tab" — not a second nav, not a second pill row over this one). One navigator,
  // two tabs; the whole thing travels to every page.
  // TWO VIEWS, one panel. "list" is every project stacked (what always existed);
  // "tabs" is one tab per agent — icon + name — and the whole panel becomes that agent's world.
  // The Projects/Agents pills are gone: the tab strip IS the agents, and the agent's chat lives
  // as a section inside its tab, so a second place to look at agents was a second nav.
  // LIST VIEW IS GONE (his call, 2026-10-25: *"just get rid of list view on the side panel"*). The
  // panel is the tabs view, full stop; the toggle and the stacked-projects body with it. The stored
  // preference is pinned to "tabs" so everything that still reads `sv.navView` (the chat's dock
  // logic) agrees without needing to know the list ever existed.
  const view = "tabs";
  useEffect(() => {
    try {
      if (localStorage.getItem("sv.navView") !== "tabs") {
        localStorage.setItem("sv.navView", "tabs");
        window.dispatchEvent(new CustomEvent("sv:navView"));
      }
    } catch {}
  }, []);
  const [tabPc, setTabPc] = useState(() => localStorage.getItem("sv.navTabPc") || "");
  // WHERE A DROP AT THIS POINTER WOULD LAND — measured off the real tab rects, never computed from
  // a width: the tabs are text, so they are all different widths, and the midpoint of each one is
  // the only honest boundary between "before it" and "after it".
  const stripRef = useRef(null);
  const dropIndexAt = (x, y) => {
    const strip = stripRef.current;
    if (!strip) return null;
    const box = strip.getBoundingClientRect();
    if (x == null || y == null) return null;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
    const tabs = [...strip.querySelectorAll(".system-nav__agenttab")];
    let at = tabs.length;
    for (let i = 0; i < tabs.length; i += 1) {
      const r = tabs[i].getBoundingClientRect();
      if (x < r.left + r.width / 2) {
        at = i;
        break;
      }
    }
    return at;
  };
  const pickTab = (pc) => {
    // USING IT IS THE STRONGEST CLAIM THERE IS — *"it's ordered by what I've been using."* So his
    // own pick ranks above any agent's announcement about itself, and a bot starting up lands
    // behind the tab he is in rather than over it.
    bump((cur) => rankUsed(cur, pc));
    setTabPc(pc);
    localStorage.setItem("sv.navTabPc", pc);
    window.dispatchEvent(new CustomEvent("sv:navView"));
  };
  // Live dots on the tabs — polled at the same cadence the agent cards used, only while the
  // strip is actually showing.
  const [livePcs, setLivePcs] = useState(() => new Set());
  useEffect(() => {
    if (view !== "tabs") return undefined;
    let dead = false;
    const poll = async () => {
      const l = await liveSessions();
      if (dead) return;
      const next = new Set((l || []).map((x) => x.projectCode || x.project).filter(Boolean));
      // A NEW SET EVERY EIGHT SECONDS IS A RE-RENDER EVERY EIGHT SECONDS, and which agents are live
      // almost never changes between two polls. Publish only on a real difference.
      setLivePcs((cur) => (cur.size === next.size && [...next].every((pc) => cur.has(pc)) ? cur : next));
    };
    poll();
    const t = setInterval(poll, 8000);
    return () => { dead = true; clearInterval(t); };
  }, [view]);
  // WHO IS COOKING — announced by each chat (`sv:agentState`) as its state changes; the tab wears
  // the mark. Not polled: the chats already know, and the strip only has to listen.
  const [cookingPcs, setCookingPcs] = useState(() => new Set());
  // AND THE RANKS ARE WHAT ORDER THE STRIP. Persisted, because a tab that came forward and then
  // went back where it was on a reload is the same complaint as one that springs back when an
  // agent finishes: *"why did it move away? it went back to where it was."*
  const [ranks, setRanks] = useState(readRanks);
  const bump = (fn) =>
    setRanks((cur) => {
      const next = fn(cur);
      if (next !== cur) writeRanks(next);
      return next;
    });
  useEffect(() => {
    const on = (e) => {
      const d = (e && e.detail) || {};
      if (!d.projectCode) return;
      const cooking = d.state === "working" || d.state === "waiting";
      setCookingPcs((cur) => {
        if (cur.has(d.projectCode) === cooking) return cur;
        const n = new Set(cur);
        if (cooking) n.add(d.projectCode);
        else n.delete(d.projectCode);
        return n;
      });
      // STARTING COMES FORWARD; STOPPING DOES NOTHING AT ALL. There is no demotion anywhere in
      // this file, which is the only way to be sure nothing ever springs back.
      if (cooking) bump((cur) => rankRan(cur, d.projectCode));
    };
    window.addEventListener("sv:agentState", on);
    return () => window.removeEventListener("sv:agentState", on);
  }, []);
  // FROZEN WHILE HE IS ON THE STRIP — hovering the tabs means he is about to press one, and a tab
  // that moves out from under a click is worse than a tab he had to look for.
  const [onStrip, setOnStrip] = useState(false);
  // ─── AN AGENT BEING CARRIED BACK IN ──────────────────────────────────────────────────────────
  //
  // *"If I pull it out, I should be able to move it and drop it back into the tabs"* — one gesture,
  // no letting go in between. The bot announces where the pointer is while it is still down
  // (`sv:carry`); the strip answers with a LINE at the place that drop would take, and that line is
  // the promise: *"I need to be able to pick exactly where I drop it."*
  const [carry, setCarry] = useState(null); // { pc, at } — `at` is the index the drop would take
  const dockOrderList = useDockOrder();
  // THE TAB WEARS THE AGENT ONLY WHILE IT'S HOME (his indicator): pulled out, the face leaves the
  // tab and only the project name remains — you can see at a glance which agents are out floating.
  const [, forceDock] = useState(0);
  useEffect(() => {
    const on = () => forceDock((n) => n + 1);
    window.addEventListener("sv:navDock", on);
    return () => window.removeEventListener("sv:navDock", on);
  }, []);
  // THE SELECTED TAB IS VISIBLE, ALWAYS. The strip scrolls sideways, so a switch (a click, a
  // bot's </>, a commit hand-off) can land on a tab that's off the edge — selected but invisible
  // reads as "nothing happened".
  //
  // THE ACTIVE TAB IS PINNED, NOT SCROLLED (his rule, said twice: *"it should never pull you back
  // at all… that tab is sticky and you can still scroll the rest"*). It slides to the far left by
  // rank and then STAYS there with `position: sticky` (the CSS), so it is always on screen while the
  // rest of the strip scrolls freely behind it — which also answers the off-edge-selection worry
  // above, because a sticky tab cannot be off the edge. The old effect called `scrollIntoView` on
  // EVERY render (it had no dependency array), re-asserting the scroll position and yanking him back
  // the instant he scrolled right. That was the pull-back; sticky replaces it, so it is gone.
  const activeTabRef = useRef(null);
  useEffect(() => {
    // ONE DOOR for every "show project X in the nav" event — the bot's </>, a ::commit block's
    // hand-off, a :file/:ns chip's reveal. In tabs view the card only exists on its tab, so the
    // switch IS the first step of all of them; the card's own listeners take it from there.
    // A new event of this family only has to carry detail.projectCode to get this for free.
    const toTab = (e) => {
      const pc = ((e && e.detail) || {}).projectCode;
      if (!pc) return;
      if ((localStorage.getItem("sv.navView") || "tabs") === "tabs") pickTab(pc);
    };
    const EVENTS = ["sv:codebase", "sv:commitInNav", "sv:revealInNav"];
    EVENTS.forEach((n) => window.addEventListener(n, toTab));
    return () => EVENTS.forEach((n) => window.removeEventListener(n, toTab));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [naming, setNaming] = useState(false);
  const [newName, setNewName] = useState("");
  const nameRef = useRef(null);
  const [husks, setHusks] = useState(() => listHusks());
  useEffect(() => {
    if (!naming || !nameRef.current) return;
    nameRef.current.focus();
  }, [naming]);

  const createProject = () => {
    const code = String(newName || "").trim();
    if (!code) return;
    if (connectedServices.some((s) => s.projectCode === code) || husks.some((h) => h.projectCode === code)) {
      setPickErr(`"${code}" is already a project`);
      return;
    }
    setPickErr("");
    addHusk(code);
    setHusks(listHusks());
    setNewName("");
    setNaming(false);
  };

  // ATTACHING A FOLDER to a project that already has a name. This is the "pick a folder" button in
  // an empty `code` slot — the folder is the attachment, the project already exists.
  const attachFolder = async (pc) => {
    if (!canPickThenName()) return;
    setPickErr("");
    try {
      const picked = await pickFolderOnly();
      if (!picked) return; // cancelled — not an error
      const res = await putHostProject(pc, picked.dir);
      if (res && res.error) {
        setPickErr(res.error);
        return;
      }
      removeHusk(pc);
      setHusks(listHusks());
      await fetchAllProjects();
    } catch (e) {
      setPickErr((e && e.message) || "could not attach that folder");
    }
  };

  // Codebase nav dark ⇄ light — follows the ONE app toggle in the page header (its own pill retired).
  const [appDark] = useAppDark();
  const cbTheme = appDark ? "dark" : "light";
  const { SystemViewService, setConnectedServices, connectedServices } =
    useContext(ServiceContext);
  const serviceData = connectedServices.find(
    (serviceData) =>
      serviceData.serviceId === serviceId && serviceData.projectCode === projectCode,
  );
  const { Plugin } = serviceData
    ? Client.createService(serviceData.system.connectionData)
    : {};
  const { SystemView } = SystemViewService;

  const mergeServices = (existing, incoming, pc) => {
    const others = existing.filter((s) => s.projectCode !== pc);
    // A FOLDER IS NOT SOMETHING THE HUB CAN RE-FETCH. `getServices(pc)` asks the hub what SystemLynx
    // services a project has; for a folder the honest answer is none — and merging that answer in
    // dropped the folder itself out of the list. Clicking into a folder made the whole project
    // vanish from the navigator. Its stand-in entry is held by the browser, not the hub, so it is
    // kept across a refetch rather than replaced by an answer to a different question.
    const keptFolders = existing.filter(
      (s) =>
        s.projectCode === pc &&
        s.system &&
        s.system.connectionData &&
        s.system.connectionData[HOST_MARK],
    );
    return [...incoming, ...keptFolders, ...others]; // newly connected/updated project floats to the top
  };

  const fetchProject = async (pc = projectCode) => {
    try {
      const results = await SystemView.getServices(pc);
      setConnectedServices((prev) => mergeServices(prev, results, pc));
      return results;
    } catch (error) {
      console.error(error);
      return [];
    }
  };

  const probeServices = async (services) => {
    const results = await Promise.all(
      services.map(async ({ system }) => {
        const url = system.connectionData.serviceUrl;
        try {
          const res = await Promise.race([
            fetch(url),
            new Promise((_, rej) => setTimeout(() => rej(), 3000)),
          ]);
          return [url, res.ok ? "live" : "down"];
        } catch {
          return [url, "down"];
        }
      }),
    );
    setServiceStatus((prev) => ({ ...prev, ...Object.fromEntries(results) }));
  };

  const fetchAllProjects = async () => {
    try {
      const projects = await SystemView.getProjects();
      const all = Object.entries(projects).flatMap(([pc, svcs]) =>
        svcs.map((svc) => ({ projectCode: pc, ...svc })),
      );
      // Mark credentialed origins UP FRONT (not lazily on first setHeaders) so the very first request
      // to a gated service — including a signIn whose Set-Cookie must be STORED — already carries
      // withCredentials. Otherwise an early non-credentialed request drops the Set-Cookie and the
      // session never persists. A service is credentialed when it declares a header profile OR
      // registered the cookie-only `credentials: true` flag.
      all.forEach((s) => {
        const url =
          (s.system && s.system.connectionData && s.system.connectionData.serviceUrl) ||
          s.serviceUrl;
        if (url && ((s.headers && Object.keys(s.headers).length) || s.credentials))
          markCredentialed(url);
      });
      // FIRST PAINT off the cheap call. getProjects() is an in-memory hub map; the host migration,
      // the folder merge and the probe pass below are all slower and NONE of them gate showing the
      // connected projects. Paint them now and enrich in place — the final setConnectedServices(both)
      // below is a superset, so this only moves the first frame earlier, it changes no end state.
      if (all.length) setConnectedServices(all);
      // THE FOLDERS TOO. A project added with + has no service and never will unless he starts one,
      // but it is still a project and belongs in this list — that is the whole point of adding it.
      // `hostProjects` skips anything already connected, because a code means one folder.
      // THE TRANSITION ITSELF, and it runs before the folders are merged in. Every project that
      // arrived the old way — a SystemLynx connection the shell had never heard of — is registered
      // with the host under the code it already has, using the `root` its own connection record has
      // always carried. Same code, same card, same services; the difference is that the project now
      // EXISTS as a directory the shell knows, so files, the terminal and agent sessions resolve
      // from the project rather than from whichever plugin answered first.
      //
      // Silent and idempotent on purpose: `put` is a no-op for a folder already registered under
      // that code, so this reconciles on every load instead of being a one-time script he has to
      // remember to run. Failures are collected rather than thrown — one project refusing to
      // register must not take the navigator down with it.
      // ONE projects.list() for the whole boot pass. migrate/hostProjects/hostFileProviders each
      // used to read it independently — three identical IPC round-trips at startup. Read once here,
      // hand it to all three; null falls each back to reading it itself (so they stay standalone-safe).
      let hostRows = null;
      try {
        const ph = typeof window !== "undefined" && window.systemview && window.systemview.projects;
        if (ph && typeof ph.list === "function") hostRows = (await ph.list()) || [];
      } catch {
        hostRows = null;
      }
      const moved = await migrateConnectedProjects(all, hostRows);
      if (moved.failed.length) {
        setPickErr(
          `${moved.failed.length} project${moved.failed.length === 1 ? "" : "s"} could not be registered with the shell: ` +
            moved.failed.map((f) => `${f.code} (${f.error})`).join(", "),
        );
      }
      const folders = await hostProjects(all, hostRows);
      // AND THE FOLDER BEHIND A CONNECTED PROJECT. `hostProjects` hides it so one directory draws
      // one card — right for cards, wrong for files: a project with services was reading its own
      // source back over HTTP through the plugin. These entries are file providers, not cards
      // (`pickHost` takes them first, the services grouping ignores them), so the codebase reads
      // from disk while the plugin keeps doing documentation and tests.
      const providers = await hostFileProviders(all, hostRows);
      // …and the folders the HUB knows, which is all of them. A card takes its root from whichever
      // entry carries one, so a project whose services are down — or that never had services — was
      // drawn without a folder and therefore without a file tree, git bar or commit box. The
      // registry knew where it lived the whole time; nothing was asking.
      let hubRoots = {};
      try {
        hubRoots = (await SystemViewService.SystemView.projectRoots()) || {};
      } catch {
        hubRoots = {};
      }
      // SHAPED LIKE EVERY OTHER ENTRY, not a bare pair. The card grouping reads `system.connectionData`
      // off each row; handing it `{ projectCode, root }` threw during render and took the panel to a
      // blank white page — the same lesson as the tvEdit crash: one malformed row is not one missing
      // card, it is the whole surface gone.
      // NO CONDITION ON THIS. It skipped any project that already had a root SOMEWHERE in the list —
      // and "somewhere" included dead service entries the card grouping never reads, so the projects
      // whose services are down (exactly the ones that need this) were the ones it skipped. The card
      // merges by project code, so an extra folder row is not an extra card; it is just the folder
      // finally being on the card. Cheap, unconditional, and it cannot single anyone out.
      const fromHub = Object.entries(hubRoots)
        .filter(([code, root]) => code && root)
        .map(([projectCode, root]) => ({ ...hostProjectEntry(projectCode, root), fileProvider: true }));
      const both = [...all, ...folders, ...providers, ...fromHub];
      // A husk that has grown a folder or a service is a real project now — drop it rather than
      // drawing a second, empty card beside the thing it became.
      setHusks(reconcileHusks(both.map((s) => s.projectCode)));
      if (both.length) {
        setConnectedServices(both);
        // Only real services get probed — a folder has no URL to be up or down. DEFERRED off the
        // first-paint path: this is a fetch() per service (3s timeout each), and it only populates
        // up/down badges — nothing downstream waits on it. requestIdleCallback where it exists, a
        // short timeout where it does not.
        if (all.length) {
          const idle =
            (typeof window !== "undefined" && window.requestIdleCallback) || ((fn) => setTimeout(fn, 200));
          idle(() => probeServices(all));
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  // RENAME. The identity every other surface uses is the project code, so this is not cosmetic —
  // the shell migrates its saved conversations with it so his chats follow the project rather than
  // orphaning under a name that no longer exists. It reports one honest caveat of its own: a
  // session live in memory at rename time keeps the old code until it is reopened.
  const handleRenameProject = async (pc, next) => {
    setPickErr("");
    const res = await renameHostProject(pc, next);
    if (res && res.error) {
      setPickErr(res.error);
      return;
    }
    // The nav is keyed by project code, so everything holding the old one has to re-read.
    await fetchAllProjects();
    if (projectCode === pc) history.push(`/specs/${next}`);
    setRenaming(null);
  };

  const handleDeleteService = async (pc, svcId) => {
    try {
      await SystemView.deleteService(pc, svcId);
      setConnectedServices((prev) =>
        prev.filter((s) => !(s.projectCode === pc && s.serviceId === svcId)),
      );
    } catch (error) {
      console.error(error);
    }
  };

  // a hosted service's configuration hand: rename the service, add/delete/rename modules.
  // The hub does the file op on the committed folder, re-hosts, and answers with the updated
  // registration; a full refetch keeps every row honest (a rename changes the serviceId itself).
  const handleHostedOp = async (pc, op, payload = {}) => {
    try {
      await SystemView.hostedOp({ projectCode: pc, op, ...payload });
      await fetchAllProjects();
      return null;
    } catch (error) {
      console.error(error);
      return (error && error.message) || String(error);
    }
  };

  const handleDeleteProject = async (pc, hostBacked = false) => {
    // A HUSK IS ONLY A NAME. It is registered nowhere — not with the hub, not with the host — so
    // both removal paths below report success at a thing that was never there and the row stays
    // (his catch: *"the test project that I brought in that I never chose the folder for — I can't
    // remove it"*). Removing a name means forgetting the name.
    if (husks.some((h) => h.projectCode === pc)) {
      removeHusk(pc);
      setHusks(listHusks());
      return;
    }
    try {
      // A FOLDER IS FORGOTTEN, NOT DELETED. Two different removals wearing one trash icon: a
      // SystemLynx project is deregistered from the hub, a folder is dropped from the host's own
      // list. Sending a folder to `deleteProject` did nothing at all, which is exactly what he saw.
      // Nothing on disk is touched either way — this forgets a folder, it does not delete it.
      if (hostBacked) {
        const ok = await removeHostProject(pc);
        if (!ok) return;
      } else await SystemView.deleteProject(pc);
      setConnectedServices((prev) => prev.filter((s) => s.projectCode !== pc));
    } catch (error) {
      console.error(error);
    }
  };

  const history = useHistory();
  // ONE live listener, cleaned up on re-register. The old version had no cleanup and depended on the
  // connectedServices ARRAY IDENTITY — and its handler setConnectedServices'd a new array, so every event
  // re-ran the effect and stacked ANOTHER listener. Each socket event then fired N handlers, each forcing
  // a full synchronous re-render (React 17 doesn't batch outside its own events) and adding a listener —
  // compounding until any spec save (saveTest/saveDoc/saveAction all push a spec-list update) froze the
  // page. Functional setState reads current state, so the effect only re-keys on the project.
  useEffect(() => {
    if (!connectedServices.length) return;
    const updateSpecList = ({ specList, serviceId }) => {
      setConnectedServices((prev) => {
        const serviceData = prev.find(
          (s) => s.serviceId === serviceId && s.projectCode === projectCode,
        );
        if (!serviceData) return prev;
        // NO-OP GUARD. Every saveDoc/saveTest/saveAction pushes a spec-list update, but most saves
        // don't change the FILE LIST at all — re-saving an existing doc (or ticking a checkbox in
        // one) sends the identical list. Replacing the array anyway hands every ServiceContext
        // consumer a new identity, so the whole app re-renders and the Saved-tests panel visibly
        // reloads just because a checkbox moved. Only publish when the list actually changed.
        const same = JSON.stringify(serviceData.specList) === JSON.stringify(specList);
        if (same) return prev;
        serviceData.specList = specList;
        return [...prev];
      });
    };
    const unsub = SystemView.on(`spec-list-updated:${projectCode}`, updateSpecList);
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode, connectedServices.length]);
  useEffect(() => {
    fetchAllProjects();
  }, []);
  useEffect(() => {
    if (projectCode) fetchProject(projectCode);
  }, []);
  // Same listener-stacking hazard as the spec-list effect above: Plugin is CACHED per serviceUrl, so
  // re-running this without cleanup piled listeners onto the same dispatcher (one more per
  // connectedServices change), and every service restart fired them all. One listener, cleaned up.
  useEffect(() => {
    if (!Plugin) return;
    const onReconnect = () => fetchProject();
    const unsub = Plugin.on(`reconnect`, onReconnect);
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Plugin, projectCode]);
  // The tabs are the projects in the dock's order — same order the cards and the rail keep.
  const dockPcs = orderProjects(
    dockOrderList,
    [...new Set([...husks.map((h) => h.projectCode), ...connectedServices.map((c) => c.projectCode)])],
  );
  // AND THEN THE WORKING ONES COME TO THE FRONT, which is a layer over that order rather than a
  // change to it: `orderProjects` is ONE order shared by the dock, the rail, the codebase panel
  // and the agent panel (his rule), so sorting it by activity would rearrange cards on four other
  // surfaces. The strip asked for this; the strip alone gets it. `tabOrder` owns the part that is
  // hard — not moving anything that does not have to move.
  const lastTabs = useRef([]);
  const tabPcs = useMemo(
    () => tabOrder({ order: dockPcs, ranks, frozen: onStrip, last: lastTabs.current }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dockPcs.join("|"), ranks, onStrip],
  );
  useEffect(() => {
    lastTabs.current = tabPcs;
  }, [tabPcs]);
  const activeTabPc = tabPcs.includes(tabPc) ? tabPc : tabPcs[0] || "";
  // DOCKED STAYS DOCKED ACROSS THE VIEW SWITCH (his correction — the bug was eviction, not
  // docking: tabs view unmounted every card slot, "slot gone" means float, so flipping the view
  // spilled every docked agent onto the screen at once). In tabs view a docked agent's home IS
  // its tab: the active one lands in the chat pane, the rest render nowhere until their tab is
  // picked. Floating agents are untouched — nobody is forced home. The resolved tab is written
  // back so a bot never compares against a tab that isn't on screen.
  useEffect(() => {
    if (view !== "tabs") return;
    try { localStorage.setItem("sv.navTabPc", activeTabPc); } catch {}
    window.dispatchEvent(new CustomEvent("sv:navView"));
  }, [view, activeTabPc]);
  // THE TAB HE IS IN IS A TAB HE IS USING, even when he got here by reopening the window rather
  // than by pressing it. Without this the resolved tab starts life unranked, which is the state
  // an agent announcing itself could out-rank — the exact jump he caught.
  useEffect(() => {
    if (!activeTabPc) return;
    bump((cur) => (cur.used[activeTabPc] == null ? rankUsed(cur, activeTabPc) : cur));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabPc]);
  // THE CARRY, WATCHED. While the pointer is down the strip only DRAWS; the placement happens on
  // release, and only if the pointer let go over the strip. A drop anywhere else is not this
  // strip's business and leaves its order alone.
  useEffect(() => {
    const onCarry = (e) => {
      const d = (e && e.detail) || {};
      if (!d.projectCode) return;
      const at = dropIndexAt(d.x, d.y);
      setCarry((cur) => {
        if (at == null) return cur && cur.pc === d.projectCode ? null : cur;
        if (cur && cur.pc === d.projectCode && cur.at === at) return cur;
        return { pc: d.projectCode, at };
      });
    };
    const onCarried = (e) => {
      const d = (e && e.detail) || {};
      setCarry(null);
      // RELEASE THE FREEZE ON DROP. `onStrip` holds the order still while his pointer is on the
      // strip (so a tab doesn't shift out from under a press) — but a drag of the floating bot
      // CAPTURES the pointer, so the strip's `onPointerLeave` never fires and `onStrip` stays true
      // through the whole carry. Left set, `tabOrder` stays frozen on the PRE-DRAG order and only
      // reconciles its edges, so the rank the drop just wrote never renders and the strip snaps back
      // to where it was — exactly the "they keep going back to the original order" he reported.
      // Clearing it here lets the next render draw the new order the drop earned.
      setOnStrip(false);
      if (!d.projectCode) return;
      const at = dropIndexAt(d.x, d.y);
      if (at == null) return;
      // DROPPED ON THE STRIP: it comes home, and it comes home WHERE HE PUT IT. The docking is
      // the bot's own (it already docks on a drop over the open navigator); the PLACE is ours.
      setNavDocked(d.projectCode, true);
      bump((cur) => {
        const next = dropAt(cur, tabPcs, d.projectCode, at);
        // DOWN AMONG THE TABS NOTHING HAS TOUCHED there is no rank to sit between, so `dropAt`
        // asks for the dock order to be rearranged instead — the one currency that positions a
        // tab with no rank of its own.
        if (next.dock) placeInDock(next.dock.pc, Math.max(0, dockPcs.indexOf(next.dock.after) + 1));
        return next;
      });
    };
    window.addEventListener("sv:carry", onCarry);
    window.addEventListener("sv:carried", onCarried);
    return () => {
      window.removeEventListener("sv:carry", onCarry);
      window.removeEventListener("sv:carried", onCarried);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabPcs.join("|"), dockPcs.join("|")]);
  // ONE TAB, lifted out of the strip's map so the drop LINE can be its sibling. Not a component:
  // it closes over everything the strip already has, and making it one would re-mount every tab on
  // each carry frame — which is exactly when nothing may flicker.
  const renderTab = (pc) => (
    <button
      type="button"
      ref={pc === activeTabPc ? activeTabRef : undefined}
      className={`system-nav__agenttab${pc === activeTabPc ? " system-nav__agenttab--active" : ""}`}
      title={`${pc} — click to open, drag to pull the agent out`}
      onClick={(e) => {
        if (e.currentTarget.dataset.pulled === "1") return;
        pickTab(pc);
      }}
      onPointerDown={(e) => {
        // DRAG THE TAB = PULL THE AGENT OUT (his ask: no need to enter the tab
        // first). Past a small threshold the bot undocks and lands under the
        // pointer; the click that would have switched tabs is swallowed.
        const btn = e.currentTarget;
        btn.dataset.pulled = "";
        const sx = e.clientX, sy = e.clientY;
        const move = (ev) => {
          if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 10) return;
          btn.dataset.pulled = "1";
          window.dispatchEvent(new CustomEvent("sv:pullOut", {
            detail: { projectCode: pc, x: ev.clientX - 23, y: ev.clientY - 23, grab: true },
          }));
          up();
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          setTimeout(() => { btn.dataset.pulled = ""; }, 100);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
    >
      {isNavDocked(pc) && <span className="system-nav__agenttab-face">🤖</span>}
      <span className="system-nav__agenttab-name">{pc}</span>
      {livePcs.has(pc) && (
        <span
          className={`system-nav__agenttab-dot${cookingPcs.has(pc) ? " system-nav__agenttab-dot--cooking" : ""}`}
          title={cookingPcs.has(pc) ? "working right now" : "a session is live"}
        />
      )}
    </button>
  );
  // AND THE STORE DOES NOT GROW FOREVER — a rank for a project that no longer exists is dropped.
  // `prune` hands back the same object when nothing changed, so this is not a write per render.
  useEffect(() => {
    if (!dockPcs.length) return;
    bump((cur) => prune(cur, dockPcs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dockPcs.join("|")]);
  return (
    <section className={`system-nav${view === "tabs" ? " system-nav--tabs" : ""}`}>
        {/* Title + tabs are a FIXED header region — they don't scroll. The service tree below is the ONLY
            scroll area (the .container is the scroll body, so bootstrap row gutters are absorbed and there
            is no horizontal scroll / edge clipping). */}
        <div className="system-nav__header">
          {/* RFC-062 — ONE BAR. The full-width "‹ Navigator" title row and the Projects/Agents
              pills were mostly chrome — his call: "we have a lot of area at the top that we're not
              using." Everything the header still owes fits in one row: the view toggle, the strip
              (or the + in list view), and a small collapse chevron where the title row used to be. */}
          <div className="system-nav__bar">
                {view === "tabs" ? (
                  <div
                    ref={stripRef}
                    className={`system-nav__agenttabs${carry ? " system-nav__agenttabs--landing" : ""}`}
                    onPointerEnter={() => setOnStrip(true)}
                    onPointerLeave={() => setOnStrip(false)}
                  >
                    {tabPcs.map((pc, i) => (
                      <React.Fragment key={`seat-${pc}`}>
                        {/* THE LINE IS WHERE IT WILL GO. Drawn between the tabs rather than on one
                            of them, because the question a drop answers is "between which two?" —
                            a highlighted tab would say "onto this one", which is not a thing the
                            strip can do. */}
                        {carry && carry.at === i ? <span className="system-nav__agenttab-line" aria-hidden="true" /> : null}
                        {renderTab(pc)}
                      </React.Fragment>
                    ))}
                    {carry && carry.at >= tabPcs.length ? (
                      <span className="system-nav__agenttab-line" aria-hidden="true" />
                    ) : null}
                  </div>
                ) : null}
                {/* THE + LIVES IN THE STRIP, right before the collapse chevron (his ask) — the
                    skinny row it used to own under the strip is gone, so the pinned card top sits
                    straight under the tabs. AND THE NAME IS TAKEN IN THE STRIP TOO: pressing +
                    turns it into the input where it stood (Enter creates, Escape or ✕ puts the +
                    back). A row that reappears while you type is the same gap wearing a hat. */}
                {view === "tabs" && !naming && (
                  <button
                    type="button"
                    className="system-nav__tab-add system-nav__tab-add--strip"
                    title="New project — name it"
                    onClick={() => { setPickErr(""); setNaming(true); }}
                  >
                    +
                  </button>
                )}
                {view === "tabs" && naming && (
                  <div className="system-nav__newproject system-nav__newproject--strip" title={pickErr || undefined}>
                    <input
                      ref={nameRef}
                      className={`system-nav__newproject-input${pickErr ? " system-nav__newproject-input--err" : ""}`}
                      type="text"
                      placeholder={pickErr || "name the project"}
                      spellCheck={false}
                      value={newName}
                      onChange={(e) => { setPickErr(""); setNewName(e.target.value); }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") createProject();
                        if (e.key === "Escape") {
                          setNaming(false);
                          setNewName("");
                          setPickErr("");
                        }
                      }}
                    />
                    {/* CREATE IS A +, not an arrow — the same mark you pressed to get here, at the
                        same weight (his call): the first + opened the field, this + commits it. */}
                    <button
                      type="button"
                      className="system-nav__newproject-go system-nav__newproject-go--plus"
                      title={newName.trim() ? `Create ${newName.trim()}` : "Give it a name"}
                      onClick={createProject}
                      disabled={!newName.trim()}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="system-nav__newproject-x"
                      title="Cancel"
                      onClick={() => { setNaming(false); setNewName(""); setPickErr(""); }}
                    >
                      ✕
                    </button>
                  </div>
                )}
                {onCollapse && (
                  <button
                    type="button"
                    className="wall-collapse"
                    title="Collapse the navigator"
                    onClick={onCollapse}
                  >
                    ‹
                  </button>
                )}
          </div>
        </div>
        {view === "tabs" && activeTabPc && (
          <AgentTabBody
            key={activeTabPc}
            pc={activeTabPc}
            services={[...husks.map((h) => huskEntry(h.projectCode)), ...connectedServices].filter(
              (s) => s.projectCode === activeTabPc,
            )}
            navProps={{
              serviceId,
              moduleName,
              methodName,
              openFile,
              onOpenFile,
              reveal,
              serviceStatus,
              theme: cbTheme,
              onHostedOp: handleHostedOp,
              onDeleteService: handleDeleteService,
              onDeleteProject: handleDeleteProject,
              onRenameProject: handleRenameProject,
              renaming,
              onRenamingChange: setRenaming,
              onAttachFolder: attachFolder,
            }}
          />
        )}
        {view === "tabs" && !activeTabPc && (
          <div className="container system-nav__body">
            <div className="system-nav__connect-error">No projects yet — name one in list view.</div>
          </div>
        )}
    </section>
  );
};

// ONE AGENT'S WORLD: the same codebase card list view renders, one project, spanning
// the panel. The agent docks into the card's own slot exactly as it does everywhere else — the
// first cut built the chat a second home in a separate pane, which is why docking broke and the
// chat vanished: the card was already the home. The only thing tabs view changes is ROOM — the
// docked chat's height cap is lifted here (see AgentChat), so the conversation can take the panel.
function AgentTabBody({ pc, services, navProps }) {
  // THE PINNED TOP. The column is the scroller, and the card's head plus the docked agent's top rows
  // (avatar row · head · meter · roster) should not move with it (his ask). They cannot be made
  // sticky: between them and this scroller sit the card (overflow clip), the agent's sized pane
  // (its own scroller) and the chat panel (overflow hidden), and sticky pins against the nearest of
  // those, not against the column. So they are rendered up here instead — portaled, same elements,
  // same handlers — into three targets in fixed order, and the CSS makes the pinned section and
  // the card below it read as one card (the top edge moves up here; the card loses its own).
  // Same grid wrapper as the body so the edges line up to the pixel.
  const [pinHead, setPinHead] = useState(null);
  return (
    <div className={`system-nav__tabbody${pinHead ? " system-nav__tabbody--pinned" : ""}`}>
      <div className="container system-nav__pinwrap">
        <div className="row system-nav__section">
          <div className="col-12">
            <div className="system-nav__pinned">
              <div className="system-nav__pinned-cbhead" ref={setPinHead} />
              <div className="system-nav__pinned-bot" id={pinId(pc, "bot")} />
              <div className="system-nav__pinned-top" id={pinId(pc, "top")} />
            </div>
          </div>
        </div>
      </div>
      <div className="container system-nav__body">
        <div className="row system-nav__section">
          <div className="col-12">
            <CodebaseNav
              connectedServices={services}
              projectCode={pc}
              allowDock={true}
              showHelp={false}
              pinEl={pinHead}
              {...navProps}
            />
          </div>
        </div>
        <div className="scroll-buffer"></div>
      </div>
    </div>
  );
}

export default SystemNav;
