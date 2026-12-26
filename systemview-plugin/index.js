const fs = require("fs");
const path = require("path");
const SystemViewModule = require("./SystemViewModule");
const ChatModule = require("./ChatModule");
const createStats = require("./stats");
const { getSpecList, ensureDir } = require("./utils");

// Our own modules — never traced, never counted in the project's stats. A module added to the
// plugin MUST be added here in the same change, or our plumbing shows up as the project's traffic
// (a chat append would have been logged and counted as one of their calls).
const SKIP_MODULES = ["Plugin", "SystemView", "SystemViewChat"];

// A TRACE PAYLOAD IS CLONED SAFELY OR IT TAKES THE SERVICE DOWN — see systemview-plugin/safeClone.js
// for the crash this replaces (a Mongoose Query's topology cycle, encoded at emit time, killing the
// host on the ERROR path). `redactClone` returned the caller's RAW object whenever no redact paths
// were configured, which made the default configuration the dangerous one.
const { safeClone } = require("./safeClone");
const { safeEmit } = require("./safeEmit");

module.exports = function ({
  connection = "http://localhost:3300/systemview/api",
  specs = "./specs",
  logs = "./systemview.logs",
  // all SystemView runtime files live under this folder in the observed project's cwd.
  dir = ".systemview",
  // the observed project's directory. Defaults to cwd (the plugin running inside its own
  // service). A HOSTED service runs in the hub's process, so the hub passes the target repo here —
  // every path (runtime dir, file providers, project doc) resolves against it instead of cwd.
  root = process.cwd(),
  // truthy = this service is CLI-HOSTED; the value is the committed folder's path relative
  // to `root` (e.g. "systemview"). Rides the registration, the manifest entry, and getConnection so
  // the hub can re-host on boot and the UI can mark the service plum.
  hosted = false,
  limit = 100,
  projectCode,
  serviceId,
  module,
  headers = {},
  // Declares this service COOKIE-CREDENTIALED: its CORS reflects the origin and allows
  // credentials, and it authenticates via session cookies — so browser clients must send
  // withCredentials even though it declares no header profile. Rides the registration to the UI.
  credentials = false,
  useSystemViewLogs = true,
  useSystemViewUI = true,
  // Write/refresh this service's entry in the local systemview.manifest.json on startup. INDEPENDENT
  // of the UI — a service with no local UI still writes its manifest so the CLI (or a remote UI) can
  // reach it via the manifest. Default on; set false to opt out.
  writeManifest = true,
  trace: traceConfig = true,
  // RFC-015 Reports: roll up the trace stream into bounded per-method + time-bucketed stats.
  // `true` (default) / `false`, or an object of overrides ({ bucketMs, retention, file }).
  stats: statsConfig = true,
  // RFC-015 §5 LB mode: normally auto-detected (App.getModule("Tentacle")), but the shipped
  // LoadBalancer is Service()-based with no plugin system yet — so a host that HOLDS the live
  // Tentacle handle (same process) can pass it explicitly and the plugin observes the cluster
  // through it. Explicit handle wins over detection.
  tentacle: tentacleHandle = null,
  redact = [],
  exclude = [],
  // buAPI RFC-048 §4.9 / G-47: records older than this many days are rotated OUT of the .logs file.
  // The read-side `limit` only ever bounded the VIEW; this bounds the file on disk.
  logRetention = 14,
  // The file's SIZE bound, beside the age bound — because age rotation alone let a file reach
  // 682MB and then could not run at all (the self-lock above readTailLines). Bytes; floor 8MB.
  maxLogBytes,
}) {
  return function (App, system) {
    // one folder for everything SystemView writes into the project.
    const SV_DIR = path.resolve(root, dir);
    ensureDir(SV_DIR);
    // PER-SERVICE log file (mirrors the per-service stats file below). Sibling services in one project
    // share this cwd; a single shared log file meant every service's getLog returned the WHOLE file, so
    // aggregating logs across N services duplicated every record N times. Giving each service its own file
    // (systemview.<serviceId>.logs) makes getLog return only that service's records — reads merge cleanly
    // by timestamp with zero duplication, and it's already how things look when services run on separate
    // hosts. `logs` config still overrides the base name.
    const logBase = String(logs).replace(/\.logs$/, "");
    const LOG_FILE = path.resolve(SV_DIR, `${logBase}.${serviceId || "default"}.logs`);
    // -- RFC-048 §4.9 / G-47: LOG ROTATION. The .logs file is append-only and getLog only bounds the
    //    READ (a trailing slice), so the FILE grew without limit — 340 MB measured on the dev box,
    //    and on a shared droplet a full disk takes every service down. Rotation keeps only records
    //    inside the retention window. It runs off the append seam on a CADENCE (never every write —
    //    a cheap append is the whole reason the format is append-only) and once at startup, so even
    //    a long-idle file is bounded with no new traffic. --
    const LOG_MAX_AGE_MS = Math.max(1, Number(logRetention) || 14) * 24 * 60 * 60 * 1000;
    // Size bound DEFAULTS WELL UNDER the ~512MiB string ceiling, because the age pass below still
    // reads the file whole and must always be able to — the size pass runs first to guarantee it.
    const LOG_MAX_BYTES = Math.max(8 * 1024 * 1024, Number(maxLogBytes) || 128 * 1024 * 1024);
    const LOG_KEEP_BYTES = Math.floor(LOG_MAX_BYTES / 2);
    const PRUNE_EVERY = 500; // appends between prunes…
    const PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000; // …or this long, whichever comes first
    let appendsSincePrune = 0;
    let lastPruneAt = 0;
    const excludeModules = new Set([
      ...SKIP_MODULES,
      ...exclude.filter((s) => !s.includes(".")),
    ]);
    const excludeMethods = new Set(exclude.filter((s) => s.includes(".")));
    let sv;

    // -- RFC-015 stats aggregator (bounded rollups; per-serviceId file so cwd-sharing siblings
    //    don't collide on the read-modify-write) --
    const statsEnabled = statsConfig !== false;
    const statsOpts = typeof statsConfig === "object" && statsConfig ? statsConfig : {};
    const statsFile = path.resolve(
      SV_DIR,
      statsOpts.file || `systemview.stats.${serviceId || "default"}.json`,
    );
    const statsAgg = statsEnabled
      ? createStats({ serviceId, projectCode, ...statsOpts, file: statsFile })
      : null;

    // -- SystemView log module --

    function makeBaseRecord(meta) {
      const module = (meta && meta.moduleName) || "SystemView";
      const method = meta && meta.methodName;
      const moduleMethod = method ? `${module}.${method}` : module;
      return {
        ...(meta && meta.ctx),
        timestamp: new Date().toISOString(),
        projectCode,
        serviceId,
        module,
        ...(method && { method }),
        moduleMethod,
        ...(meta && meta.traceId && { traceId: meta.traceId }),
      };
    }

    // Request-scoped enrichment. Runs the `trace` fn (when provided) against the live req and
    // returns its context. Threaded via meta.ctx so makeBaseRecord spreads it onto EVERY record
    // that shares the request's traceId — auto-traces AND manual logs. Fresh per entry (compute is
    // cheap) so late-bound fields like req.session show up on entries emitted after they're set.
    // Out-of-request logs pass no req, so they get nothing (traceId "internal").
    function svCtx(req) {
      if (typeof traceConfig !== "function" || !req) return undefined;
      try {
        return traceConfig(req);
      } catch {
        return undefined;
      }
    }

    // Remove every record older than the retention window; rewrite only if something was removed.
    // Unparseable lines and records with no timestamp are KEPT untouched — rotation drops AGED
    // records and nothing else, so a corrupt line is never silently discarded here. Exposed as a
    // SystemView method (below) so the contract is checkable from outside, not only inferred.
    function pruneLog() {
      let kept = 0;
      let removed = 0;
      let truncatedBytes = 0;
      try {
        // SIZE FIRST, because the age pass needs the file in hand and a file past the string
        // ceiling cannot be had: keep the newest half-bound of bytes and let the age pass run on
        // what remains. The dropped records are never read — that is the point — so they are
        // reported as bytes, not counted as records.
        const sizeNow = fs.existsSync(LOG_FILE) ? fs.statSync(LOG_FILE).size : 0;
        if (sizeNow > LOG_MAX_BYTES) {
          const tail = readTailLines(LOG_KEEP_BYTES);
          fs.writeFileSync(LOG_FILE, tail.length ? tail.join("\n") + "\n" : "");
          truncatedBytes = sizeNow - fs.statSync(LOG_FILE).size;
        }
        const cutoff = Date.now() - LOG_MAX_AGE_MS;
        const raw = fs.readFileSync(LOG_FILE, "utf8").split("\n");
        const out = [];
        for (const line of raw) {
          if (!line) continue;
          let rec = null;
          try {
            rec = JSON.parse(line);
          } catch {
            out.push(line);
            kept += 1;
            continue;
          }
          const t = rec && rec.timestamp ? Date.parse(rec.timestamp) : NaN;
          if (Number.isFinite(t) && t < cutoff) {
            removed += 1;
            continue;
          }
          out.push(line);
          kept += 1;
        }
        if (removed) fs.writeFileSync(LOG_FILE, out.length ? out.join("\n") + "\n" : "");
      } catch {}
      appendsSincePrune = 0;
      lastPruneAt = Date.now();
      return { kept, removed, truncatedBytes };
    }

    // THE ONE APPEND SEAM every level routes through, so rotation hangs off a single place. The
    // common path is still a bare append; the prune fires only on the cadence.
    function appendRecord(record) {
      try {
        fs.appendFileSync(LOG_FILE, JSON.stringify(record) + "\n");
      } catch {}
      appendsSincePrune += 1;
      if (appendsSincePrune >= PRUNE_EVERY || Date.now() - lastPruneAt >= PRUNE_INTERVAL_MS) pruneLog();
    }

    // Bound a file that may already be huge BEFORE the first new write, so a restart reclaims a
    // service's disk even if it then logs nothing. Sets lastPruneAt, so the first append does not
    // immediately re-prune on the interval gate.
    pruneLog();

    // trace: fields (arguments, returnValue, duration, error, etc.) spread directly onto record
    function trace(scope, fields, meta) {
      const record = { ...makeBaseRecord(meta), level: "trace", scope, ...fields };
      appendRecord(record);
      safeEmit(this, record, "trace");
    }

    // manual log levels: first arg can be object {scope?, ...data} or string; data goes into "log" key
    function makeManualRecord(level, scopeOrData, logData, meta) {
      let scope, data;
      if (typeof scopeOrData === "object" && scopeOrData !== null) {
        scope = "";
        data = scopeOrData;
      } else {
        scope = scopeOrData || "";
        data = logData;
      }
      return {
        ...makeBaseRecord(meta),
        level,
        scope,
        ...(data != null ? { log: data } : {}),
      };
    }

    function log(scope, logData, meta) {
      const record = makeManualRecord("log", scope, logData, meta);
      appendRecord(record);
      safeEmit(this, record, "log");
    }

    function warn(scope, logData, meta) {
      const record = makeManualRecord("warn", scope, logData, meta);
      appendRecord(record);
      safeEmit(this, record, "warn");
    }

    function error(scope, logData, meta) {
      const record = makeManualRecord("error", scope, logData, meta);
      appendRecord(record);
      safeEmit(this, record, "error");
    }

    function debug(scope, logData, meta) {
      const record = makeManualRecord("debug", scope, logData, meta);
      appendRecord(record);
      safeEmit(this, record, "debug");
    }

    // THE TAIL IS READ AS BYTES, NEVER THE FILE AS A STRING. Node refuses to build a string past
    // ~512MiB (buffer.constants.MAX_STRING_LENGTH = 536,870,888), and this file grows without
    // asking anybody — measured 2026-12-26 on buAPI's Basketball: 682.6MB, the one service over
    // the ceiling and the only one answering empty. readFileSync threw, the catch swallowed it,
    // and every read path reported an empty buffer while rotation — which opened with the same
    // readFileSync — died of the same throw first, so past the ceiling the file could only grow.
    // Self-locking. A tail read is immune to file size by construction: open, stat, read the last
    // N bytes, drop the first partial line.
    function readTailLines(maxBytes) {
      const fd = fs.openSync(LOG_FILE, "r");
      try {
        const size = fs.fstatSync(fd).size;
        const want = Math.min(size, maxBytes);
        if (!want) return [];
        const buf = Buffer.alloc(want);
        fs.readSync(fd, buf, 0, want, size - want);
        let text = buf.toString("utf8");
        if (want < size) {
          const nl = text.indexOf("\n");
          text = nl === -1 ? "" : text.slice(nl + 1);
        }
        return text.split("\n").filter(Boolean);
      } finally {
        fs.closeSync(fd);
      }
    }

    // A READ THAT GIVES UP SAYS SO. For a night, "no entries" and "the reader threw" were one
    // answer — four correct-looking empty reads over a file that held the rows — and an empty
    // array from a failed read is a log that lies. Total failure answers ONE synthetic entry
    // naming itself; a torn line is skipped alone, never taken as grounds to answer nothing.
    function getLog({ limit: requestedLimit } = {}) {
      const n = requestedLimit || limit;
      try {
        if (!fs.existsSync(LOG_FILE)) return [];
        const budget = Math.min(64 * 1024 * 1024, Math.max(1024 * 1024, n * 32 * 1024));
        const entries = [];
        for (const line of readTailLines(budget)) {
          try {
            entries.push(JSON.parse(line));
          } catch {}
        }
        return entries.slice(-n);
      } catch (e) {
        return [
          {
            timestamp: new Date().toISOString(),
            projectCode,
            serviceId,
            module: "SystemView",
            moduleMethod: "SystemView.getLog",
            traceId: "internal",
            level: "error",
            scope: "log-read-failed",
            log: { error: String((e && e.message) || e) },
          },
        ];
      }
    }

    function clearLog() {
      try {
        fs.writeFileSync(LOG_FILE, "");
      } catch {}
      return true;
    }

    function getStats() {
      if (!statsAgg) return { serviceId, projectCode, methods: [], series: [] };
      statsAgg.flush(); // persist latest on read
      return statsAgg.snapshot();
    }

    function clearStats() {
      if (statsAgg) statsAgg.clear();
      return true;
    }

    // -- RFC-015 §5: LOAD-BALANCER MODE. Detected on ready (a Tentacle module is present). The
    //    plugin then reads cluster state in-process and subscribes to the Tentacle's local
    //    lifecycle/routing events. `lb.routeCounts` = per-location assignment tallies from
    //    route_assigned (balance fairness); `lb.timeline` = bounded join/evict history. --
    const lb = { isLB: false, tentacle: null, routeCounts: {}, timeline: [] };
    const LB_TIMELINE_CAP = 100;
    const lbEvent = (type, data) => {
      lb.timeline.push({ type, ...data, ts: Date.now() });
      if (lb.timeline.length > LB_TIMELINE_CAP) lb.timeline.splice(0, lb.timeline.length - LB_TIMELINE_CAP);
    };

    function getCluster() {
      if (!lb.isLB || !lb.tentacle || typeof lb.tentacle.getClusterState !== "function")
        return { lb: false };
      return {
        lb: true,
        serviceId,
        projectCode,
        state: lb.tentacle.getClusterState(),
        routeCounts: lb.routeCounts,
        timeline: lb.timeline,
        generatedAt: Date.now(),
      };
    }

    function SystemViewLogModule() {
      this.trace = trace;
      this.log = log;
      this.warn = warn;
      this.error = error;
      this.debug = debug;
      this.getLog = getLog;
      this.clearLog = clearLog;
      this.pruneLog = pruneLog;
      this.getStats = getStats;
      this.clearStats = clearStats;
      this.getCluster = getCluster;
    }

    const makeLogger = (moduleName, req) => {
      const make = (level) => (scope, logData) => {
        if (!sv) return;
        sv[level](scope, logData, {
          moduleName,
          ...(req
            ? { methodName: req.fn, traceId: req._svTraceId, ctx: svCtx(req) }
            : { traceId: "internal" }),
        });
      };
      return {
        log: make("log"),
        warn: make("warn"),
        error: make("error"),
        debug: make("debug"),
      };
    };

    // -- module + plugin registration --

    function registerSystemViewLogs() {
      App.module("SystemView", SystemViewLogModule);

      App.before("$all", (req, res, next) => {
        if (
          excludeModules.has(req.module_name) ||
          excludeMethods.has(`${req.module_name}.${req.fn}`)
        )
          return next();
        req._svStart = Date.now();
        // RFC-015 Tier 2: ADOPT an inbound trace (stamped by a calling service's client hook) so a
        // cross-service call chain shares one traceId; the caller identity feeds the topology edges.
        const h = req.headers || {};
        req._svTraceId =
          h["x-sv-trace"] ||
          `${String(req._svStart).slice(-6)}-${Math.random().toString(36).slice(2, 6)}`;
        req._svCaller = h["x-sv-caller"];

        if (req.Module) {
          Object.assign(req.Module, makeLogger(req.module_name, req));
        }

        const _sendError = res.sendError;
        res.sendError = (err) => {
          if (statsAgg)
            statsAgg.record(`${req.module_name}.${req.fn}`, {
              duration: Date.now() - req._svStart,
              error: true,
              status: (err && err.status) || 500,
              caller: req._svCaller,
            });
          if (sv && traceConfig !== false) {
            sv.trace(
              "error",
              {
                arguments: safeClone(req.arguments, { redact }),
                error: {
                  message: err && err.message,
                  status: (err && err.status) || 500,
                },
                duration: Date.now() - req._svStart,
              },
              {
                moduleName: req.module_name,
                methodName: req.fn,
                traceId: req._svTraceId,
                ctx: svCtx(req),
              },
            );
          }
          _sendError(err);
        };

        if (sv && traceConfig !== false) {
          sv.trace(
            "start",
            { arguments: safeClone(req.arguments, { redact }) },
            {
              moduleName: req.module_name,
              methodName: req.fn,
              traceId: req._svTraceId,
              ctx: svCtx(req),
            },
          );
        }

        next();
      });

      App.after("$all", (req, res, next) => {
        if (
          excludeModules.has(req.module_name) ||
          excludeMethods.has(`${req.module_name}.${req.fn}`)
        )
          return next();
        if (statsAgg)
          statsAgg.record(`${req.module_name}.${req.fn}`, {
            duration: Date.now() - req._svStart,
            caller: req._svCaller,
          });
        if (sv && traceConfig !== false) {
          sv.trace(
            "end",
            {
              arguments: safeClone(req.arguments, { redact }),
              returnValue: safeClone(req.returnValue, { redact }),
              duration: Date.now() - req._svStart,
            },
            {
              moduleName: req.module_name,
              methodName: req.fn,
              traceId: req._svTraceId,
              ctx: svCtx(req),
            },
          );
        }
        next();
      });
    }

    // Register the Plugin module on EVERY service, hub or not — its methods (getManifest/getTests/getDoc/
    // getConnection + the user's own `module` functions) must be reachable remotely so a UI-less remote
    // service can be inspected and TESTED. Registration is now independent of the UI connection.
    function registerPluginModule() {
      App.module(
        "Plugin",
        SystemViewModule({ specs, App, projectCode, serviceId, module, credentials, svDir: SV_DIR, root, hosted }),
      );
    }

    // The actual UI connection — load the hub and push this service's registration on ready. UI-only.
    function connectToUI() {
      App.loadService("SystemViewUI", connection);
      App.on("ready", async function connectSystemView({ connectionData, modules, routing, services }) {
        const system = { connectionData, modules, routing, services };
        const specList = getSpecList(specs);
        try {
          const { SystemView: SystemViewSvc } = this.useService("SystemViewUI");
          await SystemViewSvc.connect({ system, projectCode, serviceId, specList, credentials, hosted });
          console.log(`[SystemView]: ${projectCode}.${serviceId} connected!\n`);
        } catch (err) {
          console.log(
            `[SystemView]: ${projectCode}.${serviceId} connection failed — ${(err && err.message) || err}\n`,
          );
        }
      });
    }

    // write THIS service's OWN file — `.systemview/<serviceId>.manifest.json`. No read-modify-
    // write of a shared file, so N services starting at once never clobber each other (that stampede was
    // the deploy-boot wedge). getManifest() and the CLI glob these files and assemble the whole project.
    function persistManifest(system) {
      try {
        const { connectionData } = system;
        const specList = getSpecList(specs);
        // Persist ONLY serializable connectionData — never the live `system` (its `modules` are live
        // instances, `services` are socket-backed clients; JSON.stringify walking their getters can block).
        const entry = { projectCode, serviceId, system: { connectionData }, specList, credentials };
        // a hosted service's manifest entry keeps the folder pointer — this is what the
        // boot hosting unit reads to know WHAT to re-host (registration, never name-scanning).
        if (hosted) entry.hosted = hosted;
        // Operator-authored config headers ride as DEFAULTS under this service's own origin; the
        // assembler merges them (captured cookies win at read time).
        if (headers && Object.keys(headers).length) {
          let origin = null;
          try { origin = new URL(connectionData.serviceUrl).origin; } catch {}
          if (origin) entry.headers = { [origin]: { ...headers } };
        }
        fs.writeFileSync(
          path.join(SV_DIR, `${serviceId}.manifest.json`),
          JSON.stringify(entry, null, 2),
        );
      } catch (err) {
        console.log(`[SystemView]: failed to write manifest: ${err.message}\n`);
      }
    }

    if (useSystemViewLogs) registerSystemViewLogs();
    registerPluginModule(); // ALWAYS — the plugin's methods must be reachable with or without a hub
    // The room belongs to this project, so this project's process serves it — ALWAYS registered,
    // like Plugin: an agent must be able to read and append its own room whether or not a hub is
    // up. Its own module (not Plugin, not SystemView) and an unmistakable name, because the plugin
    // mounts into every service and a project can legitimately own a module called `Chats`.
    App.module("SystemViewChat", ChatModule({ root, projectCode }));
    if (useSystemViewUI) connectToUI();
    if (writeManifest)
      App.on("ready", function ({ connectionData, modules, routing, services }) {
        persistManifest({ connectionData, modules, routing, services });
      });
    if (statsAgg) {
      const flushTimer = setInterval(() => statsAgg.flush(), 30000);
      if (flushTimer.unref) flushTimer.unref();
    }

    // LB-mode detection + subscriptions. All in-process reads/local events; the LB
    // reports to SystemView the way every other service does, it just records cluster behavior.
    App.on("ready", function () {
      const Tentacle =
        tentacleHandle ||
        (typeof App.getModule === "function" && App.getModule("Tentacle"));
      if (!Tentacle || typeof Tentacle.on !== "function") return;
      lb.isLB = true;
      lb.tentacle = Tentacle;
      Tentacle.on("route_assigned", ({ route, location, policy }) => {
        const key = `${route}|${location}`;
        lb.routeCounts[key] = (lb.routeCounts[key] || 0) + 1;
        lb.lastPolicy = policy;
      });
      Tentacle.on("new_service", (d) => lbEvent("new_service", d || {}));
      Tentacle.on("new_clone", (d) => lbEvent("new_clone", d || {}));
      Tentacle.on("location_removed", (d) => lbEvent("location_removed", d || {}));
    });

    // RFC-015 report #7 (Module Coupling) — observe the SystemLynx RFC-008 local coupling signals.
    // The framework $emits on the CALLER module: use_module / use_service (who resolves whom) and
    // event_subscription (who listens to whose events, with the event name). Local-only $emits — a
    // co-loaded listener on each module's dispatcher catches them; nothing crosses the wire.
    if (statsAgg)
      App.on("ready", function () {
        if (typeof App.getModules !== "function") return;
        Object.entries(App.getModules()).forEach(([name, mod]) => {
          if (SKIP_MODULES.includes(name) || !mod || typeof mod.on !== "function") return;
          const sub = (kind) => (d) => {
            if (d && d.to) statsAgg.recordCoupling({ kind, from: d.from || name, to: d.to, event: d.event });
          };
          mod.on("use_module", sub("use_module"));
          mod.on("use_service", sub("use_service"));
          mod.on("event_subscription", sub("event_subscription"));
        });
      });

    // OUTBOUND trace stamping (rides SystemLynx RFC-005 client hooks + RFC-007
    // caller-bound copies). On every call this service makes to a loaded peer, stamp:
    //   x-sv-trace  — the inbound request's trace when reachable (this.__caller.req), else a fresh id
    //   x-sv-caller — who is calling: serviceId[.Module[.method]]
    // The receiving service's plugin adopts the trace and records the caller → the topology edge.
    // Callers via `this.useService(...)` carry full context; middleware callers (`req.module.use…`)
    // degrade to module-level identity — still a real edge. Never throws into outbound traffic.
    if (statsAgg)
      App.on("ready", function () {
        if (!system || !Array.isArray(system.services)) return;
        system.services.forEach(({ name, client }) => {
          if (name === "SystemViewUI") return; // the hub connection is not system traffic
          if (!client || typeof client.before !== "function") return;
          client.before("$all", function (payload, next) {
            try {
              const caller = this && this.__caller;
              const req = caller && caller.req;
              const trace =
                (req && req._svTraceId) ||
                ((req && req.headers) || {})["x-sv-trace"] ||
                `${String(Date.now()).slice(-6)}-${Math.random().toString(36).slice(2, 6)}`;
              const from = caller && (caller.__name || (req && req.module_name));
              const fn = req && req.fn;
              this.setHeaders({
                "x-sv-trace": trace,
                "x-sv-caller": `${serviceId || "unknown"}${from ? `.${from}` : ""}${
                  from && fn ? `.${fn}` : ""
                }`,
              });
            } catch {
              /* stamping must never break the call */
            }
            next();
          });
        });
      });
    if (useSystemViewLogs)
      App.on("ready", function () {
        sv = this.useModule("SystemView");
        if (typeof App.getModules === "function") {
          Object.entries(App.getModules()).forEach(([name, mod]) => {
            if (excludeModules.has(name) || !mod) return;
            Object.assign(mod, makeLogger(name));
          });
        }
      });
  };
};
