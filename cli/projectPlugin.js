const { createClient } = require("systemlynx");
const { createCookieHttpClient } = require("./cookieClient");
const Client = createClient(createCookieHttpClient());

// THE FILE LAYER, FROM THE CLI. Every verb that writes into a project's folder — reports (`show`),
// thread replies (`reply`), the board, skills — comes through here.
//
// IT USED TO HUNT FOR A LIVE SERVICE with a plugin that could write, which is how a project whose
// services were down could READ its whole codebase in the UI and not answer a thread in its own RFC.
// systemlynx reported it with the repro that makes it obvious — same command, testbed down: "no live
// service in systemlynx can write files"; start the testbed, works. Their case is the common one:
// a testbed is up only while you're testing.
//
// The UI moved to the hub today and the CLI did not, so half the app knew where the folder was and
// half still asked a process. The hub knows every project's folder from the registry and runs beside
// it; nothing here needs a service to be alive. The shape stays `Plugin.readFile/writeFile/...` so no
// caller changes — it is the same object the browser's `hostFiles` hands its callers.
module.exports = async function projectPlugin(uiUrl, projectCode) {
  const { SystemView } = await Client.loadService(`${uiUrl}/systemview/api`);
  const roots = await SystemView.projectRoots();
  if (!roots[projectCode]) {
    const known = Object.keys(roots).join(", ") || "(none)";
    throw new Error(`no folder known for "${projectCode}" — projects with folders: ${known}`);
  }
  const unwrap = (res, what) => {
    if (res && res.ok === false) throw new Error(res.error || `could not ${what}`);
    return res;
  };
  return {
    readFile: async ({ path }) => {
      const res = unwrap(await SystemView.readFile(projectCode, { path }), "read that file");
      return { path, content: res.content || "" };
    },
    // G-129 — THE COMMAND SURFACE'S WRITES WERE UNGUARDED, and this was the fourth provider found
    // rather than the first: a blind pass named it after the source assertion in
    // `src/utils/hostFiles.callsites.test.js` came back green, because that guard walked `src/` and
    // this file is in `cli/`. The guard walks both trees now.
    //
    // A CONFLICT IS RETURNED, NEVER THROWN, even though every other verb here goes through `unwrap`
    // (which throws on `ok: false`). A refusal is not a failure to write — it is a correct answer
    // that the caller has to be able to read and act on, and `unwrap` would turn it into an
    // exception carrying only a sentence. Same contract as the window's providers, so there is one
    // refusal story across the package.
    writeFile: async ({ path, content, base }) => {
      const res = await SystemView.writeFile(projectCode, { path, content, base });
      if (res && res.conflict) return res;
      return unwrap(res, "write that file");
    },
    deleteFile: async ({ path }) => unwrap(await SystemView.deleteFile(projectCode, { path }), "delete that file"),
    listFiles: async ({ dir } = {}) => unwrap(await SystemView.listFiles(projectCode, { dir }), "list that folder"),
    changedFiles: async () => unwrap(await SystemView.changedFiles(projectCode, {}), "read git"),
    gitState: async () => unwrap(await SystemView.gitState(projectCode, {}), "read git"),
  };
};
