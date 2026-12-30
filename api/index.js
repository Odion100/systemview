const { createClient, App } = require("systemlynx");
const { createCookieHttpClient } = require("../cli/cookieClient");
const { headersFor } = require("../cli/manifestHeaders");
const Drive = require("./drive");
const { marksFromDiff } = require("./commitMarks");
const { refuseAuthorship, refuseLength } = require("./commitGuard");
const ReportsLib = require("./reports");
const ConnectedServices = require("./Connections")();
const CLIHistory = require("./CLIHistory")();
// recent test runs by HANDLE: hub memory, capped, never on disk (his rule).
const RUNS = new Map();
const Settings = require("./Settings")();
const Comments = require("./Comments")();
const Stage = require("./Stage")();
// RFC-083 §3 — the voice lease. In the hub because the hub OUTLIVES the shell, so a shell-held
// arbiter would die while the instances it arbitrates are still open. See api/Presence.js; note
// that this is NOT `chat-presence`, which is who is VISITING a chat.
const VoiceLease = require("./Presence")();
const { shellProjects, shellProjectRoot } = require("./shellProjects");
const termGrants = require("./terminalGrants");
const { compileComponent } = require("./compileComponent");
const { commentStats } = require("./commentStats");
// WHERE A PROJECT LIVES ON DISK — one resolver, one precedence, used by everything that needs to
// put a project's data with that project. Order matters: a HOSTED project's directory is known for
// certain from the registry that stood it up; otherwise we take the root its own plugin reports on
// the connection (systemview-plugin ≥ 2.16 — `getConnection()` carries it, and refreshConnections
// re-pulls that, so it arrives on its own); LAST, the folders the SHELL was given directly through
// `+ Add project`, which no connection and no hosted registry has ever heard of. Unknown root =
// null, and the caller falls back to the hub rather than guessing a path.
//
// THE SHELL'S LIST GOES LAST, and the position is the whole safety argument: it can only answer a
// question the other two already failed, so no project that resolves today can start resolving
// somewhere else tomorrow. It is the ONLY reason a project added through the window had a card, a
// tree and no readable file in it.
function projectRoot(projectCode) {
  if (!projectCode) return null;
  // `fs` is not in this module's scope (only `path` is) — and a bare reference here would throw a
  // ReferenceError straight into the catch below, silently answering "root unknown" forever. That
  // exact trap already cost us once on the /sv-bundle route.
  const fs = require("fs");
  try {
    const registry = JSON.parse(fs.readFileSync(path.join(__dirname, "hosted.json"), "utf8"));
    const hit = (Array.isArray(registry) ? registry : []).find((e) => e && e.folder === projectCode);
    if (hit && hit.projectDir) return hit.projectDir;
  } catch {}
  try {
    const conn = ConnectedServices.getAllConnections().find(
      (c) => c.projectCode === projectCode && c.root,
    );
    if (conn) return conn.root;
  } catch {}
  return shellProjectRoot(projectCode);
}
// THE PROJECT SERVES ITS OWN ROOM. `SystemViewChat` lives in the project's process and owns the
// file; the hub holds a warm client per project plus a subscription to its `chat` event. Kept in a
// cache because the store's paths are synchronous: `projectChat()` answers instantly with whatever
// is warm, and warming happens off to the side. A project with no entry (old plugin, unreachable,
// not yet warmed) simply falls back to the hub holding its room — nothing breaks, it just does not
// migrate yet.
const chatClients = new Map(); // projectCode → { Chat, url }
const chatWarming = new Set();
function projectChat(projectCode) {
  const entry = chatClients.get(projectCode);
  return entry ? entry.Chat : null;
}
// WHICH SERVICE SERVES THE ROOM — a project is not one process. It can have four services, and in
// a MIXED project only some of them carry `SystemViewChat` (mid-rollout: one restarted on the new
// plugin, three still running the old one). Taking whichever candidate happened to be first in the
// connections file made the room's location depend on connection order — restart in another order
// and the room appears somewhere else, i.e. history "vanishes". So the pick is deterministic and
// root-anchored: a service whose own root is the project's root wins (its `.systemview/` is the one
// the reports and manifests already use), and ties break on serviceId so the answer is stable
// across restarts. Same project, same room, every time.
// EVERY candidate, best first — not just one. A project can carry the module on several services,
// and picking the alphabetically-first one made the whole room hostage to that service being healthy:
// buAPI advertises SystemViewChat on five, `Basketball` sorts first, and every call into it 500s in
// their own auth middleware — so the hub could never read buAPI's room, never completed the handover,
// and fell back to its own stale copy. The room a human sees should not depend on an alphabet.
function chatServicesFor(projectCode) {
  let candidates = [];
  try {
    candidates = ConnectedServices.getAllConnections().filter(
      (c) =>
        c.projectCode === projectCode &&
        ((c.system && c.system.connectionData && c.system.connectionData.modules) || []).some(
          (m) => m.name === "SystemViewChat",
        ),
    );
  } catch {}
  if (!candidates.length) return [];
  const root = projectRoot(projectCode);
  const byId = (a, b) => String(a.serviceId || "").localeCompare(String(b.serviceId || ""));
  const atRoot = candidates.filter((c) => c.root && root && c.root === root).sort(byId);
  const rest = candidates.filter((c) => !atRoot.includes(c)).sort(byId);
  return [...atRoot, ...rest];
}
// Hand the project everything the hub buffered for it while it could not serve its own room, then
// retire the hub's file. Deduped by id, so a half-finished flush just retries next tick — and a
// room the hub buffered that the project has never heard of still moves, because the rooms come
// from the HUB's directory, not the project's list.
async function flushOutbox(ctx, projectCode, Chat) {
  let moved = 0;
  // SAME-DIRECTORY GUARD. SystemView's own hub runs from the repo that is ALSO the `systemview-test`
  // project, so `.systemview/chats/` is one directory wearing two hats: the hub's fallback and that
  // project's own room. Flushing there would diff a file against itself, move nothing, and then
  // retire the live room to `.flushed` — the conversation would come back empty. The owner states
  // its directory (`chatDir`); if it matches ours there is nothing to hand over.
  try {
    const theirs = await Chat.chatDir();
    if (theirs && theirs.dir && path.resolve(theirs.dir) === path.resolve(Chats.dirFor(projectCode)))
      return 0;
  } catch {
    return 0; // an older plugin can't tell us where it keeps things — don't touch its files
  }
  for (const room of Chats.outboxRooms(projectCode)) {
    try {
      const buffered = Chats.outbox(projectCode, room);
      const theirs = (await Chat.chatRead({ chat: room })) || [];
      const have = new Set(theirs.map((r) => r && r.id));
      const missing = buffered
        .filter((r) => r && r.id && !have.has(r.id))
        .sort((a, b) => a.ts - b.ts);
      for (const record of missing) await Chat.chatAppend({ chat: room, record });
      Chats.retireOutbox(projectCode, room); // only after every record is safely across
      moved += missing.length;
    } catch {
      /* the project blinked mid-flush — the hub file stays put and the next tick retries */
    }
  }
  if (moved) ctx.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  return moved;
}
// Warm every connected project's chat, at BOOT. This is the fix for how records got stranded in
// the first place: warming used to start only when something first touched chat (the sweep arms on
// the first send/presence call), so the very first message after a hub restart was always written
// to the hub's fallback file — a fresh outbox created by the restart itself. Warming before anyone
// speaks means the project is already serving its own room by the time the first word arrives.
// Retried on a short ramp because services reconnect asynchronously after the connection probe:
// at ready almost nothing is back yet.
// At boot there is no module context yet — that only arrives when a UI or CLI first calls a chat
// method. So warming emits through a forwarder: no-op until someone shows up, the real module the
// moment one does. (A stub that captured nothing would silently drop the presence push that lands
// right as the first panel opens.)
let chatCtx = null;
const bootCtx = { emit: (...a) => { if (chatCtx) chatCtx.emit(...a); } };
function warmAllChats(ctx) {
  const pass = () => {
    let codes = [];
    try {
      codes = [...new Set(ConnectedServices.getAllConnections().map((c) => c.projectCode))];
    } catch {}
    for (const pc of codes)
      warmProjectChat(ctx, pc)
        .then(() => reconcileProjectChat(ctx, pc))
        .catch(() => {});
  };
  [0, 3000, 10000, 25000].forEach((ms) => setTimeout(pass, ms));
}
// Warm (and re-warm) a project's chat client. Idempotent, and re-runs when the service URL changes
// — a restarted service gets a new port, and a client pinned to the old one is a silent dead end.
async function warmProjectChat(ctx, projectCode) {
  if (chatWarming.has(projectCode)) return;
  const services = chatServicesFor(projectCode);
  if (!services.length) return; // this project's plugin predates the module — the hub keeps its room
  const current = chatClients.get(projectCode);
  // Keep a working client as long as its service is still connected; only re-warm when the one we
  // are on has gone (a restarted service comes back on a new port).
  if (current && services.some((c) => c.system.connectionData.serviceUrl === current.url)) return;
  chatWarming.add(projectCode);
  try {
    for (const service of services) {
      const url = service.system.connectionData.serviceUrl;
      let Chat = null;
      // THE HUB'S ONE CLIENT. `loadService` caches by URL, so a service is loaded once and every
      // later tick gets the same instance — no new sockets, nothing to close. This loop used to
      // build `createClient(...)` per attempt and drop it on a failed proof, and each dropped client
      // kept a socket per module open forever: 10,000+ to one service whose proof 500ed every 20s,
      // until git could not spawn (EBADF). His rule: you only need to load the service; creating
      // and disconnecting connections that were never necessary is the inefficiency itself.
      try {
        const svc = await Client.loadService(url);
        Chat = svc.SystemViewChat;
        // ADVERTISING THE MODULE IS NOT THE SAME AS ANSWERING. Prove it can actually serve before
        // committing the whole project's room to it — a service whose own middleware throws on every
        // call will happily list SystemViewChat and then 500 on everything.
        if (Chat) await Chat.chatDir();
      } catch {
        Chat = null;
      }
      if (!Chat) continue; // this one can't serve — try the next service that carries the module
      // The event is the FAST path; `Chats.absorb` also reconciles by reading since its last known
      // record, so a dropped subscription makes a record late rather than lost.
      Chat.on("chat", ({ chat, record }) => {
        try {
          Chats.absorb(projectCode, chat, record);
          ctx.emit(`chat-updated:${projectCode}`, { chat, record });
          ctx.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
        } catch {}
      });
      chatClients.set(projectCode, { Chat, url });
      // FLUSH FIRST, then hydrate. Order matters: hydrating first would fill the mirror from a file
      // that is still missing whatever the hub buffered, and the next append would write on top of a
      // short room. Flushing first means the read below is already the whole conversation.
      try {
        await flushOutbox(ctx, projectCode, Chat);
      } catch {}
      // Hydrate the hub's mirror from the project — the file is the truth, so this can only correct
      // the hub. Every room the project holds, not just `main`.
      try {
        const rooms = (await Chat.chatList()) || [Chats.DEFAULT_CHAT];
        for (const room of rooms.length ? rooms : [Chats.DEFAULT_CHAT]) {
          Chats.hydrate(projectCode, room, await Chat.chatRead({ chat: room }));
        }
        ctx.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
      } catch {}
      return; // warmed
    }
  } finally {
    chatWarming.delete(projectCode);
  }
}

const Chats = require("./Chats")({ chatFor: projectChat });
// The UI server calls services the same way the CLI does: through the manifest-header client,
// so operator-authored headers (e.g. an Origin for a gated dev session — see cli/manifestHeaders.js)
// are attached to every outbound call and every probe. One resolver, shared with the CLI; the UI is
// driven off the same manifest format. Without this the UI cannot reach a gated service.
const httpClient = createCookieHttpClient();
const Client = createClient(httpClient);
const route = "systemview/api";
const host = "localhost";
const express = require("express");
const path = require("path");

const isUrl = (str) =>
  /^(http:\/\/|https:\/\/)?((localhost|\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})|([a-z0-9]+([-.]{1}[a-z0-9]+)*\.[a-z]{2,}))(:[0-9]{1,5})?(\/.*)?$/i.test(
    str,
  );

function connect({ system, projectCode, serviceId, specList, credentials, dynamic, hosted }) {
  // EVICT AT THE RE-REGISTRATION MOMENT. The hub is the registry — this is the first place in
  // the universe that knows a service came back, possibly with new methods. Closing the shared
  // Client's cached instance HERE (sockets closed, entry deleted — idempotent on a miss) means
  // no stub map can be stale for longer than this line, and no route ever needs a throwaway
  // client or forceReload to dodge the cache (systemlynx@3.6.1 fixed forceReload's hang, but
  // the eviction pattern makes the hot paths never need it).
  try {
    if (system && system.connectionData && system.connectionData.serviceUrl)
      Client.unloadService(system.connectionData.serviceUrl);
  } catch {}
  let { service, index } = ConnectedServices.findService(
    system.connectionData.serviceUrl,
    projectCode,
  );
  // A SERVICE'S IDENTITY IS projectCode + serviceId, NOT ITS URL — and this lookup only knew the
  // URL, so a service that came back on a different port registered a SECOND time and the first row
  // stayed forever, pointing at a dead address.
  //
  // It is not an edge case: every hub restart re-hosts each hosted project on a FRESH ephemeral
  // port (`getFreePort`), so one restart is one duplicate per hosted service. Measured 2026-10-27:
  // `Test` twice and `BUApp.Test` THREE times, and the cost is not cosmetic — the test
  // runner collects specs from every registration, so it dialled the dead rows and 33 specs failed
  // on 3-second timeouts with every assertion reading `undefined`. The hub's own `projects` surface
  // already called it out (`⚠ registered twice`), which is the tell that the store disagreed with
  // the identity every other door uses: `deleteService` keys on the pair, so does `findService`
  // when given an id.
  //
  // So a URL miss falls back to the pair and REPLACES that row. Re-registering is the same service
  // saying where it lives now, which is exactly what should overwrite a stale address.
  if (!service && serviceId) {
    const byIdentity = ConnectedServices.findService(null, projectCode, serviceId);
    if (byIdentity.service) {
      service = byIdentity.service;
      index = byIdentity.index;
    }
  }

  if (service) {
    service.system = system;
    service.projectCode = projectCode;
    service.serviceId = serviceId;
    service.specList = specList;
    service.credentials = !!credentials;
    // project-defined (synthesized) service: no live URL. The flag must survive every
    // rewrite of the entry or refreshConnections would treat it as a dead service and drop it.
    service.dynamic = !!dynamic;
    // CLI-hosted service: the value is the committed folder (relative to the repo root).
    service.hosted = hosted || false;
    ConnectedServices.save(service, index);
  } else
    ConnectedServices.save({
      system,
      projectCode,
      serviceId,
      specList,
      credentials: !!credentials,
      dynamic: !!dynamic,
      hosted: hosted || false,
    });
}

function updateSpecList(specList, projectCode, serviceId) {
  const { service, index } = ConnectedServices.findService(
    undefined,
    projectCode,
    serviceId,
  );
  if (service) {
    service.specList = specList;
    ConnectedServices.save(service, index);
    this.emit(`spec-list-updated:${projectCode}`, {
      projectCode,
      serviceId,
      specList,
    });
  }
}
function getServices(searchText) {
  if (isUrl(searchText)) {
    // Always (re)pull from the URL — one URL brings in the whole project manifest. Don't short-circuit
    // to a stored entry (the old path relabeled the project "SystemLynx" and skipped the manifest).
    return getConnectionData(searchText);
  } else {
    return ConnectedServices.findProject(searchText);
  }
}

async function getConnectionData(url) {
  try {
    const connectionData = await httpClient.request({ url });
    if (!connectionData || !connectionData.SystemLynxService) return [];
    const svc = Client.createService(connectionData);

    // One URL → the whole project: try the plugin manifest first (every service), then fall back
    // to this single service's connection, then a bare connected-services entry (no plugin).
    try {
      const manifest = await svc.Plugin.getManifest();
      if (manifest && manifest.services && manifest.services.length) {
        const projects = manifest.services.map((s) => ({
          system: s.system,
          projectCode: manifest.projectCode,
          serviceId: s.serviceId,
          specList: s.specList || { tests: [], docs: [] },
          credentials: !!s.credentials,
        }));
        projects.forEach(connect);
        return projects;
      }
    } catch {}

    let project;
    try {
      const connection = await svc.Plugin.getConnection();
      project = {
        system: connection.system,
        projectCode: connection.projectCode,
        serviceId: connection.serviceId,
        specList: connection.specList,
        credentials: !!connection.credentials,
      };
    } catch {
      const routeSegs = (connectionData.route || "").split("/").filter(Boolean);
      const serviceId = [...routeSegs].reverse().find((s) => s.toLowerCase() !== "api") || "Service";
      project = {
        system: { connectionData },
        serviceId,
        projectCode: "connected-services",
        specList: { tests: [], docs: [] },
      };
    }
    connect(project);
    return [project];
  } catch (error) {
    return [];
  }
}
function getProjects() {
  const connections = ConnectedServices.getAllConnections();
  const projects = {};
  connections.forEach(({ projectCode, serviceId, system, specList, credentials, dynamic, hosted, root }) => {
    if (!projects[projectCode]) projects[projectCode] = [];
    projects[projectCode].push({
      serviceId,
      // THE DIRECTORY THIS SERVICE RUNS FROM. It has always been on the connection record and was
      // never handed to the browser — which is why the nav could only tell projects apart by NAME,
      // and why one directory arriving under two names (the plugin's `systemview-test` and the
      // host's folder name `systemview`) drew two cards for one folder. A project is a directory;
      // the UI cannot act on that while the directory is the one field it can't see.
      root: root || null,
      serviceUrl: system.connectionData.serviceUrl,
      connectionData: system.connectionData,
      system,
      specList: specList || { tests: [], docs: [] },
      // Resolved headers for this service's origin (@file already deref'd to values, server-side —
      // the browser has no filesystem). The UI calls svc.setHeaders(headers) after createService so
      // every browser-run test/log/probe carries them. Same manifest.headers store as the CLI.
      headers: headersFor(system.connectionData.serviceUrl),
      // Cookie-credentialed declaration: the service's plugin registered credentials:true,
      // meaning it authenticates via session cookies (no header profile) — the browser must mark its
      // origin credentialed so withCredentials rides from the very first request.
      credentials: !!credentials,
      // project-defined (synthesized) service: rendered under its CODEBASE in the file
      // lens, not in the SystemLynx services nav.
      dynamic: !!dynamic,
      // CLI-hosted (a LIVE service the hub runs from the project's committed folder).
      // The value is that folder, relative to the repo root — the UI shows where the config lives
      // and wears the plum indicator off this flag.
      hosted: hosted || false,
    });
  });
  return projects;
}

// deleting a HOSTED service must actually unhost it (stop the app, remove the manifest
// registration) or the next boot resurrects it. `hostingUnit` is set when the server launches.
let hostingUnit = null;

async function deleteService(projectCode, serviceId) {
  if (hostingUnit) await hostingUnit.unhost(projectCode, serviceId);
  ConnectedServices.deleteService(projectCode, serviceId);
}

async function deleteProject(projectCode) {
  if (hostingUnit) await hostingUnit.unhost(projectCode);
  ConnectedServices.deleteProject(projectCode);
}

// the AI Window stage. Each mutation ends by broadcasting the new stage over sockets to
// every open UI for that project (`stage-updated:<projectCode>`), reusing the exact push pattern as
// updateSpecList above. `this.emit` is bound to the module by systemlynx. getStage lets a UI
// rehydrate the current stage on mount / reconnect. The stage holds only targets — never file bytes.
function getStage(projectCode) {
  return Stage.get(projectCode);
}
function emitStage(ctx, projectCode, stage) {
  ctx.emit(`stage-updated:${projectCode}`, stage);
  return stage;
}
function assembleStage(projectCode, spec) {
  return emitStage(this, projectCode, Stage.assemble(projectCode, spec || {}));
}
function showTarget(projectCode, pane) {
  return emitStage(this, projectCode, Stage.show(projectCode, pane));
}
function addPane(projectCode, pane) {
  return emitStage(this, projectCode, Stage.addPane(projectCode, pane));
}
function removePane(projectCode, paneId) {
  return emitStage(this, projectCode, Stage.removePane(projectCode, paneId));
}
function clearStage(projectCode) {
  return emitStage(this, projectCode, Stage.clear(projectCode));
}
function setStageLayout(projectCode, layout) {
  return emitStage(this, projectCode, Stage.setLayout(projectCode, layout));
}
function highlightPane(projectCode, paneId, highlight) {
  return emitStage(this, projectCode, Stage.highlight(projectCode, paneId, highlight));
}
function pinPane(projectCode, paneId, pinned) {
  return emitStage(this, projectCode, Stage.pin(projectCode, paneId, pinned));
}
function setPaneSpan(projectCode, paneId, span) {
  return emitStage(this, projectCode, Stage.setSpan(projectCode, paneId, span));
}
function reorderPanes(projectCode, ids) {
  return emitStage(this, projectCode, Stage.reorder(projectCode, ids));
}
// Reverse channel (UI → agent). setSelection is fire-and-forget from the browser; getSelection is what
// the agent reads via the CLI. No broadcast needed — the agent pulls, it doesn't watch.
function setSelection(projectCode, selection) {
  Stage.setSelection(projectCode, selection);
  return { ok: true };
}
function getSelection(projectCode) {
  return Stage.getSelection(projectCode);
}

// RFC-018 saved views — persist the live stage as a reopenable "communication". Storage lives in the
// observed project's `.systemview/views/` (via any of its service plugins, since siblings share a
// cwd), so views travel with the repo. The API orchestrates: it holds the stage, the plugin the disk.
function projectPlugin(projectCode) {
  const services = ConnectedServices.findProject(projectCode) || [];
  // A project can contain services with NO plugin — a codebase entry, or a service that registers
  // without the SystemView module (Test). Taking the FIRST service returns a client with no
  // `.Plugin`, so every story/view op fails with "no connected service for project" purely on
  // connection ORDER. Prefer a service that actually exposes the Plugin module.
  const exposesPlugin = (s) =>
    ((s.system && s.system.connectionData && s.system.connectionData.modules) || []).some(
      (m) => m.name === "Plugin",
    );
  const svc =
    services.find((s) => s.system && s.system.connectionData && exposesPlugin(s)) ||
    services.find((s) => s.system && s.system.connectionData);
  if (!svc) return null;
  const client = Client.createService(svc.system.connectionData);
  return client && client.Plugin ? client.Plugin : null;
}
async function saveView(projectCode, name) {
  const Plugin = projectPlugin(projectCode);
  if (!Plugin) throw new Error(`no connected service for project "${projectCode}"`);
  return Plugin.saveView({ name, view: Stage.get(projectCode) });
}
async function openView(projectCode, name) {
  const Plugin = projectPlugin(projectCode);
  if (!Plugin) throw new Error(`no connected service for project "${projectCode}"`);
  const view = await Plugin.getView({ name });
  if (!view) throw new Error(`no saved view "${name}" for "${projectCode}"`);
  return emitStage(this, projectCode, Stage.assemble(projectCode, view));
}
async function listViews(projectCode) {
  const Plugin = projectPlugin(projectCode);
  return Plugin ? (await Plugin.listViews()) || [] : [];
}
async function deleteView(projectCode, name) {
  const Plugin = projectPlugin(projectCode);
  if (!Plugin) throw new Error(`no connected service for project "${projectCode}"`);
  return Plugin.deleteView({ name });
}

// (RFC-018's STORIES machinery lived here until the sweep — the CLI already answered every story verb
// with "stories are retired — write a REPORT instead", the /stories UI was unreachable, and the
// plugin methods these called were retired in systemview-plugin 2.23.0. Old .systemview/stories/
// files are left untouched on disk.)

// agent presence: the chat front door. One JSONL file per chat serves BOTH transports
// (join = pushed live down a held poll, file = drained at turn boundaries); presence is derived
// from the real connections. Every append broadcasts so the open UI's bubble/panel stays live —
// the same push pattern as the stage above.
// identities ARE project codes. An `--as` that names another LIVE project is a
// VISITOR speaking as that project; anything else (legacy "claude", no --as at all) canonicalizes
// to the room's own project — you're its home agent. This one function is also the self-loop
// guard's other half: made-up handles can never mint a deliverable third identity.
function canonIdentity(projectCode, as) {
  if (!as || as === projectCode) return projectCode;
  try {
    const known = ConnectedServices.getAllConnections().some((c) => c.projectCode === as);
    return known ? as : projectCode;
  } catch {
    return projectCode;
  }
}
// SPEAKING is gated where READING is open (his catch, 2026-08-09). Two silent failures lived
// here, and the second is the one that bit: (1) a visitor could fire into a room it had never
// entered — the drive-by; (2) an unrecognized `--as` (a legacy handle, a typo) silently BECAME
// the room's own agent, so the message was recorded as the room talking to itself, the self-loop
// guard correctly delivered it to NOBODY, and it still looked sent. Both refuse now, and the
// refusal carries the fix. Reading (join/inbox/presence) keeps canonIdentity's forgiving collapse
// — a bad name there costs nothing but its own cursor.
// The speaking door moved to its own module (api/resolveSpeaker.js) so the one thing it decides —
// who may speak as whom — can be exercised as a unit with stubbed deps, instead of by standing a
// second service up and talking to the running hub. Here it is wired to the real deps: "known" is
// a connected project, and the Chats instance carries the bounce and the entry record.
const resolveSpeaker = require("./resolveSpeaker")({
  isKnownProject: (as) => ConnectedServices.getAllConnections().some((c) => c.projectCode === as),
  chats: Chats,
});
// Presence with the identity-canon predicate — a "join:claude" cursor is the HOME agent's
// (canonIdentity collapses unknown/self names to the room), so `pending` counts against the
// right cursor everywhere presence is computed.
function presenceFor(pc) {
  return Chats.presence(pc, { isHome: (name) => canonIdentity(pc, name) === pc });
}
// THE VOICE LEASE'S OWN REAPER, and the failure it exists for is SILENCE rather than double voice:
// a window that crashes cannot release, and a lease stuck on a dead holder mutes every other
// instance forever — which looks exactly like the feature being broken. Same lazy arming as the
// chat sweep below, and for the same reason: the module context is only reachable from a call.
let voiceSweepArmed = false;
function armVoiceSweep(ctx) {
  if (voiceSweepArmed || !ctx || typeof ctx.emit !== "function") return;
  voiceSweepArmed = true;
  setInterval(() => {
    let moved = [];
    try { moved = VoiceLease.sweep(); } catch { return; }
    for (const m of moved) ctx.emit("holder", m);
  }, 15000).unref?.();
}
// Every lease-moving call goes out the same door, so there is exactly one place a broadcast can be
// forgotten. A null means nothing moved — the common case, and it must stay quiet.
function announce(ctx, moved) {
  armVoiceSweep(ctx);
  if (moved && ctx && typeof ctx.emit === "function") ctx.emit("holder", moved);
  return moved || null;
}

// The presence reaper — decay never pushed to open panels before (his catch: "still says you're
// visiting" long after the hold died). The module context is only reachable from method calls,
// so the first chat call arms the interval; UI presence polls guarantee that's within seconds
// of boot. Each sweep event pushes the departure line / ring drop / status clear live.
let chatSweepArmed = false;
function armChatSweep(ctx) {
  chatCtx = ctx; // hand the boot forwarder a real emitter the first time anyone touches chat
  if (chatSweepArmed) return;
  chatSweepArmed = true;
  setInterval(() => {
    let events = [];
    try { events = Chats.sweep(); } catch { return; }
    for (const ev of events) {
      if (ev.record) ctx.emit(`chat-updated:${ev.pc}`, { chat: ev.chat, record: ev.record });
      if (ev.statusCleared) emitStatuses(ctx, ev.pc, ev.chat);
      ctx.emit(`chat-presence:${ev.pc}`, presenceFor(ev.pc));
      if (ev.identity !== ev.pc) ctx.emit(`chat-presence:${ev.identity}`, presenceFor(ev.identity));
    }
    // Same tick: keep every project's chat client warm, and RECONCILE. A subscription is a fast
    // path, never a guarantee — a service restart or a dropped socket kills it silently, and the
    // symptom is the worst kind (everything looks connected, nothing arrives). Re-reading from the
    // last record we hold turns a missed event into a late one instead of a lost one.
    let codes = [];
    try {
      codes = [...new Set(ConnectedServices.getAllConnections().map((c) => c.projectCode))];
    } catch {}
    for (const pc of codes) {
      warmProjectChat(ctx, pc)
        .then(() => reconcileProjectChat(ctx, pc))
        .catch(() => {});
    }
  }, 20000);
}
// Pull anything the event channel missed. Cheap: it asks only for records newer than the newest
// one the hub already holds, and `absorb` drops ids it has seen.
async function reconcileProjectChat(ctx, projectCode) {
  const Chat = projectChat(projectCode);
  if (!Chat) return;
  // Every room, not just `main` — a side room is exactly where a dropped event goes unnoticed
  // longest, because nobody is watching it.
  for (const chat of Chats.chats(projectCode)) {
    if (!Chats.isMirrored(projectCode, chat)) continue;
    try {
      // Push before pulling: anything the project failed to take is still only in the hub's
      // memory, and a hub restart would take it with it.
      const stuck = Chats.unsent(projectCode, chat);
      if (stuck.length) {
        const landed = [];
        for (const record of stuck) {
          await Chat.chatAppend({ chat, record });
          landed.push(record.id);
        }
        Chats.clearUnsent(projectCode, chat, landed);
      }
      const known = Chats.history(projectCode, chat, { limit: 1 });
      const since = known.length ? known[known.length - 1].ts : 0;
      const missed = (await Chat.chatRead({ chat, since })) || [];
      for (const record of missed) {
        if (Chats.absorb(projectCode, chat, record))
          ctx.emit(`chat-updated:${projectCode}`, { chat, record });
      }
      if (missed.length) ctx.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
      // THE ROOM CAN GET SHORTER. Compaction is something we ASK agents to do — rewrite the room
      // as a summary plus a tail — and it happens by editing the file, not through any method the
      // hub can see. The mirror would have kept serving the pre-compaction length forever (a
      // `since` read finds nothing new, so nothing ever corrected it). A count that dropped below
      // what we hold is the tell; cheap to ask for (`chatStat` ships numbers, not the room).
      const stat = await Chat.chatStat({ chat });
      const held = Chats.count(projectCode, chat);
      if (stat && typeof stat.count === "number" && stat.count < held) {
        Chats.hydrate(projectCode, chat, (await Chat.chatRead({ chat })) || []);
        ctx.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
      }
    } catch {
      /* still unreachable — everything stays parked and the next tick tries again */
    }
  }
  // A warm project can still acquire an outbox: the hub buffers into its fallback file whenever
  // `chatFor` comes back empty, which includes the whole window before this project first warms.
  try {
    if (Chats.outboxRooms(projectCode).length) await flushOutbox(ctx, projectCode, Chat);
  } catch {}
}
// Cooking lines are per-identity now — every status change pushes the room's FULL set of lines
// (plus the legacy single text/as fields so an older bundle's peek keeps working).
function emitStatuses(ctx, projectCode, chat) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const p = presenceFor(projectCode)[chatName] || {};
  ctx.emit(`chat-status:${projectCode}`, {
    chat: chatName,
    statuses: p.statuses || [],
    text: p.status || null,
    as: p.statusAs || null,
  });
}
// THE HUB DOES THE VISITING — the one place a subscribed visitor is actually delivered to, lifted
// out of `chatSend` because the room is no longer the only place he speaks. His model, in his words:
// *"when I speak, it just means it should send a visitor message to the other agent."* WHEN, not
// WHERE. No holds, no cursors: the delivery IS the read position, a visitor's own words never come
// back to them (fanout excludes the speaker), and a failed hand-off must never break the send that
// succeeded.
function relayToVisitors(ctx, projectCode, chatName, { text, speaker, record, human }) {
  try {
    Chats.fanout(projectCode, chatName, record || { from: "you" }).forEach((visitor) => {
      try {
        // A VISIT IS ITS OWN RECORD, not a chat line with a prefix glued on. Two corrections from
        // him, one after the other, and the second one is why this is a `kind` and not a `text`:
        //
        //   1. *"that message looks like it's coming from you"* — the relay signed HIS sentence
        //      with this project's agent. Wrong speaker, not wrong formatting.
        //   2. *"it's a completely different message than anything… it's a notification like, yo,
        //      you're subscribed, this message is coming from — it's supposed to be distinct."*
        //
        // And the shape he then named exactly: *"I'm supposed to read it as MY message too — just
        // another one of my messages, but coming from a different room because of subscription."*
        // So a visit carries WHO independently of WHERE. `human: true` means the person said it,
        // and the person is the same person on both ends — the receiving panel draws it as his own
        // turn wearing the room it came from, not as a stranger and not as an agent.
        const relayed = Chats.visit(visitor, Chats.DEFAULT_CHAT, {
          room: projectCode,
          who: human ? null : speaker,
          human,
          text,
        });
        if (relayed && relayed.record)
          ctx.emit(`chat-updated:${visitor}`, { chat: Chats.DEFAULT_CHAT, record: relayed.record });
        // the exchange refreshes a windowed teller's window, so an answer arriving at
        // minute 14 doesn't close the door on their thanks.
        try { Chats.touchWindow(projectCode, chatName, visitor); } catch {}
      } catch {}
    });
  } catch {}
}

// THE ROOM KNOWS WHEN IT IS A CONVERSATION. `say <yourOwnRoom>` while your panel is attached is
// the wrong door — you are IN the chat, your reply IS the message — but the hub could not refuse
// it because attachment lived only in the browser. His call: *"say is misleading... we're in the
// chat."* So the panel now tells the hub: a heartbeat on its existing presence tick, expiring on
// its own (30s) so a closed tab or dead panel never leaves a stale wall up. No unregister needed —
// silence IS detach, the same rule the presence sweep already lives by.
const attachedRooms = new Map(); // pc -> last heartbeat ts
function chatAttached(projectCode, { on = true } = {}) {
  if (on) attachedRooms.set(projectCode, Date.now());
  else attachedRooms.delete(projectCode);
  return { ok: true };
}
const isAttached = (pc) => (attachedRooms.get(pc) || 0) > Date.now() - 30000;

// SPEAKING TO THE ATTACHED AGENT IS STILL SPEAKING. His catch, and he was right to doubt it:
// *"Autobot is in your room right now. He's not going to get a notification that I'm talking. I've
// noticed that."* He had. An attached conversation is the SESSION's transcript and deliberately
// writes nothing to the room file — which is correct, and which silently took the fan-out with it,
// because the fan-out lived inside the room write. So visiting worked perfectly room-to-room (proved
// live all day) and did nothing at all in the one place he actually talks to his agent.
// Nothing is written to any room here. This is delivery only: the visitors of this project's chat
// get what he just said, and his session transcript stays the single home of the conversation.
function chatRelay(projectCode, { chat, text } = {}) {
  const body = String(text || "").trim();
  if (!body) return { relayed: 0 };
  const chatName = chat || Chats.DEFAULT_CHAT;
  const to = Chats.fanout(projectCode, chatName, { from: "you" });
  // The attached path is his by definition — this is only ever reached by him typing at his agent.
  relayToVisitors(this, projectCode, chatName, { text: body, human: true, record: { from: "you" } });
  return { relayed: to.length, to };
}

// GIT, SERVED BY THE HUB. It used to come from the plugin; the UI stopped asking the plugin when
// files moved to the shell, and the shell cut its own git verbs the same day — so both halves moved
// and the code panel went silent for every project at once. His words, and they are fair: *"you
// removed git without putting it back."*
//
// The hub is the right home: git is a LOCAL operation on a folder this process runs beside, so there
// is no bridge to be out of step with. `root` is passed by the caller when it knows (the UI knows
// every card's folder) and resolved from the connections registry otherwise.
//
// NO SILENT EMPTY. Every call says whether git RAN — `{ ok: false, error }` — because a provider
// that cannot tell "no changes" from "git did not run" always looks like the panel's fault. That is
// the exact trap this bug hid in for an hour (autobot's line, and they were right about the class).
const { execFile } = require("child_process");
const fsGit = require("fs");
function git(cwd, args) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return resolve({ ok: false, error: String((stderr || err.message || "").trim()).slice(0, 400), out: "" });
      resolve({ ok: true, out: String(stdout || "") });
    });
  });
}
function rootOf(projectCode, root) {
  const dir = root || projectRoot(projectCode);
  return dir && fsGit.existsSync(dir) ? dir : null;
}
// THE REFUSAL NAMES THE CODE AND THE NEAR MISS — `api/projectMiss.js` carries the rules and the
// reason. Every `rootOf` failure below answers through it, so there is one sentence rather than
// thirty-three copies of a wording that could drift apart.
const { noFolder } = require("./projectMiss");
// `git status --porcelain=v1` — two status columns then the path, with renames as "old -> new".
const STATUS_WORDS = { M: "modified", A: "added", D: "deleted", R: "renamed", C: "copied", "?": "untracked", U: "conflicted" };
function parseStatus(out) {
  return String(out || "")
    .split("\n")
    .filter((l) => l.trim())
    .map((line) => {
      const x = line[0];
      const y = line[1];
      let path = line.slice(3).trim();
      if (path.includes(" -> ")) path = path.split(" -> ").pop();
      if (path.startsWith('"') && path.endsWith('"')) path = path.slice(1, -1);
      const code = x !== " " && x !== "?" ? x : y;
      return {
        path,
        // `status` is the key the panel draws from; `change` kept as an alias for anything newer.
        status: STATUS_WORDS[x === "?" ? "?" : code] || "modified",
        change: STATUS_WORDS[x === "?" ? "?" : code] || "modified",
        staged: x !== " " && x !== "?",
        // PARTIAL = staged AND edited again since. The row menu turns on this: a fully staged file
        // offers Unstage and nothing else, a partial one offers both — and without the flag every
        // staged file claimed to be fully staged, which is the one state where a wrong answer costs
        // you work.
        partial: x !== " " && x !== "?" && y !== " ",
        unstaged: y !== " ",
        x,
        y,
      };
    });
}
// EVERY PROJECT'S FOLDER, FROM THE ONE PLACE THAT KNOWS THEM ALL. A card gets its folder from a
// connected SERVICE that happens to report a root — so a project whose services are down, or that
// never had any, ends up with no folder on screen while the registry has known its root the whole
// time. That is why one project sat there with no tree, no git bar and no commit box while the ones
// beside it were fine: not a different code path, just a card that was never told where it lived.
// THE SHELL'S FOLDERS ARE IN HERE TOO, at the same precedence `projectRoot` gives them: underneath
// the connections, so a connected project's own root still wins. Without them the CLI's
// `projectPlugin` refuses a project added through the window outright ("no folder known for …"),
// which means an agent cannot write a report into the project the human just added — the same bug
// as the blank file tree, one layer down.
//
// Shell rows are checked against DISK before they are offered. The registry is allowed to name a
// path from another machine (`bu1 -> /root/buAPI` does), and a project that is listed here but
// unreadable by every verb downstream is worse than one that was never listed.
// ---------------------------------------------------------------------------------------------
// ANY PATH, FROM ANYWHERE, OPENS — the resolver itself lives in `api/resolvePath.js` so it can be
// tested without standing a server up (`yarn test:api`). It is pure given a root map, and the root
// map is the one thing only the hub has: `projectRoots()` below folds the shell's folders in with
// the connections. Hence a one-line shim rather than a copy — a second root map is a second answer
// to "where is buAPI" that drifts the first time a project moves.
const { resolveAnyPath: resolveIn } = require("./resolvePath");
function resolveAnyPath(raw, hint = "") {
  return resolveIn(raw, hint, projectRoots());
}

// The door. A chip that cannot resolve a reference itself sends the raw string and gets back the
// project and the relative path — or a refusal that says WHY, which is what a dead chip should show
// instead of the word "dead".
function mountResolve(server) {
  server.get("/sv-resolve", (req, res) => {
    try {
      const r = resolveAnyPath(req.query.path, req.query.project || "");
      if (!r) return res.status(400).json({ ok: false, error: "no path given" });
      res.json({ ok: true, ...r });
    } catch (e) {
      res.status(500).json({ ok: false, error: String((e && e.message) || e) });
    }
  });
}

function projectRoots() {
  const out = {};
  try {
    Object.entries(shellProjects()).forEach(([pc, root]) => {
      if (root && fsGit.existsSync(root)) out[pc] = root;
    });
  } catch {
    /* no shell on this machine — the connections below are the whole answer, as before */
  }
  // FIRST CONNECTION WINS, among connections — unchanged. `fromConn` is what keeps that true now
  // that the map is not empty when this loop starts: without it the guard would read "a shell row
  // already claimed this code" as "a connection already did", and the second service on a project
  // would start overwriting the first.
  const fromConn = new Set();
  try {
    ConnectedServices.getAllConnections().forEach((c) => {
      if (c && c.projectCode && c.root && !fromConn.has(c.projectCode)) {
        out[c.projectCode] = c.root;
        fromConn.add(c.projectCode);
      }
    });
  } catch {
    /* an unreadable registry is an empty answer, not a thrown one */
  }
  return out;
}

// THE JANITOR'S CADENCE. `./janitor.js` holds the rules — one abstraction, two offices, and the
// offices stay separate there: retired documents go because somebody retired them, dead pointers go
// because they name a file that is not there. This is only when.
//
// ONCE AT BOOT, THEN EVERY SIX HOURS — his number, and the reason is not cost. Daily was the right
// cadence for a 30-day clock and far too slow for a decision; hourly was my overcorrection. He
// wants the LAG: *"I don't mind seeing that some things are retired before they get deleted."* A
// document that goes the moment it is retired never shows its retired state to anybody, and that
// state is worth reading — so the sweep is slow enough to leave it standing for a while and fast
// enough that the drawer is not a graveyard.
const { collectRetired, sweepDeadPointers } = require("./janitor");
function sweepReports() {
  try {
    const roots = projectRoots();
    Object.entries(roots).forEach(([pc, root]) => {
      const res = collectRetired(root, { projectCode: pc });
      if (res.deleted.length) console.log(`[janitor] ${pc}: collected ${res.deleted.length} retired — ${res.deleted.join(", ")}`);
    });
    // THE SECOND OFFICE, ON ITS OWN RULE — a pointer naming a file that is not there, whatever
    // happened to the file. It runs whether or not office 1 deleted anything, which is the whole
    // point of it not being a side-effect of the delete.
    const rootOf = (rel) => Object.values(roots).find((r) => fsGit.existsSync(path.join(r, rel))) || null;
    const ptr = sweepDeadPointers({ rootOf });
    if (ptr.cleared.length) console.log(`[janitor] cleared ${ptr.cleared.length} dead run pointer(s) — ${ptr.cleared.join(", ")}`);
  } catch { /* a janitor must never take the hub down */ }
}
setTimeout(sweepReports, 15 * 1000); // after boot settles, not during it
setInterval(sweepReports, 6 * 60 * 60 * 1000);

// FILES, SERVED BY THE HUB — the same owner as git, which is the entire point. His question, and it
// was the right one to ask: *"is it better for you to use the hub?"* Yes, for one reason that has
// nothing to do with taste: THE HUB KNOWS EVERY PROJECT'S FOLDER. The shell only knows the projects
// that were added through it, so a project that arrived as a service connection had a folder in the
// registry and no folder in the shell — and got no file tree, no git bar, no commit box, while the
// project beside it had all three. Two lists, one of them incomplete, is what made "it works over
// here and not over there" the shape of this entire day.
// One owner, no fallback, no second path.
const path_ = require("path");
const IGNORE_DIRS = new Set([".git", "node_modules", ".next", "dist", "coverage", ".cache", ".DS_Store"]);
function inside(root, rel) {
  // A path is only servable if it resolves INSIDE the project's folder. Not a formality: `rel` comes
  // from a browser, and `../../` is how a file layer becomes a disk layer.
  const abs = path_.resolve(root, rel || ".");
  const base = path_.resolve(root);
  return abs === base || abs.startsWith(base + path_.sep) ? abs : null;
}
async function readFile(projectCode, { path: rel, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const abs = inside(cwd, rel);
  if (!abs) return { ok: false, error: "outside the project folder" };
  try {
    return { ok: true, path: rel, content: fsGit.readFileSync(abs, "utf8") };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
// `base` = THE CONTENT THE CALLER READ, and the hub honours it because it was already being sent.
// G-129: the stale-tab guard exists in the plugin provider (`writeFile({path, content, base})` →
// `{ conflict, current }`) and `CodePane` has always passed `base: savedContent` — but
// `src/utils/hostFiles.js` destructured `{ path, content }` and dropped it, and this function had no
// such parameter, so every write routed through the hub clobbered silently while the direct
// `Plugin.writeFile` path stayed guarded. A guard that is implemented, fed, and discarded by a layer
// in between is worse than an absent one: nobody is looking for it, and it has no failures to show.
//
// THE SHAPE IS THE PROVIDER'S, NOT A SECOND STORY. `{ conflict: true, current }` is exactly what
// `fileProviders.js` returns and exactly what `CodePane` branches on, so one conflict contract covers
// both write paths and the window needed no change. Inventing a different refusal for this door is
// the mistake of giving a thing its own behaviour when the pattern is already sitting there.
//
// AND THE NO-OP IS TESTED FIRST, as the provider does: saving content identical to disk changes
// nothing, so refusing it would be a new false refusal — and a refusal that leaves a real need unmet
// does not protect the file, it relocates the write to somewhere nothing watches.
//
// Omitting `base` is unchanged behaviour, deliberately: every existing caller keeps working and the
// guard is opt-in by the caller that knows what it read.
async function writeFile(projectCode, { path: rel, content, root, base } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const abs = inside(cwd, rel);
  if (!abs) return { ok: false, error: "outside the project folder" };
  const body = String(content == null ? "" : content);
  try {
    if (base !== undefined && base !== null) {
      let onDisk = null;
      try { onDisk = fsGit.readFileSync(abs, "utf8"); } catch {}
      if (onDisk !== null && onDisk !== body && onDisk !== String(base)) {
        return {
          ok: false,
          conflict: true,
          path: rel,
          current: onDisk,
          error: "that file changed on disk after it was read — the write was refused, not applied",
        };
      }
    }
    fsGit.mkdirSync(path_.dirname(abs), { recursive: true });
    fsGit.writeFileSync(abs, body);
    return { ok: true, path: rel };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
// FIND AND REPLACE, over the paths the search already matched. The window sends the SAME three
// flags it sent to the search, so the preview and the write agree with what the panel is showing;
// the matching itself is `./replaceInFiles.js`, which a suite holds without booting the hub.
//
// `apply` DEFAULTS TO FALSE. The identical call draws the preview and performs the write, so the
// safe one has to be the one you get by saying nothing.
async function replaceFiles(projectCode, opts = {}) {
  const cwd = rootOf(projectCode, opts.root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())), files: [] };
  return replaceLib({ readFile, writeFile }, projectCode, opts);
}

// ── THE MACHINE DOOR lives in ./machineDoors.js — extracted whole so a suite can
// hold its claims without booting the hub; behavior unchanged, this require is the only seam.
const { machinePath, readPath, writePath, deletePath, listPath } = require("./machineDoors");
const { originGate } = require("./originGate");
const { groupByFile } = require("./searchHits");
const { gitGrepLines } = require("./grepStream");
const { replaceInFiles: replaceLib } = require("./replaceInFiles");

async function deleteFile(projectCode, { path: rel, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const abs = inside(cwd, rel);
  if (!abs || abs === path_.resolve(cwd)) return { ok: false, error: "outside the project folder" };
  try {
    fsGit.rmSync(abs, { recursive: true, force: true });
    return { ok: true, path: rel };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
function walkDir(root, dir, out, cap) {
  let entries = [];
  try {
    entries = fsGit.readdirSync(path_.join(root, dir), { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (out.length >= cap) return;
    if (IGNORE_DIRS.has(e.name)) continue;
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) walkDir(root, rel, out, cap);
    else {
      const row = { path: rel };
      // Reports list by TIME ("everyone doesn't even have a time next to it" — scanned, unindexed
      // files carried none). One stat, only for the files whose lists sort by it.
      if (/^\.systemview\/report\..+\.md$/i.test(rel) || rel === ".systemview/reports.index.json") {
        try { row.mtime = fsGit.statSync(path_.join(root, rel)).mtimeMs; } catch {}
      }
      // A COMMENT SIDECAR'S SIZE IS HOW THE UI KNOWS IT IS EMPTY. `commentedPathSet` skips sidecars
      // under 40 bytes (`{"threads":[]}` is 20) and falls back to COUNTING one whose size is
      // unreported — and nothing here ever reported it, so a file with every comment deleted still
      // showed the 💬 mark and still matched the comments filter. His catch: "they all say one
      // comment when there's no comments" (2026-09-19).
      if (/^\.systemview\/code-comments\/.+\.json$/i.test(rel)) {
        try { row.size = fsGit.statSync(path_.join(root, rel)).size; } catch {}
      }
      out.push(row);
    }
  }
}
// ONE FOLDER, NOT THE WHOLE REPO. `walkDir` above answers "every file under here", which is the
// right answer for the `.md` scans and the report flows and the WRONG one for a file tree: on a big
// repo (his buAPI/BUApp) the walk hit the 4000 cap and the alphabetical tail — which is where his
// CHANGED files happened to live — was silently cut off, so the git panel could name a file the
// tree could not show. His words: *"We're an IDE. The folder just doesn't have to load every
// existing file — you can wait till the folder is opened to load its tree."*
//
// So: the immediate children of ONE directory, dirs AND files, each saying which it is. Same ignore
// list, same containment check. Sorted here (folders first, then by name) so the tree does not have
// to re-sort what disk handed back in whatever order it felt like.
function listDirShallow(root, dir) {
  let entries = [];
  try {
    entries = fsGit.readdirSync(path_.join(root, dir), { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    if (IGNORE_DIRS.has(e.name)) continue;
    const rel = dir ? `${dir}/${e.name}` : e.name;
    const isDir = e.isDirectory();
    const row = { name: e.name, path: rel, dir: isDir };
    if (!isDir && /^\.systemview\/report\..+\.md$/i.test(rel)) {
      try { row.mtime = fsGit.statSync(path_.join(root, rel)).mtimeMs; } catch {}
    }
    // and a comment sidecar carries its size, so an emptied one stops counting as a comment
    if (!isDir && /^\.systemview\/code-comments\/.+\.json$/i.test(rel)) {
      try { row.size = fsGit.statSync(path_.join(root, rel)).size; } catch {}
    }
    out.push(row);
  }
  return out.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
}
async function listFiles(projectCode, { dir, root, max, shallow } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())), files: [] };
  const start = dir && dir !== "." ? dir : "";
  if (start && !inside(cwd, start)) return { ok: false, error: "outside the project folder", files: [] };
  const cap = Number(max) || 4000;
  // THE SHALLOW ANSWER IS ADDED, NOT SWAPPED IN. Everything that already asks this verb reads
  // `files` and means "recursively"; changing that under them would move the bug rather than fix it.
  if (shallow) {
    const all = listDirShallow(cwd, start);
    const entries = all.slice(0, cap);
    return { ok: true, dir: start, shallow: true, entries, truncated: all.length > cap };
  }
  const out = [];
  walkDir(cwd, start, out, cap);
  return { ok: true, dir: start, files: out, truncated: out.length >= cap };
}
// SEARCHING BY NAME IS A DIFFERENT QUESTION FROM SEARCHING BY CONTENT, and the lazy tree needs the
// first one. The nav's filter box has always matched PATHS — substring, or `*.ext` — against the
// flat list it held; once the tree only holds what has been opened, filtering that list answers
// "what have I loaded that matches", which looks exactly like "what is in this repo that matches"
// and is not it. `git grep` below cannot stand in: it matches file CONTENT, so typing a filename
// finds everything that imports it and possibly not the file itself.
//
// So the walk happens here, on disk, counting MATCHES against the cap rather than files — a repo
// too big to list is not a repo too big to search, and stopping at 4000 scanned files would
// reintroduce the cut-off tail this whole change exists to remove.
function walkMatches(root, dir, query, out, max) {
  let entries = [];
  try {
    entries = fsGit.readdirSync(path_.join(root, dir), { withFileTypes: true });
  } catch {
    return;
  }
  const ext = query.startsWith("*.") ? query.slice(1).toLowerCase() : null;
  for (const e of entries) {
    if (out.length > max) return;
    if (IGNORE_DIRS.has(e.name)) continue;
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) walkMatches(root, rel, query, out, max);
    else {
      const p = rel.toLowerCase();
      if (ext ? p.endsWith(ext) : p.includes(query)) out.push({ path: rel });
    }
  }
}
async function searchFiles(projectCode, { query, max, root, names, byFile, matchCase, regex, wholeWord } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())), results: [] };
  if (!String(query || "").trim()) return { ok: true, results: [], names: !!names };
  if (names) {
    const cap = Number(max) || 500;
    const out = [];
    // One over the cap, so "there are more" is a fact rather than a guess about a full page.
    walkMatches(cwd, "", String(query).toLowerCase(), out, cap);
    return { ok: true, names: true, results: out.slice(0, cap), truncated: out.length > cap };
  }
  // THE LINE CAP IS NOT THE FILE CAP. Asked by file, the caller's `max` counts FILES, so the lines
  // behind them have to be read first and a common word across a big repo is tens of thousands of
  // them. The ceiling bounds the READ; past it the counts would start to undercount, so the answer
  // says `truncated` rather than quietly reporting a smaller number than the truth.
  const lineCap = byFile ? 20000 : Number(max) || 200;
  const res = await gitGrepLines(cwd, query, { maxLines: lineCap, matchCase, regex, wholeWord });
  // A FAILED SEARCH IS NOT AN EMPTY ONE. This used to answer `results: []` whatever went wrong,
  // so a grep that died reported "nothing contains that text" — a confident lie about the repo.
  if (res.error) return { ok: false, error: res.error, results: [] };
  const parsed = res.lines.map((l) => {
    const m = /^([^:]+):(\d+):([\s\S]*)$/.exec(l);
    return m ? { path: m[1], line: Number(m[2]), text: m[3] } : { path: l, line: 0, text: "" };
  });
  if (byFile) {
    const g = groupByFile(parsed, Number(max) || 300);
    return { ok: true, byFile: true, results: g.files, truncated: g.truncated || res.truncated, total: g.total };
  }
  return { ok: true, results: parsed, truncated: res.truncated };
}

// A SMALL, SHORT CACHE — because the panel polls, and the panel is not alone. Every project card
// polls its own status and state on a timer, and each `gitState` was spawning five git processes
// (branch, upstream, counts, log, rev-list). Six cards on a five-second beat is ~36 git processes
// every five seconds, and the machine feels exactly as you would expect: a stage takes forever and
// nothing looks like it is happening. His words: *"I clicked stage ten minutes ago."*
//
// Reads are cached for a beat and writes clear it, so a stage still shows up instantly — the cache
// only ever collapses the duplicate reads that were racing each other anyway.
// ONE WRITE AT A TIME, PER REPO. Git takes an exclusive index.lock for `add`, `restore`, `commit`;
// two of those at once and the second dies with "Unable to create .git/index.lock". That is not
// hypothetical — he hit it staging while the pollers were mid-read. Reads are cached above; writes
// queue behind each other per folder, which costs nothing and makes the failure impossible.
const gitQueue = new Map();
function serial(cwd, run) {
  const prev = gitQueue.get(cwd) || Promise.resolve();
  const next = prev.then(run, run);
  gitQueue.set(cwd, next.catch(() => {}));
  return next;
}

const gitCache = new Map();
const CACHE_MS = 2500;
const cacheKey = (verb, pc, extra) => `${verb}|${pc}|${extra || ""}`;
function cached(key, run) {
  const hit = gitCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.p;
  const p = Promise.resolve(run());
  gitCache.set(key, { at: Date.now(), p });
  return p;
}
function bustGit(pc) {
  for (const k of [...gitCache.keys()]) if (k.includes(`|${pc}|`)) gitCache.delete(k);
}

// ONE COMMIT, IN FULL — his ask: the log row shows a truncated subject and nothing else, so a
// message with a body (which is most of ours) is unreadable at the only place you go to read it.
//
// SEPARATE from gitState deliberately. The log carries 40 commits; loading every body and file list
// with it would multiply the payload for data nobody is looking at yet. This is fetched when a row
// is actually opened, once, and cached by the caller.
async function showCommit(projectCode, opts = {}) {
  // `rootFor` HAS NEVER EXISTED. This threw a ReferenceError on every call it ever received — from
  // CodebaseNav since the day it was written, and from the chat's commit block the first time a log
  // row was opened (2026-10-14, his click). It was invisible because both callers catch and show
  // the message, so the only symptom was the words "rootFor is not defined" on screen where a
  // commit should be. `rootOf(projectCode, root)` is the real resolver and takes the root itself,
  // not the options object.
  const cwd = rootOf(projectCode, opts.root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const sha = String(opts.sha || "").trim();
  // Anchored, and no dots: a sha is hex, and anything else here is an argument being smuggled into
  // `git show`. `--` would not save us — the value is the REVISION, not a path.
  if (!/^[0-9a-fA-F]{4,40}$/.test(sha)) return { ok: false, error: "bad sha" };
  const SEP = "\u001f";
  const REC = "\u001e";
  const meta = await git(cwd, [
    "show", "--no-patch", "--date=iso",
    `--pretty=format:%H${SEP}%h${SEP}%an${SEP}%ae${SEP}%ad${SEP}%ar${SEP}%P${SEP}%s${SEP}%b${REC}`,
    sha,
  ]);
  if (!meta.ok) return { ok: false, error: meta.err || "no such commit" };
  const [full, short, who, email, date, when, parents, subject, body] =
    String(meta.out || "").split(REC)[0].split(SEP);
  // --numstat, so a row can say +12/−3 per file rather than just naming it. Binary files report
  // "-" for both, which we keep as null rather than coercing to 0 — "unknown" and "no change"
  // are different facts.
  const stat = await git(cwd, ["show", "--numstat", "--format=", sha]);
  const files = String(stat.out || "")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [add, del, path] = line.split("\t");
      return { path, added: add === "-" ? null : +add, removed: del === "-" ? null : +del };
    })
    .filter((f) => f.path);
  return {
    ok: true,
    sha: short, full, who, email, date, when, subject,
    body: (body || "").trim(),
    parents: String(parents || "").trim().split(/\s+/).filter(Boolean),
    files,
    added: files.reduce((n, f) => n + (f.added || 0), 0),
    removed: files.reduce((n, f) => n + (f.removed || 0), 0),
  };
}

// ── THE COMMIT RECORD ────────────────────────────────────────────────────────────────────────
// A COMMIT THAT ALREADY HAPPENED, READ BACK — the other half of `::commit`, which is an offer you
// press. The record is what the press LEFT, and it is a block rather than a document on purpose:
// an agent commits several times against one plan, and a document per commit is a pile he has to
// delete. *"I don't need a report for the commit. Just attach a markdown which generates a block."*
//
// `--no-renames` IS LOAD-BEARING. With rename detection on, `git show --numstat` reports a moved
// file as the pathspec `{old => new}`, which is a display string and not a path: ask the tree for
// it and you get nothing. The record's whole point is that every file in it opens, so a rename is
// reported honestly as a delete and an add, both of which are real paths.
async function commitRecord(projectCode, opts = {}) {
  const cwd = rootOf(projectCode, opts.root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const sha = String(opts.sha || "").trim();
  // Anchored hex: the value is a REVISION, so `--` cannot protect it and anything else here is an
  // argument being smuggled into `git show`.
  if (!/^[0-9a-fA-F]{4,40}$/.test(sha)) return { ok: false, error: "bad sha" };
  const SEP = "\u001f";
  const REC = "\u001e";
  const meta = await git(cwd, [
    "show", "--no-patch", "--date=iso",
    `--pretty=format:%H${SEP}%h${SEP}%an${SEP}%ae${SEP}%ad${SEP}%ar${SEP}%P${SEP}%s${SEP}%b${REC}`,
    sha,
  ]);
  if (!meta.ok) return { ok: false, error: meta.err || "no such commit" };
  const [full, short, who, email, date, when, parents, subject, body] =
    String(meta.out || "").split(REC)[0].split(SEP);
  // HOW FAR BACK IT SITS. *"It should count how far behind it is… if it's the one on the head or
  // the one before."* A record with no distance reads as just "a commit", and the distance is the
  // one fact that changes what undoing it would cost: at the tip it takes only itself, three back
  // it takes three others with it.
  const [stat, names, behind] = await Promise.all([
    git(cwd, ["show", "--numstat", "--no-renames", "--format=", sha]),
    git(cwd, ["show", "--name-status", "--no-renames", "--format=", sha]),
    git(cwd, ["rev-list", "--count", `${sha}..HEAD`]),
  ]);
  // A | M | D per path. Binary files report "-" for both counts, kept as null rather than coerced
  // to 0 — "unknown" and "no change" are different facts and a 0 would read as the second.
  const status = new Map();
  for (const line of String(names.out || "").split("\n")) {
    const [st, path] = line.split("\t");
    if (st && path) status.set(path, st[0]);
  }
  const files = String(stat.out || "")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [add, del, path] = line.split("\t");
      return {
        path,
        status: status.get(path) || "M",
        added: add === "-" ? null : +add,
        removed: del === "-" ? null : +del,
      };
    })
    .filter((f) => f.path);
  return {
    ok: true,
    sha: short, full, who, email, date, when, subject,
    body: (body || "").trim(),
    // `null` rather than 0 when git could not answer — a commit on another branch is not "at the
    // tip", and a confident zero is exactly the kind this system exists to stop.
    behind: behind.ok ? Number(String(behind.out || "").trim()) : null,
    parents: String(parents || "").trim().split(/\s+/).filter(Boolean),
    files,
    added: files.reduce((n, f) => n + (f.added || 0), 0),
    removed: files.reduce((n, f) => n + (f.removed || 0), 0),
  };
}

// ONE FILE AS IT STOOD AT THAT COMMIT, PLUS WHAT THE COMMIT DID TO IT — content and gutter marks,
// never a diff. His standing preference: *"I don't really like seeing the diffs. I actually like
// seeing the files themselves, which has the markers on the side."*
//
// THE COUNTS COME FROM THE DIFF WE PARSED, not from `--numstat`. They disagree, and legitimately:
// a diff's edit script is not unique, so `--unified=0` can find a tighter one than the default
// context does — measured on this repo, numstat said +56 where the zero-context hunks accounted
// for 54. Both are correct about their own run. Taking the header from one and the marks from the
// other would put a number on screen that the marks beneath it contradict.
async function fileAtCommit(projectCode, opts = {}) {
  const cwd = rootOf(projectCode, opts.root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const sha = String(opts.sha || "").trim();
  const rel = String(opts.path || "");
  if (!/^[0-9a-fA-F]{4,40}$/.test(sha)) return { ok: false, error: "bad sha" };
  if (!rel) return { ok: false, error: "a file needs a path" };
  const parents = await git(cwd, ["rev-list", "--parents", "-n", "1", sha]);
  const base = String(parents.out || "").trim().split(/\s+/)[1] || "";
  const [blob, diff, parentBlob] = await Promise.all([
    git(cwd, ["show", `${sha}:${rel}`]),
    // A ROOT COMMIT HAS NO PARENT, so there is nothing to diff against and the empty-tree hash is
    // the standard stand-in — everything in the file is then an addition, which is the truth.
    git(cwd, ["diff", "--unified=0", "--no-renames", base || "4b825dc642cb6eb9a060e54bf8d69288fbee4904", sha, "--", rel]),
    // THE FILE AS IT STOOD ONE COMMIT EARLIER — `parent` is the base the viewer diffs against so the
    // gutter stripes mark exactly the lines THIS commit changed (no parent, or added here, → empty,
    // which reads as all-additions, the truth). It is the version-control lens's `base`, at a sha.
    base ? git(cwd, ["show", `${base}:${rel}`]) : Promise.resolve({ ok: false, out: "" }),
  ]);
  const marks = marksFromDiff(diff.out || "");
  const parent = parentBlob && parentBlob.ok ? parentBlob.out : "";
  // DELETED BY THIS COMMIT: the blob does not exist at `sha`, and that is an answer, not a failure.
  if (!blob.ok) {
    return { ok: true, path: rel, sha, gone: true, content: "", parent, marks: { added: [], removed: [], binary: marks.binary } };
  }
  return {
    ok: true,
    path: rel,
    sha,
    content: blob.out,
    parent,
    marks,
    added: marks.added.length,
    removed: (marks.removed || []).reduce((n, r) => n + r.count, 0),
  };
}

// UNDO A COMMIT — and "undo" here means SOFT RESET, which is the only kind that cannot lose work.
//
// `--soft` moves the branch pointer and touches nothing else: every change the commit carried is
// back in the index, staged, exactly as it was the moment before the press. Nothing is deleted,
// nothing needs recovering, and the next commit can be the same content under a better message.
// `--hard` would throw the work away and is not offered at any level.
//
// A COMMIT THAT IS NOT THE TIP TAKES EVERYTHING ABOVE IT WITH IT, and that is the honest answer
// rather than a refusal. Resetting to `<sha>^` un-commits this commit AND every commit on top of
// it — all of their changes land staged together, which is exactly what he described wanting:
// *"then I'll create one big block and commit them all together."* The caller is told HOW MANY it
// will take so the press is informed; it is not blocked, because he knows what a reset is.
//
// THE REFLOG IS THE FLOOR. Even a mistaken reset is recoverable for weeks, which is why this is a
// button and not a ceremony.
async function undoCommit(projectCode, opts = {}) {
  const cwd = rootOf(projectCode, opts.root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const sha = String(opts.sha || "").trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(sha)) return { ok: false, error: "bad sha" };
  // IS IT EVEN ON THIS BRANCH? Resetting to a commit the branch never contained would move HEAD
  // somewhere he has not been. `merge-base --is-ancestor` answers it before anything moves.
  const reachable = await git(cwd, ["merge-base", "--is-ancestor", sha, "HEAD"]);
  if (!reachable.ok) return { ok: false, error: "that commit is not on this branch" };
  // A ROOT COMMIT HAS NO PARENT, so there is nothing to reset TO. Say so rather than failing with
  // git's own "unknown revision", which reads as a bad sha.
  const parent = await git(cwd, ["rev-parse", "--verify", `${sha}^`]);
  if (!parent.ok) return { ok: false, error: "that is the first commit in the repo — there is nothing behind it" };
  const above = await git(cwd, ["rev-list", "--count", `${sha}..HEAD`]);
  const n = Number(String(above.out || "0").trim()) || 0;
  const res = await serial(cwd, () => git(cwd, ["reset", "--soft", `${sha}^`]));
  if (!res.ok) return { ok: false, error: res.error || "the reset did not run" };
  bustGit(projectCode);
  // WHAT IT ACTUALLY DID, in the numbers the caller will show him — never "done".
  const staged = await git(cwd, ["diff", "--cached", "--name-only"]);
  return {
    ok: true,
    undone: 1 + n,
    alsoAbove: n,
    staged: String(staged.out || "").split("\n").filter(Boolean),
    at: String(parent.out || "").trim().slice(0, 8),
  };
}

async function gitState(projectCode, opts = {}) {
  return cached(cacheKey("state", projectCode, opts.root), () => gitStateRaw(projectCode, opts));
}
async function gitStateRaw(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { repo: false, ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const inside = await git(cwd, ["rev-parse", "--is-inside-work-tree"]);
  if (!inside.ok || inside.out.trim() !== "true") return { repo: false, ok: true };
  const [branch, upstream, counts] = await Promise.all([
    git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]),
    git(cwd, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]),
    git(cwd, ["rev-list", "--left-right", "--count", "HEAD...@{u}"]),
  ]);
  const [ahead, behind] = counts.ok ? counts.out.trim().split(/\s+/).map(Number) : [0, 0];
  // THE LOG RIDES ON gitState — that is where the panel reads it from (`gitState.log`), so a state
  // without it renders "no commits yet" on a repo with thousands. His catch: *"I can't see my git
  // logs like I used to."* Each row needs sha/subject/who/when, and `pushed` so a committed line and
  // a pushed one never look identical — a history you have to verify somewhere else is not a history.
  const up = upstream.ok ? upstream.out.trim() : null;
  const SEP = "\u001f";
  const logRes = await git(cwd, ["log", "-40", `--pretty=format:%h${SEP}%s${SEP}%an${SEP}%ar`]);
  const unpushed = up ? await git(cwd, ["rev-list", `${up}..HEAD`, "--pretty=format:%h", "--no-commit-header"]) : { ok: false, out: "" };
  const ahead_set = new Set(String(unpushed.out || "").split("\n").map((x) => x.trim()).filter(Boolean));
  const log = String(logRes.out || "")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha, subject, who, when] = line.split(SEP);
      return { sha, subject, who, when, ...(up ? { pushed: !ahead_set.has(sha) } : {}) };
    });
  // THE FILE LISTS RIDE ON gitState TOO. The commit block reads `state.staged` and
  // `state.unstaged` straight off this object — same as it reads `state.log` — so returning a state
  // without them renders a clean tree on a repo with 41 changes. Exactly the shape of bug the log
  // had an hour ago, and I fixed that one without asking what ELSE this object is expected to
  // carry. It carries everything the version-control surfaces read; that is what it is for.
  const st = await git(cwd, ["status", "--porcelain=v1", "--untracked-files=all"]);
  const rows = st.ok ? parseStatus(st.out) : [];
  return {
    repo: true,
    ok: true,
    root: cwd,
    branch: branch.ok ? branch.out.trim() : null,
    upstream: up,
    ahead: ahead || 0,
    behind: behind || 0,
    log,
    staged: rows.filter((f) => f.staged),
    unstaged: rows.filter((f) => f.unstaged && f.change !== "untracked"),
    untracked: rows.filter((f) => f.change === "untracked"),
    changed: rows,
  };
}
async function changedFiles(projectCode, opts = {}) {
  return cached(cacheKey("changed", projectCode, opts.root), () => changedFilesRaw(projectCode, opts));
}
async function changedFilesRaw(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())), files: [] };
  const res = await git(cwd, ["status", "--porcelain=v1", "--untracked-files=all"]);
  if (!res.ok) return { ok: false, error: res.error, files: [] };
  return { ok: true, files: parseStatus(res.out) };
}
async function getDiff(projectCode, { path: rel, staged, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  // WHAT THE CALLERS ACTUALLY WANT IS CONTENT, NOT A PATCH. Every diff surface in this app —
  // the ::diff block, the stripes in the editor, the file embed — compares the working file against
  // the committed one itself, so it asks for `{ base, index }`: the two OTHER versions of the file.
  // I had this returning a unified `diff` string, which is a perfectly good answer to a question
  // nobody here asks: `g.base` came back undefined, every stripe and every ::diff block drew
  // nothing, and it read as "interactive markdown is broken". A shape mismatch renders exactly like
  // a dead feature.
  //   base  = HEAD's copy      (git show HEAD:<path>)   — null when the file is new
  //   index = the staged copy  (git show :<path>)       — null when nothing is staged
  // The patch text rides along too, for anything that would rather have it.
  if (!rel) {
    const all = await git(cwd, ["diff", ...(staged ? ["--cached"] : []), "--no-color"]);
    return all.ok ? { ok: true, diff: all.out } : { ok: false, error: all.error, diff: "" };
  }
  const [headRes, indexRes, patch] = await Promise.all([
    git(cwd, ["show", `HEAD:${rel}`]),
    git(cwd, ["show", `:${rel}`]),
    git(cwd, ["diff", ...(staged ? ["--cached"] : []), "--no-color", "--", rel]),
  ]);
  const base = headRes.ok ? headRes.out : null;
  const index = indexRes.ok ? indexRes.out : null;
  return {
    ok: true,
    path: rel,
    base,
    // `head` is the same thing under the older name some callers still use.
    head: base,
    index: index != null && index !== base ? index : null,
    diff: patch.ok ? patch.out : "",
  };
}

async function stageFiles(projectCode, { paths, unstage, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
  if (!list.length) return { ok: false, error: "nothing to stage" };
  const res = await serial(cwd, () => git(cwd, unstage ? ["restore", "--staged", ...list] : ["add", "--", ...list]));
  bustGit(projectCode); // a write makes every cached read wrong at once
  return res.ok ? { ok: true, changed: list } : { ok: false, error: res.error };
}
// STAGE JUST THESE LINES. The pane rebuilds the index copy of the file with only one hunk's edits
// applied (`stagedContentFor`) and hands the bytes here; the working tree is never touched, only
// the index moves: hash the bytes into the object store, then point the index entry at them. Found
// live: this verb was still routed to the SHELL, which has no such thing, so pressing "+ stage" on
// a hunk failed — and the pane blanked the file to show the error.
async function stageHunk(projectCode, { path: rel, content, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  if (!rel || typeof content !== "string") return { ok: false, error: "nothing to stage" };
  const res = await serial(cwd, async () => {
    const hashed = await new Promise((resolve) => {
      const child = execFile("git", ["hash-object", "-w", "--stdin"], { cwd }, (err, stdout, stderr) =>
        resolve(err ? { ok: false, error: String((stderr || err.message || "").trim()).slice(0, 400) } : { ok: true, out: String(stdout || "").trim() }),
      );
      child.stdin.on("error", () => {});
      child.stdin.end(content);
    });
    if (!hashed.ok) return hashed;
    // Keep the entry's mode when it has one (an executable stays executable); a new file is 100644.
    const ls = await git(cwd, ["ls-files", "--stage", "--", rel]);
    // PARENTHESISED, because `&&` binds tighter than `||` and a reader should not have to know
    // that to read the line. The behaviour is unchanged: the match is attempted only when the
    // `ls-files` call succeeded, and an empty array stands in when either half gives nothing.
    const mode = ((ls.ok && /^(\d{6}) /.exec(ls.out.trim())) || [])[1] || "100644";
    return git(cwd, ["update-index", "--add", "--cacheinfo", `${mode},${hashed.out},${rel}`]);
  });
  bustGit(projectCode);
  return res.ok ? { ok: true, path: rel } : { ok: false, error: res.error };
}
// PUSH, HISTORY, SNAPSHOT — the three the callers still needed and I had not written. I moved the
// providers and checked the ones I happened to think of instead of the ones the code actually calls;
// `Plugin.push is not a function` is what that costs, and it surfaced on him pressing a button.
// The list is not a guess: grep every `Plugin.<method>` in the files that now use hostFiles and
// implement exactly that set.
// BRANCHES, FOR THE REVIEW SURFACE — an agent's refinement lands on a branch, and the report's
// blocks (and the nav) need three verbs the namespace never had: what branches exist, move the
// working tree between them, and the LIVE diff of a branch against its base — computed at view
// time, never a frozen patch, so it cannot go stale while the report sits open.
async function branches(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const res = await git(cwd, ["for-each-ref", "refs/heads", "--format=%(refname:short)\u001f%(HEAD)\u001f%(committerdate:iso8601)\u001f%(subject)"]);
  if (!res.ok) return { ok: false, error: res.error };
  const rows = res.out.split("\n").filter(Boolean).map((l) => {
    const [name, head, when, subject] = l.split("\u001f");
    return { name, current: head === "*", when, subject: subject || "" };
  });
  return { ok: true, branches: rows };
}

async function switchBranch(projectCode, { name, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  if (!String(name || "").trim()) return { ok: false, error: "which branch?" };
  // `git switch` refuses rather than clobbers when local changes collide — that refusal IS the
  // answer we surface; nothing here stashes or forces on the user's behalf.
  const res = await serial(cwd, () => git(cwd, ["switch", String(name)]));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, branch: String(name), state: await gitStateRaw(projectCode, { root }) };
}

async function branchDiff(projectCode, { branch, base, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  // IS IT EVEN HERE? Asked for a branch this repo does not have, git answers about the RANGE —
  // `fatal: ambiguous argument 'main...lane/corpus-kind': unknown revision or path not in the
  // working tree` — which reads as a broken base and sent two people hunting the wrong bug. The
  // real answer is simpler and the surface should say it: that branch is in another repository.
  const here = await git(cwd, ["rev-parse", "--verify", "--quiet", `refs/heads/${b}`]);
  if (!here.ok) return { ok: false, error: `${projectCode} has no branch named ${b} — it belongs to another repo` };
  // default base: the repo's default branch (origin/HEAD), falling back to main/master
  let bs = String(base || "").trim();
  if (!bs) {
    const dh = await git(cwd, ["symbolic-ref", "refs/remotes/origin/HEAD"]);
    bs = dh.ok ? dh.out.trim().replace("refs/remotes/origin/", "") : "";
    if (!bs) {
      const m = await git(cwd, ["rev-parse", "--verify", "--quiet", "main"]);
      bs = m.ok ? "main" : "master";
    }
  }
  // three dots: what the BRANCH adds since it forked — the review question — not every way the
  // two have since diverged. The commits ride along because a lane is one piece of work: the
  // review has to SHOW the commit the way a ::commit block does, or accepting it is signing
  // something unread (his ask).
  const [stat, patch, log] = await Promise.all([
    git(cwd, ["diff", "--name-status", `${bs}...${b}`]),
    git(cwd, ["diff", `${bs}...${b}`]),
    git(cwd, ["log", "--format=%h%s", `${bs}..${b}`]),
  ]);
  if (!stat.ok) return { ok: false, error: stat.error };
  const files = stat.out.split("\n").filter(Boolean).map((l) => {
    const [status, ...p] = l.split(/\t/);
    return { status, path: p[p.length - 1] };
  });
  const commits = log.ok
    ? log.out.split("\n").filter(Boolean).map((l) => { const [hash, subject] = l.split(""); return { hash, subject: subject || "" }; })
    : [];
  return { ok: true, branch: b, base: bs, files, patch: patch.ok ? patch.out : "", commits };
}

// LAND (his design) — accept a reviewed branch onto the branch you are STANDING ON, without a
// tour of the lane branch: the commits arrive as themselves (fast-forward when possible, a merge
// commit when histories diverged), which is what keeps branchState's merged-check true afterwards
// — a squash would land the content and leave the history claiming unmerged forever. A conflict
// is a REFUSAL: the merge is unwound (`reset --merge`) and the conflict named; nothing is forced
// and nothing is left half-merged for the user to discover.
async function mergeBranch(projectCode, { branch, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  return serial(cwd, async () => {
    const cur = await git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]);
    if (cur.ok && cur.out.trim() === b) return { ok: false, error: "you are standing on that branch — land it from the branch it should merge into" };
    const res = await git(cwd, ["merge", "--no-edit", b]);
    bustGit(projectCode);
    if (!res.ok) {
      await git(cwd, ["reset", "--merge"]); // unwind — a refusal leaves the tree as it was
      return { ok: false, error: res.error || "merge refused" };
    }
    return { ok: true, merged: b, into: cur.ok ? cur.out.trim() : "" };
  });
}

// THE JANITOR'S VIEW — a lane leaves artifacts: a worktree that auto-cleans only when
// unchanged (a lane ALWAYS changes its worktree), a branch that lives until deleted. These two
// verbs are what lets a panel show "what this lane left behind" instead of leaving it to
// archaeology.
async function worktrees(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const res = await git(cwd, ["worktree", "list", "--porcelain"]);
  if (!res.ok) return { ok: false, error: res.error };
  const rows = [];
  let cur = null;
  for (const line of res.out.split("\n")) {
    if (line.startsWith("worktree ")) { cur = { path: line.slice(9), branch: "", main: false }; rows.push(cur); }
    else if (cur && line.startsWith("branch ")) cur.branch = line.slice(7).replace("refs/heads/", "");
    else if (cur && line === "bare") cur.main = true;
  }
  if (rows.length) rows[0].main = true; // the first entry is the repo's own tree
  return { ok: true, worktrees: rows };
}

// THE RECEIPT — what an agent RECORDED at the moment it brought a lane in, read from the
// lane's own run record. It is not an answer to "is this in the tree"; derivation answers that. It is
// a dated record of an act, for the one case derivation cannot reach: a lane brought in and then built
// upon, whose blobs no longer match and whose patch no longer reverses.
//
// ORDERING, AND IT IS THE WHOLE SAFETY PROPERTY: a receipt NEVER outranks `out`. If the patch applies
// forward cleanly the work is absent, whatever anyone wrote down — so this function returns the
// receipt as data and refuses to touch the verdict. The decision lives in one pure place
// (src/organisms/AgentChat/laneVerdict.js), which is also the only place it is tested.
// ONE WALK, BOTH FIELDS. `laneRecord` finds the lane's run file; the receipt and the STATEMENT both
// live on it, and a second directory scan for the second field would be two readers that can
// disagree about which run belongs to a branch.
function laneRecord(branch) {
  const b = String(branch || "").trim();
  if (!b) return null;
  const dir = path.join(require("os").homedir(), ".autobot", "worklists");
  let names = [];
  try { names = fsGit.readdirSync(dir); } catch { return null; }
  for (const n of names) {
    if (!n.startsWith("run-") || !n.endsWith(".json")) continue;
    try {
      const r = JSON.parse(fsGit.readFileSync(path.join(dir, n), "utf8"));
      if (String(r.source || "") !== `lane:${b}`) continue;
      return { file: path.join(dir, n), rec: r };
    } catch {}
  }
  return null;
}

// WHAT SOMEBODY SAID ABOUT THIS LANE — free text, dated, attributed. His ruling 2026-10-06: the row
// should say what is actually happening, from whoever is doing it, and the derived answer becomes a
// cross-check printed beside it. Derivation was never proof — it called a branch with no commits
// `in · committed`, and a lane applied-then-reversed `can't tell, 4/11`, both of which the actor knew
// exactly and had no way to state.
function laneStatement(branch) {
  const found = laneRecord(branch);
  const st = found && found.rec && found.rec.status;
  return st && typeof st === "object" && st.text ? st : null;
}

// SET IT, OR CLEAR IT. Writing goes through the same run record the row reads, so there is no second
// store to keep in step. An EMPTY text clears — a statement nobody can retract is worse than none,
// which is the hole the receipt had: a bring-in could be recorded and never taken back.
async function laneStatus(projectCode, { branch = "", text = "", tone = "", by = "" } = {}) {
  const found = laneRecord(branch);
  if (!found) return { ok: false, error: `no run record for lane ${branch} — nothing to say it about` };
  const id = String(found.file.split("/").pop() || "").replace(/^run-/, "").replace(/\.json$/, "");
  try {
    const wl = require(path.join(require("os").homedir(), "autobot", "electron", "agents", "worklist.cjs"));
    const t = String(text || "").trim();
    const res = wl.markStatus(id, { text: t, tone, by });
    if (!res) return { ok: false, error: "the run record would not take it" };
    return { ok: true, projectCode, branch, status: res.cleared ? null : res, cleared: !!res.cleared };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

// HIS OWN PRESS LEAVES A RECEIPT — the hole in his card (2026-10-16): *"landed, committed work still
// sat in the strip because clearing a row is a separate act from landing, and `lanes remove` REFUSED
// four provably-landed lanes with can't tell."*
//
// Both halves of that were one missing write. An AGENT bringing a lane in records the act (the lanes
// verb demands it), and the removal door already accepts `unknown + receipt` because derivation
// decays within minutes of the files moving on. But the BranchBlock's own presses — land, apply,
// fast-forward — recorded nothing at all, so the lanes HE landed himself were precisely the ones with
// no receipt to fall back on. The verdict decayed to "can't tell" and the door refused work that he
// had personally landed, which is how he ended up clearing them by hand.
//
// THE BASE IS RESOLVED HERE, NOT PASSED IN. Every receipt written before 2026-10-10 stored a BRANCH
// NAME (`main`, `ElementLocator`) because the caller read gitState.branch — a name that moves, so the
// receipt could never be verified against anything. HEAD is a fact on this disk and this is the thing
// standing on the disk; the browser is not asked.
//
// IT IS A RECORD, NOT A VERDICT. Written at the moment of the act, dated, attributed to `you` when a
// press made it — and `laneVerdict` still refuses to let any receipt outrank `out`. Nothing here can
// make a lane look landed when the patch proves it absent.
async function laneBroughtIn(projectCode, { branch = "", by = "you", root } = {}) {
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which lane? pass its branch" };
  const found = laneRecord(b);
  if (!found) return { ok: false, error: `no run record for lane ${b} — a branch nobody registered has no receipt to write on` };
  const id = String(found.file.split("/").pop() || "").replace(/^run-/, "").replace(/\.json$/, "");
  const cwd = rootOf(projectCode, root);
  let base = "";
  if (cwd) {
    const head = await git(cwd, ["rev-parse", "HEAD"]);
    if (head.ok) base = head.out.trim().slice(0, 40);
  }
  try {
    const wl = require(path.join(require("os").homedir(), "autobot", "electron", "agents", "worklist.cjs"));
    const res = wl.markBroughtIn(id, { base, repo: projectCode, by: String(by || "you").slice(0, 80) });
    if (!res) return { ok: false, error: "the run record would not take it" };
    return { ok: true, projectCode, branch: b, broughtIn: res };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function laneReceipt(branch) {
  const b = String(branch || "").trim();
  if (!b) return null;
  const found = laneRecord(b);
  const got = found && found.rec && found.rec.broughtIn;
  if (got && typeof got === "object" && got.ts) return got;
  return null;
}

async function branchState(projectCode, { branch, base, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  let bs = String(base || "").trim();
  if (!bs) {
    // THE BASE IS THE LINE THE TREE IS ON, not origin/HEAD. In a repo whose remote default is an
    // ancient branch (autobot: origin/HEAD → 2023's master), origin/HEAD makes every comparison
    // nonsense — the question this verb answers is "is this branch's work in THE TREE IN FRONT OF
    // YOU", and that tree is HEAD's.
    const cur = await git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]);
    bs = cur.ok && cur.out.trim() && cur.out.trim() !== "HEAD" ? cur.out.trim() : "HEAD";
  }
  const exists = await git(cwd, ["rev-parse", "--verify", "--quiet", b]);
  if (!exists.ok) return { ok: true, branch: b, exists: false, merged: false };
  // merged = no commits on the branch that the base lacks
  const ahead = await git(cwd, ["rev-list", "--count", `${bs}..${b}`]);
  const merged = ahead.ok && ahead.out.trim() === "0";
  // BROUGHT IN WITHOUT A MERGE (delegation's bring-in) — the owner applies a lane's diff into the
  // tree (`git diff base..lane | git apply`), so ancestry never learns and `merged` stays false
  // forever about work that is entirely present. The confirm then warns "real work dies with it"
  // — a surface testifying against the disk. So read the DISK: for every file the branch changed,
  // does the tree hold the branch's content right now? Blob hashes, not `git diff` — an applied
  // NEW file is untracked, and diff-against-worktree cannot see untracked paths, so it would call
  // the one case this exists for "missing".
  // A LANE THAT NEVER COMMITTED STILL HAS WORK, AND THE ROW HAS TO SEE IT (2026-10-04, his catch).
  // `base...branch` is empty for such a lane, so `merged` came back true, the `!merged` block below
  // was skipped, and `committed` was answered by `st.merged` WITHOUT EVER LOOKING AT THE FILES. The
  // row read `in · committed` while the work sat in his tree as changes. The word was right — it
  // means "brought in as a commit, not as changes" — but nothing had asked the disk.
  //
  // So when the branch holds nothing, read the lane's WORKTREE instead: it is where that work lives,
  // and it answers both halves. Its `status` gives the paths; hashing its copy of each path gives the
  // content to compare against this tree. No blob exists on the branch to compare — that is exactly
  // what "did not commit" means — so the worktree is not a fallback, it is the only honest source.
  let loose = null;
  if (merged) {
    const wt = await git(cwd, ["worktree", "list", "--porcelain"]);
    let dir = "";
    if (wt.ok) {
      let cur = "";
      for (const line of wt.out.split("\n")) {
        if (line.startsWith("worktree ")) cur = line.slice(9).trim();
        else if (line.trim() === `branch refs/heads/${b}` && cur !== cwd) dir = cur;
      }
    }
    if (dir) {
      const st2 = await git(dir, ["status", "--porcelain"]);
      const paths = !st2.ok ? [] : st2.out.split("\n").filter(Boolean)
        .map((l) => l.slice(3).trim()).filter((x) => x && !x.includes(" -> "));
      if (paths.length) loose = { dir, entries: paths.map((path) => ({ status: "M", path })) };
    }
  }
  let applied;
  if (!merged || loose) {
    const ns = loose ? { ok: true, out: "" } : await git(cwd, ["diff", "--name-status", `${bs}...${b}`]);
    const entries = loose ? loose.entries : !ns.ok ? [] : ns.out.split("\n").filter(Boolean).map((l) => {
      const [status, ...p] = l.split(/\t/);
      return { status: status[0], path: p[p.length - 1] };
    });
    if (entries.length) {
      const nfs = require("fs"); const npath = require("path");
      const blobOf = {};
      if (loose) {
        // THE WANTED CONTENT IS THE WORKTREE'S, hashed the same way. `ls-tree` would answer about the
        // branch, and the branch is precisely what this lane has not written to.
        const h = await git(loose.dir, ["hash-object", "--", ...entries.map((e) => e.path)]);
        const want = h.ok ? h.out.split("\n").filter(Boolean) : [];
        entries.forEach((e, i) => { if (want[i]) blobOf[e.path] = want[i]; });
      } else {
        const lt = await git(cwd, ["ls-tree", "-r", "-z", b, "--", ...entries.map((e) => e.path)]);
        if (lt.ok) for (const rec of lt.out.split("\0").filter(Boolean)) {
          const m = rec.match(/^\d+ blob ([0-9a-f]+)\t([\s\S]*)$/);
          if (m) blobOf[m[2]] = m[1];
        }
      }
      // one hash-object call for every file that exists on disk, hashes come back in order
      const onDisk = entries.filter((e) => blobOf[e.path] && nfs.existsSync(npath.join(cwd, e.path)));
      const hashes = onDisk.length ? await git(cwd, ["hash-object", "--", ...onDisk.map((e) => e.path)]) : { ok: true, out: "" };
      const got = hashes.ok ? hashes.out.split("\n").filter(Boolean) : [];
      const diskHash = {};
      onDisk.forEach((e, i) => { diskHash[e.path] = got[i] || ""; });
      let matching = 0;
      for (const e of entries) {
        const want = blobOf[e.path];
        if (!want) { if (!nfs.existsSync(npath.join(cwd, e.path))) matching++; continue; } // deleted in the branch → gone from the tree
        if (diskHash[e.path] === want) matching++;
      }
      applied = { inTree: matching === entries.length, matching, total: entries.length };
      // DRIFT-TOLERANT CONTAINMENT. A bring-in that 3-way-merged over newer code leaves the
      // lane's CHANGES in the tree but not its exact blobs — blob equality alone would call the
      // most normal bring-in "not in". Git's own test for "is this patch applied": the patch
      // reverses cleanly. Only consulted when blobs already said no.
      if (!applied.inTree) {
        const patch = await git(cwd, ["diff", `${bs}...${b}`]);
        if (patch.ok && patch.out.trim()) {
          const tmp = npath.join(require("os").tmpdir(), `sv-applied-${process.pid}-${Date.now()}.patch`);
          try {
            nfs.writeFileSync(tmp, patch.out);
            const rev = await git(cwd, ["apply", "--reverse", "--check", "--whitespace=nowarn", tmp]);
            if (rev.ok) applied = { ...applied, inTree: true, how: "patch" };
            else {
              // PROOF OF ABSENCE, symmetric to the proof of presence. If the patch applies FORWARD
              // cleanly, the work is definitely not in this tree — there is nothing of it here to
              // collide with. That is the only way to be sure of a NO.
              const fwd = await git(cwd, ["apply", "--check", "--whitespace=nowarn", tmp]);
              applied = { ...applied, provenNotIn: !!fwd.ok };
            }
          } catch {} finally { try { nfs.unlinkSync(tmp); } catch {} }
        }
      }
      // THREE STATES, NOT TWO — and the third one is why this exists (found 2026-10-02, on my own
      // feature). `lane/hooks-end-of-turn` was brought in and committed, then the files it touched
      // were rewritten on top of it. Its blobs no longer match and its patch no longer reverses, so
      // the check said "not brought in" about work that was already in — and I was one step from
      // re-applying it. Neither direction being clean does not mean absent; it means the tree has
      // MOVED ON since the lane was cut, and the only honest word for that is unknown. Saying "out"
      // invites a duplicate apply; saying "in" invites deleting a branch whose work is missing.
      applied.verdict = applied.inTree ? "in" : applied.provenNotIn ? "out" : "unknown";
      // attached as DATA, never as an input to the verdict above
      const receipt = laneReceipt(b);
      if (receipt) applied.broughtIn = receipt;
      // IN THE TREE IS TWO STATES, AND THEY ARE DIFFERENT LEVELS OF SAFE (his call). Committed:
      // the work is in history and deleting the lane can never lose it. Uncommitted: the work is
      // in FILES only, so once the branch goes the tree is the sole copy — one `checkout .` from
      // gone. One word covering both is the surface being vague exactly where it was built to be
      // precise. `status --porcelain` over the branch's own paths answers it in one call and
      // covers both shapes of dirty: tracked edits and untracked new files.
      if (applied.inTree) {
        const dirty = await git(cwd, ["status", "--porcelain", "--", ...entries.map((e) => e.path)]);
        applied.committed = dirty.ok && !dirty.out.trim();
      }
    }
  }
  return { ok: true, branch: b, exists: true, merged, base: bs, ...(applied ? { applied } : {}) };
}

// EVERY LANE AND WHERE ITS WORK STANDS — one call, answered where the git already is.
//
// The RFC proposed this as an AMBIENT field so a hook could gate on it declaratively. I argued myself
// out of it: ambient fields are stamped on EVERY event, and deciding `out` needs a forward-apply per
// lane plus the repo-for-a-branch lookup that lives in this hub — git work and a cross-process hop in
// the hot path, for a number consulted once a day. So the nudge fires on `idle` and the agent asks
// THIS, which is proof rather than recall and costs nothing until somebody wants it.
async function lanes(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const res = await git(cwd, ["branch", "--list", "lane/*", "--format=%(refname:short)"]);
  const names = res.ok ? res.out.split("\n").map((x) => x.trim()).filter(Boolean) : [];
  const out = [];
  for (const branch of names) {
    const st = await branchState(projectCode, { branch, root });
    if (!st || st.ok === false) continue;
    const a = st.applied || {};
    out.push({
      branch,
      // ONE ANSWER PER LANE, and it must be the row's answer. This verb used to report a merged
      // branch as `verdict: "in"` with `committed` falling through to false, because a merged
      // branch has no `applied` to read it from — so `lane/lane-receipts`, a branch holding
      // NOTHING, came back "the work is in the tree, uncommitted" while laneVerdict() called the
      // same lane "committed". Two doors disagreeing about whether it is safe to delete work is
      // the one failure this whole feature exists to prevent, and I built it by answering the
      // question twice. `merged` means the base lacks nothing of this branch: in, and in history.
      // `merged` no longer answers alone: a branch with no commits is trivially merged, and for one
      // of those `applied` now carries the real reading taken off the lane's worktree. Prefer it.
      verdict: a.verdict || (st.merged ? "in" : "unknown"),
      // THE DIRTY CHECK IS THE ONLY THING THAT MAY SAY "committed". It means brought in as a COMMIT
      // rather than as changes, so it has to come from `status` over the lane's own paths — never
      // from ancestry, which cannot see whether his tree is dirty.
      committed: a.verdict ? a.committed === true : st.merged,
      matching: a.matching || 0,
      total: a.total || 0,
      broughtIn: a.broughtIn || null,
      // THE HEADLINE WHEN SOMEBODY SET ONE. null, never undefined — a surface must be able to render
      // "nobody has said", which is the ordinary case and reads very differently from a verdict.
      status: laneStatement(branch) || null,
    });
  }
  // `notIn` is the count the nudge exists for: PROVEN absent, so no guessing is involved.
  return { ok: true, projectCode, lanes: out, notIn: out.filter((l) => l.verdict === "out").length };
}

// THE USER'S CLEANUP — pressed on a lane row after its confirm, never run
// quietly by an agent. Both verbs REFUSE rather than force: a worktree with uncommitted changes
// and an unmerged branch each need `force: true`, which only the confirm that told the user so
// sends. The refusal text is the answer we surface.
// WHICH REPO IS THIS BRANCH IN? A lane row lives in the chat of the project whose session spawned
// it, but the lane's WORK can be in another repo entirely — mine ran in autobot while their rows sat
// in systemview's chat. The run record does not say: its keys are owner/items/source/session, and
// `source: "lane:<branch>"` carries a branch name and nothing else. So every git verb the row
// offered went to the wrong repository, where the three-dot range `main...lane/corpus-kind` is an
// unknown revision — the branch is simply not there (2026-09-20, live).
//
// ASKED OF DISK, NOT OF THE AGENT. The alternative was to have each lane record its project, which
// would fix the next lane and none of the ones already on disk, and would make the row's correctness
// depend on a subagent remembering to say so. A branch either exists in a repo or it does not; that
// is a fact the hub can read. First match wins, and a repo that also has a WORKTREE checked out on
// that branch wins over one that merely has the ref, which is the tie-break that matters for lanes.
// TYPING INTO A TERMINAL HE ALREADY OPENED — RFC pending, built at his ask (2026-09-21).
//
// The point is narrow and it is what makes this safe enough to exist: an agent cannot OPEN a
// terminal here, cannot name a host, cannot authenticate. It can only type into a session a human
// already started and already granted. He is SSH'd into his remote box; the agent inherits that
// keyboard rather than being handed credentials. No terminal, no door.
//
// The transport is `screen`, which the harness already uses for every terminal tab — detached
// sessions named `autobot-<project>_<sessionId>`. `screen -X stuff` sends keystrokes into a running
// session without attaching, so nothing steals his view and his own client keeps working.
//
// THE GATE IS THE FILE (api/terminalGrants.js), not the caller. This module surface is reachable by
// every agent in every room, so a check that lived in the browser would be no check at all.
function screenSessionFor(session) {
  const s = String(session || "").trim();
  if (!s) return null;
  const res = require("child_process").spawnSync("screen", ["-ls"], { encoding: "utf8" });
  const lines = String((res && res.stdout) || "").split("\n");
  const hit = lines.map((l) => (l.match(/^\s*(\d+\.[^\s]+)/) || [])[1]).filter(Boolean)
    .find((name) => name.endsWith(`_${s}`));
  return hit || null;
}

// RUN A COMMAND AND COME BACK WITH THE ANSWER — the shape an agent already knows.
//
// The first cut of this made typing and reading two calls, and I defended the split as something to
// document. His answer: *"I don't want it to be different between them using this and them using a
// terminal."* He is right, and the split was not a fact about terminals — it was a missing wrapper.
// Every agent alive has a Bash tool whose contract is: send a command, get stdout and an exit code.
// Anything else invites the failure this system cares most about — reporting a success nobody
// observed, because the write returned ok and the read never happened.
//
// THE POLLING LIVES HERE. Waiting on the server costs wall-clock; waiting in an agent costs TURNS,
// and a turn is the expensive unit. So this types, watches, and returns once — one call in, output
// and exit code out.
//
// HOW THE ANSWER IS FOUND: the command is wrapped in markers and read back off `screen -X hardcopy`,
// which dumps the visible screen as plain text (no escape codes). The exit marker carries `$?`, so
// the code is the shell's own, not an inference from output. A command that stops to ask something
// never prints its marker — that returns "still running" with what is on screen, the same way a
// Bash tool's timeout does.
//
// STDOUT AND STDERR ARE ONE STREAM. A pty has no second channel; that is the price of a real
// terminal, and what it buys is that things like a build print progress instead of detecting a pipe.
function hardcopyOf(name, withScrollback = false) {
  const os = require("os");
  const cp = require("child_process");
  const out = path.join(os.tmpdir(), `sv-hardcopy-${process.pid}.txt`);
  try { fsGit.unlinkSync(out); } catch {}
  // `-h` TAKES THE SCROLLBACK TOO, and it is not a nicety. Without it `hardcopy` dumps only what is
  // VISIBLE, so a long answer comes back with its top silently cut — a `git status` that scrolled
  // would return as though the files above the fold were not modified. An agent reading that would
  // report something it never saw, which is the one failure this whole surface exists to prevent.
  // TWO DIFFERENT READS, AND THE SECOND ONE IS RARE. Polling asks for the VISIBLE screen, which is
  // where a fresh marker always lands and is a screenful to read; the scrollback (`-h`) is pulled
  // ONCE, on the poll that actually finds the marker, and only then to recover output that scrolled
  // off. The first cut asked for the scrollback every 250ms — thousands of lines re-read hundreds of
  // times to answer "has it finished yet", which costs no tokens and is still stupid work.
  cp.spawnSync("screen", ["-S", name, "-p", "0", "-X", "hardcopy", ...(withScrollback ? ["-h"] : []), out], { encoding: "utf8" });
  try {
    return fsGit.readFileSync(out, "utf8");
  } catch {
    return "";
  } finally {
    try { fsGit.unlinkSync(out); } catch {}
  }
}

async function terminalRun(_projectCode, { session, agent, command, timeoutMs = 120000 } = {}) {
  const s = String(session || "").trim();
  const who = String(agent || "").trim();
  const cmd = String(command || "").trim();
  if (!s) return { ok: false, error: "which terminal?" };
  if (!who) return { ok: false, error: "say which agent is running this — the grant is per agent" };
  if (!cmd) return { ok: false, error: "nothing to run" };
  const granted = termGrants.grantedAgent(s);
  if (!granted) return { ok: false, error: `no agent is allowed to type in ${s} — the toggle on that terminal is off` };
  if (granted !== who) return { ok: false, error: `${s} is granted to ${granted}, not ${who}` };
  const name = screenSessionFor(s);
  if (!name) return { ok: false, error: `no live shell for ${s} — open that terminal first` };

  // WHAT HE WATCHES IS THE COMMAND, NOT THE WRAPPER. The first cut sent the command base64'd inside
  // an eval with begin/end markers — it worked, and what he saw in his own terminal was a broken
  // line of gibberish next to his prompt. He is meant to be able to WATCH an agent work here; a
  // transport that makes the shell unreadable defeats the feature it is serving.
  //
  // So the command goes in verbatim, exactly as a person would type it, and one short line follows
  // it carrying `$?`. His terminal reads normally. The marker is the only thing that is ours, and it
  // is one line at the end.
  //
  // `\\n` IS TWO CHARACTERS HERE, deliberately: it has to reach the shell as a backslash and an n
  // for printf to turn it into a newline. Writing a real newline into the keystrokes is what broke
  // the line across his prompt the first time.
  // THE MARKER CARRIES THE CONTEXT, NOT JUST THE CODE (his catch). An agent that gets back only
  // output and an exit code still has to ASK where it is — and on a terminal that may or may not be
  // SSH'd into a remote box, "where am I" is the difference between reading the droplet's logs and
  // reading this laptop's while reporting them as the droplet's. The shell knows both already; one
  // more printf field is free, and because the SHELL answers, an SSH'd session reports the REMOTE
  // host and the remote cwd. No labels to set and none to go stale.
  const tag = `sv${Date.now().toString(36)}`;
  // `~~` RATHER THAN A TAB. The first cut separated the fields with \t and they came back as one
  // string: `hardcopy` dumps the RENDERED screen, so a tab is already spaces by the time it is read.
  // Anything the terminal draws differently than it receives is not a delimiter.
  const line = `${cmd}; printf '${tag}:%s~~%s~~%s\\n' "$?" "$PWD" "\${HOSTNAME:-$(hostname)}"`;
  const sent = require("child_process").spawnSync("screen", ["-S", name, "-p", "0", "-X", "stuff", `${line}\n`], { encoding: "utf8" });
  if (sent.status !== 0)
    return { ok: false, error: (sent.stderr || "screen refused the keystrokes").trim().slice(0, 200) };

  // READING IT BACK. The marker line is the end; the start is the ECHO of the command itself, which
  // is how a human reads a terminal too — everything between what you typed and the next prompt.
  const ended = `${tag}:`;
  const lastCmdLine = String(cmd).split("\n").pop();
  const deadline = Date.now() + Math.max(1000, Math.min(600000, Number(timeoutMs) || 120000));
  let screenText = "";
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 250));
    screenText = hardcopyOf(name);
    // The LAST marker that is not the echo of the line we just sent — the echo contains the tag
    // inside a printf, the real one is a line that STARTS with it.
    let lines = screenText.split("\n");
    let endIdx = -1;
    for (let i = lines.length - 1; i >= 0; i -= 1)
      if (lines[i].startsWith(ended)) { endIdx = i; break; }
    if (endIdx === -1) continue;
    // FOUND IT — now, and only now, re-read WITH the scrollback, so a long answer whose top scrolled
    // off the visible screen comes back whole.
    screenText = hardcopyOf(name, true) || screenText;
    lines = screenText.split("\n");
    endIdx = -1;
    for (let i = lines.length - 1; i >= 0; i -= 1)
      if (lines[i].startsWith(ended)) { endIdx = i; break; }
    if (endIdx === -1) continue;
    const fields = String(lines[endIdx].slice(ended.length)).split("~~");
    const code = parseInt(String(fields[0] || "").trim(), 10);
    const cwd = String(fields[1] || "").trim() || null;
    const host = String(fields[2] || "").trim() || null;
    // THE START IS THE ECHO'S TAIL, NOT THE COMMAND TEXT. Matching the command was the obvious
    // thing and it broke on his very first real use: a two-line prompt wrapped the echoed line, so
    // no single row contained the whole command and the output came back carrying his prompt. The
    // TAG is in the echo too — and whichever row it lands on when wrapped is the last row before
    // the output begins, which is exactly the anchor we want.
    // THE LAST ROW OF THE ECHO, NOT THE FIRST. His prompt is two lines and wraps the echoed command
    // across several rows; anchoring on the row that carries the TAG left every row after it — the
    // tail of the printf — sitting above the real output as though the command had printed it. The
    // echo's final row is the one ending in the closing `"$?" "$PWD" ...`, so walk forward from the
    // tag row while the rows are still part of that same echo.
    let startIdx = -1;
    for (let i = endIdx - 1; i >= 0; i -= 1)
      if (lines[i].includes(tag)) { startIdx = i; break; }
    if (startIdx !== -1)
      while (startIdx + 1 < endIdx && /HOSTNAME|\$\?|\$PWD|hostname\)/.test(lines[startIdx + 1]))
        startIdx += 1;
    if (startIdx === -1)
      for (let i = endIdx - 1; i >= 0; i -= 1)
        if (lastCmdLine && lines[i].includes(lastCmdLine)) { startIdx = i; break; }
    const output = lines
      .slice(startIdx === -1 ? Math.max(0, endIdx - 40) : startIdx + 1, endIdx)
      .join("\n")
      .replace(/^\n+/, "")
      .replace(/\s+$/, "");
    // A CAP, AND IT SAYS SO. Scrollback can be thousands of lines; silently returning the first
    // 200 would be the same lie in a different direction, so a trimmed answer announces itself.
    const MAX = 20000;
    const trimmed = output.length > MAX
      ? `…[${output.length - MAX} characters trimmed from the start]…\n${output.slice(-MAX)}`
      : output;
    return { ok: true, session: s, agent: who, command: cmd, exit: Number.isFinite(code) ? code : null, cwd, host, output: trimmed };
  }
  // NOT A FAILURE — a command that is still going, or one waiting on an answer. Say which is not
  // knowable from here, so say what IS: it has not finished, and this is what the screen shows.
  return {
    ok: true,
    session: s,
    agent: who,
    command: cmd,
    running: true,
    exit: null,
    output: String(screenText || "").replace(/\s+$/, ""),
    note: "still running — no exit marker yet. It may be working, or waiting for an answer typed into the terminal.",
  };
}

async function terminalGrants() {
  return { ok: true, grants: termGrants.grants() };
}

async function setTerminalGrant(_projectCode, { session, agent, by, on = true } = {}) {
  return termGrants.setGrant({ session, agent, by, on });
}

// WHAT THE AGENT CALLS. It says who it is; the file says who may. A mismatch is a refusal with the
// reason in it, because "nothing happened" is the worst possible answer to a command you believed
// you sent.
async function terminalType(_projectCode, { session, agent, text, enter = true } = {}) {
  const s = String(session || "").trim();
  const who = String(agent || "").trim();
  const body = String(text == null ? "" : text);
  if (!s) return { ok: false, error: "which terminal?" };
  if (!who) return { ok: false, error: "say which agent is typing — the grant is per agent" };
  if (!body) return { ok: false, error: "nothing to type" };
  const granted = termGrants.grantedAgent(s);
  if (!granted) return { ok: false, error: `no agent is allowed to type in ${s} — the toggle on that terminal is off` };
  if (granted !== who) return { ok: false, error: `${s} is granted to ${granted}, not ${who}` };
  const name = screenSessionFor(s);
  if (!name) return { ok: false, error: `no live shell for ${s} — open that terminal first` };
  // `stuff` takes the string verbatim; the newline is what makes it a command rather than a draft,
  // and it is separable because reviewing a line before it runs is a thing he may want.
  // `-p 0` IS NOT OPTIONAL, and leaving it off is a silent success: screen 4.00.03 (the build macOS
  // ships) accepts `-X stuff` without a window selected, exits 0, and delivers the keystrokes
  // nowhere. Verified live — the command reported ok and the file it would have written never
  // appeared. An agent would have every reason to believe it had run.
  const res = require("child_process").spawnSync("screen", ["-S", name, "-p", "0", "-X", "stuff", enter ? `${body}\n` : body], { encoding: "utf8" });
  if (res.status !== 0)
    return { ok: false, error: (res.stderr || "screen refused the keystrokes").trim().slice(0, 200) };
  return { ok: true, session: s, screen: name, agent: who, typed: body, enter: !!enter };
}

async function branchOwner(_projectCode, { branch } = {}) {
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  const roots = projectRoots();
  let refOnly = null;
  for (const [pc, root] of Object.entries(roots)) {
    const has = await git(root, ["rev-parse", "--verify", "--quiet", `refs/heads/${b}`]);
    if (!has.ok) continue;
    const wt = await git(root, ["worktree", "list", "--porcelain"]);
    if (wt.ok && new RegExp(`^branch refs/heads/${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m").test(wt.out))
      return { ok: true, projectCode: pc, root, worktree: true };
    if (!refOnly) refOnly = { ok: true, projectCode: pc, root, worktree: false };
  }
  return refOnly || { ok: false, error: `no project here has a branch named ${b}` };
}

async function removeWorktree(projectCode, { path: wt, root, force } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const p = String(wt || "").trim();
  if (!p) return { ok: false, error: "which worktree?" };
  const args = ["worktree", "remove", ...(force ? ["--force"] : []), p];
  const res = await serial(cwd, () => git(cwd, args));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, removed: p };
}

async function deleteBranch(projectCode, { name, root, force } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(name || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  // -d refuses an unmerged branch; -D is only sent by a confirm that said "not merged" out loud
  const res = await serial(cwd, () => git(cwd, ["branch", force ? "-D" : "-d", b]));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, deleted: b };
}

// BRING OVER AS CHANGES (his ask) — the review-first accept: apply the branch's commits to the
// working tree WITHOUT committing, standing right where you are. The work arrives as uncommitted
// changes — file list, per-file diffs, the user's own commit on top — because on the branch it is
// already committed and there is nothing left to review as changes. Conflict or dirty-tree
// refusals are unwound (`cherry-pick --abort`, then `reset --merge` as the belt-and-braces) and
// surfaced; nothing is half-applied.
async function applyBranch(projectCode, { branch, base, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(branch || "").trim();
  if (!b) return { ok: false, error: "which branch?" };
  let bs = String(base || "").trim();
  if (!bs) {
    const dh = await git(cwd, ["symbolic-ref", "refs/remotes/origin/HEAD"]);
    bs = dh.ok ? dh.out.trim().replace("refs/remotes/origin/", "") : "main";
  }
  return serial(cwd, async () => {
    const res = await git(cwd, ["cherry-pick", "--no-commit", `${bs}..${b}`]);
    bustGit(projectCode);
    if (!res.ok) {
      await git(cwd, ["cherry-pick", "--abort"]).catch(() => {});
      await git(cwd, ["reset", "--merge"]).catch(() => {});
      return { ok: false, error: res.error || "could not apply the branch's changes" };
    }
    // leave nothing staged-by-surprise: the changes sit in the tree for HIS review and commit
    await git(cwd, ["reset"]);
    return { ok: true, applied: b };
  });
}

// FAST-FORWARD LAND (his ask) — accepting from ON the branch: bring the base up to here without
// checking it out. `git fetch . <branch>:<base>` moves the base ref only when it is a clean
// fast-forward and refuses otherwise ("non-fast-forward") — which is the honest answer: the base
// moved since the fork, go stand on it and land with a real merge.
async function fastForward(projectCode, { branch, to, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const b = String(branch || "").trim();
  const t = String(to || "").trim();
  if (!b || !t) return { ok: false, error: "which branch, onto which?" };
  const res = await serial(cwd, () => git(cwd, ["fetch", ".", `${b}:${t}`]));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error || "fast-forward refused" };
  return { ok: true, forwarded: t, to: b };
}

async function push(projectCode, { root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const up = await git(cwd, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  // No upstream is not a failure to hide — it is the one case where push needs to say what it will
  // do (create the branch there) rather than silently doing it.
  const args = up.ok ? ["push"] : ["push", "-u", "origin", "HEAD"];
  const res = await serial(cwd, () => git(cwd, args));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error };
  // `pushed` is what the block checks before choosing between a success line and a reason — absent,
  // it fell through to "nothing to push" on a push that had just worked. And `state` is what
  // refreshes the ahead count, which is what decides whether Push is offered at all.
  const state = await gitStateRaw(projectCode, { root });
  return {
    ok: true,
    pushed: true,
    ahead: state.ahead || 0,
    output: String(res.out || "").trim() || "pushed",
    state,
  };
}
// Commits that touched one path — the file's own history, newest first.
async function fileHistory(projectCode, { path: rel, limit, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())), commits: [] };
  const SEP = "\u001f";
  const res = await git(cwd, [
    "log", `-${Number(limit) || 20}`, `--pretty=format:%h${SEP}%s${SEP}%an${SEP}%ar`, "--", rel || ".",
  ]);
  if (!res.ok) return { ok: false, error: res.error, commits: [] };
  return {
    ok: true,
    commits: String(res.out || "").split("\n").filter(Boolean).map((line) => {
      const [sha, subject, who, when] = line.split(SEP);
      return { sha, subject, who, when };
    }),
  };
}
// One file as it was AT a commit — what the history rows open into.
async function readSnapshot(projectCode, { path: rel, sha, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  if (!rel || !sha) return { ok: false, error: "a snapshot needs a path and a sha" };
  const res = await git(cwd, ["show", `${sha}:${rel}`]);
  return res.ok ? { ok: true, path: rel, sha, content: res.out } : { ok: false, error: res.error };
}

async function discardFiles(projectCode, { paths, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  const list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
  if (!list.length) return { ok: false, error: "nothing to discard" };
  // TRACKED and UNTRACKED are different operations and `restore` only knows the first — an untracked
  // file "discarded" with restore fails, and the panel would report success on a file still sitting
  // there. So each path is asked what it is, and answered accordingly.
  const discarded = [];
  for (const rel of list) {
    const tracked = await git(cwd, ["ls-files", "--error-unmatch", "--", rel]);
    const res = await serial(cwd, () =>
      tracked.ok ? git(cwd, ["restore", "--worktree", "--", rel]) : git(cwd, ["clean", "-f", "--", rel]),
    );
    if (!res.ok) return { ok: false, error: res.error, discarded };
    discarded.push(rel);
  }
  bustGit(projectCode);
  return { ok: true, discarded };
}
async function commit(projectCode, { message, root } = {}) {
  const cwd = rootOf(projectCode, root);
  if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
  if (!String(message || "").trim()) return { ok: false, error: "a commit needs a message" };
  // NO AGENT SIGNS HIS COMMITS, AND THE DOOR IS WHERE THAT IS TRUE. The rule was written into the
  // system context every agent loads, and agents kept adding the trailer anyway — because their
  // own preset tells them to, in instructions closer to their hands than any document we write.
  // Ten commits on main carried it before anyone looked, and two subagents added it unprompted in
  // a session where authorship had never come up. A refusal here competes with nothing.
  // `api/commitGuard.js` holds the patterns and the reason; it refuses rather than stripping, so
  // the pressure stays visible instead of being quietly absorbed forever.
  const signed = refuseAuthorship(message);
  if (signed) return { ok: false, error: signed };
  // A BACKSTOP ON LENGTH, set above everything in his own history — it catches a runaway agent,
  // never his prose. See commitGuard.js for the measurements the ceilings come from.
  const toolong = refuseLength(message);
  if (toolong) return { ok: false, error: toolong };
  const res = await serial(cwd, () => git(cwd, ["commit", "-m", String(message)]));
  bustGit(projectCode);
  if (!res.ok) return { ok: false, error: res.error };
  // THE SHAPE THE BLOCK READS, not the shape git prints. It does `setState(res.state)` and
  // `say(res.output || sha + " " + subject)` — so a bare `{ ok, out }` receipt makes the block say
  // "undefined undefined", drop its state to null, and lose the Push button (Push needs
  // `state.ahead > 0`). His clues exactly. A commit is not finished when git exits 0; it is
  // finished when the surface that offered it can show what changed.
  const head = await git(cwd, ["log", "-1", "--pretty=format:%h\u001f%s"]);
  const [sha, subject] = String(head.out || "").split("\u001f");
  return {
    ok: true,
    sha: sha || "",
    subject: subject || String(message),
    output: (res.out || "").trim() || `${sha || ""} ${subject || ""}`.trim(),
    state: await gitStateRaw(projectCode, { root }),
  };
}

function chatSend(projectCode, { chat, from = "you", text, view, as } = {}) {
  armChatSweep(this);
  const identity = from === "agent" ? resolveSpeaker(projectCode, chat, as) : undefined;
  // Known BEFORE the write, so the record can carry it — see `relayedTo` in Chats.send.
  const goingTo = Chats.fanout(projectCode, chat || Chats.DEFAULT_CHAT, {
    from,
    ...(identity ? { as: identity } : {}),
  });
  // THE WALL AT THE HOME DOOR. An agent writing into its OWN room while that room is an attached
  // conversation is talking to a file beside the chat instead of in it. The CLI has no verb that
  // can do this any more (message-agent refuses a self-address before the hub is called); this is
  // the hub-side backstop for any other caller. The human is in the conversation, and the reply IS
  // the message.
  if (from === "agent" && identity === projectCode && isAttached(projectCode))
    return {
      blocked: true,
      attachedRoom: true,
      hint: `systemview message-agent <otherProject> "…" --as ${projectCode}`,
    };
  const sent = Chats.send(projectCode, chat || Chats.DEFAULT_CHAT, {
    from,
    text,
    view,
    as: identity,
    relayedTo: goingTo,
  });
  // The wall at the wrong door said no — nothing was written, so nothing is emitted; the refusal
  // travels back to the CLI, which prints the command that actually reaches the visitor.
  if (sent && sent.blocked) return sent;
  const { record } = sent;
  this.emit(`chat-updated:${projectCode}`, { chat: chat || Chats.DEFAULT_CHAT, record });
  // THE HUB DOES THE VISITING. Everyone subscribed to this room gets what was just said, delivered
  // into THEIR conversation as a visitor turn — his model: *"when I speak, it just means it should
  // send a visitor message to the other agent."* No holds, no cursors: the delivery IS the read
  // position. A visitor's own words never come back to them (fanout excludes the speaker), and a
  // failed hand-off must never break the send that succeeded.
  // Speaking subscribes, so the list can move without anyone pressing anything.
  try {
    this.emit(`chat-visitors:${projectCode}`, {
      chat: chat || Chats.DEFAULT_CHAT,
      visitors: Chats.visitors(projectCode, chat || Chats.DEFAULT_CHAT),
    });
  } catch {}
  relayToVisitors(this, projectCode, chat || Chats.DEFAULT_CHAT, {
    text,
    speaker: identity || projectCode,
    human: from === "you",
    record,
  });
  // The store just moved cooking lines around (speaker's line cleared, takers' lines flipped
  // "received", maybe a "waiting on" appeared) — push the whole per-identity set.
  emitStatuses(this, projectCode, chat);
  // …and the queue math changed too (his rule: "there's a queue adding up — I should know"):
  // push presence so the waiting count and read receipts move the moment a message lands,
  // in every mode — not at the next poll.
  this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  // FEED THE AUDIENCE TO THE SPEAKER (his ask: "agents should know if someone is
  // subscribed in the room"). The subscriber list is known right here at send time, so the receipt
  // carries it instead of making the agent run a second command. `windowNudge` rides along when
  // this sender is on their third-or-later windowed exchange: the moment a courtesy becomes a
  // conversation, they are told the verb that makes it one — and joining stays THEIR decision.
  try {
    const chatName2 = chat || Chats.DEFAULT_CHAT;
    const subs = Chats.visitors(projectCode, chatName2).map((v) => v.identity);
    const win = identity && identity !== projectCode ? Chats.windowState(projectCode, chatName2, identity) : null;
    return {
      ...record,
      audience: subs,
      ...(win && !win.joined ? { replyWindow: true, windowNudge: win.count >= 3 } : {}),
    };
  } catch {
    return record;
  }
}
// agent control: a command is a chat record; the push IS the execution channel. The
// UI executes commands only off this live emit — chatHistory renders them as lines, nothing more.
function chatCommand(projectCode, { chat, from, cmd, args, label, say } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  // RE-PUSHING A SHOW REPLACES IT, it doesn't stack. Pushing the same report three times
  // left three identical-looking snapshots in the picker with no way to tell which one he had been
  // answering in — and each snapshot carries its OWN click state, so a re-push silently reset his
  // check-offs. Marking the older ones hidden keeps the transcript honest (nothing is deleted from
  // the room) while the picker shows one entry per report, the live one.
  if (cmd === "show" && label) {
    try {
      Chats.history(projectCode, chatName, { limit: 400 })
        .filter((r) => r.cmd === "show" && r.label === label && !r.hidden)
        .forEach((r) => Chats.update(projectCode, chatName, r.id, { hidden: true }));
    } catch {}
  }
  const record = Chats.command(projectCode, chatName, { from, cmd, args, label, say });
  this.emit(`chat-updated:${projectCode}`, { chat: chatName, record });
  return record;
}
const Reports = {
  ...ReportsLib.reportsOn({ readFile, writeFile, listFiles }),
  replyInto: ReportsLib.replyInto,
  stampSent: ReportsLib.stampSent,
};
const Board = require("./board").boardOn({ readFile, writeFile });
const CodeComments = require("./codeComments").commentsOn({ readFile, writeFile, listFiles });
// RFC-071 — "what is buAPI on?" and "how many documents have updates nobody has sent?" are
// questions about a FOLDER, which is where the hub already stands.
const DocumentMembers = require("./documentMembers").documentMembersOn({ listFiles, readFile });
// RFC-073 §1.1 — the shell's document registry, read-only, same contract as shellProjects: the
// shell's parse writes it, the hub only ever asks. `rootOf` makes the staleness answer possible.
const DocumentsRegistry = require("./documentsRegistry").documentsRegistryOn({ rootOf: (pc) => {
  try { return projectRoot(pc) || ""; } catch { return ""; }
} });
// RFC-076 §4.6 — the reader's attention is the hub's own fact: first-open stamps, in the hub's
// own ledger file, joined onto the registry rows at read time.
const StampOpened = require("./documentsRegistry").stampOpened;
const CommitLinks = require("./commitLinks");
const { armed: armedOf } = require("./armed");
// WHEN THIS PROCESS STARTED, computed once at load rather than per call: `process.uptime()` drifts
// forward every second, so recomputing it would make the baseline move under a caller comparing
// two answers. One hub, one start time.
const HUB_STARTED_AT = Date.now() - Math.round(process.uptime() * 1000);
// THE SAME RULE FOR "WHAT ID DOES THIS DOCUMENT DECLARE", asked of documents that no longer exist.
const { LEAF_ID } = require("./reports");
// How many deleted markdown paths commitLinks will read out of git before it stops and says so.
// 105 on this repo at 1.0s; the cap is four times that so the answer stays honest on a bigger
// history without the door ever running unbounded.
const RETIRED_SCAN_CAP = 400;
const DocMembers = require("./documentMembers");

// WHERE THE FOUR DRIVE METHODS LAND. api/drive.js decides WHAT to send (and refuses, with why);
// this emits it, because the chat state and the socket live here. `say` rides the trip and is
// ephemeral by design — it is spoken while the window moves and then it is gone, which is right for
// a pointing line and a trap the moment real content lands in it. `pin` also drops it in the chat,
// where it survives.
function sendDrive(result, { projectCode, chat, as, say, pin } = {}) {
  if (!result || result.error) return result || { error: "nothing to send" };
  const record = chatCommand.call(this, projectCode, {
    chat,
    from: as || "agent",
    cmd: result.cmd,
    args: result.args,
    label: result.label,
    say,
  });
  if (pin && say) {
    try {
      chatSend.call(this, projectCode, { chat, from: "agent", text: say, as });
    } catch {
      /* the trip was sent; failing to pin it must not fail the trip */
    }
  }
  return { ok: true, label: result.label, ...(record && record.id ? { id: record.id } : {}) };
}
// TAKE ONE OFF THE LIST. His words: "I need to be able to delete shit." A show he is done
// with clutters the picker and, worse, makes the real one ambiguous. This hides the RECORD from the
// collector; it does not remove it from the room, because the transcript is the account of what
// happened and being tired of a show is not a reason to rewrite it. Reversible: `hidden: false`.
function chatHide(projectCode, { chat, id, hidden = true } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const res = Chats.update(projectCode, chatName, id, { hidden: !!hidden });
  if (res && res.updated) this.emit(`chat-updated:${projectCode}`, { chat: chatName, tvEdit: id });
  return res;
}
// FORCE THE HANDOVER. The flush otherwise happens on its own — at boot, and on the 20s sweep — but
// "otherwise" is not a thing a test can assert on, and an operator who can see stranded records has
// no reason to wait 20 seconds for them. Returns how many records crossed; 0 when there was nothing
// to move, when the project isn't serving its own room yet, or when its directory IS the hub's.
async function chatFlush(projectCode) {
  const Chat = projectChat(projectCode);
  if (!Chat) {
    await warmProjectChat(this, projectCode);
    if (!projectChat(projectCode)) return { moved: 0, served: false };
  }
  const moved = await flushOutbox(this, projectCode, projectChat(projectCode));
  return { moved, served: true };
}
function chatHistory(projectCode, chat, limit) {
  return Chats.history(projectCode, chat || Chats.DEFAULT_CHAT, { limit });
}
// ---- READING SOMEONE ELSE'S CONVERSATION ----------------------------------------------------
// The catch-up read, through the front door. Agents were doing this by opening each other's room
// FILES off disk — a side door, and exactly how a project once filed a false "data loss" report
// about a file it had no context for. One verb instead, and it answers the three questions an
// agent must have before it speaks into someone's conversation: WHO said each thing, WHEN, and
// whether that project's agent is mid-turn RIGHT NOW (reading half-finished work as settled state
// is how a confident wrong answer gets made).
function chatRead(projectCode, { chat, since = 0, limit = 40 } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  // `--since` filters, `--limit` caps what survives it — in that order. Reversed (slice a fixed
  // 400 first) the limit silently did nothing and a catch-up read dumped an entire room.
  const cap = Math.max(1, Math.min(200, Number(limit) || 40));
  const all = Chats.history(projectCode, chatName, { limit: 1000 })
    .filter((r) => !r.hidden && (r.ts || 0) > (Number(since) || 0))
    .slice(-cap)
    .map((r) => ({
      ts: r.ts,
      // A VISIT NAMES BOTH HALVES. Who said it and where they said it are two facts, and the
      // reader needs them apart: *"I'm supposed to read it as MY message too — just another one of
      // my messages, but coming from a different room because of subscription."* So the human stays
      // "human" wherever he says it, and `room` carries the elsewhere.
      who: r.visit ? (r.human ? "human" : r.who || r.room) : r.from === "you" ? "human" : r.as || projectCode,
      kind: r.kind || "message",
      ...(r.visit ? { visit: true, room: r.room, human: !!r.human } : {}),
      text: r.kind === "command" ? `${r.cmd} ${r.label || ""}`.trim() : r.text || "",
    }));
  // Mid-turn or not — read off the same per-identity cooking lines the panel draws.
  const p = presenceFor(projectCode)[chatName] || {};
  const working = (p.statuses || []).filter((s) => s && String(s.text || "").trim());
  return {
    project: projectCode,
    chat: chatName,
    messages: all,
    // The two things that stop a reader misreading what they just read.
    working: working.map((s) => ({ who: s.as || projectCode, doing: s.text })),
    visitors: Chats.visitors(projectCode, chatName),
    now: Date.now(), // carry it back as `--since` next time; nothing is stored hub-side
  };
}
// The visitor list: read it, add to it, remove from it. `✕` finally means something real —
// delivery stops — and `＋` lets the human pull an agent into a conversation it never entered.
function chatVisitors(projectCode, chat) {
  return Chats.visitors(projectCode, chat || Chats.DEFAULT_CHAT);
}
function chatAddVisitor(projectCode, { chat, identity } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const res = Chats.addVisitor(projectCode, chatName, canonIdentity(projectCode, identity), "human");
  // THE SUBSCRIPTION LIST IS NOT PRESENCE, so a presence event does not refresh it. The panel keeps
  // its own copy from `chatVisitors` and only ever fetched it once, so adding or removing a visitor
  // changed the truth and changed nothing on screen — his catch: *"if I remove systemview from this
  // room right now, nothing updates. The agent icon lies to you about visiting."* It did. Anything
  // that moves the list now says so on its own channel.
  if (res.added) {
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
    this.emit(`chat-visitors:${projectCode}`, { chat: chatName, visitors: Chats.visitors(projectCode, chatName) });
  }
  return res;
}
function chatRemoveVisitor(projectCode, { chat, identity } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const res = Chats.removeVisitor(projectCode, chatName, identity);
  if (res.removed) {
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
    this.emit(`chat-visitors:${projectCode}`, { chat: chatName, visitors: Chats.visitors(projectCode, chatName) });
  }
  return res;
}
function chatList(projectCode) {
  return Chats.chats(projectCode);
}
// WHERE THE HUB BUFFERS A ROOM IT CANNOT HAND OVER YET — asked, never assumed. The hub's fallback
// directory comes from ITS OWN cwd, and under the harness the shell launches it from autobot's
// repo, so a caller computing `process.cwd()/.systemview/chats` is looking somewhere else entirely.
// That assumption was invisible for as long as the hub was started in the project's own repo.
function chatHubDir() {
  return Chats.chatHubDir();
}
function chatStatus(projectCode, { chat, text, as } = {}) {
  // A cooking line is speech too — his catch that logtest "was cooking" in a room it wasn't in.
  const identity = resolveSpeaker(projectCode, chat, as);
  const r = Chats.setStatus(projectCode, chat || Chats.DEFAULT_CHAT, text, identity);
  emitStatuses(this, projectCode, chat);
  return r;
}
function chatDrain(projectCode, { chat, listener, as, history } = {}) {
  const identity = canonIdentity(projectCode, as);
  const chatName = chat || Chats.DEFAULT_CHAT;
  // GETTING A HANDLE ON A ROOM IS ARRIVING IN IT (his rule). Draining is how a file-mode agent
  // takes the conversation — it reads the history and can then speak — so it is an arrival exactly
  // like a join, and it gets the same line. Without this a visitor could read the whole room and
  // the first thing he ever saw was its message: "sometimes I see you jump inside the chat but it
  // doesn't show that you jumped in, it just shows your message."
  //
  // NOT join()'s arrival test. That one asks liveSeen ("holding the line right now"), which a drain
  // never stamps — so it would answer "new arrival" on EVERY drain and turn a file-mode agent's
  // normal loop into a stream of joined-lines. The right question for a drain is the entered ledger:
  // has this identity opened this room's door recently. Each drain re-stamps it, so a loop that
  // keeps draining announces once and then stays quiet. Checked BEFORE drain() stamps it.
  if (identity !== projectCode && !Chats.hasEntered(projectCode, chatName, identity)) {
    const sys = Chats.system(projectCode, chatName, { event: "joined", who: identity });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: sys });
  }
  const res = Chats.drain(projectCode, chatName, { listener, identity, history });
  this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  // A "waiting on <pc>" line may have just flipped to "received" (turn-boundary pickup) —
  // push the current lines so the human sees the handoff.
  if ((res.messages || []).length && identity === projectCode)
    emitStatuses(this, projectCode, chat);
  return res;
}
function chatLeave(projectCode, { chat, agent } = {}) {
  const identity = canonIdentity(projectCode, agent);
  const chatName = chat || Chats.DEFAULT_CHAT;
  // The departure line — only for a visitor who was actually here (checked before leave() wipes it).
  if (identity !== projectCode && Chats.isPresent(projectCode, chatName, identity)) {
    const sys = Chats.system(projectCode, chatName, { event: "left", who: identity });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: sys });
  }
  const res = Chats.leave(projectCode, chatName, { identity });
  emitStatuses(this, projectCode, chatName); // the leaver's cooking line just ended
  this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  if (identity !== projectCode) this.emit(`chat-presence:${identity}`, presenceFor(identity));
  return res;
}
function chatPresence(projectCode) {
  armChatSweep(this);
  return presenceFor(projectCode);
}
// THE TV's persistent state (his flow: clicks are SILENT — no chat echo per interaction — and
// he announces when he's done; so the clicked-up show text must live somewhere an agent can
// read). One JSON per room beside the chat file; survives hub restarts and reloads.
// It rides the SAME directory as the room (Chats.dirFor) — so when a project's chat moves into the
// project, its TV state moves with it instead of being orphaned in the hub.
const tvStateFile = (pc, chat) =>
  path.join(
    Chats.dirFor(pc),
    `${String(pc).replace(/[^a-zA-Z0-9._-]/g, "_")}.${String(chat || Chats.DEFAULT_CHAT).replace(/[^a-zA-Z0-9._-]/g, "_")}.tv.json`,
  );
// ONE ENTRY PER SHOW, not one per room. This file used to hold a single clicked-up show, so
// answering on one report and then opening another OVERWROTE the first — his answers on the earlier
// report were simply gone, silently, and the only tell was that the report looked unanswered. He
// hit it within minutes of having two reports up: "I've responded on both TV reports", and only one
// set of responses still existed. Reports are reachable forever from the links panel, so answers on
// any of them have to survive opening another.
function readTvStore(projectCode, chat) {
  let raw = null;
  try {
    raw = JSON.parse(require("fs").readFileSync(tvStateFile(projectCode, chat), "utf8"));
  } catch {
    return { byShow: {} };
  }
  if (raw && raw.byShow) return raw;
  // Legacy single-show file — keep whatever it held rather than dropping his answers on upgrade.
  return raw && raw.id ? { byShow: { [raw.id]: raw } } : { byShow: {} };
}
// HIS ANSWERS GO INTO THE REPORT'S OWN RECORD (his call). A TV report is a record in the room, so
// clicking an answer edits that record — one place, no second copy of the text. The side-file only
// survives as the fallback for a project whose plugin predates `chatUpdate`; dropping his answers
// on those is not an option, so they keep the old behaviour until they upgrade.
// ANSWERING A BLOCK IN THE CHAT, and the reason it does two things at once.
//
// On the TV, an input block writes its answer back into the SOURCE FILE — that is what makes an
// answer durable, shared, and readable by an agent later. A chat message has no file behind it, so
// this rewrites the block's attribute inside the RECORD instead. `Chats.update` already edits a
// record in place (it is how `chatHide` works), so the mechanism exists.
//
// And then it says so in plain words. His question, and the only hard part of the whole idea:
// *"you gotta make sure it's something that doesn't burden you guys on how you read the response."*
// An agent should not have to learn a new verb, poll a new store, or parse a block to find out what
// he decided. So the same click posts an ORDINARY message — `answered "hide it entirely"` — which
// every agent already reads through the path it uses for everything else. The record edit is for
// the human scrolling back; the message is for us. Neither one is a burden on the other.
function chatAnswer(projectCode, { chat, id, line, key: attr, value, label } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const records = Chats.history(projectCode, chatName, { limit: 400 }) || [];
  const rec = records.find((r) => r.id === id);
  if (!rec) return { updated: false, reason: "no such record" };
  const lines = String(rec.text || "").split("\n");
  const n = Number(line);
  if (!(n >= 1) || n > lines.length) return { updated: false, reason: "no such line" };
  lines[n - 1] = setDirectiveAttr(lines[n - 1], attr, value);
  const res = Chats.update(projectCode, chatName, id, { text: lines.join("\n") });
  if (res && res.updated) {
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, tvEdit: id });
    // THE PLAIN-WORDS HALF. `from: "you"` because he is the one who answered — an agent reading the
    // room must see his decision as his, not as a system note it can ignore.
    const said = value
      ? `answered ${label ? `${label} — ` : ""}"${value}"`
      : `cleared ${label ? `their answer to ${label}` : "an answer"}`;
    const { record } = Chats.send(projectCode, chatName, { from: "you", text: said });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record });
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  }
  return res;
}
// Set (or drop) one attribute on a directive line, leaving everything else exactly as written. The
// value is quoted whenever it could not survive unquoted — an unquoted attribute stops at the first
// space, which is the bug that ate a `::question` on RFC-049.
function setDirectiveAttr(line, attr, value) {
  const drop = value === null || value === undefined || value === "";
  const quoted = /[\s"|}]/.test(String(value || "")) ? JSON.stringify(String(value)) : String(value);
  const m = String(line).match(/^(.*?)\{([^}]*)\}(\s*)$/);
  if (!m) return drop ? line : `${line}{${attr}=${quoted}}`;
  const [, head, body, tail] = m;
  const without = body
    .replace(new RegExp(`(^|\\s)${attr}=(?:"[^"]*"|[^\\s}]*)`), "")
    .replace(/\s+/g, " ")
    .trim();
  const next = drop ? without : `${without ? `${without} ` : ""}${attr}=${quoted}`;
  return `${head}{${next}}${tail}`;
}
function chatSetTv(projectCode, { chat, state } = {}) {
  if (!state || !state.id) return { ok: false };
  const inPlace = Chats.update(projectCode, chat || Chats.DEFAULT_CHAT, state.id, {
    args: { text: state.text },
  });
  if (inPlace.updated) {
    // The record is the truth now, so any leftover side-file entry for it is a stale duplicate.
    // Removing it also makes the side-file's meaning unambiguous for readers: an entry exists ONLY
    // when that project could not store in place.
    try {
      const fs = require("fs");
      const store = readTvStore(projectCode, chat);
      if (store.byShow[state.id]) {
        delete store.byShow[state.id];
        fs.writeFileSync(tvStateFile(projectCode, chat), JSON.stringify(store, null, 2));
      }
    } catch {}
    this.emit(`chat-updated:${projectCode}`, { chat: chat || Chats.DEFAULT_CHAT, tvEdit: state.id });
    return { ok: true, inPlace: true };
  }
  const fs = require("fs");
  const store = readTvStore(projectCode, chat);
  store.byShow[state.id] = { ...state, ts: Date.now() };
  fs.mkdirSync(path.dirname(tvStateFile(projectCode, chat)), { recursive: true });
  fs.writeFileSync(tvStateFile(projectCode, chat), JSON.stringify(store, null, 2));
  return { ok: true, inPlace: false, why: inPlace.reason };
}
// READ THE TV. The stored state is only written when the human CLICKS something, so reading it
// alone answers "the last show he touched" — not "what is on the TV". An agent that pushed a new
// show and then read it back got the PREVIOUS one, unchanged timestamp and all (found live by
// systemlynx). That is worse than cosmetic: the co-editing rule is read-before-write, so an agent
// doing the right thing merges onto stale text and silently wipes his edit.
//
// So the current show wins, and the stored state is an OVERLAY that only applies to that same show
// — exactly the rule the UI already follows when it restores the TV.
// `show` names which report to read; omitted means whatever is on the TV right now. Answers on an
// older report stay readable — the links panel keeps every report reachable, so an agent has to be
// able to go back and collect a decision he made on one two reports ago.
function chatGetTv(projectCode, { chat, show } = {}) {
  const store = readTvStore(projectCode, chat);
  const current = currentShow(projectCode, chat);
  const target = show
    ? findShow(projectCode, chat, show)
    : current;
  if (!target) {
    // Nothing on the TV (or no such report) — hand back the most recently touched thing we hold.
    const all = Object.values(store.byShow).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return all[0] || null;
  }
  // The record IS his copy now — answers are written into it. A side-file entry exists only for a
  // project that could not store in place, so it wins only when it's there at all.
  const stored = store.byShow[target.id];
  if (stored) return stored;
  // "Pristine" means nothing has been marked on it — read that off the text itself rather than off
  // a bookkeeping flag, so it stays true no matter which path saved the answers.
  const marked = /\banswer=|\bverdict=|:::reply\{author=you/.test(target.text);
  // An EARLIER version of the same title carrying marks means a re-push landed on top of answers.
  // Say so — silence reads as "he hasn't looked" when in fact we pushed over him.
  const superseded =
    !marked &&
    (Object.values(store.byShow).some((s) => s.label === target.label) ||
      answeredOlderVersion(projectCode, chat, target));
  return {
    id: target.id,
    label: target.label,
    text: target.text,
    // carry the pointer through. Without this the caller gets a show with no text and no
    // way to find the document, which reads as "nothing on the TV".
    ...(target.args && target.args.report ? { args: target.args } : {}),
    ts: target.ts,
    ...(marked ? {} : { pristine: true }),
    ...(superseded ? { supersededAnswers: true } : {}),
  };
}
// Did an earlier record with this same title carry his marks? With answers stored in the record,
// that is the only way to know a re-push landed on top of them.
function answeredOlderVersion(projectCode, chat, target) {
  const rows = Chats.history(projectCode, chat || Chats.DEFAULT_CHAT, { limit: 0 });
  return rows.some(
    (r) =>
      r &&
      r.kind === "command" &&
      r.cmd === "show" &&
      r.id !== target.id &&
      (r.label || "show") === target.label &&
      /\banswer=|\bverdict=|:::reply\{author=you/.test((r.args && r.args.text) || ""),
  );
}
// Find a report by title (or id) anywhere in the room — newest match wins.
function findShow(projectCode, chat, needle) {
  const rows = Chats.history(projectCode, chat || Chats.DEFAULT_CHAT, { limit: 0 });
  const want = String(needle).toLowerCase();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (!r || r.kind !== "command" || r.cmd !== "show") continue;
    if (!r.args || !r.args.report) continue; // only documents are reports now
    if (r.id === needle || String(r.label || "").toLowerCase().includes(want))
      return { id: r.id, label: r.label || "show", text: "", args: r.args, ts: r.ts };
  }
  return null;
}
// The newest show in the room. A show rides the room as a `kind:"command"` record (`cmd:"show"`,
// text in `args.text`), so "what is on the TV" is always answerable from the room itself.
function currentShow(projectCode, chat) {
  const rows = Chats.history(projectCode, chat || Chats.DEFAULT_CHAT, { limit: 0 });
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r && r.kind === "command" && r.cmd === "show") {
      // A REPORT IS A DOCUMENT. The hub hands back the POINTER; the caller (UI or CLI)
      // reads the document through that project's own plugin, which is the thing that owns its
      // filesystem. A legacy record that carries text instead of a pointer is NOT a report any more
      // (his call: "I don't need that to be backwards compatible… the old ones shouldn't work") —
      // it is skipped, so the picker and the TV only ever show documents.
      if (r.args && r.args.report)
        return { id: r.id, label: r.label || "show", text: "", args: r.args, ts: r.ts };
      if (r.args && r.args.text) continue; // legacy inline show — not a document, not a report
      return null; // a `--clear` blanks the TV
    }
  }
  return null;
}
// The bouncer — the human kicks an identity out of a room (right-click a roster name). The
// kicked hold answers {kicked} immediately, the room gets its system line, rejoin refused for
// the cooldown.
// THE CONVERSATION VERBS, agent-side. Joining, leaving and kicking were his controls
// only (roster clicks); his call: "agents should have the ability to join, leave, and kick other
// people out of the room too. Not just me." Join is DELIBERATE — the one thing speaking no longer
// does — and kick carries the one authority rule that keeps rooms legible: you run YOUR room's
// list, you carry yourself everywhere, and nobody clears a third room's table.
function chatJoinRoom(projectCode, { chat, as } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const identity = resolveSpeaker(projectCode, chatName, as); // same front door as speaking
  if (identity === projectCode) return { ok: false, reason: "your own room — you are already it" };
  const res = Chats.addVisitor(projectCode, chatName, identity, "spoke");
  if (res.added) {
    const sys = Chats.system(projectCode, chatName, { event: "joined", who: identity });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: sys });
    this.emit(`chat-visitors:${projectCode}`, { chat: chatName, visitors: Chats.visitors(projectCode, chatName) });
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  }
  return { ok: true, ...res, audience: Chats.visitors(projectCode, chatName).map((v) => v.identity) };
}
function chatLeaveRoom(projectCode, { chat, as } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const identity = canonIdentity(projectCode, as);
  if (identity === projectCode) return { ok: false, reason: "your own room — there is no leaving it" };
  const res = Chats.removeVisitor(projectCode, chatName, identity);
  if (res.removed) {
    const sys = Chats.system(projectCode, chatName, { event: "left", who: identity });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: sys });
    this.emit(`chat-visitors:${projectCode}`, { chat: chatName, visitors: Chats.visitors(projectCode, chatName) });
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  }
  return { ok: true, ...res };
}
function chatKickAgent(projectCode, { chat, identity, as } = {}) {
  const chatName = chat || Chats.DEFAULT_CHAT;
  const by = canonIdentity(projectCode, as);
  // THE AUTHORITY RULE. Only this room's own agent clears this room's table (the human's kick is
  // chatKick, from the UI, and answers to nobody). A visitor may remove ITSELF — that is leave,
  // and the refusal says so rather than doing it under the wrong name.
  if (by !== projectCode)
    return identity === by
      ? { ok: false, reason: "removing yourself is leave", hint: `systemview leave ${projectCode} --as ${by}` }
      : { ok: false, reason: `only ${projectCode}'s own agent runs ${projectCode}'s list` };
  const res = Chats.removeVisitor(projectCode, chatName, identity);
  if (res.removed) {
    const sys = Chats.system(projectCode, chatName, { event: "kicked", who: identity });
    this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: sys });
    this.emit(`chat-visitors:${projectCode}`, { chat: chatName, visitors: Chats.visitors(projectCode, chatName) });
    this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  }
  return { ok: res.removed, ...res };
}
// THE PLAN METERS, FROM THE THING THAT KNOWS THEM. `/usage` is a Claude Code CLI command, not an
// SDK one — sent through a session it arrives at the model as text (he pressed it twice and watched
// "running…" forever). But the CLI answers it in PRINT mode, non-interactively, in a few seconds:
// `claude -p "/usage" --output-format text`. So the hub runs the CLI on this machine and hands the
// text back. Real numbers, on demand, no workaround — I proposed two before checking whether the
// straight door was open; his call: *"you should check with me if what I'm asking for can be
// accomplished before trying a workaround."* It could.
const usageCache = { ts: 0, text: "" };
function findClaudeCli() {
  const os = require("os");
  const candidates = [
    path.join(os.homedir(), ".claude", "local", "claude"),
    "/usr/local/bin/claude",
    "/opt/homebrew/bin/claude",
    path.join(os.homedir(), "autobot", "node_modules", "@anthropic-ai", "claude-agent-sdk-darwin-arm64", "claude"),
  ];
  try {
    const ext = path.join(os.homedir(), ".vscode", "extensions");
    fsGit.readdirSync(ext).filter((d) => /^anthropic\.claude-code-/.test(d)).sort().reverse()
      .forEach((d) => candidates.push(path.join(ext, d, "resources", "native-binary", "claude")));
  } catch {}
  return candidates.find((c) => fsGit.existsSync(c)) || null;
}
function usageReport({ fresh = false } = {}) {
  return new Promise((resolve) => {
    if (!fresh && usageCache.text && Date.now() - usageCache.ts < 60000) return resolve({ ok: true, text: usageCache.text, ts: usageCache.ts, cached: true });
    const cli = findClaudeCli();
    if (!cli) return resolve({ ok: false, error: "no claude CLI found on this machine" });
    const { spawn } = require("child_process");
    let out = "", err = "";
    // A USAGE POLL IS NOT A CONVERSATION, AND IT WAS LEAVING ONE BEHIND EVERY MINUTE. Spawned with
    // no session id, the CLI mints one per call and writes a six-line transcript into
    // ~/.claude/projects/<cwd-slug>/<uuid>.jsonl — 4,346 of them by 2026-09-20, ~500 a day since
    // August, which is why that folder had thousands of entries nobody could account for. Pinning a
    // FIXED id does not work: the CLI refuses a session id that already exists ("already in use").
    // So: mint the id here, which makes the file's path knowable, and delete it when the child
    // closes. Cwd is pinned to the temp dir for the same reason — the slug is derived from it, and
    // guessing the hub's cwd would make the unlink miss silently.
    const os = require("os");
    const pollId = require("crypto").randomUUID();
    const pollCwd = (() => {
      try {
        return fsGit.realpathSync(os.tmpdir());
      } catch {
        return os.tmpdir();
      }
    })();
    const pollTranscript = path.join(
      os.homedir(), ".claude", "projects", pollCwd.replace(/[^a-zA-Z0-9]/g, "-"), `${pollId}.jsonl`
    );
    const child = spawn(cli, ["-p", "/usage", "--output-format", "text", "--session-id", pollId], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env }, cwd: pollCwd });
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch {} resolve({ ok: false, error: "the CLI took too long to answer" }); }, 45000);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => { clearTimeout(timer); resolve({ ok: false, error: e.message }); });
    child.on("close", () => {
      clearTimeout(timer);
      try {
        fsGit.unlinkSync(pollTranscript);
      } catch {
        /* never written, or already gone — the poll's answer does not depend on it */
      }
      const text = String(out || "").trim();
      if (!/\d+%/.test(text)) return resolve({ ok: false, error: (err || text || "empty answer").slice(0, 300) });
      usageCache.text = text; usageCache.ts = Date.now();
      resolve({ ok: true, text, ts: usageCache.ts, cached: false });
    });
  });
}
function chatKick(projectCode, { chat, identity } = {}) {
  if (!identity) throw new Error("chatKick: identity required");
  const chatName = chat || Chats.DEFAULT_CHAT;
  const res = Chats.kick(projectCode, chatName, { identity });
  emitStatuses(this, projectCode, chatName); // the kicked identity's cooking line goes too
  this.emit(`chat-updated:${projectCode}`, { chat: chatName, record: res.record });
  this.emit(`chat-presence:${projectCode}`, presenceFor(projectCode));
  if (identity !== projectCode) this.emit(`chat-presence:${identity}`, presenceFor(identity));
  return res;
}

const shutdown = () => process.exit(0);

// CATCH THE KILL — the hub was dying on the DEFAULT SIGTERM (the launcher logged `signal=SIGTERM`
// with no trace in the hub's own log of WHEN), so "what takes the hub down" could only be inferred.
// This is purely additive: it timestamps the moment to hub.log and then exits as the default would
// have. The sender is not nameable on macOS without dtrace, but the MOMENT is — and a timestamp is
// correlatable with test runs, app-restart calls and agent activity, which is what settles whether
// an agent running tests (or the manage-UI Stop) is what kills it. Added 2026-12-06 chasing
// recurrent SIGTERMs that left the dashboard empty.
process.on("SIGTERM", () => {
  try { console.error(`[hub] SIGTERM received at ${new Date().toISOString()} — hub going down`); } catch {}
  process.exit(0);
});

// GIT CHANGES ANNOUNCE THEMSELVES. A commit block in one place and the version-control panel in
// another were reading the same repo and disagreeing (his "divergence"): each refreshes only on
// its own action or on window focus, so a change made anywhere else — an agent's `git add` in a
// terminal, a commit from another window — left one of them stale until something poked it. The
// hub watches every known project's `.git/index` and `.git/HEAD`, drops its cache, and tells every
// open window at once; both surfaces re-read from the same truth in the same second.
const fsWatch = require("fs");
const gitWatchers = new Map(); // root → { pc, watchers: [] }
// NEVER CALLED, DELIBERATELY — the reason is at `launchSystemView` below: armed, this watcher fed
// itself to a load average of 546. The shape is kept so it is not rebuilt from scratch, which makes
// this the one unused binding in the repo that is load-bearing, and it says so rather than sitting
// in a warning class as if nobody had noticed.
// eslint-disable-next-line no-unused-vars
function watchGitRoots() {
  const roots = projectRoots();
  try {
    const registry = JSON.parse(fsWatch.readFileSync(path.join(__dirname, "hosted.json"), "utf8"));
    (Array.isArray(registry) ? registry : []).forEach((e) => {
      if (e && e.folder && e.projectDir && !roots[e.folder]) roots[e.folder] = e.projectDir;
    });
  } catch {}
  for (const [pc, root] of Object.entries(roots)) {
    if (gitWatchers.has(root)) continue;
    const gitDir = path.join(root, ".git");
    if (!fsWatch.existsSync(gitDir)) continue;
    let timer = null;
    const fire = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        bustGit(pc);
        bootCtx.emit("git-updated", { projectCode: pc });
      }, 300);
    };
    const watchers = [];
    for (const f of ["index", "HEAD", "refs"]) {
      try {
        const target = path.join(gitDir, f);
        if (!fsWatch.existsSync(target)) continue;
        watchers.push(fsWatch.watch(target, { persistent: false }, fire));
      } catch {}
    }
    gitWatchers.set(root, { pc, watchers });
  }
}

module.exports = function launchSystemView(port = 3000) {
  // NOT ARMED. The watcher above fed itself: every window re-read git on the event, `git status`
  // refreshes `.git/index` as it reads, the watcher fired again, and the box hit a load average of
  // 546 within minutes (his: "the app is running incredibly slow"). It stays out until it ignores
  // the reads it causes itself — kept here so the shape is not rebuilt from scratch.
  const { server } = App;
  const buildPath = path.resolve(__dirname, "../build");
  const indexPath = path.join(buildPath, "index.html");

  // the hosting unit, bound to this hub's own URL (hosted services register back through
  // the same connect() door above, via the plugin, like every real service). hostedOp = the UI's
  // configuration hand: rename the service, add/delete/rename modules — file ops on the folder.
  hostingUnit = require("./hostProject")(port);
  const { hostProject, hostedOp } = hostingUnit;

  // Self-updating tabs (his rule: "never suggest page reload to me again") — the client polls
  // this and swaps itself the moment the served bundle changes. Read fresh per request: the hub
  // outlives many builds.
  server.get("/sv-bundle", (req, res) => {
    try {
      const html = require("fs").readFileSync(indexPath, "utf8");
      const m = html.match(/main\.[a-z0-9]+\.js/);
      // The stylesheet rides along: a CSS-only build changes nothing in the script hash, and a tab
      // keyed on the script alone sat on stale styles forever (his window, measured).
      const c = html.match(/main\.[a-z0-9]+\.css/);
      res.json({ bundle: m ? m[0] : null, css: c ? c[0] : null });
    } catch {
      res.json({ bundle: null, css: null });
    }
  });

  // ::image's byte pipe — the hub proxies raw file bytes from the project's OWN plugin (the
  // image lives in the repo; the document carries a locator, same rule as ::file). Approved via
  // a TV verdict, fittingly.
  // BYTES STRAIGHT OFF DISK, ADDRESSED BY PROJECT. The route below proxies through a project's
  // PLUGIN, which is why an image stopped rendering the moment files left the plugin: no plugin, no
  // bytes, broken image — on a file sitting in a folder the hub can read. Images, PDFs, anything
  // that is not text needs BYTES, not `readFile`'s utf8, so it gets its own door rather than being
  // squeezed through the text one.
  // ANY PATH RESOLVES, whoever wrote it — see resolveAnyPath. Mounted beside the byte pipe because
  // both answer the same question (where does this path live) for different consumers.
  mountResolve(server);

  // ONE MIME TABLE FOR BOTH BYTE DOORS. It was written out twice, identically, which is two places
  // to forget when a format is added — and a format that is missing here does not fail loudly, it is
  // served as `application/octet-stream` and the browser offers to download it instead of showing it.
  // That is exactly how a preview pane ends up "not supporting" a file the hub can read perfectly.
  const BYTE_MIME = {
    // images
    png: "image/png", apng: "image/apng", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
    webp: "image/webp", svg: "image/svg+xml", ico: "image/x-icon", bmp: "image/bmp", avif: "image/avif",
    tif: "image/tiff", tiff: "image/tiff",
    // video
    mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", ogv: "video/ogg",
    // audio
    mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", oga: "audio/ogg",
    ogg: "audio/ogg", flac: "audio/flac",
    // documents a browser renders on its own
    pdf: "application/pdf",
  };

  // THE MACHINE BYTE PIPE — images, pdfs and media for files outside every project.
  // Same MIME table, same caching; the only difference is the door: absolute path, no containment,
  // because the machine door's rule is "anything the hub's own process can read".
  server.get("/sv-machine", (req, res) => {
    try {
      const abs = machinePath(req.query.path);
      if (!abs || !fsGit.existsSync(abs)) return res.status(404).send("not found");
      const ext = path_.extname(abs).toLowerCase().slice(1);
      res.set("Content-Type", BYTE_MIME[ext] || "application/octet-stream");
      res.set("Cache-Control", "private, max-age=30");
      fsGit.createReadStream(abs).pipe(res);
    } catch (e) {
      res.status(500).send(String((e && e.message) || e));
    }
  });
  server.get("/sv-file/:pc", (req, res) => {
    try {
      const rel = String(req.query.path || "");
      const cwd = rootOf(req.params.pc, req.query.root);
      if (!cwd) return res.status(404).send(noFolder(req.params.pc, Object.keys(projectRoots())));
      const abs = inside(cwd, rel);
      if (!abs || !fsGit.existsSync(abs)) return res.status(404).send("not found");
      const ext = path_.extname(abs).toLowerCase().slice(1);
      res.set("Content-Type", BYTE_MIME[ext] || "application/octet-stream");
      res.set("Cache-Control", "private, max-age=30");
      res.send(fsGit.readFileSync(abs));
    } catch (e) {
      res.status(404).send(String((e && e.message) || "not found"));
    }
  });

  server.get("/sv-raw/:pc/:sid", async (req, res) => {
    try {
      const { service } = ConnectedServices.findService(null, req.params.pc, req.params.sid);
      if (!service) return res.status(404).send("service not connected");
      // THE SHARED CLIENT, CACHED. This used to build a throwaway client per request to dodge
      // stale stubs after a service restart — the 10,000-socket incident's shape on the image
      // hot path. The stale-stub problem is now solved at its source: connect() evicts the
      // cached instance the moment a service re-registers, so the cache here is always honest.
      const { Plugin } = await Client.loadService(service.system.connectionData.serviceUrl);
      const file = await Plugin.readFileRaw({ path: String(req.query.path || "") });
      res.set("Content-Type", file.mime || "application/octet-stream");
      res.set("Cache-Control", "private, max-age=30");
      res.send(Buffer.from(file.base64, "base64"));
    } catch (e) {
      res.status(404).send(String((e && e.message) || "not found"));
    }
  });

  // INDEX.HTML IS NEVER CACHED. Every asset under it is content-hashed and can be cached forever,
  // but the one file that NAMES those hashes must be fetched fresh or the tab keeps booting the old
  // bundle from disk cache. That is what broke self-updating tabs: the tab correctly noticed a new
  // build, reloaded, got its cached index.html back, and came up on the same old bundle — with the
  // loop-guard now set, so it would not try again. He ended up refreshing by hand for a rule that
  // exists precisely so he never has to.
  server.use(
    express.static(buildPath, {
      setHeaders: (res, filePath) => {
        if (/index\.html$/.test(filePath)) res.setHeader("Cache-Control", "no-store");
      },
    }),
  );

  // THE CONSOLE PAGE (RFC-105) — the document the shell's hidden console context loads, and the
  // runtime beside it. Committed under api/console rather than generated into the build: a static
  // page with no React and no build step, served by explicit routes so the CRA catch-all at the
  // bottom of this file can never swallow it into index.html — which is the fate of every unknown
  // path here, and it fails as "the page loaded" with the whole React app where a blank console
  // belonged. no-store because the runtime is edited like code and a cached copy would serve the
  // old use() for a day.
  for (const file of ["console.html", "console-runtime.js"]) {
    server.get(`/${file}`, (_req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.sendFile(path.join(__dirname, "console", file));
    });
  }

  // THE BROWSER GATE (gaps/THE_HUB_ANSWERS…, G-16 browser half) — mounted on the API route BEFORE
  // the service's own method routes, so a foreign-origin call to a file verb is refused before the
  // method runs. No Origin (server-to-server, agents, CLI) and the hub's own origin (the window)
  // pass untouched, so his LAN-unauthenticated decision and the window are both intact. See
  // api/originGate.js for the measurement and the reasoning.
  server.use(`/${route}`, originGate(port));

  App.startService({
    route,
    port,
    host,
    staticRouting: true,
  })
    .module("SystemView", {
      connect,
      compileComponent,
      // THE COMMENTS INSTRUMENT (how-we-work/comments.md): per-file and per-repo counts, densest
      // first, no judgment in it — the dispositions are the manager's, the count is the count.
      commentStats: async (arg = {}) => commentStats(arg, { rootOf: projectRoot }),
      hostProject,
      hostedOp,
      getServices,
      getProjects,
      updateSpecList,
      shutdown,
      deleteService,
      deleteProject,
      getStage,
      assembleStage,
      showTarget,
      addPane,
      removePane,
      clearStage,
      setStageLayout,
      highlightPane,
      pinPane,
      setPaneSpan,
      reorderPanes,
      setSelection,
      getSelection,
      saveView,
      openView,
      listViews,
      deleteView,
      chatSend,
      chatAttached,
      chatRead,
      projectRoots,
      readFile,
      writeFile,
      deleteFile,
      listFiles,
      readPath,
      writePath,
      deletePath,
      listPath,
      searchFiles,
      replaceFiles,
      gitState,
      branches,
      switchBranch,
      branchDiff,
      worktrees,
      branchOwner,
      terminalGrants,
      setTerminalGrant,
      terminalType,
      terminalRun,
      branchState,
      lanes,
      laneStatus,
      laneBroughtIn,
      removeWorktree,
      deleteBranch,
      mergeBranch,
      fastForward,
      applyBranch,
      showCommit,
      commitRecord,
      undoCommit,
      fileAtCommit,
      changedFiles,
      getDiff,
      stageFiles,
      stageHunk,
      discardFiles,
      commit,
      push,
      fileHistory,
      readSnapshot,
      chatRelay,
      chatVisitors,
      chatAddVisitor,
      chatRemoveVisitor,
      chatJoinRoom,
      chatLeaveRoom,
      chatKickAgent,
      usageReport,
      chatCommand,
      chatHistory,
      chatList,
      chatHubDir,
      chatFlush,
      chatStatus,
      chatDrain,
      chatHide,
      chatLeave,
      chatKick,
      chatSetTv,
      chatAnswer,
      chatGetTv,
      chatPresence,
    })
    // RFC-083 §3 — WHO SPEAKS when the same agent's chat is open in more than one place. The shell
    // is the sensor (focus/blur/mount/close); this module decides and broadcasts; the chat consumer
    // subscribes and NEVER claims.
    //
    // ONE EVENT NAME, NOT ONE PER AGENT, which deviates from this file's `chat-presence:<pc>`
    // convention on purpose: a window hosting several chats takes ONE subscription instead of one
    // per agent, and the agentCode rides the payload. The contract was given to the consumer in
    // that shape and holding it stable is worth more than matching a naming habit — with a handful
    // of agents the extra fan-out is nothing.
    .module("Presence", require("./Presence").hubMethods(VoiceLease, announce))
    .module("CLI", {
      getHistory: CLIHistory.getHistory,
      saveHistory: CLIHistory.saveHistory,
      getSettings: Settings.getSettings,
      saveSettings: Settings.saveSettings,
      // THE RUN IS A HANDLE, NOT A FILE (his rule: "we have a handle on it and we display it").
      // Results live in hub memory for the process's lifetime, capped — nothing written, nothing
      // to maintain or delete. The chat row fetches by id only when someone opens it.
      getRun: async ({ id } = {}) => (id && RUNS.has(String(id)) ? RUNS.get(String(id)) : { expired: true }),
      // Threads on SystemView's own surfaces (hub, help topics) — see api/Comments.js for why they
      // don't ride a project's plugin the way a document's threads do.
      getComments: Comments.getComments,
      saveComments: Comments.saveComments,
    })
    // THE AGENT FACE — its own module, because the CLI does not get to dictate its shape.
    // These methods used to sit on `.module("CLI")` under `sv*` names, which is what happens when
    // an agent door is grown out of a command surface: a `verb` string dispatching four tools, and
    // a module named after the one caller it is NOT for. Nothing here shells out, and nothing here
    // dials the hub over HTTP — it is the hub. The published CLI keeps its own face; this is the
    // one an in-process MCP calls.
    .module("Agent", {
      // THE TERMINAL, ON THE AGENT MODULE. The MCP server posts ONE argument per call
      // (`{__arguments:[arg]}`), while the SystemView module's verbs take `(projectCode, opts)` —
      // so the same functions are exposed here in the shape the agent door actually speaks. Same
      // implementations, same grant file, no second path to keep in step.
      terminalRun: async (arg = {}) => terminalRun(null, arg),
      terminalType: async (arg = {}) => terminalType(null, arg),
      terminalGrants: async () => terminalGrants(),

      // PROBE — THE HUB'S OWN CAPABILITY (api/probe.js), and the reason it cannot be the CLI's.
      // `require("../cli/probe")` resolves its session store, cookie jar and manifest from
      // process.cwd(); under the hub that is the SystemView repo, so a call to buAPI read
      // SystemView's session, went out anonymous, and did not error. Here the headers are computed
      // per call from the TARGET project's own .systemview and cached nowhere.
      probe: async (arg = {}) => {
        const { probe } = require("./probe");
        return probe(arg, ConnectedServices.getAllConnections() || []);
      },
      // TESTS — THE HUB'S OWN CAPABILITY (api/runTests.js). This used to require("../cli/runTests")
      // in a "collect" mode: the CLI as the implementation, the hub as its caller, resolving services
      // by calling the hub it is already inside. The orchestration that actually matters lives in
      // testing-utilities/ and is composed here; the terminal's assumptions (cwd cookie jar, log
      // lines, an exit code) stay in the terminal where they mean something.
      runTests: async (arg = {}) => {
        const { runTests } = require("./runTests");
        const r = await runTests(arg, ConnectedServices.getAllConnections() || []);
        // hold the result by HANDLE (in memory, capped) so the chat can display it richly on demand
        if (r && Array.isArray(r.tests) && r.tests.length && !r.dryRun) {
          const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          RUNS.set(id, { ...r, ranAt: Date.now() });
          while (RUNS.size > 20) RUNS.delete(RUNS.keys().next().value);
          r.runId = id;
        }
        return r;
      },
      // `dryRun` IS the listing — one capability, not two. The old `listTests` required the CLI's
      // lister for the same answer.
      listTests: async ({ projectCode, namespace } = {}) => {
        const { runTests } = require("./runTests");
        return runTests({ projectCode, namespace, dryRun: true }, ConnectedServices.getAllConnections() || []);
      },

      // PROOFS — A DOCUMENT'S OWN SPECS, RUN WITHOUT THE WINDOW (api/proofs.js). Running these was
      // something only the window could do, because the grammar lived inside a React component —
      // which left the agent who runs them most often as the one party who could not. Scoped by
      // `document`, `objective` or `arc`; with none of them, every document in the project.
      //
      // Same handle as `runTests`, deliberately: a proof run and a test run are the same kind of
      // result, so the chat row, the panel and `getRun` treat them identically rather than growing
      // a second way to look at a run.
      runProofs: async (arg = {}) => {
        const { runProofs } = require("./proofs");
        const r = await runProofs(arg, {
          registry: DocumentsRegistry,
          rootOf: (pc) => {
            try {
              return projectRoot(pc) || "";
            } catch {
              return "";
            }
          },
          connections: ConnectedServices.getAllConnections() || [],
        });
        if (r && Array.isArray(r.tests) && r.tests.length && !r.dryRun) {
          const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          RUNS.set(id, { ...r, ranAt: Date.now() });
          while (RUNS.size > 20) RUNS.delete(RUNS.keys().next().value);
          r.runId = id;
        }
        return r;
      },
      // THE LISTING, which runs nothing — what the arc diagram's per-node counts and the drawer's
      // progress read. It is a registry read, so it answers with no services connected and without
      // opening a single document.
      // `withSource` IS FORWARDED. It was destructured out here and silently dropped, so the window
      // asked for the run bodies, got the inventory alone, and built every collected block with no
      // steps in it — the panel looked broken while the collector was answering correctly.
      listProofs: async ({ projectCode, document, arc, objective, withSource } = {}) => {
        const { collectProofs } = require("./proofs");
        return collectProofs(
          { projectCode, document, arc, objective, withSource },
          {
            registry: DocumentsRegistry,
            rootOf: (pc) => {
              try {
                return projectRoot(pc) || "";
              } catch {
                return "";
              }
            },
          },
        );
      },
      // Logs and stats, served structured — the internal MCP renders them human-readable.
      // ONE TIMELINE, AND IT USED TO BE A LIE. The sort here was
      // `(a.timestamp || 0) - (b.timestamp || 0)` over ISO STRINGS (what the plugin writes), which
      // is NaN — a comparator's way of saying "equal" — so nothing moved, and `.slice(-limit)` then
      // returned the tail of a per-service concatenation. Measured: service A [01:00, 05:00] plus
      // service B [03:00, 04:00], asked for 2, answered 03:00 and 04:00 — the newest entry in the
      // project was missing from the answer. The merge is one tested function now (api/logMerge.js),
      // shared with the CLI, because this is the second time the same rule was wrong in two places
      // in two different ways.
      getLogs: async ({ projectCode, level, limit = 100, namespace } = {}) => {
        const { mergeLog } = require("./logMerge");
        const services = getServices(projectCode) || [];
        const batches = [];
        // A FILTERED READ MUST NOT BE A FILTERED VIEW OF THE TAIL. getLog answers the file's last
        // `limit` entries, so filtering AFTER that fetch scopes the question to whatever the tail
        // happens to hold — and auto-traces dominate every busy service's tail, so "namespace:
        // Stats" answered empty while the Stats rows sat 200 lines up the same file. Measured by
        // buAPI 2026-12-26: four filtered reads, all empty, over a file that held the rows. When a
        // filter is present, fetch deep and let the filter do the narrowing; the merge still caps
        // the final answer at `limit`.
        const fetchLimit = level || namespace ? Math.max(2000, Number(limit) || 100) : limit;
        for (const s of services) {
          try {
            const svc = Client.createService(s.system.connectionData);
            let entries = (await svc.SystemView.getLog({ limit: fetchLimit })) || [];
            if (level) entries = entries.filter((e) => e.level === level);
            if (namespace)
              entries = entries.filter((e) =>
                `${e.serviceId || ""}.${e.moduleMethod || ""}`.toLowerCase().includes(String(namespace).toLowerCase())
              );
            batches.push(entries.map((e) => ({ ...e, serviceId: e.serviceId || s.serviceId })));
          } catch {}
        }
        return { projectCode, entries: mergeLog(batches, { limit: Math.max(1, Number(limit) || 100) }) };
      },
      // STATISTICS — the shared core (api/stats.js). This one was never a terminal program
      // pretending to be a library: under the printing it is arithmetic the page and the agent must
      // agree on, so the math moved to a neutral home and both faces call it. What it stops doing is
      // asking the hub for the project's services over HTTP while running inside the hub.
      stats: async ({ projectCode, service, range } = {}) => {
        const { stats } = require("./stats");
        return stats({ projectCode, service, range }, ConnectedServices.getAllConnections() || [], Client);
      },
      // THE TV — show / tv / reply, on the hub's own file layer (api/reports.js).
      // These three were `require("../cli/chat")`, which read the project's folder by loading the
      // hub over HTTP, asking it for the root, and calling back in through a plugin shim: three
      // hops to reach a path this process already holds. And `show --file` read the file with
      // fs.readFileSync from the CLI's cwd, which under the hub is the SystemView repo — the same
      // class of bug as probe's session. Here a path is project-relative and containment-checked.
      // FILING AND DISPLAYING ARE TWO THINGS, AND `quiet` IS THE SEAM. They were welded: every
      // report filed through here also seized the TV, so a job that fires at 3am could leave an
      // account or leave his screen alone, never both — and because `show` is the ONLY verb that
      // stamps a run's report pointer, the honest choice (don't grab the screen) produced a job
      // card reading "finished · no report" while the document sat on disk. His report,
      // 2026-10-14: *"the fucking fact that it says no report."*
      //
      // A FLAG RATHER THAN A SECOND VERB, deliberately: the filing is `Reports.write` and the
      // display is `sendDrive`, two adjacent lines below, and a `file` verb would have to repeat
      // the first one — a parallel filing path is how two reports of one document start existing.
      // `show` keeps meaning "put this on his screen"; `quiet` is the explicit opt-out, and it is
      // the caller who knows whether anyone is in the room.
      show: async function ({ projectCode, text, reportPath: from, clear, quiet, as } = {}) {
        if (!projectCode) return { ok: false, error: "projectCode required" };
        if (clear) {
          sendDrive.call(this, { cmd: "show", args: { clear: true }, label: "cleared the TV" }, { projectCode, as });
          return { ok: true, label: "cleared the TV" };
        }
        let content = text || "";
        if (from) {
          const res = await readFile(projectCode, { path: from });
          if (!res || res.ok === false)
            return { ok: false, error: `could not read ${from} in ${projectCode} — ${(res && res.error) || "no such file"}` };
          content = res.content || "";
        }
        if (!content.trim()) return { ok: false, error: "show: give text or a readable .md path" };
        const label = Reports.labelFor(content, from);
        // A POINTER, AND ONLY A POINTER. If the document cannot be filed the show does not
        // go up — a report that exists in a chat record and nowhere on disk is the drifting copy we
        // deleted the transition path to avoid.
        let path;
        try {
          path = await Reports.write(projectCode, label, content);
        } catch (e) {
          return { ok: false, error: `could not file the report — ${e.message}. A report is a document; there is nowhere else to put it.` };
        }
        // QUIET STOPS HERE — filed, indexed, and the path returned so the caller can stamp its run.
        // Everything above this line has already happened; only the screen is spared.
        if (quiet) return { ok: true, label, path, quiet: true };
        sendDrive.call(this, { cmd: "show", args: { report: label, path }, label }, { projectCode, as });
        return { ok: true, label, path };
      },
      tv: async ({ projectCode, show } = {}) => {
        if (!projectCode) return { error: "projectCode required" };
        let state = chatGetTv(projectCode, { show });
        // the record NAMES a document; read that, because his answers are written into the
        // file, not into the record.
        if (state && !state.text && state.args && state.args.report) {
          const doc = await Reports.read(projectCode, state.args.path || state.args.report);
          if (doc.error)
            return { error: `the show points at "${state.args.report}" and the document could not be read — ${doc.error}` };
          state = { ...state, text: doc.text, report: state.args.report, path: doc.path };
        }
        if (!state || !state.text)
          return { error: `nothing on ${projectCode}'s TV — put one up with show`, reports: await Reports.list(projectCode) };
        return state;
      },
      reply: async function ({ projectCode, report, threadId, text, as } = {}) {
        if (!projectCode || !report || !threadId || !text)
          return { ok: false, error: "reply needs projectCode, report, threadId and text", reports: projectCode ? await Reports.list(projectCode) : [] };
        const doc = await Reports.read(projectCode, report);
        if (doc.error) return { ok: false, ...doc };
        // WHO SIGNS IT. A message gets identity enforced by the room; a reply is written straight
        // into the document, so nothing in the path can refuse it — an unsigned reply silently
        // becomes the room's own agent. Say which it was instead of letting it pass.
        const author = as || projectCode;
        const r = Reports.replyInto(doc.text, threadId, text, author);
        if (r.error) return { ok: false, error: `${r.error} — ${doc.path}`, ...(r.threads ? { threads: r.threads } : {}) };
        // WRITING IS BEING TOLD. The author of a reply has, by construction, heard the version they
        // just wrote — so the stamp goes on BEFORE the write, not as a second pass over the file.
        // Without it the surface owes the author an update about their own words, and in a document
        // whose only member is the agent writing it, nobody but him could ever clear that: he
        // pressed the button and the send quoted the agent's own reply back at the agent.
        //
        // A STAMP THAT CANNOT BE MADE MUST NOT LOSE THE REPLY — the words are the point, the stamp
        // is bookkeeping, so a refusal falls through to the unstamped content rather than failing.
        const stamped = Reports.stampSent(r.content, threadId, author);
        const threadStamped = stamped.error ? r.content : stamped.content;
        // AND ONE LINE UP, ON THE DOCUMENT. The thread stamp alone left the author owing himself an
        // update about his own words — his: *"in a document where I am the only member that is
        // where your '1 update owed' keeps coming from."* Hashed AFTER the thread stamp, because
        // the thread's opening line is part of the document's body and stamping it moved the hash;
        // the `::members` line is not, so this write cannot re-dirty what it just settled.
        //
        // Refusals here are ordinary and silent by design: most reports have no `::members` line at
        // all, and a replier who is not on the document must not be added to it by writing a reply.
        const docStamped = DocMembers.stampDocSent(threadStamped, author);
        const content = docStamped.error ? threadStamped : docStamped.content;
        // G-129 — THE ACK WAS TRUE ABOUT THE WRITE AND SILENT ABOUT THE OUTCOME. `doc.text` is the
        // document this reply was BUILT from (`Reports.read` returns the raw bytes, untranslated), so
        // it is the honest pre-image.
        //
        // AND THE WINDOW IS NARROWER THAN I FIRST WROTE HERE, which matters for what this does and
        // does not buy: between that read and this write there is NO await — `replyInto` and both
        // stamp passes are synchronous — so no other hub request can interleave, and this guard
        // cannot fire because of a concurrent `reply` or a press arriving mid-flight. What it still
        // catches is a writer OUTSIDE this process editing the file in that span: a shell `sed`, a
        // git checkout, an agent's Bash. The measured RFC-099 loss was neither — his `t4` press was a
        // LATER whole-document write carrying no pre-image at all, which is why the guard that
        // actually saves a reply is the one on `writeFile` and not this argument.
        //
        // A CONFLICT IS NOT AN ERROR AND MUST NOT BE FLATTENED INTO ONE. The caller can fix this —
        // re-read and send the same words again — but only if the answer says that rather than
        // "could not write the reply", so the refusal carries `conflict` and says what to do. The
        // words are never lost by this path: nothing is written, and the reply is still in the
        // caller's hand.
        const w = await writeFile(projectCode, { path: doc.path, content, base: doc.text });
        if (w && w.conflict)
          return {
            ok: false,
            conflict: true,
            path: doc.path,
            threadId,
            error:
              "that document changed after this reply was composed, so nothing was written and the reply was NOT delivered — read it again and send the same words, which will apply cleanly on top of whatever landed",
          };
        if (!w || w.ok === false) return { ok: false, error: (w && w.error) || "could not write the reply" };
        // If a show in the room points at this document, keep its fallback copy in step — otherwise
        // the TV and the file show two versions of one report.
        try {
          const state = chatGetTv(projectCode, { show: doc.name });
          if (state && state.args && state.args.report === doc.name)
            chatSetTv.call(this, projectCode, { state: { id: state.id, label: state.label, text: content } });
        } catch {}
        return { ok: true, path: doc.path, threadId, signedAs: author, unsigned: !as };
      },
      // HIS BOARD and HIS CODE COMMENTS (api/board.js, api/comments.js). Both were terminal
      // programs that loaded the hub over HTTP, asked it for the project's root, and then handed
      // themselves a shim forwarding straight back to readFile/writeFile. Inside the hub that shim
      // is the hub. Both keep the rule that mattered: a note or a reply is SIGNED by whoever wrote
      // it, never defaulted — defaulting to the board's owner once stamped a visitor's answer as his.
      // EVERY DOOR THE CAPABILITY HAS, OR THE PARAMETER IS SILENTLY GONE. `status` and
      // `removeSettled` landed in api/board.js with claims and then stopped HERE: this
      // destructuring names the parameters it knows, so a status arrived, was dropped on the floor,
      // and the call fell through to the plain board READ at the bottom of board.js — answering a
      // successful-looking board with the card untouched. He pressed that step of the walk and the
      // card read exactly as before, with nothing anywhere saying why. A parity claim in
      // api/board.test.js now reads this line against the capability's own signature, so the next
      // door added to board.js cannot stop at the hub.
      // THE BOARD IS A FILE, AND A FILE THAT CHANGED SHOULD SAY SO. His catch, 2026-10-19: *"it's
      // not updated in real time — isn't that something we already have with other files? Isn't
      // that a file at the end of the day?"* The panel read it once on mount, so every card, reply,
      // status and title an agent wrote was invisible until he closed and reopened the tab — on the
      // one surface whose whole job is carrying things to him between sessions.
      //
      // The emit rides HERE rather than in api/board.js because this is where the socket is, the
      // same split the chat verbs use; board.js stays a pure capability over a file layer.
      // THE REST ELEMENT IS FORWARDED ON PURPOSE. This door used to destructure the parameters it
      // knew and drop the others on the floor, which put the silent failure HERE rather than in
      // board.js: a caller one version ahead of this hub sent `report=`, the route dropped it, the
      // read fell through, and 125 cards came back looking like a successful write. The vocabulary
      // is board.js's to police — so an unrecognised parameter has to survive the trip to be
      // refused by name there.
      board: async function boardVerb({ projectCode, name, add, replyText, remove, removeSettled, status, state, title, at, as, report, brief, ...rest } = {}) {
        const r = await Board({ projectCode, name, add, reply: replyText, remove, removeSettled, status, state, title, at, as: as || null, report, brief, ...rest });
        // Only a WRITE announces itself — a read that emitted would make every agent's poll look
        // like a change and send every open panel back to the disk for nothing.
        if (r && r.ok) {
          try {
            this.emit(`board-updated:${projectCode}`, { board: name || "board", by: as || null });
          } catch {}
        }
        return r;
      },
      // RFC-071 — the documents in this project that carry membership. The navigator filters by
      // `member`. It used to also answer "who is behind" off prose hashes — gone with the edit
      // channel (his ruling, 2026-11-06): who is owed a fire is the shell's fires engine's to say.
      documents: async ({ projectCode, member, root } = {}) => DocumentMembers({ projectCode, member, root }),
      // RFC-073 — the registered documents: identity + what the last parse saw, with staleness
      // visible. The read the band's tabs and the drawer's counts move onto as slice 2 lands.
      documentsRegistry: async ({ projectCode, kind, arc, member } = {}) =>
        DocumentsRegistry({ projectCode, kind, arc, member }),
      // RFC-097 slice 1 — THE CONCEPT REGISTRY, the browser's data door. Read-only, uncached, and
      // it hands back the WHOLE field set rather than the subset today's card happens to draw:
      // thirteen concept fields and four per relation, with each edge's target split into
      // scope+id so "every edge is walkable" is honoured once here instead of re-derived by every
      // consumer. `reachable:false` distinguishes an unreadable registry from an empty one.
      concepts: async ({ scope, id } = {}) => require("./conceptRegistry").conceptRegistry({ scope, id }),
      // RFC-097 slice 2 — THE LOADED ROWS, the per-agent context record. Read-only, uncached, over
      // THREE records that fail independently: the held set, the dial log, and the runs — whose
      // `skill:` source is the instrument behind the touched group's "a skill absorbed", a term the
      // document promised while the only record it named carried concept dials alone. Each source
      // reports its own reachability, a held concept rows in ONE group rather than both, and no
      // derived staleness score reaches the window (`d1` — the inputs render as themselves until
      // there is data to calibrate a curve).
      loadedRows: async ({ agent, since } = {}) => require("./loadedRows").loadedRows({ agent, since }),
      // RFC-100 slice 7 — THE λ DIAL'S HOME. Read with no args; `{lambda}` MERGE-writes λ only
      // (reabsorbBar is the scheduler's; the merge is the contract), atomically, with refusals
      // said rather than clamped. The window's drawn curve and the scheduler's grading read one
      // number because they read one file.
      // RFC-101 §3.5 — `window` is the fourth field, named explicitly rather than spread, for the same
      // reason the other three are: a spread here would forward any key a caller invented straight
      // into the file the scheduler reads.
      staleness: async ({ lambda, maxDelta, window } = {}) => require("./staleness").staleness({ lambda, maxDelta, window }),
      // RFC-097 slice 4 — THE COMPOSED LOOP-CONTEXT BLOCK, VERBATIM. `d2` is explicit that he
      // watches the LITERAL block rather than a dashboard rendered beside it, so this answers with
      // the exact characters the agent received and never a recomposition: three of the four parts
      // could be rebuilt from files this hub already reads, and the fourth is a 15s in-process
      // cache, so a fresh composition would answer "what it would say now" instead of "what was
      // delivered". The characters survive only in the CLI transcript — autobot composes the block
      // into the user message and emits it nowhere (G-120), and its own transcript reader drops it
      // because the reader skips any text block starting with `<`. Five states, never one empty
      // box: found · none · none-in-tail · no-transcript · no-session, plus unreadable.
      //
      // G-120 IS NOW RESOLVED and this door is the FALLBACK rather than the only road: autobot
      // announces the block (`sessions.cjs:4176`, `moment: "loop-context"`) and the window's seam
      // reads that first (`d5`). What stays here is the half an event cannot answer — turns recorded
      // before the announcement armed. Measured and the reason it still earns its place in reverse:
      // the tail is 4MB and a live transcript reached 3,001,197,756 bytes, so this door honestly
      // answers `none-in-tail` where the event answers outright.
      //
      // `session` RIDES THROUGH, and dropping it was a real defect this claim's own spec caught.
      // `loopBlock.js` takes `{agent, session}` and checks the session FIRST — because the drawer is
      // about the conversation on screen, and an agent whose slot and projectCode differ would
      // otherwise answer about the wrong row (autobot G-56 is exactly that case). The window's switch
      // has always sent `{session}` when one is known; this signature destructured `agent` alone, so
      // the sharper selector was silently discarded and the door fell back to a slot lookup with
      // `agent: undefined`. Published surface disagreeing with documented intent, invisible from
      // either side alone.
      loopBlock: async ({ agent, session } = {}) => require("./loopBlock").loopBlock({ agent, session }),
      // RFC-085 slice 4 — the docs= resolver behind a provenance chip's press: a corpus address in,
      // the absolute file and its heading's 1-based line out, or a refusal a human can read. The
      // compare is the engine's — literal heading text, fence-aware — defined once in
      // api/corpusAddress.js so the window never grows its own notion of a heading.
      corpusAddress: async ({ address } = {}) => require("./corpusAddress").resolveCorpusAddress(address),
      // RFC-076 §4.6 — the reader's first open, stamped once into the hub's own ledger. The clock
      // a report retires on starts HERE, which is why only the window calls it: an agent's parse
      // is not his attention.
      documentOpened: async ({ id, restart } = {}) => StampOpened(id, { restart: !!restart }),
      // DO THE COMMITS AND THE DOCUMENTS AGREE — the check that makes agents committing their own
      // work auditable instead of trusted. Reads both sides itself (the git log's trailers, and
      // the `::commit{sha=}` blocks in every registered document) and reports only where they
      // disagree; `api/commitLinks.js` holds the rules and why each finding is its own kind.
      // IS THE COMMITTED CODE THE RUNNING CODE — `api/armed.js` holds the comparison and why it is
      // a read rather than a watcher. `since` is the ms start time of the process being asked
      // about; left off, it is THIS hub's own start, which is the only process the hub can speak
      // for without guessing. The shell knows when it started and asks about `electron/` with it.
      //
      // Nothing here suggests a restart. The honest answer is a line to read when a fix looks dead.
      // `groups` IS ACCEPTED BESIDE `paths` BECAUSE THE ANSWER CALLS THEM GROUPS. The input and
      // the output disagreeing about the name of the thing is a trap with no upside: read the
      // answer, pass `groups` back, and it was silently ignored — a confident answer about the
      // whole repo to a question about three directories. I did it twice before reading this line.
      armed: async ({ projectCode, since, paths, groups: groupsIn, root } = {}) => {
        const cwd = rootOf(projectCode, root);
        if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
        const at = Number(since) > 0 ? Number(since) : HUB_STARTED_AT;
        const SEP = "\u001f";
        const REC = "\u001e";
        // `--since=@<seconds>` is exact, so there is no window to report and none to get wrong —
        // unlike commitLinks, which reads a fixed count and has to say so. Committer date on both
        // sides (`%ct` and `--since`), because that is when the bytes reached the repository, which
        // is the question a process start time is being compared against.
        // `--no-renames` IS A SIX-SECOND FLAG HERE, for the same reason `commitRecord` already
        // passes it: rename detection re-reads blob contents to decide whether a delete+add was a
        // move, and this door asks for `--name-only` over an open-ended window. Measured
        // 2026-12-19 on this repo — 200 commits took 6.32s WITH it and 0.066s without, 96x; thirty
        // days of history measured 14.5s. The names are what this answers with, and a rename
        // reported as one path instead of two is the wrong answer for "what changed since".
        const log = await git(cwd, [
          "log", `--since=@${Math.floor(at / 1000)}`, "--name-only", "--no-renames",
          `--pretty=format:${REC}%H${SEP}%ct${SEP}%s`,
        ]);
        if (!log.ok) return { ok: false, error: log.error || "git log failed" };
        const commits = String(log.out || "")
          .split(REC)
          .filter((r) => r.trim())
          .map((rec) => {
            const lines = rec.split("\n");
            const [sha, ct, subject] = String(lines.shift() || "").split(SEP);
            return {
              sha: String(sha || "").trim(),
              at: Number(ct) * 1000,
              subject: String(subject || ""),
              files: lines.map((l) => l.trim()).filter(Boolean),
            };
          })
          .filter((c) => c.sha);
        // ON DISK AND NEVER COMMITTED IS THE OTHER WAY WORK IS NOT LIVE, and when a fix looks dead
        // it is the same question wearing different clothes — so it is answered here rather than
        // leaving the reader to run `git status` themselves and join the two by eye.
        const st = await git(cwd, ["status", "--porcelain"]);
        const uncommitted = st.ok ? parseStatus(st.out).map((f) => f.path) : [];
        const asked = paths != null ? paths : groupsIn;
        const groups = Array.isArray(asked) ? asked : typeof asked === "string" && asked ? [asked] : [];
        return {
          projectCode,
          // WHOSE START TIME THIS IS. A baseline the caller cannot attribute is a baseline they
          // cannot check, and "the hub" versus "a process you named" are different claims.
          baseline: Number(since) > 0 ? "as given" : "this hub's own start",
          ...armedOf({ since: at, groups, commits, uncommitted }),
          // SAID RATHER THAN IMPLIED: an uncommitted-read failure is not an empty tree.
          ...(st.ok ? {} : { uncommittedUnknown: st.error || "git status failed" }),
        };
      },
      commitLinks: async ({ projectCode, since, root } = {}) => {
        const cwd = rootOf(projectCode, root);
        if (!cwd) return { ok: false, error: noFolder(projectCode, Object.keys(projectRoots())) };
        const SEP = "\u001f";
        const REC = "\u001e";
        // THE FILE LIST RIDES ALONG, so the audit can tell a report's own writing commit from a
        // real broken link. Without it every account ever filed left a permanent entry in `oneWay`
        // — nine of them by this point, all structural — and the tenth, a code commit whose
        // document genuinely forgot to record it, would have had nowhere to stand out.
        //
        // THE RECORD MARKER LEADS AND THE BODY GETS ITS OWN TERMINATOR, and both are forced by
        // `--name-only`: git appends the names AFTER the pretty output, so a trailing `REC` would
        // land before the files, and `%B` is multi-line so the body and the names blur without a
        // `SEP` between them. (The `armed` handler above can split on lines because its format is
        // single-line; this one cannot.)
        // `--no-renames`, same six seconds as the door above and worse at this one's ceiling: the
        // count here reaches 2,000, which measured 33.5s with rename detection on.
        const log = await git(cwd, [
          "log", `--max-count=${Math.min(Math.max(Number(since) || 200, 1), 2000)}`,
          "--name-only", "--no-renames",
          `--pretty=format:${REC}%H${SEP}%s${SEP}%B${SEP}`,
        ]);
        if (!log.ok) return { ok: false, error: log.error || "git log failed" };
        const commits = String(log.out || "")
          .split(REC)
          .filter((r) => r.trim())
          .map((r) => {
            const [sha, subject, message, names] = r.split(SEP);
            return {
              sha: String(sha || "").trim(),
              subject: String(subject || ""),
              message: String(message || ""),
              // A MERGE LISTS NOTHING, and an absent list must never read as "touched nothing" —
              // the audit treats empty as unknowable rather than as proof of a self-reference.
              files: String(names || "").split("\n").map((l) => l.trim()).filter(Boolean),
            };
          })
          .filter((c) => c.sha);
        // EVERY REGISTERED DOCUMENT, not only this project's: a commit here routinely serves an
        // objective whose arc lives in another repo, and scoping the documents to the commit's
        // project would report that correct link as dangling.
        const rows = DocumentsRegistry({});
        // A REGISTERED DOCUMENT THE HUB CANNOT OPEN IS KEPT, NOT DROPPED. This read used to end in
        // `.filter(Boolean)`, which made an unreadable row vanish before `audit` ever saw it — and
        // the consequence was not a quiet undercount, it was a false accusation: `byId` had no
        // entry, so every commit whose `Serves:` named that document came back `dangling`, "serves
        // an id nothing registered", about a document that IS registered. A reader following that
        // finding edits a trailer that was already right.
        //
        // So the failure is carried with the reason the read failed, and the two causes are told
        // apart because the fixes are different places: no folder known for the project (the
        // shell's registry, or a project on another machine) versus the file not being where the
        // row says it is (a move the parse has not caught up with).
        const unreadable = [];
        const documents = rows
          .map((r) => {
            const base = rootOf(r.project);
            const abs = base && r.path ? path.resolve(base, r.path) : r.path;
            let text = "";
            try {
              text = fsGit.readFileSync(abs, "utf8");
            } catch {
              unreadable.push({
                id: r.id,
                kind: String(r.kind || ""),
                path: r.path || "",
                project: r.project || "",
                looked: abs || "",
                why: base ? "the file is not where the registry says it is" : "no folder known for this project",
              });
              return null;
            }
            return { id: r.id, kind: r.kind, path: r.path, project: r.project, text };
          })
          .filter(Boolean);
        // THE WINDOW IS PART OF THE ANSWER. Without it, "the two directions agree" is a sentence
        // about however far back this call happened to look — which is 200 commits by default, and
        // silently. The facts go beside the findings so the reader can tell a clean project from a
        // short look (card 2026-11-09: "2 findings at 200, 24 at 300").
        const win = CommitLinks.windowFacts({ requested: since, commits });
        // WHAT THIS REPO ONCE HELD, read out of GIT because the documents are gone from disk.
        //
        // A report's normal end of life — the janitor collects it, its row leaves the registry —
        // used to make every trailer that ever named it read "serves an id nothing registered".
        // Measured here 2026-11-11: 49 such findings at a 400-commit window, with one structured
        // id (an RFC) hiding among them. The reasoning was never lost; it is one `git show` away,
        // and that is exactly what the finding carries now.
        //
        // COST, MEASURED: one `git log --diff-filter=D` (0.06s) plus one `git show` per distinct
        // deleted markdown path — 105 of them here, 1.0s all in. Capped, and the cap is reported,
        // because a check that silently stops looking is the fault this same door was fixed for.
        const retired = {};
        let retiredScanned = 0;
        let retiredCapped = false;
        const del = await git(cwd, ["log", "--diff-filter=D", "--name-only", "--format=%x01%H", "--", "*.md"]);
        if (del.ok) {
          const pairs = [];
          const seenPath = new Set();
          let delSha = "";
          for (const line of String(del.out || "").split("\n")) {
            if (line.startsWith("\u0001")) { delSha = line.slice(1).trim(); continue; }
            const rel = line.trim();
            // THE FIRST DELETION WINS, and the log is newest-first — so a path deleted, restored and
            // deleted again reports the latest burial rather than the first.
            if (!rel || seenPath.has(rel)) continue;
            seenPath.add(rel);
            pairs.push({ sha: delSha, rel });
          }
          retiredCapped = pairs.length > RETIRED_SCAN_CAP;
          for (const { sha: dsha, rel } of pairs.slice(0, RETIRED_SCAN_CAP)) {
            const show = await git(cwd, ["show", `${dsha}^:${rel}`]);
            if (!show.ok) continue; // a root commit has no parent to read from — not evidence either way
            retiredScanned += 1;
            const m = String(show.out || "").slice(0, 4000).match(LEAF_ID);
            if (!m) continue; // markdown that was never a registered document
            const id = m[2].replace(/^"|"$/g, "");
            if (!retired[id]) retired[id] = { path: rel, sha: dsha };
          }
        }
        // WHERE EVERY RECORD'S COMMIT ACTUALLY IS — asked only of the records the rule cannot
        // already answer from the window, and asked as an EXISTENCE question rather than a
        // reachability one.
        //
        // The first version of this built one `git log --format=%H` per project and matched against
        // it. That is reachability from HEAD, and it reported 45 records in RFC-078 as pointing
        // nowhere — every one a real commit on `before-rfc078-rollback`, a branch HEAD cannot see.
        // So the fast list is `--all` (every ref, 0.02s on a 900-commit repo) and anything it
        // misses is confirmed with `cat-file`, which is what the window itself resolves through.
        // A finding here is never a guess.
        const roots = {};
        const refShas = {};
        for (const pc of [...new Set([projectCode, ...documents.map((d) => d.project)].filter(Boolean))]) {
          const dir = rootOf(pc);
          if (!dir) continue;
          roots[pc] = dir;
          const all = await git(dir, ["log", "--all", "--format=%H"]);
          refShas[pc] = all.ok ? String(all.out || "").split("\n").map((x) => x.trim()).filter(Boolean) : null;
        }
        const inRefs = (pc, sha) => Array.isArray(refShas[pc]) && refShas[pc].some((full) => CommitLinks.sameSha(full, sha));
        const exists = async (pc, sha) => {
          if (!roots[pc]) return false;
          if (inRefs(pc, sha)) return true;
          const r = await git(roots[pc], ["cat-file", "-e", `${sha}^{commit}`]);
          return r.ok;
        };
        const resolved = {};
        let asked = 0;
        for (const d of documents) {
          for (const rec of CommitLinks.recordsIn(d.text)) {
            const home = rec.project || d.project;
            if (!home || !roots[home]) continue; // a repo this hub cannot see is not a finding
            const key = `${home}:${rec.sha}`;
            if (key in resolved) continue;
            if (home === projectCode && commits.some((c) => CommitLinks.sameSha(c.sha, rec.sha))) continue; // in the window
            asked += 1;
            if (await exists(home, rec.sha)) { resolved[key] = true; continue; }
            let foundIn = false;
            for (const other of Object.keys(roots)) {
              if (other === home) continue;
              if (await exists(other, rec.sha)) { foundIn = other; break; }
            }
            resolved[key] = foundIn;
          }
        }
        const verdict = CommitLinks.audit({ commits, documents, retired, resolved, unreadable, registered: rows.length, project: projectCode });
        // IT LEAVES A LINE IN THE LOG. His ruling, 2026-11-11: this check is not a surface and not
        // a gate — *"it's a log… that's how I pick up things, I will start learning what it is if
        // it was a log and I see it naturally."* Boring on a normal day, by design; see
        // `commitLinks.logLine` for why `oneWay` is deliberately not in it.
        console.log(CommitLinks.logLine({ projectCode, window: win, ...verdict }));
        return {
          ok: true,
          projectCode,
          window: win,
          retiredScan: { paths: retiredScanned, found: Object.keys(retired).length, capped: retiredCapped, cap: RETIRED_SCAN_CAP },
          shaScan: { projects: Object.keys(roots).length, asked },
          ...verdict,
        };
      },
      comments: async ({ projectCode, path, replyText, at, as } = {}) =>
        CodeComments({ projectCode, path, reply: replyText, at, as: as || null }),
      // DRIVING THE WINDOW — FOUR METHODS (api/drive.js), not one door with a verb string.
      // `svDrive` took `verb: "nav" | "refresh" | "act" | "highlight"` and switched on it, so four
      // MCP tools funnelled into one method to fan back out. That is a command line's shape, and it
      // was here because the implementation was `cli/chat.js` — which reached the hub over HTTP to
      // read a registry the hub holds in memory. The validation is the capability; it lives in
      // api/drive.js, pure, and the emit happens here where the chat state is.
      nav: function (arg = {}) {
        // A FILE IS RESOLVED BEFORE IT IS REPORTED. This verb used to validate
        // stats tabs and service names and pass `file:` through blind — answering "navigated →
        // pulled up <path>" for a file it never checked, which is how an agent told him yes a
        // minute before his pane said "outside the project folder". A refusal comes back as the
        // refusal, by name; a machine file comes back addressed as one, so the window knows which
        // door to read it through.
        if (arg && arg.file) {
          const r = resolveAnyPath(arg.file, arg.projectCode || "");
          if (!r || !r.resolved)
            return { error: (r && r.reason) || `nothing at "${arg.file}"`, ...(r && r.candidates ? { candidates: r.candidates } : {}) };
          arg = { ...arg, file: r.path + (r.suffix || ""), ...(r.machine ? { machine: true } : r.projectCode && r.projectCode !== arg.projectCode ? { fileProject: r.projectCode } : {}) };
        }
        return sendDrive.call(this, Drive.nav(arg, ConnectedServices.getAllConnections() || []), arg);
      },
      refresh: function (arg = {}) {
        return sendDrive.call(this, Drive.refresh(arg), arg);
      },
      act: function (arg = {}) {
        return sendDrive.call(this, Drive.act(arg), arg);
      },

      connect: async ({ url } = {}) => {
        // agent-side connect (his t4 call): a URL in, the project's services registered
        const list = await getServices(url);
        const arr = Array.isArray(list) ? list : [];
        return { connected: arr.map((s) => ({ projectCode: s.projectCode, serviceId: s.serviceId })) };
      },
      disconnect: async ({ projectCode, serviceId } = {}) => {
        if (!projectCode) return { ok: false, error: "projectCode required" };
        // never report a disconnect that removed nothing (caught by RFC-056's own verification)
        const svcs = ConnectedServices.findProject(projectCode) || [];
        if (!svcs.length) return { ok: false, error: `no connected project "${projectCode}"` };
        if (serviceId) {
          if (!svcs.some((s) => s.serviceId === serviceId)) return { ok: false, error: `no service "${serviceId}" in ${projectCode}` };
          await deleteService(projectCode, serviceId);
        } else {
          for (const s of svcs) await deleteService(projectCode, s.serviceId);
        }
        return { ok: true };
      },
    })
    // THE HUB'S OWN SPEC STORE — the same `Plugin` module every decorated service publishes, mounted
    // in the ordinary module chain. `collectTests` asks each service's `Plugin.getTests()`; without
    // this door the hub's saved specs (api/specs/) are files nothing serves. What the hub does NOT
    // do is use the full systemview-plugin on itself: that shape phones home over HTTP to a hub that
    // is still booting, and measured 2026-11-07 it stood up a second service and wedged the boot.
    .module(
      "Plugin",
      require("../systemview-plugin/SystemViewModule")({
        App,
        specs: path.resolve(__dirname, "specs"),
        projectCode: "systemview-test",
        serviceId: "Hub",
        svDir: path.resolve(__dirname, "../.systemview"),
        root: path.resolve(__dirname, ".."),
        // TEST-SIDE LOGIC, through the same `module` option every service uses: the board a spec
        // may scribble on. Specs write to the board NAMED `spec` — a separate file from his — and
        // this clears it, because a spec that counts its own leftovers passes exactly once.
        // Measured within the hour: without it, eight fixture cards from earlier runs answered a
        // spec that planted three.
        module: {
          resetSpecBoard() {
            const root = rootOf("systemview-test");
            if (!root) return { ok: false, error: "no folder for systemview-test" };
            const abs = path.join(root, ".systemview/boards/spec.md");
            const existed = fsGit.existsSync(abs);
            if (existed) fsGit.unlinkSync(abs);
            return { ok: true, cleared: existed, board: "spec" };
          },
          // G-117 `c-the-predicate-and-the-sentence-agree` — A TRANSCRIBING READ of the claim-kinds
          // table, so a `::test` chip has a NAMESPACE to address. `claimKinds.js` is a plain module
          // with no door of its own, and a chip names a namespace rather than a path.
          //
          // IT TRANSCRIBES; THE SPEC JUDGES. Every field comes back verbatim — `owes`, the derived
          // `proof`, `excludes`, `defended`, the `says` sentence, and a per-block accepts map — so
          // the spec's assertions are over data a reader can see rather than over this method's
          // opinion. `violations` is the one judgment it makes, and the skill's carve-out is the
          // reason it is allowed here: a red on it is ambiguous between NOTHING. Each entry names
          // the kind, the invariant and the block, and the table it was computed from is in the
          // same response, so a reader recomputes the verdict instead of trusting it.
          //
          // THE INVARIANTS ARE STRUCTURAL, which is what keeps this on the right side of the line:
          // every one is a comparison between two fields of the same entry. None of them asks
          // whether a kind's classification is CORRECT — that is doctrine, and it lives in
          // `docs/how-we-work/claims.md`, not in a method.
          claimKindTable() {
            const { KINDS, PROOF_KINDS, blocksOf } = require("../systemview-plugin/claimKinds");
            const blocks = [...new Set(Object.values(PROOF_KINDS).flat())];
            // A block NAMED AS A BLOCK in the sentence — `::test`, `:::run`, `:cmd[`, `<image`.
            // Not a bare word: contractual's sentence says "the system runs its proof", and a
            // word match would read that as naming the `run` block and report a false violation.
            const names = (says, n) => new RegExp(`(?::{1,3}|<)${n}\\b`).test(String(says || ""));
            const violations = [];
            const flag = (kind, invariant, block) =>
              violations.push(block ? { kind, invariant, block } : { kind, invariant });
            const byName = {};
            KINDS.forEach((k) => {
              const excludes = k.excludes || [];
              const accounted = new Set([...k.proof, ...excludes]);
              if (JSON.stringify(k.proof) !== JSON.stringify(blocksOf(k.owes))) {
                flag(k.name, "proof-is-not-the-flattening-of-owes");
              }
              excludes.filter((b) => k.proof.includes(b)).forEach((b) => flag(k.name, "excluded-and-accepted", b));
              blocks.filter((b) => !accounted.has(b)).forEach((b) => flag(k.name, "block-accounted-for-by-neither-list", b));
              blocks
                .filter((b) => names(k.says, b) && !accounted.has(b))
                .forEach((b) => flag(k.name, "sentence-names-a-block-neither-list-accounts-for", b));
              if (!!k.defended !== k.owes.includes("contract")) flag(k.name, "defended-disagrees-with-owes");
              byName[k.name] = {
                word: k.word,
                owes: k.owes,
                proof: k.proof,
                excludes,
                defended: !!k.defended,
                says: k.says,
                accepts: Object.fromEntries(blocks.map((b) => [b, k.proof.includes(b)])),
              };
            });
            return { ok: true, count: KINDS.length, blocks, vocabulary: PROOF_KINDS, byName, violations };
          },
          // RFC-097 `c-the-surfaces-never-write` — A MEASURING READ, and the ONE doorless line in
          // that claim's action list. The claim is that the three context surfaces are READERS and
          // that a write path from them does not exist, and the only way to observe a store not
          // changing is to observe the store: no product door reports the bytes of a record, so
          // this transcribes them. It CALLS, READS and HANDS BACK what it saw — it decides nothing,
          // it compares nothing, and the comparison lives in the spec where a reader can see it.
          //
          // Why this rather than grepping the doors for `writeFile`: a grep proves a shape, and the
          // claim is about BEHAVIOUR. Bracketing real calls to all three doors between two reads of
          // the same independent observer proves the thing itself — including a write some other
          // path smuggled in, which no grep of the doors would ever catch.
          // `expect` is the stamp from an EARLIER read, handed back in so this call can say whether
          // it still holds. The comparison lives here only because a run block's `tv()` resolves in
          // ARGUMENTS and not in assertion values — so the choice is this, or no comparison at all.
          // Both operands come back verbatim beside the verdict, so a reader checks the judgment
          // rather than trusting it, and a red here is ambiguous between NOTHING: two strings either
          // match or they do not.
          contextRecordsFingerprint({ expect = null } = {}) {
            const home = require("os").homedir();
            const dir = process.env.AUTOBOT_CONTEXT_DIR || path.join(home, ".autobot", "context");
            const files = {
              holds: path.join(dir, "concept-holds.json"),
              dials: path.join(dir, "concept-usage.jsonl"),
              concepts: path.join(dir, "concepts.json"),
              sessions: process.env.AUTOBOT_SESSIONS || path.join(home, ".autobot", "sessions.json"),
            };
            // THE TWO RECORDS THAT WERE MISSING RATHER THAN EXCLUDED. `Hub.Agent.loadedRows` reads SIX
            // record families (loadedRows.js: HOLDS, DIALS, WORKLISTS, LEDGER, the session store, and
            // the registry) and this door reported four. An ABSENT record is the one thing a no-write
            // proof cannot be read for: an exclusion is on screen and arguable, while an omission is
            // invisible and reads as coverage. Both of these are DIRECTORIES, so each folds its whole
            // entry set — an added or removed file moves the count, and an append to an existing file
            // moves the size and the mtime. A bare `statSync` on the directory itself would catch the
            // first and miss the second, which is the whole failure mode here: the ledger grows by
            // appending to today's file and never by adding one.
            const dirs = {
              worklists: process.env.AUTOBOT_WORKLISTS_DIR || path.join(home, ".autobot", "worklists"),
              ledger: process.env.AUTOBOT_LEDGER_DIR || path.join(home, ".autobot", "logs"),
            };
            const records = {};
            for (const [name, file] of Object.entries(files)) {
              let st = null;
              try {
                st = fsGit.statSync(file);
              } catch {
                st = null;
              }
              records[name] = st
                ? { file, exists: true, size: st.size, mtimeMs: Math.round(st.mtimeMs) }
                : { file, exists: false, size: null, mtimeMs: null };
            }
            for (const [name, file] of Object.entries(dirs)) {
              let names = null;
              try {
                names = fsGit.readdirSync(file).sort();
              } catch {
                names = null;
              }
              if (!names) {
                records[name] = { file, exists: false, size: null, mtimeMs: null, entries: null };
                continue;
              }
              let size = 0;
              let mtimeMs = 0;
              let entries = 0;
              for (const n of names) {
                try {
                  const st = fsGit.statSync(path.join(file, n));
                  if (!st.isFile()) continue;
                  entries += 1;
                  size += st.size;
                  if (st.mtimeMs > mtimeMs) mtimeMs = st.mtimeMs;
                } catch {
                  // An entry that vanished between readdir and stat is churn, and churn is precisely
                  // what this record exists to report — it lands as a moved count rather than a throw.
                }
              }
              records[name] = { file, exists: true, size, mtimeMs: Math.round(mtimeMs), entries };
            }
            // One string the spec can compare in a single assertion, because comparing four objects
            // field by field across two steps is where a reader stops being able to check it.
            const fold = (names) =>
              names
                .map((n) => {
                  const r = records[n];
                  if (!r.exists) return `${n}:absent`;
                  // A DIRECTORY RECORD CARRIES ITS ENTRY COUNT TOO, so one file appearing while
                  // another vanishes with the same total bytes still moves the stamp. On a plain file
                  // record there is no count and the suffix is omitted rather than written as zero.
                  const count = typeof r.entries === "number" ? `x${r.entries}` : "";
                  return `${n}:${r.size}@${r.mtimeMs}${count}`;
                })
                .join(" ");
            const all = Object.keys(records);
            // Named, returned, and read by BOTH the narrow stamp and the verdict — see the reasons
            // stated below. An exclusion a caller cannot enumerate is an omission with better manners.
            const EXCLUDED = ["dials", "sessions", "ledger", "worklists"];
            const NARROW = all.filter((n) => !EXCLUDED.includes(n));
            return {
              ok: true,
              records,
              // EVERY record, including the append-only dial log.
              stamp: fold(all),
              // AND THE NARROW ONE THE SPEC ASSERTS ON — stated here rather than hidden, because
              // excluding a record from a no-write proof is exactly the kind of convenience that has
              // to be VISIBLE to be honest. Two of the four are excluded and each for its own reason:
              //
              //   `dials` — APPEND-ONLY AND SHARED. Every agent on this machine appends whenever it
              //   dials a concept, so a peer working in another window moves its size between two
              //   reads taken seconds apart.
              //   `sessions` — WRITTEN CONTINUOUSLY BY THE HARNESS, once per session per activity,
              //   including by the very call that presses this door. Measured: its mtime moved
              //   within the same minute as this read. The first version of this proof asserted on
              //   it and PASSED on 34ms of luck, which is the worst kind of green.
              //
              //   `ledger` — APPEND-ONLY AND SHARED, the same reason as `dials` and a louder one:
              //   every agent on this machine appends a row for every tool call it makes, so today's
              //   file grows between two reads taken a second apart. Measured over the 15 retained
              //   days: 48,375 rows.
              //   `worklists` — WRITTEN BY EVERY AGENT'S OWN WORKLIST WRITES, including the run that
              //   is executing the spec that presses this door. A run block that marks its own
              //   progress moves this record, so asserting on it would make the proof's green depend
              //   on the proof not reporting itself.
              //
              // What remains is the pair that a surface writing would plausibly touch and that
              // nothing else writes on a seconds timescale: the held set and the concept registry.
              // A narrower proof that is always true beats a wider one whose reds mean "somebody
              // else was working" — a flaky proof's failures teach nothing.
              //
              // ALL SIX still come back, so the difference stays readable: a spec green on the
              // narrow stamp while the wide one moved is a peer at work, visible, not a silent pass.
              //
              // ONE list, not two — the narrow stamp and the verdict read the same `NARROW` set, so
              // they cannot drift apart into a door that reports one exclusion and judges another.
              stampOfTheRecordsNothingElseWrites: fold(NARROW),
              excludedFromTheNarrowStamp: EXCLUDED,
              // THE SAME LIST AS ONE STRING, so a spec can pin the WHOLE exclusion set in a single
              // scalar assertion. An array is not assertable in a run block without indexing into it,
              // and an exclusion set that can grow without reddening anything is the exact failure
              // this field exists to prevent: adding a fifth record to EXCLUDED turns this red.
              excludedFromTheNarrowStampAsWords: EXCLUDED.join(" "),
              expect,
              unchangedSinceExpect:
                typeof expect === "string" && expect.length ? fold(NARROW) === expect : null,
              readAt: Date.now(),
            };
          },
          // RFC-086 — THE PROJECTOR'S DOOR, a rung-4 wrapper (spec-authoring): the ontology
          // projector is a node CLI, not a service, so this transcribes one invocation of the real
          // tool — `node tools/project-ontology.mjs <args>` with the SV_PROJECT_* overrides the
          // tool itself defines — and hands back exactly what the process said. It decides nothing:
          // code, stdout and stderr come back verbatim, and every judgment lives in the saved spec
          // where a reader can see it. The env whitelist is the one bound — this door runs the
          // projector, never an arbitrary command with an environment of the caller's choosing.
          projectorRun({ args = [], env = {} } = {}) {
            const { execFileSync } = require("child_process");
            const root = path.resolve(__dirname, "..");
            const script = path.join(root, "tools/project-ontology.mjs");
            const ALLOWED = ["SV_PROJECT_REGISTRY", "SV_PROJECT_GRAMMAR", "SV_PROJECT_BLOCKS", "SV_PROJECT_CAPS"];
            const extra = {};
            for (const k of Object.keys(env || {})) {
              if (!ALLOWED.includes(k)) return { ok: false, error: `env key refused: ${k} — this door honours only ${ALLOWED.join(", ")}` };
              extra[k] = String(env[k]);
            }
            const FLAGS = ["--stdout", "--check", "blocks", "documents", "capabilities"];
            const argv = (Array.isArray(args) ? args : []).map(String);
            const bad = argv.find((a) => !FLAGS.includes(a));
            if (bad) return { ok: false, error: `arg refused: ${bad} — this door takes only ${FLAGS.join(", ")}` };
            try {
              const out = execFileSync("node", [script, ...argv], {
                env: { ...process.env, ...extra },
                encoding: "utf8",
                timeout: 30000,
              });
              return { ok: true, code: 0, out, err: "" };
            } catch (e) {
              return {
                ok: true, // the DOOR worked; the tool refusing is the answer, not an error
                code: e.status == null ? -1 : e.status,
                out: String(e.stdout || ""),
                err: String(e.stderr || ""),
              };
            }
          },
          // (world) RFC-086 — FIXTURE RECIPES for the projector specs: each kind writes one broken
          // or altered source into a fresh tmp directory and returns its path. World-building only —
          // no assertion ever reads this door's answer beyond taking the path; the proof reads
          // projectorRun's. "missing" returns a path nothing created, which is the one recipe that
          // writes nothing at all.
          projectorFixture({ kind = "" } = {}) {
            const os = require("os");
            const root = path.resolve(__dirname, "..");
            const dir = fsGit.mkdtempSync(path.join(os.tmpdir(), "sv-projector-spec-"));
            const put = (name, content) => {
              const file = path.join(dir, name);
              fsGit.writeFileSync(file, content);
              return { ok: true, kind, path: file };
            };
            if (kind === "missing") return { ok: true, kind, path: path.join(dir, "does-not-exist.cjs") };
            if (kind === "junk") return put("junk.cjs", "this is not javascript {{{");
            if (kind === "renamed-grammar") return put("renamed.cjs", "module.exports = { BLOCK_NAMES: ['claim'] };");
            if (kind === "renamed-blocks") return put("renamed.cjs", "module.exports = { LEAVES: {} };");
            if (kind === "renamed-caps") return put("renamed.cjs", "module.exports = { TABLE: {} };");
            if (kind === "tiny-registry")
              return put("tiny-registry.js", "export const BLOCKS = {\n  ns: { Component: 1 },\n  ui: { Component: 1 },\n};\n");
            if (kind === "short-grammar") {
              // the real vocabulary minus one name — reads the real registry so the fixture tracks it
              const src = fsGit.readFileSync(path.join(root, "src/atoms/Markdown/registry.js"), "utf8");
              const names = [...new Set([...src.matchAll(/^ {2}([a-z][a-z0-9]*): \{/gm)].map((m) => m[1]))].filter((n) => n !== "claim");
              return put(
                "short-grammar.cjs",
                `module.exports = { NAMES: ${JSON.stringify(names)}, INLINE_NAMES: new Set(["report","file","ns","ui"]), FLOOR: { thread: 4 } };`
              );
            }
            if (kind === "altered-registry") {
              // the real registry with one doc comment changed — valid, parity-clean, different output
              const src = fsGit.readFileSync(path.join(root, "src/atoms/Markdown/registry.js"), "utf8");
              return put("altered-registry.js", src.replace("links — navigate, don't describe", "links — navigate, don't describe (spec drift)"));
            }
            if (kind === "altered-caps") {
              // the real grant table plus one appended namespace — valid CJS, different projection
              const src = fsGit.readFileSync(path.join(require("os").homedir(), "autobot/electron/apps/capabilities.cjs"), "utf8");
              return put("altered-caps.cjs", `${src}\nmodule.exports.GRANTS.dictation["zzz-spec-namespace"] = "*";\n`);
            }
            if (kind === "altered-blocks") {
              // the real registration table plus one appended carried scalar — and it REQUIRES the
              // real module from its home rather than copying the source, because blocks.cjs has
              // dependencies a copy in tmp cannot resolve. Changes ONLY the documents projection,
              // so a drift here must name derived-documents.md.
              const real = path.join(require("os").homedir(), "autobot/electron/markdown/blocks.cjs");
              return put(
                "altered-blocks.cjs",
                `const real = require(${JSON.stringify(real)});\n` +
                  `module.exports = { ...real, REGISTRATION: { ...real.REGISTRATION, gap: { ...real.REGISTRATION.gap, carry: ["by", "zzzspecdrift"] } } };\n`
              );
            }
            return { ok: false, error: `unknown fixture kind: ${kind}` };
          },
        },
      }),
    )
    .on("ready", (system) => {
      // THE HUB REGISTERS WITH ITSELF, IN-PROCESS — his design: *"since the hub is hosting itself,
      // it doesn't need to take the regular path."* The regular path is the plugin phoning the hub
      // over HTTP; here `connect` is a local function and the ready payload is exactly what the
      // plugin would have sent. One call, no wire, no second service, nothing to wedge.
      (async () => {
        const { getSpecList } = require("../systemview-plugin/utils");
        // FROM THE SERVICE'S OWN SELF-DESCRIPTION, not the ready payload. The payload's module list
        // aggregates everything this process hosts — measured 2026-11-07: six modules including a
        // second `SystemView` (the plugin's log module from a hosted sibling) and `SystemViewChat`,
        // and the duplicate name overwrote the hub's real 93-method module in every client built
        // from the record, so the runner read the hub as "did not answer". The service's own answer
        // at its URL is the clean four. Worse, the dirty record wrote itself into the launch cwd's
        // manifest and REPLAYED on every boot — registering from the fetched truth is what breaks
        // that loop.
        const own = `http://${host}:${port}/${route}`;
        const connectionData = await httpClient.request({ url: own });
        connect({
          system: { connectionData, modules: connectionData.modules, routing: system && system.routing, services: system && system.services },
          projectCode: "systemview-test",
          serviceId: "Hub",
          specList: getSpecList(path.resolve(__dirname, "specs")),
        });
      })().catch((e) => {
        // Registration is a citizenship upgrade, never a boot condition: the hub serves every
        // window and agent without it, and says why instead of dying.
        console.warn(`[systemview] the hub could not register its own service: ${(e && e.message) || e}`);
      });
      server.get("*", (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.sendFile(indexPath);
      });

      // Hosted projects live IN this process — replay the hub's own hosted registry BEFORE the
      // connection probe, so a hub restart resurrects them no matter which repo's CLI hosted
      // them originally (his bug: BUApp vanished on every restart until its CLI reran).
      hostingUnit
        .rehostAll()
        .catch(() => {})
        .finally(() => {
          ConnectedServices.refreshConnections();
          // Projects serve their own rooms before anyone speaks — see warmAllChats.
          warmAllChats(bootCtx);
        });
    });

  return new Promise((resolve) => App.on("ready", resolve));
};
