import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServiceContext from "../../ServiceContext";
import { hostFiles } from "../../utils/hostFiles";
import Markdown from "../../atoms/Markdown/Markdown";
import DescriptionBox from "../../atoms/DescriptionBox/DescriptionBox";
import { EditorThemeToggle, useEditorDark } from "../../atoms/CodeView/editorTheme";
import OwnerCrumb from "../../atoms/OwnerCrumb/OwnerCrumb";
import { raise, raiseError } from "../../atoms/Banner/bannerStore";
import "./styles.scss";
import { reportScope } from "./reportScope";

// The REPORTS tab — namespace-scoped documents that are NOT part of the project's documentation.
//
// The Documentation tab documents the SYSTEM: one doc per namespace, living in the repo beside the
// code, committed. A report is the other thing you need a document for — a write-up, a plan, a
// review, an agent's findings — several per namespace, temporary, and deliberately NOT in the repo:
// they live in `.systemview/`, which is ignored, so they never pollute the project's docs or its git.
//
// It replaces what a story does, without a story's frame: the picker is ONE LINE in the header, so
// the document gets the whole panel. Same renderer as everywhere else, write path wired, so every
// block works — runnables, embeds, checklists, threads.

const slug = (s) => String(s || "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const INDEX = ".systemview/reports.index.json";
// Flat inside `.systemview/`: that folder always exists (stories live there) and older published
// plugins can't create directories — the same constraint the comment sidecars work under.
const filePath = (nsKey, name) => `.systemview/report.${slug(nsKey)}.${slug(name)}.md`;
// A report path names its OWNER project — the segment right after "report.".
const projOfPath = (p) => (String(p || "").match(/^\.systemview\/report\.([^.]+)\./) || [])[1] || null;

const hasPlugin = (s) =>
  ((s.system && s.system.connectionData && s.system.connectionData.modules) || []).some((m) => m.name === "Plugin");

const ReportsTab = ({ projectCode, serviceId, moduleName, methodName, openName, onOpen }) => {
  const { connectedServices = [] } = useContext(ServiceContext);
  const [editorDark] = useEditorDark("docs");
  const [index, setIndex] = useState(null); // { [nsKey]: [{ name, path, ts }] }
  const [doc, setDoc] = useState(null); // { name, path, content }
  const [picking, setPicking] = useState(false);
  const [naming, setNaming] = useState("");
  // A report is something you WRITE, not only something you read — same Edit/Save the Documentation
  // tab has, on the same editor.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const nameRef = useRef(null);

  const nsKey = [projectCode, serviceId, moduleName, methodName].filter(Boolean).join(".") || "";
  // THE OWNER LEADS, ALWAYS BOTH HALVES (his rule — "everything is namespace-based"): project
  // first, then the namespace inside it. It used to be either/or, so a service-scoped report
  // never said which project it belonged to.
  const nsInner = [serviceId, moduleName, methodName].filter(Boolean).join(".");
  // An OPEN document wears ITS OWN project, not the page's scope — a report's path names its
  // owner (.systemview/report.<pc>.<name>.md), and the scope crumb on a foreign report was a
  // lie he caught live: "it says the namespace, but it's on the report".
  const docOwner = doc ? projOfPath(doc.path) : null;
  const nsSegs =
    docOwner && docOwner !== projectCode ? [docOwner] : [projectCode, nsInner].filter(Boolean);
  const nsLabel = [projectCode, nsInner].filter(Boolean).join(" › ");

  // REPORTS ARE FILES, so they come from the hub like every other file. This hunted the project's
  // services for one carrying a plugin — so on a project whose services are down, or that never had
  // any, the reports tab had no host and showed nothing: a folder full of reports, rendered as an
  // empty list. Same shape as the code panel, the file embed and the commit block.
  const host = useMemo(() => (projectCode ? { projectCode } : null), [projectCode]);
  const Plugin = useMemo(() => (host ? hostFiles(host.projectCode) : null), [host]);

  // Reports are tracked in one small index file — the list here is the index, not a directory
  // walk (`.systemview` shows in the file tree now, but the index is what names a report).
  useEffect(() => {
    let dead = false;
    (async () => {
      if (!Plugin) return setIndex({});
      try {
        const res = await Plugin.readFile({ path: INDEX });
        if (!dead) setIndex(JSON.parse(res.content || "{}"));
      } catch {
        if (!dead) setIndex({}); // no reports yet is the normal case, not an error
      }
    })();
    return () => {
      dead = true;
    };
  }, [Plugin]);

  // THE FOLDER IS THE TRUTH; THE INDEX IS JUST A LIST. A report written straight to disk — by an
  // agent, by hand — opened fine from a link but could not be CHOSEN, because the picker only ever
  // showed what the index knew about (his catch: buAPI linked him a report he then couldn't find in
  // the options). Anything named like a report of this namespace shows up now, registered or not.
  const [found, setFound] = useState([]);
  const svcIds = useMemo(
    () => connectedServices.filter((s) => s.projectCode === projectCode).map((s) => s.serviceId),
    [connectedServices, projectCode]
  );
  useEffect(() => {
    let dead = false;
    (async () => {
      if (!Plugin) return setFound([]);
      const prefix = `.systemview/report.${slug(nsKey)}.`;
      try {
        const res = await Plugin.listFiles({ glob: `${prefix}*.md` });
        const hits = ((res && (res.files || res)) || [])
          .map((f) => ({ path: (f && f.path) || f, ts: (f && (f.mtime || f.ts)) || 0 }))
          .filter((f) => f.path && f.path.startsWith(prefix) && /\.md$/i.test(f.path))
          .map((f) => ({ ...f, name: f.path.slice(prefix.length).replace(/\.md$/i, "") }))
          // A deeper namespace's reports live under the same prefix (`report.buAPI.Profiles.x.md`
          // starts with `report.buAPI.`) — they belong to that namespace's picker, not this one.
          .filter((e) => !svcIds.some((id) => id && e.name.startsWith(`${id}.`)));
        if (!dead) setFound(hits);
      } catch {
        if (!dead) setFound([]); // no file access is the old behaviour, not an error
      }
    })();
    return () => {
      dead = true;
    };
  }, [Plugin, nsKey, svcIds]);

  // Removing a report drops it from the list without destroying the writing — so the discovered
  // list has to remember what you dropped, or the scan would just put it straight back.
  const hidden = useMemo(() => new Set(((index && index.__hidden) || [])), [index]);
  const mine = useMemo(() => {
    const listed = (index && index[nsKey]) || [];
    const known = new Set(listed.map((r) => r.path));
    return [...listed, ...found.filter((f) => !known.has(f.path) && !hidden.has(f.path))];
  }, [index, nsKey, found, hidden]);

  // READ-MODIFY-WRITE, never blind write. The index holds EVERY namespace's reports, so writing the
  // copy this component loaded on mount would erase anything another tab (or another window, or an
  // agent) added since — one stale write and someone's reports vanish from the list. Only the
  // namespace being edited is replaced; everything else is carried over from what's on disk now.
  // G-129 — AND THE MERGE WAS NEVER THE GUARD. The read above carries every other namespace over,
  // which is why this door was the safest of the ten; what it does NOT survive is somebody writing
  // the index between that read landing and this write being issued, because the carried-over copy
  // is then a pre-image nobody checked. The window is one IPC round trip rather than a whole
  // editing session, so this is the `mark` shape — narrow exposure, real consequence — and the
  // repair is to hand the hub the exact bytes the merge was computed from.
  //
  // `base: null` IS A FIRST WRITE AND MUST NOT REFUSE. The index legitimately does not exist until
  // the first report, and the hub's guard only fires when a file is on disk AND differs from both
  // the body and the base (`api/index.js:964`), so null is the honest way to say "there was no
  // pre-image" rather than an omission that happens to work. `api/board.js:204` says the same
  // thing at the other end of the same contract.
  const saveIndex = useCallback(
    async (nsList, hide) => {
      // ONE ATTEMPT — read, re-apply this namespace onto what is there NOW, write against exactly
      // the bytes that read produced. Everything that makes it re-runnable is inside here.
      const attempt = async () => {
        let onDisk = {};
        let base = null;
        try {
          const res = await Plugin.readFile({ path: INDEX });
          base = res && typeof res.content === "string" ? res.content : null;
          onDisk = JSON.parse(res.content || "{}") || {};
        } catch {
          onDisk = {};
          base = null; // unreadable or absent — there is nothing to be stale against
        }
        const next = { ...onDisk };
        if (hide) next.__hidden = [...new Set([...(onDisk.__hidden || []), hide])];
        if (nsList && nsList.length) next[nsKey] = nsList;
        else delete next[nsKey];
        const res = await Plugin.writeFile({ path: INDEX, content: JSON.stringify(next, null, 2) + "\n", base });
        return { res, next };
      };
      try {
        // A RETRY IS ALLOWED; A SILENT RETRY IS NOT — the gap's step 4. This is the clearest case it
        // names, because re-applying is a PURE FUNCTION of what is on disk: the namespace being
        // edited is replaced and every other one is carried over, so a second read cannot mean
        // anything different. ONE retry, never a loop — a second conflict is real contention, and a
        // surface that keeps quietly trying is this gap's defect one layer up.
        let { res, next } = await attempt();
        let retried = false;
        if (res && res.conflict) {
          retried = true;
          ({ res, next } = await attempt());
        }
        if (res && res.conflict) {
          raiseError(
            "Reports list not saved — it kept changing",
            "Another tab, another window or an agent wrote the reports index twice while this was saving, so your change was held instead of overwriting theirs. Nothing was lost on disk; press again.",
          );
          return;
        }
        // THE LIST MOVES OFF THE WRITE'S ANSWER, NOT AHEAD OF IT. This used to `setIndex` before the
        // write, which is the gap's shape in miniature: the pane showed a change the disk had
        // refused. An index write is a few milliseconds, and a surface that is right is worth more
        // than one that is early.
        setIndex(next);
        // AND THE RETRY IS SAID OUT LOUD. It self-clears; an error would be the wrong instrument for
        // something that worked, and silence would be the wrong instrument for something that had
        // to happen twice.
        if (retried)
          raise(
            "info",
            "Reports list saved on a second pass",
            "It had changed under this page while you were saving, so your change was re-applied on top of what is there now.",
          );
      } catch (e) {
        raiseError("Couldn't save the reports index", e && (e.message || String(e)));
      }
    },
    [Plugin, nsKey]
  );

  const read = useCallback(
    async (entry) => {
      if (!entry) return;
      // READ THROUGH THE PROJECT THE PATH NAMES. A foreign report asked through this page's
      // plugin answered "no such file" (found live — a systemlynx report opened from
      // systemview-test's window).
      const owner = projOfPath(entry.path);
      const P = owner && owner !== projectCode ? hostFiles(owner) : Plugin;
      if (!P) return;
      try {
        const data = await P.readFile({ path: entry.path });
        setDoc({ ...entry, content: data.content || "" });
      } catch (e) {
        // AN UNREADABLE REPORT MUST NOT LOOK LIKE AN EMPTY ONE. This used to fall back to blank
        // content, so a wrong path — a report from another project, a typo in a command, a deleted
        // file — opened a document with the right-looking title and nothing in it, and there was no
        // way to tell that from a report someone genuinely hadn't written yet.
        setDoc({ ...entry, content: "", failed: (e && (e.message || String(e))) || "could not be read" });
      }
    },
    [Plugin, projectCode]
  );

  // The open report rides the URL, so a refresh keeps you where you were. RFC-029: `?rdoc=` may
  // carry the entry NAME (a click here) or the file PATH (a `:report[…]` chip, a nav command) —
  // resolve either, across EVERY namespace of the project, because a report link must open the
  // report no matter where you're standing ("you gotta select the report" was the bug).
  useEffect(() => {
    if (!openName) return setDoc(null);
    if (doc && (doc.name === openName || doc.path === openName)) {
      // OPENED BY PATH, TITLED BY FILENAME. `?rdoc=` may arrive before the index does (a chip, a nav
      // command, the TV's hand-off), and the fallback below names the document after its file — so
      // the header read `report.systemview-test.Four-off-the-board` instead of "Four off the board".
      // Adopt the real name the moment the index can supply it; the title is how he knows what he's
      // reading.
      if (doc.path === openName && index) {
        for (const list of Object.values(index)) {
          const hit = (Array.isArray(list) ? list : []).find(
            (r) => r && r.path === openName && r.name && r.name !== doc.name,
          );
          if (hit) {
            setDoc((d) => (d ? { ...d, name: hit.name } : d));
            break;
          }
        }
      }
      return;
    }
    let entry = mine.find((r) => r.name === openName || r.path === openName);
    if (!entry && index) {
      for (const list of Object.values(index)) {
        const hit = (list || []).find((r) => r.name === openName || r.path === openName);
        if (hit) {
          entry = hit;
          break;
        }
      }
    }
    // Not indexed but it's a markdown path — a report is just a file; open it anyway.
    if (!entry && /\.md$/i.test(openName))
      entry = { name: (openName.split("/").pop() || openName).replace(/\.md$/i, ""), path: openName };
    if (entry) read(entry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openName, index, nsKey, Plugin]);

  // RFC-029 refresh scope `reports` — re-read the index AND the open document in place.
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    const on = (e) => {
      const s = ((e && e.detail) || {}).scope || "all";
      if (s === "all" || s === "reports") setRefreshTick((n) => n + 1);
    };
    window.addEventListener("sv:refresh", on);
    return () => window.removeEventListener("sv:refresh", on);
  }, []);
  useEffect(() => {
    if (!refreshTick || !Plugin) return;
    (async () => {
      try {
        const res = await Plugin.readFile({ path: INDEX });
        setIndex(JSON.parse(res.content || "{}"));
      } catch {}
      if (doc) {
        try {
          const data = await Plugin.readFile({ path: doc.path });
          setDoc((cur) => (cur ? { ...cur, content: data.content || "" } : cur));
        } catch {}
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  // THE OPEN REPORT KEEPS ITSELF FRESH — his catch: "I had to refresh to see your changes to the
  // report why is that". A report is a file and this pane read it once, on open, so an
  // agent writing to it while he read changed nothing on screen. It re-reads on a beat and repaints
  // only when the bytes actually differ, so a document sitting untouched costs one small read and
  // never moves under him. It stands off while he's editing or mid-save — his keystrokes win.
  useEffect(() => {
    if (!doc || !doc.path || editing) return undefined;
    // The watcher reads through the OWNER's plugin too — a foreign report watched through the
    // page's own project would silently never update.
    const owner = projOfPath(doc.path);
    const P = owner && owner !== projectCode ? hostFiles(owner) : Plugin;
    if (!P) return undefined;
    let dead = false;
    const path = doc.path;
    const reread = async () => {
      if (dead || document.hidden) return;
      if (Date.now() - savingRef.current < 4000) return; // a save of his is still settling
      try {
        const data = await P.readFile({ path });
        if (dead || typeof data.content !== "string") return;
        setDoc((cur) =>
          cur && cur.path === path && cur.content !== data.content
            ? { ...cur, content: data.content, failed: undefined }
            : cur,
        );
      } catch {
        /* mid-write, or the host is down — what's on screen stays */
      }
    };
    const t = setInterval(reread, 4000);
    window.addEventListener("focus", reread);
    return () => {
      dead = true;
      clearInterval(t);
      window.removeEventListener("focus", reread);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Plugin, doc && doc.path, editing]);

  const open = (entry) => {
    setPicking(false);
    setEditing(false);
    onOpen(entry.name);
    read(entry);
  };
  // An explicit ✕ means "I don't want a report showing" — remember it, or the auto-open below
  // would reopen the pane the moment it closed. Forgotten when the namespace changes.
  const closedRef = useRef(false);
  useEffect(() => {
    closedRef.current = false;
  }, [nsKey]);
  const close = () => {
    closedRef.current = true;
    setDoc(null);
    setEditing(false);
    onOpen(null);
  };

  // NO AUTO-OPEN ANYMORE (RFC-054, his correction): the picker is its own deliberate TAB — the
  // report list IS its content, and auto-jumping to the latest would convert the tab he just
  // opened into a different one. Choosing is the tab's whole job now.

  const create = async (name) => {
    const clean = String(name || "").trim();
    if (!clean || !Plugin) return;
    const entry = { name: clean, path: filePath(nsKey, clean), ts: Date.now() };
    const body = `# ${clean}\n\n`;
    try {
      await Plugin.writeFile({ path: entry.path, content: body });
    } catch (e) {
      raiseError("Couldn't create the report", e && (e.message || String(e)));
      return;
    }
    await saveIndex([...mine.filter((r) => r.name !== clean), entry]);
    setNaming("");
    setPicking(false); // creating IS choosing — leaving the list open just covers what you made
    setDoc({ ...entry, content: body });
    onOpen(clean);
  };

  const remove = async (entry) => {
    await saveIndex(mine.filter((r) => r.name !== entry.name), entry.path);
    if (doc && doc.name === entry.name) close();
    // The .md itself is left on disk — dropping it from the list is not the same as destroying the
    // writing, and `.systemview` is ignored anyway.
  };

  // Stale-tab guard: `base` = the content this pane loaded. A conflict answer means someone else
  // saved meanwhile — surface it and let a deliberate second Save overwrite (their version is in
  // the snapshot ring either way).
  const conflictRef = useRef(false);
  // A save is in flight — the freshness poll below stands off while it is, so it can't read the
  // pre-save bytes back over what you just wrote.
  const savingRef = useRef(0);
  const save = useCallback(
    async (next) => {
      if (!doc) return;
      const base = doc.content;
      savingRef.current = Date.now();
      setDoc((d) => (d ? { ...d, content: next } : d));
      try {
        const res = await Plugin.writeFile(
          conflictRef.current
            ? { path: doc.path, content: next }
            : { path: doc.path, content: next, base },
        );
        if (res && res.conflict) {
          conflictRef.current = true;
          raiseError(
            "Save held — this report changed elsewhere",
            "Another tab or an agent saved it after you loaded it, so your save was held instead of wiping theirs. Their version is on disk (and yours can go in over it: Save again to overwrite — every version stays in ⏱ history).",
          );
          return;
        }
        conflictRef.current = false;
      } catch (e) {
        raiseError("Couldn't save the report", e && (e.message || String(e)));
      }
    },
    [Plugin, doc]
  );

  // DOC UNDO — the report's saved versions (the snapshot ring writeFile feeds). Click restores;
  // the current version is snapshotted first, so a restore is always reversible.
  //
  // G-129 — AND THIS DOOR DELIBERATELY CARRIES NO PRE-IMAGE. Every other write in this file was
  // audited for the stale-read guard and this one is EXEMPT, which is a different fact from being
  // one nobody got to: a restore is an explicit instruction to put an older version back, so
  // refusing it because the file changed would be refusing the exact thing being asked for. It is
  // also the one write that cannot lose anything — the server snapshots the current bytes before
  // writing, so whatever a refusal would have protected is in the ring one row up.
  const [hist, setHist] = useState(null);
  const toggleHistory = async () => {
    if (hist) return setHist(null);
    setHist({ loading: true, snaps: [] });
    try {
      const h = await Plugin.fileHistory({ path: doc.path });
      setHist({ loading: false, snaps: h.snaps || [] });
    } catch (e) {
      setHist(null);
      raiseError("No history here", "This service's plugin predates doc history — update systemview-plugin to get the snapshot ring.");
    }
  };
  const restoreSnap = async (ts) => {
    try {
      const snap = await Plugin.readSnapshot({ path: doc.path, ts });
      await Plugin.writeFile({ path: doc.path, content: snap.content });
      setDoc((d) => (d ? { ...d, content: snap.content } : d));
      setHist(null);
      conflictRef.current = false;
    } catch (e) {
      raiseError("Couldn't restore that version", e && (e.message || String(e)));
    }
  };
  const ago = (ts) => {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
  };

  if (!host)
    return <div className="reports-tab__empty">No connected service in this project can read files.</div>;

  // ONE LINE of chrome, always — the picker is a dropdown in it, never a page of its own.
  const bar = (
    <div className={`reports-tab__bar ${!editorDark ? "reports-tab__bar--light" : ""}`}>
      <span className="reports-tab__kind">report</span>
      {/* RFC-054, his rule: "you can't use the report document to open another report document —
          that's not how it works anymore." Open, the name is a TITLE; choosing happens in the
          Reports tab (the picker) or the strip. Only the picker view keeps the chooser. */}
      {/* No dropdown chooser ANYWHERE now (his cut): open, the name is a title; as the picker, the
          LIST IS THE CONTENT below — a dropdown over a list was choosing twice. (He may bring a
          selector back later as a general document-navigation thing; that's his call, not a leftover.) */}
      {/* Open: the document's name. As the list: NOTHING — the count line was a picker leftover
          ("it still says four reports up here"); the list below speaks for itself. */}
      {/* THE OWNER LEADS — the SHARED OwnerCrumb, not a hand-rolled imitation (his catch: the
          bar's old bespoke label was the one-off; the shared crumb replaces it, it doesn't get
          imitated). Trailing › only when a document name follows. */}
      <OwnerCrumb dark={editorDark} segments={nsSegs} trail={!!doc} />
      {doc && <span className="reports-tab__current reports-tab__current--title">{doc.name}</span>}
      <span className="reports-tab__bar-actions">
        <EditorThemeToggle scope="docs" />
        {doc && !editing ? (
          <>
            <button
              type="button"
              className={`reports-tab__x ${hist ? "reports-tab__x--on" : ""}`}
              title="Saved versions of this report — click one to restore it"
              onClick={toggleHistory}
            >
              ⏱
            </button>
            <button
              type="button"
              className="reports-tab__x"
              title="Edit this report"
              onClick={() => {
                setDraft(doc.content);
                setEditing(true);
              }}
            >
              Edit
            </button>
          </>
        ) : null}
        {doc && editing ? (
          <>
            <button
              type="button"
              className="reports-tab__x reports-tab__x--save"
              title="Save"
              onClick={async () => {
                await save(draft);
                setEditing(false);
              }}
            >
              Save
            </button>
            <button type="button" className="reports-tab__x" title="Discard changes" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </>
        ) : null}
        {false ? (
          <button type="button" className="reports-tab__x" onClick={close}>
            ✕
          </button>
        ) : null}
      </span>
      {picking ? (
        <div className="reports-tab__menu" onClick={(e) => e.stopPropagation()}>
          {mine.length ? (
            mine.map((r) => (
              <div key={r.name} className="reports-tab__menu-row">
                <button type="button" className="reports-tab__menu-item" onClick={() => open(r)}>
                  {r.name}
                </button>
                <button
                  type="button"
                  className="reports-tab__menu-del"
                  title="Remove from the list (the file stays)"
                  onClick={() => remove(r)}
                >
                  ×
                </button>
              </div>
            ))
          ) : (
            <div className="reports-tab__menu-note">Nothing on {nsLabel} yet.</div>
          )}
          <div className="reports-tab__new">
            <input
              ref={nameRef}
              className="reports-tab__new-input"
              placeholder="new report…"
              value={naming}
              onChange={(e) => setNaming(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") create(naming);
                if (e.key === "Escape") setPicking(false);
              }}
            />
            <button type="button" className="reports-tab__new-go" disabled={!naming.trim()} onClick={() => create(naming)}>
              +
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="reports-tab" onClick={() => picking && setPicking(false)}>
      {bar}
      {hist && doc ? (
        <div className="reports-tab__history">
          {hist.loading ? (
            <span className="reports-tab__history-note">loading…</span>
          ) : !hist.snaps.length ? (
            <span className="reports-tab__history-note">no saved versions yet — history starts with the next save</span>
          ) : (
            hist.snaps.map((s) => (
              <button
                key={s.ts}
                type="button"
                className="reports-tab__history-item"
                title={new Date(s.ts).toLocaleString()}
                onClick={() => restoreSnap(s.ts)}
              >
                {ago(s.ts)}
              </button>
            ))
          )}
        </div>
      ) : null}
      <div className="reports-tab__body">
        {doc && doc.failed && !editing ? (
          // Say what went wrong and name the path. A blank page here sent him hunting for a report
          // that was never there — the command had simply asked for a path this project can't read.
          <div className="reports-tab__failed">
            <b>Couldn't read this report.</b>
            <div className="reports-tab__failed-path">{doc.path}</div>
            <div className="reports-tab__failed-why">
              {nsLabel ? `${nsLabel} ` : ""}has no such file — check the path, or the project it belongs to.
            </div>
          </div>
        ) : doc && editing ? (
          <div className={`md-view md-view--${editorDark ? "dark" : "light"}`}>
            <div className="edit-box edit-box--edit">
              <DescriptionBox text={draft} setValue={setDraft} dark={editorDark} />
            </div>
          </div>
        ) : doc ? (
          <div className={`md-view md-view--${editorDark ? "dark" : "light"}`}>
            <Markdown
              dark={editorDark}
              // THE PATH IS THE SEND DOOR. Without it the members corner draws every chip and
              // every press is refused with "no document path" — a surface claiming a subscription
              // nothing can honour, which is the exact failure RFC-071 exists to prevent, one layer
              // up. Measured 2026-10-20: a meeting opened here looked completely live and could not
              // tell a single member anything. Only the code pane passed it, so the feature worked
              // or not depending on which door the document came through.
              scope={reportScope({ projectCode, host, moduleName, methodName, doc })}
              commentKey={`report-${slug(nsKey)}-${slug(doc.name)}`}
              onSourceChange={save}
            >
              {doc.content}
            </Markdown>
          </div>
        ) : (
          <div className="reports-tab__empty">
            {mine.length
              ? `${mine.length} report${mine.length === 1 ? "" : "s"} on ${nsLabel} — pick one above.`
              : `No reports on ${nsLabel} yet. Name one above and it lives in .systemview/, out of the repo.`}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsTab;
