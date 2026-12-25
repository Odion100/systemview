import { hostFiles } from "./hostFiles";
import { getAgent } from "./hub";

// ONE DELETE, USED EVERYWHERE A REPORT CAN BE DELETED (the nav's fold, the TV's list). His rule
// that forced the unification: *"if they're not unified, you can't even delete the TV reports."*
// A report is a FILE plus an INDEX ENTRY, and a delete is only a delete if it takes both — index
// only leaves a ghost file; file only leaves a list row that opens nothing.
//
// G-129 — TWO DEFECTS HERE, AND THE SECOND IS THE ONE THE GAP IS ABOUT. The index write carried no
// pre-image, so a report another window or an agent registered between this read and this write was
// dropped from the list by a delete that never mentioned it. And the write sat inside a bare
// `catch {}` with nothing returned, so a FAILED index write and a successful one were the same fact
// to every caller — the ack-disagrees-with-the-outcome shape, in nine lines.
//
// THE ORDER IS LOAD-BEARING AND IT IS WHY A REFUSAL STOPS THE WHOLE DELETE. The comment above says a
// delete is only a delete if it takes both halves, and the two half-failures are NOT equally bad:
// index-only leaves a ghost file nothing points at, while file-only leaves a row in the TV picker
// and the nav fold that opens nothing — which is exactly the thing he reported ("the TV button at
// the top of the chat opens up to files that don't exist anymore"). So when the index refuses, the
// file stays: the report is still listed, still openable, and the press can simply be made again.
//
// It ANSWERS now, rather than returning undefined. `{ ok: true }`, or a refusal naming itself — a
// delete nobody can tell failed is the defect, not the failure.
export async function deleteReport(projectCode, path) {
  const files = hostFiles(projectCode);
  const INDEX = ".systemview/reports.index.json";
  // ONE ATTEMPT AT THE INDEX HALF: read, prune, write against exactly what was read.
  //
  // THE READ AND THE WRITE GET SEPARATE TRIES ON PURPOSE. An index that cannot be READ is not a
  // reason to refuse anything — a project whose reports are all registered legitimately has no
  // index file, and the old single `try` could not tell that apart from a write that failed.
  const pruneOnce = async () => {
    let base = null;
    let idx = null;
    try {
      const res = await files.readFile({ path: INDEX });
      base = res && typeof res.content === "string" ? res.content : null;
      idx = JSON.parse(res.content || "{}");
    } catch {
      return { skipped: true }; // no index, or unreadable — nothing to prune, nothing to be stale against
    }
    Object.keys(idx).forEach((k) => {
      idx[k] = (idx[k] || []).filter((x) => !(x && x.path === path));
    });
    try {
      const w = await files.writeFile({
        path: INDEX,
        content: JSON.stringify(idx, null, 1),
        base, // null is a first write and the hub's guard does not fire on it (api/index.js:964)
      });
      return { w };
    } catch (e) {
      return { threw: String((e && e.message) || e || "the reports index could not be written") };
    }
  };

  // A RETRY IS ALLOWED; A SILENT RETRY IS NOT — the gap's own step 4, and it is reachable only now
  // that the refusal exists. Pruning this index is a PURE FUNCTION OF WHAT IS ON DISK (remove every
  // row whose path is this one), so re-reading and re-applying cannot mean anything different the
  // second time — which is exactly the property a retry needs and the reason a document body write
  // would not get one. ONE retry, never a loop: a second conflict means real contention, and a
  // surface that keeps quietly trying is the invisible-write defect wearing a fix's clothes.
  let attempt = await pruneOnce();
  let retried = false;
  if (attempt.w && attempt.w.conflict) {
    retried = true;
    attempt = await pruneOnce();
  }
  if (attempt.threw) return { ok: false, path, retried, error: attempt.threw };
  if (attempt.w && attempt.w.conflict)
    return {
      ok: false,
      conflict: true,
      path,
      retried,
      error: "the reports index kept changing while this was being written — the delete was held, and the report is still listed",
    };
  if (attempt.w && attempt.w.ok === false)
    return { ok: false, path, retried, error: attempt.w.error || "the reports index could not be written" };
  try {
    if (files.deleteFile) await files.deleteFile({ path });
  } catch (e) {
    return { ok: false, path, retried, error: String((e && e.message) || e || "the report file could not be deleted") };
  }
  // `retried` travels with the answer so a CALLER can say it happened. A retry nobody can observe is
  // the thing this gap is about, one layer up.
  return { ok: true, path, retried };
}

// WHAT EXISTS — the index read once, answered as sets, so a list can ask "is this report real"
// by path or by name. Files are the truth; anything not answerable here is a memory.
export async function reportIndexSets(projectCode) {
  try {
    const res = await hostFiles(projectCode).readFile({ path: ".systemview/reports.index.json" });
    const idx = JSON.parse(res.content || "{}");
    const paths = new Set();
    const names = new Set();
    Object.values(idx).forEach((list) =>
      (Array.isArray(list) ? list : []).forEach((r) => {
        if (r && r.path) paths.add(r.path);
        if (r && r.name) names.add(r.name);
      }),
    );
    return { paths, names };
  } catch {
    return null; // unreadable index ≠ "everything is deleted" — the caller must not prune on null
  }
}

// THE ONE LIST — index + a scan of report.*.md files − the hidden set. His rule, said twice before
// it landed everywhere: "you see the same list on the side of the nav? It should be the same list
// on TV. It's the same thing — it's just where I get to see it." The nav fold and the TV picker
// both call THIS; there is no second opinion to drift.
export async function listReports(projectCode) {
  const files = hostFiles(projectCode);
  // RFC-073 slice 2, his ruling on the cutover: A REPORT IS LISTED BECAUSE IT IS REGISTERED —
  // `::report` (or any leaf) at its top, a row in the registry — not because a file matches
  // `report.*.md` in `.systemview/`. Unregistered files stay on disk, reachable as files, listed
  // nowhere. The index/folder union below remains only as the fallback for an older hub that
  // cannot answer the registry yet, so the tab is never blank on a version seam.
  try {
    const agent = getAgent();
    if (agent && agent.documentsRegistry) {
      const rows = (await agent.documentsRegistry({ projectCode, kind: "report" })) || [];
      return (Array.isArray(rows) ? rows : [])
        .filter((r) => r && r.path && !r.missing && !(r.state && r.state.retired))
        .map((r) => ({ name: r.id, path: r.path, ts: r.at || 0, state: r.state || null }))
        .sort((a, b) => (b.ts || 0) - (a.ts || 0));
    }
  } catch {}
  let idx = {};
  try {
    const res = await files.readFile({ path: ".systemview/reports.index.json" });
    idx = JSON.parse(res.content || "{}");
  } catch {}
  const hidden = new Set(idx.__hidden || []);
  const listed = Object.entries(idx)
    .filter(([k]) => k !== "__hidden")
    .flatMap(([, v]) => (Array.isArray(v) ? v : []))
    .filter((r) => r && r.path);
  const known = new Set(listed.map((r) => r.path));
  // THE WALK IS THE TRUTH, AND IT IS ALSO THE EXISTENCE CHECK. `onDisk` is null when the listing
  // failed and a Set of real report paths when it worked — the difference matters, because an
  // unreadable listing is not a mass deletion.
  let onDisk = null;
  let scanned = [];
  try {
    const res = await files.listFiles({ dir: ".systemview" }); // listFiles has NO glob option — it was silently dropped and the whole project walked; dir scopes the walk to this folder
    const found = ((res && (res.files || res)) || [])
      .map((f) => ({ path: (f && f.path) || f, ts: (f && (f.mtime || f.ts)) || 0 }))
      .filter((f) => f.path && /\.systemview\/report\..+\.md$/i.test(f.path));
    onDisk = new Set(found.map((f) => f.path));
    scanned = found
      .filter((f) => !known.has(f.path) && !hidden.has(f.path))
      .map((f) => {
        const m = String(f.path).match(/report\.[^.]+\.(.+)\.md$/);
        return { ...f, name: m ? m[1].replace(/-/g, " ") : f.path.split("/").pop() };
      });
  } catch {}
  // AN INDEX ENTRY WITHOUT A FILE IS NOT A REPORT. The index was handed out verbatim, so a report
  // deleted outside this door — by hand, by git, by a lane's cleanup — kept a row in the TV picker
  // and the nav fold that opened nothing. His report: *"the TV button at the top of the chat opens
  // up to files that don't exist anymore."* A pointer is only offered while the thing it points at
  // is there; the index is a cache, and the walk above is the disk.
  const real = onDisk ? listed.filter((r) => onDisk.has(r.path)) : listed;
  return [...real, ...scanned].filter((r) => !hidden.has(r.path)).sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
