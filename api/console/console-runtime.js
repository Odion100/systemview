// THE CONSOLE RUNTIME (RFC-105) — use(), the credentialed transport, and the echo.
//
// This file runs in the PAGE WORLD of a hidden console context the shell owns. It is one file,
// served beside console.html, framework-free: the SystemLynx client arrives separately as
// `window.systemlynx` (the real library, injected by the shell for origins holding the grant —
// note tc8d), and everything here composes it rather than re-implementing any of it.
//
// WHAT IT GUARDS AGAINST, each one measured:
//   - G-168: a session that does not stick. Every request this runtime sends carries
//     `credentials: "include"`, so a Set-Cookie from any service rides every later call — the
//     G-168 behaviour inverted into the default. (Cross-origin, stock SystemLynx services answer
//     `Access-Control-Allow-Origin: *` with no credentials header — a browser refuses credentialed
//     CORS against that — so the shell disables webSecurity IN THIS HIDDEN CONTEXT ONLY; the
//     decision is recorded in RFC-105 beside the runtime design.)
//   - systemlynx G-31: `loadService` can hang forever awaiting a socket connect. Every load here is
//     raced against a stated timeout, because a hang in a console reads as a broken service.
//   - the envelope trap: scripts never hand-roll HTTP — use() returns the framework's own client,
//     so a bare-body call cannot exist. The custom transport below is the framework's declared
//     seam (`createClient(myHttpClient)`), not a bypass.
//   - the confident wrong answer: every method call through use() is echoed — service, module,
//     method, the arguments the envelope carried, the duration — onto the current run's echo,
//     which the host returns beside the result.
(() => {
  if (window.use) return;

  // THE HUB IS NOT ALWAYS THIS PAGE'S ORIGIN. At the default (systemview) origin it is; at another
  // registered app's origin — the slice-4 case, where the shell evaluates this same file into that
  // app's console context — the shell says where the hub lives via __SV_HUB before evaluating.
  const HUB_URL = (window.__SV_HUB || location.origin) + "/systemview/api";
  // Overridable so the test can race a hang in milliseconds rather than ten seconds; nothing in a
  // real context sets it.
  const LOAD_TIMEOUT = window.__SV_CONSOLE_LOAD_TIMEOUT || 10_000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Injection lands a beat after page scripts start (autobot-docs apps.md) — poll briefly rather
  // than assuming it exists at module-eval time.
  async function lynx() {
    const t0 = Date.now();
    while (!window.systemlynx) {
      if (Date.now() - t0 > 5000)
        throw new Error("window.systemlynx never arrived — does this origin hold the systemlynx grant? (the shell injects the client bundle only for granted apps)");
      await sleep(100);
    }
    return window.systemlynx;
  }

  // THE CREDENTIALED TRANSPORT — the seam the framework takes (`createClient(myHttpClient)`),
  // shaped exactly like its own HttpClient: request() resolves with the body and throws the
  // error body on 400+, so the client above it cannot tell the difference. fetch rather than the
  // bundled axios because `credentials` is the one thing this transport exists to say.
  const http = {
    request: async ({ method = "get", url, body, headers } = {}) => {
      const res = await fetch(url, {
        method: String(method).toUpperCase(),
        headers: body === undefined ? headers : { "content-type": "application/json", ...(headers || {}) },
        credentials: "include",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      let data;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      if (res.status >= 400) throw (data === null || data === "" ? new Error(`${res.status} from ${url}`) : data);
      return data;
    },
    upload: async ({ url, formData = {}, headers } = {}) => {
      const form = new FormData();
      if (formData.file) form.append("file", formData.file, formData.file.name);
      if (formData.files) for (const f of formData.files) form.append("files", f, f.name);
      if (formData.__arguments) form.append("__arguments", JSON.stringify(formData.__arguments));
      const res = await fetch(url, { method: "POST", credentials: "include", headers, body: form });
      const text = await res.text();
      let data;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      if (res.status >= 400) throw (data === null || data === "" ? new Error(`${res.status} from ${url}`) : data);
      return data;
    },
  };

  let _client = null;
  async function theClient() {
    if (_client) return _client;
    const { createClient } = await lynx();
    _client = createClient(http);
    return _client;
  }

  // THE G-31 RACE — a load that does not answer is refused in words within the timeout, never a hang.
  const raced = (promise, ms, what) =>
    Promise.race([
      promise,
      sleep(ms).then(() => {
        throw new Error(`${what} did not answer within ${ms}ms (systemlynx G-31: loadService can hang on a dead socket) — is the service up?`);
      }),
    ]);

  let _hub = null;
  async function theHub() {
    if (_hub) return _hub;
    _hub = await raced((await theClient()).loadService(HUB_URL), LOAD_TIMEOUT, "the hub");
    return _hub;
  }

  // THE ECHO — pushed onto the CURRENT run's array, which the slice-1 harness publishes as
  // `__svConsole.currentEcho` for exactly this writer. Runs are serialized by the host's queue, so
  // the pointer is never two runs' at once.
  const echoRow = (row) => {
    try {
      const c = window.__svConsole;
      if (c && Array.isArray(c.currentEcho)) c.currentEcho.push(row);
    } catch {}
  };

  const describeErr = (e) => String((e && (e.message || e.error)) || (typeof e === "string" ? e : JSON.stringify(e) || e)).slice(0, 300);

  const wrapModule = (serviceName, moduleName, mod) =>
    new Proxy(mod, {
      get(target, key) {
        const v = target[key];
        if (typeof v !== "function" || typeof key !== "string") return v;
        // The event half and the framework's own verbs pass through unwrapped — an `on` is a
        // subscription, not a call the wire echoes.
        if (key === "on" || key === "before" || key === "after" || key.startsWith("$") || key.startsWith("_")) return v.bind(target);
        return async (...args) => {
          const t0 = Date.now();
          try {
            const value = await v.apply(target, args);
            echoRow({ service: serviceName, module: moduleName, method: key, args, ms: Date.now() - t0 });
            return value;
          } catch (e) {
            echoRow({ service: serviceName, module: moduleName, method: key, args, ms: Date.now() - t0, threw: describeErr(e) });
            throw e;
          }
        };
      },
    });

  const wrapService = (name, svc) => {
    const mods = new Map();
    return new Proxy(svc, {
      get(target, key) {
        const v = target[key];
        if (v && typeof v === "object" && typeof key === "string" && !key.startsWith("_") && !Array.isArray(v)) {
          if (!mods.has(key)) mods.set(key, wrapModule(name, key, v));
          return mods.get(key);
        }
        return v;
      },
    });
  };

  const cache = new Map(); // name → wrapped service

  // use(name) — the one client scripts get. `name` is a connected project's code, or
  // "project.Service" when the project hosts several. Resolution goes through the hub's own
  // registry of connected services (the same list probe resolves against); the registry is the
  // bound, and every failure is a refusal in words.
  window.use = async (name, { fresh } = {}) => {
    if (!name || typeof name !== "string")
      throw new Error("use(name) — a connected project's code, or 'project.Service' when it hosts several");
    if (fresh) cache.delete(name);
    if (cache.has(name)) return cache.get(name);

    const [project, ...rest] = name.split(".");
    const serviceId = rest.join(".") || undefined;
    const hub = await theHub();
    const entries = await hub.SystemView.getServices(project);
    const list = Array.isArray(entries) ? entries : [];
    const pool = serviceId ? list.filter((e) => e && e.serviceId === serviceId) : list;
    if (!pool.length) {
      throw new Error(
        serviceId
          ? `"${project}" has no connected service "${serviceId}" — connected there: ${list.map((e) => e && e.serviceId).filter(Boolean).join(", ") || "(none)"}`
          : `"${project}" is not a connected project on the hub — the hub's registry is the list use() resolves against`,
      );
    }
    if (pool.length > 1)
      throw new Error(`"${project}" hosts ${pool.length} services — name one: ${pool.map((e) => e && e.serviceId).filter(Boolean).map((s) => `${project}.${s}`).join(", ")}`);

    const url = pool[0] && pool[0].system && pool[0].system.connectionData && pool[0].system.connectionData.serviceUrl;
    if (!url) throw new Error(`the registry entry for "${name}" carries no serviceUrl — re-connect it on the hub`);

    // A dead service's raw rejection is a transport artifact ("TypeError: Failed to fetch", three
    // retries joined) — not a stated refusal. Measured 2026-12-30 pressing a registered-but-down
    // project; the claim this door serves says WORDS, so the words are written here.
    const svc = await raced((await theClient()).loadService(url, fresh ? { forceReload: true } : undefined), LOAD_TIMEOUT, name).catch((e) => {
      const why = String((e && (e.message || e)) || e).slice(0, 200);
      throw new Error(`"${name}" is registered at ${url} and nothing answered there — the service is down, or the registration is stale (${why})`);
    });
    const wrapped = wrapService(name, svc);
    cache.set(name, wrapped);
    return wrapped;
  };
})();
