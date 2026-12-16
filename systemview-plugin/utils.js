const fs = require("fs");
const path = require("path");

function deleteFile(fileName) {
  try {
    console.log(fileName);
    fs.unlinkSync(fileName);
  } catch (err) {
    // console.error(err);
  }
}
function getFile(fileName) {
  try {
    return fs.readFileSync(fileName, "utf8");
  } catch (error) {
    // console.log(error);
  }
}
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// A namespace segment is a service / module / method name — a plain identifier. It becomes part of
// a file path (specs/docs/<name>.md, specs/tests/<name>.json), so a segment carrying a path
// separator or `..` is a path-traversal write, not a namespace (G-20): `moduleName: ".."` escaped
// specs/ and landed an arbitrary file on every service, reachable by any signed-in user. Reject
// anything that is not an identifier-with-hyphen at the one point every path is built from.
const SAFE_SEGMENT = /^[A-Za-z0-9_$-]+$/;
function assertSafeSegment(value, field) {
  if (value == null || value === "") return;
  if (!SAFE_SEGMENT.test(String(value)))
    throw new Error(`systemview-plugin: unsafe ${field} in namespace: ${JSON.stringify(value)}`);
}

function getName({ serviceId, moduleName, methodName }) {
  assertSafeSegment(serviceId, "serviceId");
  assertSafeSegment(moduleName, "moduleName");
  assertSafeSegment(methodName, "methodName");
  if (methodName) return `${moduleName}.${methodName}`;
  else if (moduleName) return moduleName;
  else if (serviceId) return serviceId;
}

function getFilesByNamespace(folder, namespace) {
  const files = fs.readdirSync(folder); // read the contents of the current directory
  const namespacePattern = namespace
    ? new RegExp(`^${namespace}\\..+\\.json$`)
    : /\.json$/;

  return files
    .filter((file) => namespacePattern.test(file))
    .reduce((sum, file) => {
      const filePath = path.join(folder, file);
      const fileContents = fs.readFileSync(filePath, "utf-8");
      const parsedData = JSON.parse(fileContents);

      // `slot` = the entry's index WITHIN ITS OWN FILE. Aggregated views (module/service level) concat
      // many files, so a consumer must never use its LIST position to save-over or delete — that
      // corrupts a different file. Stamped here, before any filtering, so it stays accurate.
      return sum.concat(
        parsedData.map((t, i) => (t && typeof t === "object" ? { ...t, slot: i } : t))
      );
    }, []);
}

// ONE SHAPE, AND IT IS SORTED, because a consumer compares two of these to decide whether
// anything changed. This returned {docs, tests} while SystemViewModule kept its own copy that also
// returned `actions` — registration stored the two-key shape and every save pushed the three-key
// one, so the window's no-op guard (JSON.stringify of one against the other) could never match. It
// replaced the service array on every push instead, handing every ServiceContext consumer a new
// identity, and the saved-tests panel emptied and refetched for a save that changed no file list.
// readdirSync returns directory order, which is not a promise either, so the lists are sorted.
const getSpecList = (specs) => {
  ensureDir(`${specs}/docs/`);
  ensureDir(`${specs}/tests/`);
  // actions/ is a newer sibling and may be absent in an older repo — an empty list, never a throw.
  const read = (dir) => {
    try {
      return fs.readdirSync(dir).sort();
    } catch {
      return [];
    }
  };
  return {
    docs: read(`${specs}/docs/`),
    tests: read(`${specs}/tests/`),
    actions: read(`${specs}/actions/`),
  };
};

module.exports = {
  deleteFile,
  getFile,
  getName,
  getFilesByNamespace,
  getSpecList,
  ensureDir,
};
