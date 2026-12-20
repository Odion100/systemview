import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useHistory, useLocation } from "react-router-dom";
import { canPickThenName, canRenameHostProject, isHostProject } from "../../utils/hostProject";
import DocIcon from "../../atoms/DocsIcon/DocsIcon";
import TestsIcon from "../../atoms/TestsIcon/TestsIcon";
import HELP_TOPICS from "../../atoms/Help/helpTopics";
import { setHelpTopic } from "../../atoms/Help/helpStore";
import RowMenu from "../../atoms/RowMenu/RowMenu";
import { commentedPathSet } from "../../atoms/CodeView/codeComments";
import { hostFiles } from "../../utils/hostFiles";
import { slotId, useNavDock, useDockOrder, orderProjects, moveInDock } from "../AgentChat/navDock";
import useFold from "./useFold";
import { isSplitColumn, writeTermHeight, splitTermHeight, TREE_FLOOR } from "./termHeight";
import TerminalSection from "./TerminalSection";
import { iconFor } from "../../utils/fileIcons";
import "./styles.scss";
import { typeTally, keepsType, folderTally, keepsFolder, SCOPES, keepsScopes, isTest, isGenerated } from "./fileTypes";

// the CODEBASE navigation (the "Codebase" nav tab). Designed fresh for files, NOT a copy of
// the service nav: monospace tree, chevrons, indent guides, a filter that flips to flat search results,
// git-changed dots. The ROOTS are connected codebases — one per project whose services share a cwd —
// each carrying its FILE SYSTEM (via the RFC-018 plugin file providers) and its PROJECT-DEFINED
// services (RFC-021 synthesized namespaces; empty on a fresh project — that's the bootstrap state).

// EVERY SECTION IS RESIZABLE (his spec, verbatim: "each section needs to be
// resizable"). One mechanism for all of them, the same shape the file tree's grip already has:
// a slim row-resize grip under the section; dragging caps the section and its content scrolls
// inside; double-click hands the height back to the content. Per section, per project, remembered.
// `mode="height"` (the chat) sizes the box itself so the panel can be stretched LARGER than its
// natural height — a max-height there could only ever shrink it.
// A CLOSED SECTION IS NOT RESIZABLE (his catch: a collapsed services row could be dragged, and read
// different from the other closed rows — an extra line and a gap under it). `open=false` renders the
// children plain: no grip, no stored height applied. The height is kept for when it opens again.
function SectionPane({ pc, name, mode = "max", className = "", open = true, children }) {
  const KEY = `sv.cbNav.size.${pc}.${name}`;
  const [h, setH] = useState(() => {
    const v = Number(localStorage.getItem(KEY));
    return v >= 60 ? v : null;
  });
  useEffect(() => {
    try {
      if (h) localStorage.setItem(KEY, String(Math.round(h)));
      else localStorage.removeItem(KEY);
    } catch {}
  }, [h, KEY]);
  const boxRef = useRef(null);
  const startDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const box = boxRef.current && boxRef.current.getBoundingClientRect();
    if (!box) return;
    const move = (ev) => setH(Math.max(60, ev.clientY - box.top));
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };
  return (
    <div
      ref={boxRef}
      className={`cbnav-pane${open && h ? " cbnav-pane--sized" : ""} ${className}`}
      style={open && h ? (mode === "height" ? { "--pane-h": `${h}px` } : { maxHeight: h }) : undefined}
    >
      <div className="cbnav-pane__body">{children}</div>
      {open && (
        <div
          className="cbnav-pane__grip"
          title="Drag to size this section · double-click to let it size itself"
          onMouseDown={startDrag}
          onDoubleClick={() => setH(null)}
        />
      )}
    </div>
  );
}

const CLASSNAME = "codebase-nav";

// THE TERM, MARKED INSIDE THE LINE. Seeing the line is most of it; seeing WHERE in the line is the
// rest, and a preview without it makes you re-scan each row for the thing you already typed.
//
// SPLIT, NEVER innerHTML. The text is a line of somebody's source — it will contain `<`, `&` and
// quotes, and the one way to render it that cannot execute any of them is to hand React an array
// of strings and elements and let it escape every one.
const markTerm = (text, term) => {
  const t = String(text == null ? "" : text);
  const q = String(term || "").trim();
  if (!q) return t;
  const out = [];
  const hay = t.toLowerCase();
  const needle = q.toLowerCase();
  let at = 0;
  for (;;) {
    const i = hay.indexOf(needle, at);
    if (i < 0) break;
    if (i > at) out.push(t.slice(at, i));
    out.push(
      <mark key={`${i}`} className={`${CLASSNAME}__hitmark`}>
        {t.slice(i, i + q.length)}
      </mark>,
    );
    at = i + q.length;
  }
  if (!out.length) return t;
  if (at < t.length) out.push(t.slice(at));
  return out;
};
// A private type, so only this tree answers a file drag (the test panel's section drag uses the
// same trick for the same reason).
const FILE_MIME = "application/x-systemview-file";

// FILE TYPE AT A GLANCE — the table moved to `src/utils/fileIcons.js` when the tab strip needed
// the same glyphs. Two copies would have drifted silently; one table cannot.
// WHICH change, not just "changed". Everything used to be one amber dot, so a new file, a deleted
// one and something already staged all read the same. These are git's own letters — the ones anyone
// who has run `git status` already knows — so there's nothing new to learn.
const GIT_MARK = {
  modified: { mark: "M", title: "modified" },
  added: { mark: "A", title: "added" },
  deleted: { mark: "D", title: "deleted" },
  renamed: { mark: "R", title: "renamed" },
  untracked: { mark: "U", title: "untracked — not in git yet" },
};

// Build a nested tree from the flat path list listFiles returns: { dirs: {name: node}, files: [{name, path, language}] }
//
// A SECOND ARGUMENT, because a folder is no longer only implied by the files inside it. The tree
// used to be built from one full recursive walk, so every directory that mattered had a file under
// it; now folders arrive one level at a time and an unopened one has no files yet — it would simply
// not exist in the tree, which is the one thing a lazy tree must never do. So known directories are
// planted explicitly, whether or not anything has been loaded inside them.
function buildTree(files, dirs = []) {
  const rootNode = { dirs: {}, files: [] };
  const ensure = (parts) => {
    let node = rootNode;
    for (const seg of parts) {
      if (!node.dirs[seg]) node.dirs[seg] = { dirs: {}, files: [] };
      node = node.dirs[seg];
    }
    return node;
  };
  dirs.forEach((d) => {
    const parts = String(d).split("/").filter(Boolean);
    if (parts.length) ensure(parts);
  });
  files.forEach((f) => {
    const parts = f.path.split("/");
    const name = parts.pop();
    ensure(parts).files.push({ name, path: f.path, language: f.language });
  });
  return rootNode;
}

const Chevron = ({ open }) => (
  <span className={`${CLASSNAME}__chevron`}>{open ? "▾" : "▸"}</span>
);

// The version-control mark everyone already reads as "git": a branch splitting off a trunk. Drawn
// rather than borrowed so it inherits the row's colour and never arrives as a missing glyph.
const BranchIcon = () => (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M4.5 4.6v7" />
      <path d="M4.5 8.2h4a3 3 0 0 0 3-3v-.6" />
    </g>
    <g fill="currentColor">
      <circle cx="4.5" cy="3.2" r="1.7" />
      <circle cx="4.5" cy="12.8" r="1.7" />
      <circle cx="11.5" cy="3.2" r="1.7" />
    </g>
  </svg>
);

const fileIcon = (name) => {
  const { glyph, kind } = iconFor(name);
  return (
    <span className={`${CLASSNAME}__file-icon ${CLASSNAME}__file-icon--${kind}`} aria-hidden="true">
      {kind === "img" ? <img src={glyph} alt="" /> : glyph}
    </span>
  );
};

// YOU NAME IT ON THE ROW. `window.prompt` is the browser's own box: it wears the OS's
// chrome instead of this app's, it blocks the page, and it covers the very row it is asking about.
// So the name becomes an input WHERE IT ALREADY SITS — the icon stays, the indent stays, only the
// text turns editable. Enter commits, Escape cancels, and clicking away cancels too: nothing is
// written to disk unless you press Enter, which is the difference between losing a keystroke and
// silently renaming a file you looked away from.
//
// Used for all three: renaming a file in place, and naming a new file or a copy on a GHOST row —
// one that only exists while you're typing, sitting where the file will land.
const RowEdit = ({ name, icon, depth = 0, value, onCommit, onCancel, className = "" }) => {
  const [text, setText] = useState(value);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // THE STEM, NOT THE EXTENSION. Renaming `Foo.test.js` is about `Foo.test`; selecting the whole
    // thing would make you retype `.js` every time.
    const dot = value.lastIndexOf(".");
    el.setSelectionRange(0, dot > 0 ? dot : value.length);
  }, [value]);
  return (
    <div
      className={`${CLASSNAME}__row ${CLASSNAME}__row--edit${className ? ` ${className}` : ""}`}
      style={{ paddingLeft: 8 + depth * 14 }}
    >
      {/* Whatever the row already wore in that first column — a file's type glyph, a service's
          status dot — so the edit sits in the row instead of replacing it. */}
      {icon !== undefined ? icon : fileIcon(name || text || "x")}
      <input
        ref={ref}
        className={`${CLASSNAME}__row-input`}
        value={text}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
        // The tree row underneath is a button and the nav has its own key handling — the edit owns
        // every keystroke while it is open.
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            const v = text.trim();
            if (v) onCommit(v);
            else onCancel();
          } else if (e.key === "Escape") onCancel();
        }}
        onBlur={onCancel}
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
};

// Namespace pushes CARRY the current `?tab=` (same contract as the SystemLynx Link atom) — browsing
// namespaces while on Reports/Logs/Stories must not snap you back to Documentation. Everything else
// in the search (help, file params) is deliberately dropped: navigating retires those.
const withTab = (path) => {
  const tab = new URLSearchParams(window.location.search).get("tab");
  return tab ? { pathname: path, search: `?tab=${tab}` } : path;
};

function DirNode({
  name,
  node,
  depth,
  prefix,
  openDirs,
  toggleDir,
  renderFile,
  renderNewIn,
  changedCounts,
  dirMenu,
  onDropFile,
  dropDir,
  setDropDir,
  dirState,
}) {
  const key = `${prefix}${name}`;
  const open = openDirs.has(key);
  const dirNames = Object.keys(node.dirs).sort();
  // "loading" | "loaded" | "unloaded" — what this folder's own listing is doing. An open folder
  // with nothing in it has to say WHICH nothing it is: still fetching, or genuinely empty.
  const state = dirState ? dirState(key) : "loaded";
  // Collapsed folders wear the count of changed files inside — the amber signal survives collapse.
  const changedInside = (changedCounts && changedCounts[key]) || 0;
  return (
    <div className={`${CLASSNAME}__dir`}>
      <button
        type="button"
        className={`${CLASSNAME}__row ${CLASSNAME}__row--dir${dropDir === key ? ` ${CLASSNAME}__row--drop` : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => toggleDir(key)}
        onContextMenu={(e) => dirMenu && dirMenu(e, key, changedInside)}
        // A FOLDER IS THE ONLY DROP TARGET. Dropping onto a file would have to guess whether you
        // meant "into its folder" or "replace it", and one of those answers destroys something.
        onDragOver={(e) => {
          if (!onDropFile || ![...e.dataTransfer.types].includes(FILE_MIME)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = e.altKey ? "copy" : "move";
          if (dropDir !== key) setDropDir(key);
        }}
        onDragLeave={() => dropDir === key && setDropDir(null)}
        onDrop={(e) => {
          if (!onDropFile || ![...e.dataTransfer.types].includes(FILE_MIME)) return;
          e.preventDefault();
          setDropDir(null);
          try {
            onDropFile(JSON.parse(e.dataTransfer.getData(FILE_MIME)), key, e.altKey);
          } catch {}
        }}
      >
        <Chevron open={open} />
        <span className={`${CLASSNAME}__dir-name`}>{name}</span>
        {state === "loading" && (
          <span className={`${CLASSNAME}__dir-loading`} title="reading this folder…">
            ···
          </span>
        )}
        {!open && changedInside > 0 && (
          <span
            className={`${CLASSNAME}__dir-badge`}
            title={`${changedInside} changed file${changedInside > 1 ? "s" : ""} inside`}
          >
            <span className={`${CLASSNAME}__dir-badge-git`} aria-hidden="true">
              ⑂
            </span>
            {changedInside}
          </span>
        )}
      </button>
      {open && (
        <div className={`${CLASSNAME}__children`}>
          {dirNames.map((d) => (
            <DirNode
              key={d}
              name={d}
              node={node.dirs[d]}
              depth={depth + 1}
              prefix={`${key}/`}
              openDirs={openDirs}
              toggleDir={toggleDir}
              renderFile={renderFile}
              renderNewIn={renderNewIn}
              changedCounts={changedCounts}
              dirMenu={dirMenu}
              onDropFile={onDropFile}
              dropDir={dropDir}
              setDropDir={setDropDir}
              dirState={dirState}
            />
          ))}
          {node.files.map((f) => renderFile(f, depth + 1))}
          {/* A new file is named where it will live — last in its folder, indented with the rest. */}
          {renderNewIn && renderNewIn(key, depth + 1)}
          {state === "loading" && !dirNames.length && !node.files.length && (
            <div
              className={`${CLASSNAME}__dir-note`}
              style={{ paddingLeft: 8 + (depth + 1) * 14 }}
            >
              reading…
            </div>
          )}
          {state === "loaded" && !dirNames.length && !node.files.length && (
            <div
              className={`${CLASSNAME}__dir-note`}
              style={{ paddingLeft: 8 + (depth + 1) * 14 }}
            >
              empty
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// The row context menu now lives in src/atoms/RowMenu — same markup, same `codebase-nav__menu…`
// classes, same two-step confirms — because a file embedded in a document gets the same right-click.

// One of the project's services — real OR project-defined — as a MINI SystemLynx tree living under
// its codebase (RFC-026: this card is the whole nav, so real services render here too, same rows).
// Fully navigable like the SystemLynx section: service/module/method all select + route, the current
// namespace highlights, and navigating hands the center back to docs/tests (closes any open file).
// Modules expand INDIVIDUALLY — a service with many modules must not dump every method on open.
// A CODEBASE WITH NO CONVERSATION. It asks once, quietly, and disappears the moment one is picked.
// It reads the attachment from where the chat persists it rather than owning any of that state —
// the nav has no business knowing how a session is opened, only whether one is.
function AgentRow({ projectCode }) {
  const key = `sv.chat.attached.${projectCode}`;
  const read = () => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const [attached, setAttached] = useState(read);
  useEffect(() => {
    const on = (e) => {
      if (e.detail && e.detail.projectCode === projectCode) setAttached(e.detail.attached || null);
    };
    window.addEventListener("sv:agentAttached", on);
    return () => window.removeEventListener("sv:agentAttached", on);
  }, [projectCode]);
  if (attached) return null;
  return (
    <button
      type="button"
      className={`${CLASSNAME}__noagent`}
      title="Pick up a conversation from this folder, or start a new one"
      onClick={() =>
        window.dispatchEvent(new CustomEvent("sv:chooseConversation", { detail: { projectCode } }))
      }
    >
      no agent here yet — <span className={`${CLASSNAME}__noagent-do`}>choose a conversation</span>
    </button>
  );
}

function ServiceNode({ service, projectCode, history, selection, onNavigate, revealNs, serviceStatus = {}, bulk = null, onOpenFile = null, onHostedOp = null, onDeleteService = null, openRowMenu = null }) {
  const isSelectedService =
    selection.serviceId === service.serviceId && selection.projectCode === projectCode;
  // Pointed at from a document (`:ns[…]` reveal) — expand down to the target, mark it, select nothing.
  const isRevealedService = !!revealNs && revealNs.serviceId === service.serviceId;
  const [open, setOpen] = useState(isSelectedService);
  const [openMods, setOpenMods] = useState(() => new Set());
  useEffect(() => {
    if (isRevealedService) setOpen(true);
  }, [isRevealedService]);
  // The card head's bulk fold: collapse closes this service AND its modules; expand reopens the
  // service (modules stay closed — the point is the map, not every method).
  useEffect(() => {
    if (!bulk) return;
    if (bulk.mode === "collapse") {
      setOpen(false);
      setOpenMods(new Set());
    } else setOpen(true);
  }, [bulk]);
  const modules = ((service.system || {}).connectionData || {}).modules || [];
  const svcUrl = ((service.system || {}).connectionData || {}).serviceUrl || "";
  const go = (path) => {
    onNavigate(); // close the open code file — namespace navigation shows the namespace center
    history.push(withTab(path));
  };
  const toggleMod = (name) =>
    setOpenMods((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  // Bring the pointed-at (or newly selected) row into view — a reveal that lands off-screen reads
  // as "nothing happened". Once per target, and only when the row isn't already visible.
  const scrolledKey = useRef(null);
  const scrollTo = (key) => (el) => {
    if (!el || scrolledKey.current === key) return;
    scrolledKey.current = key;
    const sc = el.closest(".system-nav__body");
    if (!sc) return;
    const r = el.getBoundingClientRect();
    const b = sc.getBoundingClientRect();
    if (r.top < b.top || r.bottom > b.bottom) el.scrollIntoView({ block: "center" });
  };
  // SELECTED beats REVEALED on any row wearing both — being somewhere outranks being pointed at.
  const svcSelected = isSelectedService && !selection.moduleName;
  const svcRevealed = isRevealedService && !revealNs.moduleName && !svcSelected;
  // a CLI-HOSTED service: same rows as any service (plum dot is the only visual
  // difference), plus the configuration hand — rename the service, add/delete/rename modules —
  // each a file op on the committed folder the hub re-hosts from.
  const hosted = service.hosted || null;
  const canConfigure = !!hosted && !!onHostedOp;
  // A failed op says so ON the card, in the same quiet red the codebase uses for a file op — an
  // alert() is the browser's box over the top of the thing it is talking about.
  const [opErr, setOpErr] = useState("");
  const runOp = async (op, payload) => {
    setOpErr("");
    const err = await onHostedOp(projectCode, op, payload);
    if (err) setOpErr(err);
  };
  // Naming a service or a module happens on its row too — same RowEdit as the files.
  // { kind: "service" | "module" | "newModule", name?, value }
  const [edit, setEdit] = useState(null);
  const commitEdit = (raw) => {
    const e = edit;
    setEdit(null);
    const to = (raw || "").trim();
    if (!e || !to) return;
    if (e.kind === "service") {
      if (to !== service.serviceId) runOp("renameService", { to });
    } else if (e.kind === "module") {
      if (to !== e.name) runOp("renameModule", { name: e.name, to });
    } else runOp("addModule", { name: to });
  };
  // Right-click on the service row: remove the connection (ANY service — the old delete button's
  // job) plus the hosted configuration set. Deletes two-step INSIDE the menu, never a dialog.
  const serviceMenu = (e) => {
    if (!openRowMenu) return;
    const items = [];
    if (canConfigure) {
      items.push({
        label: "Rename service…",
        action: () => setEdit({ kind: "service", value: service.serviceId }),
      });
      items.push({
        label: "Add module…",
        action: () => {
          setOpen(true); // you name it on a row inside the service, so the service has to be open
          setEdit({ kind: "newModule", value: "" });
        },
      });
    }
    // ONE remove option per kind: a connected service gets "Remove connection"; a project made on
    // the fly gets DELETE (the folder and all) — no keep-folder middle ground in the menu
    // (`systemview disconnect` still exists on the CLI for that).
    if (onDeleteService && !hosted)
      items.push({
        label: "Remove connection",
        danger: true,
        confirm: `Remove ${service.serviceId}?`,
        action: () => onDeleteService(projectCode, service.serviceId),
      });
    if (canConfigure)
      items.push({
        label: `Delete project (removes ${hosted}/)`,
        danger: true,
        confirm: `Delete ${hosted}/ — folder, methods, specs?`,
        action: () => runOp("deleteProject", {}),
      });
    if (items.length) openRowMenu(e, `${projectCode} › ${service.serviceId}`, items);
  };
  const moduleMenu = (e, name) => {
    if (!openRowMenu || !canConfigure) return;
    openRowMenu(e, `${service.serviceId} › ${name}`, [
      { label: "Rename module…", action: () => setEdit({ kind: "module", name, value: name }) },
      {
        label: "Delete module",
        danger: true,
        confirm: `Delete ${hosted}/methods/${name}.js? specs stay`,
        action: () => runOp("deleteModule", { name }),
      },
    ]);
  };
  const nameEdit = (kind, value, icon) => (
    <RowEdit
      key={`edit:${kind}:${value}`}
      icon={icon}
      value={value}
      className={`${CLASSNAME}__row--ns`}
      onCommit={commitEdit}
      onCancel={() => setEdit(null)}
    />
  );
  return (
    <div className={`${CLASSNAME}__dyn-service`}>
      {edit && edit.kind === "service" ? (
        nameEdit("service", edit.value, <span className={`${CLASSNAME}__service-dot`} />)
      ) : (
      <button
        type="button"
        ref={
          svcRevealed
            ? scrollTo(`r:${service.serviceId}`)
            : svcSelected
            ? scrollTo(`s:${service.serviceId}`)
            : undefined
        }
        className={`${CLASSNAME}__service ${svcSelected ? `${CLASSNAME}__service--selected` : ""}${svcRevealed ? ` ${CLASSNAME}__row--revealed` : ""}`}
        title={`Open ${service.serviceId} (SystemLynx namespace surface) — right-click for options`}
        onClick={() => {
          setOpen(true);
          go(`/specs/${projectCode}/${service.serviceId}`);
        }}
        onContextMenu={serviceMenu}
      >
        <span
          className={`${CLASSNAME}__dyn-caret`}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
        >
          <Chevron open={open} />
        </span>
        {/* Real services wear their LIVE/DOWN probe status (same colors as the SystemLynx tab);
            project-defined ones keep the plum — a project:// identifier can't be probed. A HOSTED
            service wears plum too: it's live, but the plum says "the CLI runs this". */}
        <span
          className={`${CLASSNAME}__service-dot${hosted || service.dynamic ? "" : ` ${CLASSNAME}__service-dot--${serviceStatus[svcUrl] || "unknown"}`}`}
          title={
            hosted
              ? `CLI-hosted from ${hosted}/ — ${serviceStatus[svcUrl] || "live"}`
              : service.dynamic
              ? "project-defined"
              : `service ${serviceStatus[svcUrl] || "unknown"}`
          }
        />
        {service.serviceId}
        {/* A span with its own click, not an <a> — the row is a <button> and nesting anchors in
            buttons is invalid. project:// identifiers aren't addresses, so they stay inert. */}
        <span
          className={`${CLASSNAME}__svc-url${/^https?:\/\//.test(svcUrl) ? ` ${CLASSNAME}__svc-url--live` : ""}`}
          title={/^https?:\/\//.test(svcUrl) ? `${svcUrl} — open in a new tab` : svcUrl || undefined}
          onClick={(e) => {
            if (!/^https?:\/\//.test(svcUrl)) return;
            e.stopPropagation();
            window.open(svcUrl, "_blank", "noopener");
          }}
        >
          {svcUrl}
        </span>
        <span className={`${CLASSNAME}__dyn-icons`}>
          <DocIcon
            isSaved={(((service.specList || {}).docs) || []).includes(`${service.serviceId}.md`)}
          />
        </span>
      </button>
      )}
      {/* A hosted op that failed says so here, under the service it belongs to. */}
      {opErr && <div className={`${CLASSNAME}__op-error`}>{opErr}</div>}
      {/* RFC-027 §4 — WHERE the hosted service lives, in the same quiet register as the service
          URL: the config is one click away, the folder paths are simply stated. Never a hunt. */}
      {hosted && open && (
        <button
          type="button"
          className={`${CLASSNAME}__hosted-paths`}
          title={`Open ${hosted}/service.json`}
          onClick={() =>
            onOpenFile &&
            onOpenFile({
              projectCode,
              serviceId: service.serviceId,
              path: `${hosted}/service.json`,
              language: "json",
            })
          }
        >
          ⚙ {hosted}/service.json <span className={`${CLASSNAME}__hosted-dirs`}>· methods/ · specs/</span>
        </button>
      )}
      {open && (
        <div className={`${CLASSNAME}__dyn-modules`}>
          {modules.map((m) => {
            const isSelectedModule = isSelectedService && selection.moduleName === m.name;
            const isRevealedModule = isRevealedService && revealNs.moduleName === m.name;
            // Selection and reveal force a module open — arriving anywhere inside it must show it.
            const modOpen = openMods.has(m.name) || isSelectedModule || isRevealedModule;
            const specList = service.specList || { tests: [], docs: [] };
            const modSelected = isSelectedModule && !selection.methodName;
            const modRevealed = isRevealedModule && !revealNs.methodName && !modSelected;
            // The plugin's OWN modules (SystemView logs, Plugin providers) ride every service —
            // they're SystemView's infrastructure, not the service's surface, and they read as such.
            const isSvModule = ["Plugin", "SystemView"].includes(m.name);
            if (edit && edit.kind === "module" && edit.name === m.name)
              return <div key={m.name}>{nameEdit("module", edit.value, <Chevron open={false} />)}</div>;
            return (
              <div key={m.name}>
                <button
                  type="button"
                  ref={
                    modRevealed
                      ? scrollTo(`r:${service.serviceId}.${m.name}`)
                      : modSelected
                      ? scrollTo(`s:${service.serviceId}.${m.name}`)
                      : undefined
                  }
                  className={`${CLASSNAME}__dyn-module ${modSelected ? `${CLASSNAME}__dyn-module--selected` : ""}${modRevealed ? ` ${CLASSNAME}__row--revealed` : ""}${isSvModule ? ` ${CLASSNAME}__dyn-module--sv` : ""}`}
                  onClick={() => {
                    if (!modOpen) toggleMod(m.name);
                    go(`/specs/${projectCode}/${service.serviceId}/${m.name}`);
                  }}
                  onContextMenu={!isSvModule ? (e) => moduleMenu(e, m.name) : undefined}
                >
                  <span
                    className={`${CLASSNAME}__dyn-caret`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMod(m.name);
                    }}
                  >
                    <Chevron open={modOpen} />
                  </span>
                  {m.name}
                  {isSvModule && <span className={`${CLASSNAME}__sv-tag`}>systemview</span>}
                  <span className={`${CLASSNAME}__dyn-icons`}>
                    <DocIcon isSaved={(specList.docs || []).includes(`${m.name}.md`)} />
                  </span>
                </button>
                {modOpen &&
                  (m.methods || []).map((fn) => {
                    const fnSelected = isSelectedModule && selection.methodName === fn.fn;
                    const fnRevealed =
                      isRevealedModule && revealNs.methodName === fn.fn && !fnSelected;
                    return (
                    <button
                      key={fn.fn}
                      type="button"
                      ref={
                        fnRevealed
                          ? scrollTo(`r:${service.serviceId}.${m.name}.${fn.fn}`)
                          : fnSelected
                          ? scrollTo(`s:${service.serviceId}.${m.name}.${fn.fn}`)
                          : undefined
                      }
                      className={`${CLASSNAME}__dyn-method ${fnSelected ? `${CLASSNAME}__dyn-method--selected` : ""}${fnRevealed ? ` ${CLASSNAME}__row--revealed` : ""}`}
                      title={`${service.serviceId}.${m.name}.${fn.fn} — docs, tests, and the scratchpad`}
                      onClick={() =>
                        go(`/specs/${projectCode}/${service.serviceId}/${m.name}/${fn.fn}`)
                      }
                    >
                      {fn.fn}
                      <span className={`${CLASSNAME}__dyn-paren`}>()</span>
                      {/* Same saved-doc / saved-test indicators the SystemLynx tab wears — this IS a
                        mini SystemLynx tree, just owned by the codebase. */}
                      <span className={`${CLASSNAME}__dyn-icons`}>
                        <DocIcon
                          isSaved={(specList.docs || []).includes(`${m.name}.${fn.fn}.md`)}
                        />
                        <TestsIcon
                          isSaved={(specList.tests || []).includes(
                            `${m.name}.${fn.fn}.json`,
                          )}
                        />
                      </span>
                    </button>
                    );
                  })}
              </div>
            );
          })}
          {/* A NEW module is named at the end of the list, where it will appear. */}
          {edit && edit.kind === "newModule" && nameEdit("newModule", edit.value, <Chevron open={false} />)}
          {!modules.length && !edit && (
            <div className={`${CLASSNAME}__empty`}>no modules defined</div>
          )}
        </div>
      )}
    </div>
  );
}

// One connected codebase: header, ALL the project's services (real + project-defined), and the file

// tree behind its own fold.
function Codebase({ entry, isCurrent, openFile, onOpenFile, selection, onNavigate, revealFile = null, revealNs = null, serviceStatus = {}, onHostedOp = null, onDeleteService = null, onDeleteProject = null, onRenameProject = null, renaming = null, onStartRename = () => {}, onAttachFolder = null, openRowMenu = null , allowDock = true, reorder = null, pinEl = null }) {
  const { projectCode, fileHost, services, dynamicServices } = entry;
  const history = useHistory();
  // Reveals scoped to THIS card. A file reveal always names its host project; a namespace reveal
  // matches on projectCode.
  const myRevealNs = revealNs && revealNs.projectCode === projectCode ? revealNs : null;
  const revealedPath =
    revealFile && (!revealFile.projectCode || revealFile.projectCode === projectCode)
      ? revealFile.path
      : null;
  // the card itself never collapses: it's the project's whole nav, and its header
  // NAVIGATES (project-level docs/tests) instead of toggling.
  const holdsOpenFile = !!(openFile && openFile.projectCode === projectCode);
  // A folder brought in through the host, rather than a SystemLynx project. It removes differently
  // and it says so differently.
  const hostBacked = isHostProject([...(services || []), ...(dynamicServices || [])]);
  // The directory this project points at — from the folder the shell holds, or from the connection
  // record of whichever service is running in it. Both are the same fact.
  const root = ((services || []).find((s) => s && s.root) || (dynamicServices || []).find((s) => s && s.root) || {}).root || null;
  // NO FOLDER = the project is a name and nothing else yet. `fileHost` is the honest test: it is
  // whoever can actually read files here, whether that is the shell holding a folder or a plugin
  // running inside one. Without it there is no directory, and everything below depends on one.
  const noFolder = !fileHost;
  // IN-PLACE RENAME — double-click the name. (`renaming` stays lifted so the nav can also start
  // an edit; ＋ itself no longer registers anything, it only names a husk.)
  const editingName = renaming === projectCode;
  const nameInputRef = useRef(null);
  const [nameDraft, setNameDraft] = useState(projectCode);
  useEffect(() => {
    if (!editingName) return;
    setNameDraft(projectCode);
    // Select the whole thing — starting an edit means replacing the name, not appending to it.
    const t = setTimeout(() => {
      if (!nameInputRef.current) return;
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }, 0);
    return () => clearTimeout(t);
  }, [editingName, projectCode]);
  const cancelName = () => onStartRename(null);
  const commitName = () => {
    const next = String(nameDraft || "").trim();
    // Renaming a thing to what it is already called is not a rename; it is a way to make a surface
    // flash and change nothing.
    if (!next || next === projectCode) return cancelName();
    onRenameProject(projectCode, next);
  };
  // Everything that is actually a service. The host stand-in is filtered out by its marker rather
  // than by name, so a real service that happens to be called "Files" is untouched.
  const realServices = [...(services || []), ...(dynamicServices || [])].filter(
    (x) => !(x && x.system && x.system.connectionData && x.system.connectionData.__hostFiles),
  );
  // RFC — THE TREE LOADS A FOLDER AT A TIME. It used to walk the ENTIRE repo on mount and stop at
  // 4000 files, which on a big one (buAPI/BUApp) silently cut off the alphabetical tail — and his
  // CHANGED files were in that tail, so the git panel could name a file the tree was physically
  // unable to show. His words: *"We're an IDE. The folder just doesn't have to load every existing
  // file — you can wait till the folder is opened to load its tree."*
  //
  // `entries` is every row we have actually been told about, keyed by path so a folder can be
  // re-read without duplicating anything. `files` (the flat list every consumer below still reads)
  // is derived from it — those consumers now see WHAT IS LOADED instead of the whole repo, which is
  // correct for the tree and a lie for search; see the disk search further down.
  const [entries, setEntries] = useState(null); // null = the root has not answered yet
  const [changed, setChanged] = useState(new Map()); // path → { status, staged, partial }
  // Which folders have been read, which are in flight, and which hit the cap. Refs as well as state
  // because the loader has to answer "did I already fetch this?" synchronously — two rows opening in
  // the same tick would otherwise both fire.
  const loadedDirs = useRef(new Set());
  const inFlightDirs = useRef(new Set());
  const [loadedTick, setLoadedTick] = useState(0);
  const [cappedDirs, setCappedDirs] = useState(new Set());
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [openDirs, setOpenDirs] = useState(new Set());
  // The folders someone asked to blow WIDE open ("expand everything inside"). Held rather than done
  // once, because with lazy loading the subtree arrives in waves — each wave's new subfolders have
  // to be opened too, and the request has to outlive the first answer.
  const [expandAll, setExpandAll] = useState(new Set());
  // Read by the reload path, which has to re-open what was open WITHOUT taking `openDirs` as a
  // dependency — a refresh that re-ran every time a folder opened would be a fetch loop.
  const openDirsRef = useRef(openDirs);
  openDirsRef.current = openDirs;
  // The two halves of `entries`, in the shapes the rest of this file already speaks: a flat file
  // list, and the set of folders we know exist (including ones nothing has been loaded inside yet).
  const files = useMemo(
    () => (entries ? [...entries.values()].filter((e) => !e.dir) : null),
    [entries],
  );
  const knownDirs = useMemo(
    () => (entries ? [...entries.values()].filter((e) => e.dir).map((e) => e.path) : []),
    [entries],
  );
  const scrolledTo = useRef(null);
  // A NEW REVEAL SCROLLS, even to the file already selected. The row's own ref scrolls once per
  // file and a selected row is never "revealed" — right for unrelated renders, wrong for the human
  // clicking the file's name after scrolling the tree away (his ask). So a reveal event scrolls
  // the row itself, whatever its state.
  // THE ROW MAY NOT EXIST YET. With a lazy tree the revealed file's folder is fetched on the way
  // down, so at the instant the reveal arrives there is nothing to scroll to — and a one-shot effect
  // keyed only on the reveal would fire into an empty tree and never fire again. It re-runs as rows
  // land, and the reveal it has already served is remembered so a later render cannot re-scroll.
  const revealScrolled = useRef(null);
  useEffect(() => {
    if (!revealedPath || !cardRef.current) return;
    if (revealScrolled.current === revealFile) return;
    const el = cardRef.current.querySelector(`[data-path="${CSS.escape(revealedPath)}"]`);
    if (!el) return;
    revealScrolled.current = revealFile;
    el.scrollIntoView({ block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealFile, entries]);
  // VERSION CONTROL is a LENS, not a filter. The changed count used to be a pill that hid every
  // unchanged file — which answered "what changed" and nothing else. Flipping the lens replaces the
  // tree with git's own three groups (staged / changes / untracked) and puts stage-unstage on each
  // row, because "what's staged" was the question the whole thing existed to answer.
  // PER PROJECT, like the two filters below it — the 2026-09-19 fix landed three lines down and
  // missed this one, so "changes" pressed on one project silently filtered every other project's
  // tree (his catch, 2026-10-18: "where the fuck are my files? …I wasn't filtering changes here").
  // The old global key is deliberately not read: a stuck lens is released, not migrated.
  const vcLensKey = `sv.cbNav.vcLens.${projectCode}`;
  const [vcLens, setVcLens] = useState(
    () => localStorage.getItem(vcLensKey) === "true",
  );
  // PER PROJECT, NOT GLOBAL (2026-09-19, the afternoon this cost). These two filters persisted
  // under one key for the whole window, so pressing 💬 on one card silenced the file tree of EVERY
  // project — across rebuilds, restarts and refreshes, with "no match" as the only clue. A view
  // choice made on one card belongs to that card. The old global keys are deliberately not read:
  // anyone holding a stuck `true` is released by this change rather than migrated into it.
  const docsOnlyKey = `sv.cbNav.docsOnly.${projectCode}`;
  const commentsOnlyKey = `sv.cbNav.commentsOnly.${projectCode}`;
  const [docsOnly, setDocsOnly] = useState(
    () => localStorage.getItem(docsOnlyKey) === "true",
  );
  // WHICH FILE TYPES HE IS HOLDING — and NOT persisted, unlike `.md` beside it. The difference is
  // what the two controls are: `.md` is a standing lens on the tree, so it survives the session;
  // these are an answer to the search in front of him, and a type held over from a search he has
  // forgotten would silently empty the next one. Multi-select, OR within — the same shape the
  // dashboard filters landed on.
  const [typePicks, setTypePicks] = useState([]);
  const [dirPicks, setDirPicks] = useState([]);
  // HOW THE QUERY IS READ — the three that live behind the caret. Two of them exist because the
  // box was silently doing the wrong thing: content search was case-SENSITIVE while the name half
  // and the highlighter were not (`usestate` found 0 of 131), and it was silently a REGEX, so a
  // typed `[` answered "brackets not balanced" and the search did not run. The defaults are now
  // insensitive and literal; these chips are how you ask for the other thing.
  const [matchCase, setMatchCase] = useState(false);
  const [rxMode, setRxMode] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  // THE CARET — his: *"there could be a carrot right in front of the file filter input to expand
  // it for more advanced options… they could naturally wrap that way. Who give a fuck how long
  // they get? I mean, maybe to an extent."* So closed is one line that never grows under him, and
  // open lets the row WRAP and drops the cap on the chips. Persisted, because it is a preference
  // about the panel rather than an answer to one search — the opposite call from `typePicks`
  // directly above, and for the stated reason.
  // THE SCOPES ARE REMEMBERED, unlike the type and folder picks. Those are about ONE search and die
  // with it; a scope is a standing preference about what he ever wants to see — "no tests" is still
  // true next time. The same split the `.md` pill already makes.
  const scopeKey = `sv.cbNav.scopes.${projectCode}`;
  const [scopePicks, setScopePicks] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(scopeKey) || "[]"));
    } catch {
      return new Set();
    }
  });
  const toggleScope = (key) =>
    setScopePicks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(scopeKey, JSON.stringify([...next]));
      } catch {
        /* storage off — it still holds for this page life */
      }
      return next;
    });
  // FIND AND REPLACE. His ask when the caret turned out to open onto more chips: *"I thought that
  // it was going to open up with options underneath. You got things like find and replace."*
  //
  // IT OPERATES ON THE LIST THAT IS SHOWING, not on the repo — the same principle the type chips
  // already follow. What he can see is what he is about to change, so the count in the button is
  // the count of rows in front of him and there is no second scope to reason about.
  const [replaceWith, setReplaceWith] = useState("");
  const [replacePlan, setReplacePlan] = useState(null);
  const [replaceBusy, setReplaceBusy] = useState("");
  const [replaceSaid, setReplaceSaid] = useState("");
  const advancedKey = `sv.cbNav.advanced.${projectCode}`;
  const [advanced, setAdvanced] = useState(() => localStorage.getItem(advancedKey) === "true");
  const holdType = (ext) =>
    setTypePicks((h) => (h.includes(ext) ? h.filter((x) => x !== ext) : [...h, ext]));
  // only the files someone has said something about. Same shape as the `.md` pill beside
  // it; the count rides on it, because "how many files have comments" is half of what you're asking
  // when you reach for this.
  const [commentsOnly, setCommentsOnly] = useState(
    () => localStorage.getItem(commentsOnlyKey) === "true",
  );
  const flipToggle = (key, value, set) => () => {
    set(!value);
    localStorage.setItem(key, String(!value));
  };
  // the file region (filter + tree) folds behind its own `code` row. COLLAPSED by
  // default: selection drives it — it opens itself when a file in this project is opened or
  // revealed, and expands down to that file.
  // AN EMPTY PROJECT SHOWS ITS OFFERS. A husk collapsed to `▸ code ▸ terminal` tells you a project
  // exists and nothing about what to do with it — his description of the husk was *"nothing there
  // really, except it just says add this and add that"*, and a fold hides exactly that. A project
  // with a folder still opens the way it always did: only when it holds the open file.
  // IT STICKS, PER PROJECT — the same rule the services fold beside it has always followed, and the
  // reason two panels disagreed. This started as `holdsOpenFile || !fileHost`, which reads the OPEN
  // FILE to decide whether to be open. The main nav is given the open file, so it expanded; the
  // hovering panel is given `openFile={null}`, so it was collapsed every single time — and the file
  // tree, the version-control pill and the commit box all live inside this fold, so "the hovering
  // panel has no commit box" and "it never opens where I left off" were one bug, not two.
  //
  // His rule, and it is the whole lesson of the day: one thing working one way and the same thing
  // working another way IS the break. Selection still opens it (arriving with a file open expands
  // down to that file); what changed is that his own choice outlives the render, everywhere.
  // KEY BUMPED ON PURPOSE. `sv.cbNav.code.*` was written under the OLD meaning of this fold, back
  // when it hid only the file tree and not the git bar with it — and autobot still carries an
  // explicit 'false' from then, which is why its tree measures 0px high while its commit bar sits
  // exactly where everyone else's does. A stored answer to a question that has changed is worse
  // than no answer: nobody chose it, and nobody can see why it is being obeyed. Old values are
  // ignored once; every click from here writes the new key and sticks.
  // Bulk fold on the head: one click closes EVERYTHING inside the card (every service, every
  // module, every section); click again opens every section. The card itself never collapses —
  // this empties it instead. Sections hold their state through `useFold`, which obeys `bulk` on
  // its own — see useFold.js for why.
  const [bulk, setBulk] = useState(null); // { n, mode: "collapse" | "expand" }
  const codeOpenKey = `sv.cbNav.code2.${projectCode}`;
  // HOW TALL THE FILE TREE MAY GROW. Without a ceiling the tree takes every pixel the panel has
  // and the terminal keeps whatever is left, which is nothing — so making the panel taller grew
  // the wrong half and the only way to see a shell was to collapse `code` entirely. His fix, and
  // the one that leaves both open at once: cap the tree, let it scroll inside the cap, and make
  // the cap draggable. Shrink the tree and that height goes straight to the terminal below it.
  // null = no cap (the old behaviour), which is right until you have said otherwise.
  const treeMaxKey = `sv.cbNav.treeH.${projectCode}`;
  const [treeMax, setTreeMax] = useState(() => {
    const v = Number(localStorage.getItem(treeMaxKey));
    return Number.isFinite(v) && v > 80 ? v : null;
  });
  const treeDragRef = React.useRef(null);
  const startTreeDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget.previousElementSibling;
    const from = el ? el.getBoundingClientRect().height : treeMax || 240;
    // WHICH OF TWO THINGS THIS SEAM MOVES, and it is decided by the column it is in.
    //
    // In a FIXED-HEIGHT column — the hovering chat's codebase panel — the total is already spent,
    // so a cap on the tree is a ceiling nothing is touching: measured 2026-12-17, dragging down
    // 160px moved the cap from none to 297px and the tree stayed exactly where it was. There is
    // one free number in a column like that, the shell's height, and the seam moves THAT: down
    // means more code and less shell, and the tree takes the difference because it holds whatever
    // is left over.
    //
    // In a BLOCK column — the side navigator, which grows with its content and scrolls with the
    // rest of the nav — there is no total to divide, and a cap is the only thing that can size the
    // tree. So the older meaning stands there, and it works there.
    const scroller = e.currentTarget.closest(".codebase-nav__cb-body");
    const splitting = isSplitColumn(scroller);
    const termBox = scroller && scroller.querySelector(".sv-term");
    const termFrom = termBox ? termBox.getBoundingClientRect().height : 0;
    // Pulling the seam UP grows the shell, which the tree pays for — so it is bounded by exactly
    // what the tree can still give. Without this the shell grew past the column and the overflow
    // came straight back (measured: 87px of it).
    const room = Math.max(0, from - TREE_FLOOR);
    treeDragRef.current = { y: e.clientY, from, splitting, termFrom, room };
    const move = (ev) => {
      const d = treeDragRef.current;
      if (!d) return;
      if (d.splitting) {
        // the seam is the shell's TOP edge: pulling it down gives the room to the code
        writeTermHeight(projectCode, splitTermHeight({
          current: d.termFrom,
          delta: ev.clientY - d.y,
          sign: -1,
          room: d.room,
        }));
        return;
      }
      const h = Math.max(90, Math.round(d.from + (ev.clientY - d.y)));
      setTreeMax(h);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const cur = treeDragRef.current;
      treeDragRef.current = null;
      // a split column already wrote its number on every move, and it is not the tree's cap
      if (cur && !cur.splitting) {
        try { localStorage.setItem(treeMaxKey, String(Math.max(90, Math.round(el ? el.getBoundingClientRect().height : 240)))); } catch {}
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // Double-click the grip hands the cap back — the tree flexes again, as it did before.
  const releaseTree = () => {
    setTreeMax(null);
    try { localStorage.removeItem(treeMaxKey); } catch {}
  };

  const [codeOpen, flipCode, setCodeOpen] = useFold(codeOpenKey, () => {
    // OPEN BY DEFAULT WHEN THERE IS A FOLDER — and this is the answer to "the hovering panel has no
    // logs or commit box, for everyone." It defaulted to `holdsOpenFile`, i.e. it read THE OPEN FILE
    // to decide. The side panel is handed the open file so it expanded itself; the hovering panel is
    // handed `openFile={null}` and therefore never did. The file tree, the version-control pill, the
    // staged/logs/commit bar all live inside this fold — so one collapsed fold reads as five missing
    // features, on one surface only, on every project at once.
    //
    // A fold whose default depends on which surface is asking is the same defect as everything else
    // today: one thing behaving two ways. His choice still wins the moment he makes one (saved
    // above); until then both panels open the same.
    return true;
  }, bulk);
  // The services region folds the same way — OPEN by default (it's the project's primary content),
  // and the choice sticks per project.
  const [servicesOpen, flipServices, setServicesOpen] = useFold(`sv.cbNav.services.${projectCode}`, true, bulk);
  const foldAll = (e) => {
    e.stopPropagation(); // the head navigates — this control must not
    const mode = bulk && bulk.mode === "collapse" ? "expand" : "collapse";
    setBulk({ n: (bulk ? bulk.n : 0) + 1, mode });
    // Every section that holds its state through useFold follows `bulk` by itself.
    // …and the AGENT is a section of this card now, so it minimizes with the rest. It
    // owns its own open state inside the bot, so the card asks rather than reaches in — the bot is
    // portaled in here but it is still the bot, not a child component.
    window.dispatchEvent(
      new CustomEvent("sv:navFold", { detail: { projectCode, collapse: mode === "collapse" } }),
    );
  };

  // OPENING A FILE MOVES THE TREE NO MORE (his call: "it should just be showing you the file
  // right next to you — I don't even see why that was ever a thing"). The file pane shows the
  // file; the nav stays where he left it. REVEAL (`:file` pointing) is the opposite contract —
  // its whole job is to move the tree — and it is untouched below. The code fold no longer
  // forces itself open, and the folder path no longer auto-expands, on an open.

  // Same rule the file reveal follows: a namespace reveal has to end up VISIBLE, so it opens the
  // services fold if it was closed.
  useEffect(() => {
    if (myRevealNs) setServicesOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRevealNs && myRevealNs.serviceId, myRevealNs && myRevealNs.methodName]);

  // A file reveal must actually END UP VISIBLE: open the code fold and unselect every active
  // filter — a filtered-out reveal reads as "nothing happened".
  useEffect(() => {
    if (!revealedPath) return;
    setCodeOpen(true);
    setFilter("");
    if (vcLens) {
      setVcLens(false);
      localStorage.setItem(vcLensKey, "false");
    }
    if (docsOnly) {
      setDocsOnly(false);
      localStorage.setItem(docsOnlyKey, "false");
    }
    if (commentsOnly) {
      setCommentsOnly(false);
      localStorage.setItem(commentsOnlyKey, "false");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedPath]);

  // RFC-029 refresh scope `nav` — re-walk the tree + changed set in place when the agent says so.
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    const on = (e) => {
      const s = ((e && e.detail) || {}).scope || "all";
      if (s === "all" || s === "nav") setRefreshTick((n) => n + 1);
    };
    window.addEventListener("sv:refresh", on);
    return () => window.removeEventListener("sv:refresh", on);
  }, []);

  // GIT MOVES WITHOUT US. Staging happens in a terminal, another editor, another window — so the
  // status is re-read on its own: whenever this tab regains focus, and on a slow tick while the
  // version-control lens is actually open. Status only, never the whole file list — it's one git
  // call, and the tree isn't what went stale.
  // A SERVICE THAT IS DOWN GOES QUIET — it does not get hammered. His catch, off a console flooded
  // with hundreds of identical failures: *"those services don't need to be running — the UI,
  // whether they're running or not, what the fuck is that?"* Every 5s tick against a dead port
  // fanned out into the client's own 3-attempt retry, forever. Now the first failure parks the
  // poller for a minute; anything deliberate (focusing the window, a git event, the service
  // answering again) clears it immediately. Nothing is hidden — the panel still shows what it last
  // knew — it just stops shouting at something that isn't there.
  const pollDeadUntil = useRef(0);
  const reloadChanged = useRef(() => {});
  reloadChanged.current = async () => {
    if (!fileHost) return;
    if (Date.now() < pollDeadUntil.current) return;
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      if (!svc.Plugin.changedFiles) return;
      const ch = await svc.Plugin.changedFiles();
      pollDeadUntil.current = 0; // it answered — the poller is live again
      if (ch && ch.files)
        setChanged(
          new Map(
            ch.files.map((f) => [f.path, f.status ? f : { ...f, status: "modified" }]),
          ),
        );
    } catch {
      pollDeadUntil.current = Date.now() + 60000;
    }
  };
  useEffect(() => {
    // The unattended beat: it OBEYS the parking brake, which is the whole point of having one.
    const poll = () => {
      reloadChanged.current();
      // The branch and the ahead count go stale the same way the status does — a commit or a push
      // from a terminal has to show up here without being asked.
      loadGitState.current();
    };
    // A DELIBERATE ACT CLEARS THE BRAKE. Coming back to the window, or moving git yourself, is you
    // saying "look again" — that always gets a real attempt, however dead it looked a minute ago.
    // Deliberately NOT the interval's callback: if the tick cleared the brake it would re-arm the
    // hammering it exists to stop.
    const onFocus = () => {
      pollDeadUntil.current = 0;
      poll();
    };
    onFocus();
    window.addEventListener("focus", onFocus);
    // ONE SURFACE MOVING GIT MUST TELL THE OTHERS. Staging in the open file's stripes left this nav
    // showing the old state until something else forced a re-read — his report: "I had to unstage
    // and stage it just for it to kick in".
    window.addEventListener("sv:git", onFocus);
    const tick = vcLens ? setInterval(poll, 5000) : null;
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("sv:git", onFocus);
      if (tick) clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  // THE DEP IS THE FOLDER, NOT A SERVICE ID. `fileHost` used to be a SERVICE and this watched its
  // `serviceId`; it is a folder now — `{ root }` — and has no serviceId at all, so the dep was
  // permanently `undefined`. An effect whose dependency never changes never re-runs, which is fine
  // on a surface that already had its data at mount and fatal on one that gets it a beat later:
  // the hovering panel drew an empty tree, no git, no commit box, forever. Same component, same
  // props, different timing — that IS the gap he asked about, and it was mine.
  }, [vcLens, fileHost && fileHost.root]);

  // ONE FOLDER, ONCE. Everything that opens a folder — a click on its chevron, a reveal from a
  // document, arriving with a file already open, the folder menu — ends up here, and a folder that
  // has already answered is never asked again. Held in a ref so the value is always the current one
  // however stale the closure that calls it is (the same shape `reloadChanged` above uses).
  const loadDir = useRef(async () => {});
  loadDir.current = async (dirKey) => {
    const key = dirKey || "";
    if (!fileHost) return;
    if (loadedDirs.current.has(key) || inFlightDirs.current.has(key)) return;
    inFlightDirs.current.add(key);
    setLoadedTick((n) => n + 1); // the row says it is reading
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      const res = await svc.Plugin.listFiles({ dir: key || ".", shallow: true });
      const rows = (res && res.entries) || [];
      setEntries((prev) => {
        const next = new Map(prev || []);
        // A RE-READ REPLACES THE FOLDER, it does not add to it. Renaming or deleting a file bumps
        // the refresh tick and this runs again; merging alone would leave the old name sitting in
        // the tree next to the new one, which is the classic "I deleted it and it's still there".
        const here = new Set(rows.map((r) => r.path));
        const parentOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
        [...next.keys()].forEach((p) => {
          if (parentOf(p) !== key || here.has(p)) return;
          const wasDir = next.get(p).dir;
          next.delete(p);
          // A folder that is gone takes everything we knew about its inside with it — otherwise its
          // files would re-plant it as a ghost the next time the tree is built.
          if (wasDir)
            [...next.keys()].forEach((q) => {
              if (q.startsWith(`${p}/`)) next.delete(q);
            });
          if (wasDir)
            [...loadedDirs.current].forEach((d) => {
              if (d === p || d.startsWith(`${p}/`)) loadedDirs.current.delete(d);
            });
        });
        rows.forEach((r) => next.set(r.path, { path: r.path, dir: !!r.dir, language: r.language }));
        return next;
      });
      loadedDirs.current.add(key);
      // A CAP THAT IS STILL HIT NAMES THE FOLDER. The old banner said "big repo — the file list is
      // capped" about the whole project, which was true of the walk and useless about the thing in
      // front of you. One folder with 4000 entries in it is a fact about that folder.
      if (res && res.truncated)
        setCappedDirs((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
      if (key === "") setError("");
    } catch (e) {
      // The ROOT failing is "no file access"; a subfolder failing is that subfolder's problem and
      // must not blank the tree that is already drawn.
      if (key === "") {
        // SAY WHAT WENT WRONG. This used to swallow the thrown error and print one fixed sentence,
        // so a hub that was not connected, a project with no folder, and a verb that does not exist
        // all read identically — and the one thing that could have told anyone which, was in hand
        // and discarded (2026-09-19: every card said "file access unavailable" and the reason was
        // sitting in `e`). The surface holds the answer; it may as well give it.
        const why = (e && e.message) || String(e || "");
        setError(why ? `file access unavailable — ${why}` : "file access unavailable");
        setEntries((prev) => prev || new Map());
      }
    } finally {
      inFlightDirs.current.delete(key);
      setLoadedTick((n) => n + 1);
    }
  };
  // What a row should say about itself: reading, read, or not yet asked.
  const dirState = useCallback(
    (key) =>
      inFlightDirs.current.has(key) ? "loading" : loadedDirs.current.has(key) ? "loaded" : "unloaded",
    // loadedTick is the whole point of the dep — the sets are refs and moving them is what re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loadedTick],
  );

  // THE ROOT, as soon as the host is live (the card is always open now) — the count and the head doc
  // indicator need it even while the code fold is closed. Plus the comment sidecars, which are the
  // one subtree that still loads whole: they live in `.systemview/code-comments/` mirroring the
  // source tree, and the 💬 marks are drawn on files ANYWHERE, so lazily discovering them would mean
  // a file's comment mark appearing only after you opened the folder its sidecar happens to sit in.
  // It is a small folder and it is the exception that proves the rule.
  const loadedRoot = useRef(null);
  useEffect(() => {
    if (!fileHost) return;
    let live = true;
    // A REFRESH RE-READS, IT DOES NOT BLANK. Clearing the tree on every file op made it flicker back
    // to "loading files…" and collapse to the root; the folders are simply marked unread and fetched
    // again, and each one replaces itself when it answers. A different PROJECT does start empty —
    // there the old tree is not stale, it is somebody else's.
    const hostRoot = (fileHost && fileHost.root) || projectCode;
    if (loadedRoot.current !== hostRoot) {
      loadedRoot.current = hostRoot;
      setEntries(null);
    }
    loadedDirs.current = new Set();
    inFlightDirs.current = new Set();
    setCappedDirs(new Set());
    const reopen = [...openDirsRef.current];
    (async () => {
      await loadDir.current("");
      if (!live) return;
      // Everything that was open before a refresh is re-read, so a file op (rename, new file, drop)
      // redraws the tree the user is actually looking at rather than collapsing it to the root.
      await Promise.all(reopen.map((k) => loadDir.current(k)));
      if (!live) return;
      try {
        const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
        const cm = await svc.Plugin.listFiles({ dir: ".systemview/code-comments" });
        if (live && cm && cm.files && cm.files.length)
          setEntries((prev) => {
            const next = new Map(prev || []);
            cm.files.forEach((f) => {
              if (!next.has(f.path)) next.set(f.path, { path: f.path, dir: false, language: f.language });
            });
            return next;
          });
      } catch {}
      try {
        const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
        const ch = svc.Plugin.changedFiles ? await svc.Plugin.changedFiles() : null;
        // A MAP now, not a set — the tree draws WHICH change, and a plugin too old to report a
        // status still lands here as plain "modified", so nothing regresses to blank.
        if (live && ch && ch.files)
          setChanged(new Map(ch.files.map((f) => [f.path, f.status ? f : { ...f, status: "modified" }])));
      } catch {}
    })();
    return () => {
      live = false;
    };
    // fileHost identity is a dep: on a refresh the card mounts before the services have
    // connected — the list must load when the host ARRIVES. refreshTick re-runs it on a
    // `sv:refresh` nav-scope command.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileHost && fileHost.root, refreshTick]);

  // EVERY OPEN FOLDER GETS READ — one effect instead of a fetch call bolted onto each of the five
  // places that open one (the chevron, the folder menu, the open file's ancestors, a reveal's
  // ancestors, expand-everything). Whoever puts a path into `openDirs` gets its contents; nobody has
  // to remember to ask.
  useEffect(() => {
    if (!fileHost || !entries) return;
    openDirs.forEach((k) => loadDir.current(k));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDirs, entries, fileHost && fileHost.root]);

  // …and the cascade for "expand everything inside": as each wave of subfolders lands, open the ones
  // under a requested root. That opens them, which loads them, which lands the next wave — it stops
  // on its own when a wave brings nothing new.
  useEffect(() => {
    if (!expandAll.size || !entries) return;
    setOpenDirs((prev) => {
      let added = false;
      const next = new Set(prev);
      knownDirs.forEach((d) => {
        if (next.has(d)) return;
        for (const rootKey of expandAll)
          if (d.startsWith(`${rootKey}/`)) {
            next.add(d);
            added = true;
            return;
          }
      });
      return added ? next : prev;
    });
  }, [expandAll, knownDirs, entries]);

  // Same expansion for a REVEALED file — the tree must open down to the row being pointed at.
  useEffect(() => {
    if (!files || !revealedPath) return;
    const parts = revealedPath.split("/");
    parts.pop();
    if (parts.length)
      setOpenDirs((prev) => {
        const next = new Set(prev);
        let key = "";
        parts.forEach((seg) => {
          key = key ? `${key}/${seg}` : seg;
          next.add(key);
        });
        return next;
      });
  }, [files, revealedPath]);

  // STAGE / UNSTAGE. Runs `git add` / `git restore --staged` inside the service's own repo and
  // redraws from the FRESH status it returns — no optimistic guessing about what git did.
  const [vcBusy, setVcBusy] = useState(null); // the path (or group key) currently in flight
  const [vcError, setVcError] = useState("");
  // MOVING FILES AROUND. One helper for every verb: it names what failed rather than
  // failing quietly, and the tree re-walks itself afterwards so what you see is what is on disk.
  const [fileBusy, setFileBusy] = useState("");
  const fileOp = async (verb, args, sayWhat) => {
    if (!fileHost) return;
    setFileBusy(sayWhat);
    setVcError("");
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      if (!svc.Plugin[verb])
        throw new Error(`this project's plugin has no ${verb} — npm i systemview-plugin@latest and restart`);
      await svc.Plugin[verb](args);
      setRefreshTick((n) => n + 1);
      window.dispatchEvent(new CustomEvent("sv:git"));
    } catch (err) {
      setVcError((err && err.message) || `${sayWhat} failed`);
    } finally {
      setFileBusy("");
    }
  };
  // DRAG A FILE ONTO A FOLDER. Same shape the test panel's section drag uses: a private MIME type
  // carrying JSON, so nothing else on the page thinks a file row is for it. ⌥ (alt) while you drop
  // COPIES instead of moving — Finder's gesture, because that is the one already in his hands.
  const [dropDir, setDropDir] = useState(null);
  const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
  // NAMING HAPPENS ON THE ROW (see RowEdit). One piece of state for all three, because only one row
  // can be under the cursor at a time:
  //   { kind: "rename",    path, value }        the file's own row turns into an input
  //   { kind: "duplicate", path, dir, value }   a ghost row under it, holding the copy's name
  //   { kind: "new",       dir,  value }        a ghost row inside the folder
  const [editing, setEditing] = useState(null);
  const commitEdit = (raw) => {
    const e = editing;
    setEditing(null);
    const name = (raw || "").trim();
    if (!e || !name) return;
    // A name with slashes in it is allowed everywhere — `writeFile`, `moveFile` and `copyFile` all
    // make the folders on the way, so typing a path is how you move something while renaming it.
    if (e.kind === "rename") {
      if (name === e.value) return;
      fileOp("moveFile", { from: e.path, to: joinPath(dirOf(e.path), name) }, `renaming ${e.value}`);
    } else if (e.kind === "duplicate")
      fileOp("copyFile", { from: e.path, to: joinPath(e.dir, name) }, `copying ${e.path.split("/").pop()}`);
    else fileOp("writeFile", { path: joinPath(e.dir, name), content: "" }, `creating ${name}`);
  };
  // The ghost row for a NEW file, drawn inside the folder it belongs to (dir "" is the root).
  const renderNewIn = (dirKey, depth) =>
    editing && editing.kind === "new" && editing.dir === dirKey
      ? rowEdit(depth, `${CLASSNAME}__row--file`)
      : null;
  const rowEdit = (depth, className) => (
    <RowEdit
      key={`edit:${editing.kind}:${editing.path || editing.dir}`}
      name={editing.value}
      depth={depth}
      value={editing.value}
      className={className}
      onCommit={commitEdit}
      onCancel={() => setEditing(null)}
    />
  );
  const onDropFile = (payload, dir, copy) => {
    if (!payload || !payload.path) return;
    // Only within one codebase: a cross-project move would be a copy plus a delete in two different
    // repos, which is not one gesture and should not pretend to be.
    if (payload.project && payload.project !== projectCode)
      return setVcError("that file belongs to another codebase");
    const name = payload.path.split("/").pop();
    if (dirOf(payload.path) === dir) return; // dropped where it already lives
    fileOp(
      copy ? "copyFile" : "moveFile",
      { from: payload.path, to: joinPath(dir, name) },
      `${copy ? "copying" : "moving"} ${name}`,
    );
  };
  const joinPath = (dir, name) => (dir ? `${dir}/${name}` : name);

  const stage = async (paths, unstage, busyKey) => {
    if (!fileHost) return;
    // THE VERSION GATE IS GONE, because there is no longer a version to be behind. This asked the
    // PLUGIN whether it was new enough to stage — a fair question when the plugin served git, and an
    // unanswerable one now that `fileHost` is a folder. It could never pass, so "stage all" reported
    // "this project's plugin predates staging" on a repo with 33 changes in it. A capability check
    // that outlives the capability it was checking is just a closed door.
    setVcBusy(busyKey || paths[0]);
    setVcError("");
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      const res = await svc.Plugin.stageFiles({ paths, unstage });
      window.dispatchEvent(new CustomEvent("sv:git"));
      if (res && res.files)
        setChanged(
          new Map(
            res.files.map((f) => [f.path, f.status ? f : { ...f, status: "modified" }]),
          ),
        );
    } catch (e) {
      setVcError(
        (e && e.message) ||
          "staging unavailable — this project's plugin may predate it",
      );
    } finally {
      setVcBusy(null);
    }
  };

  // DISCARD — a tracked file goes back to HEAD, an untracked one is deleted. The plugin snapshots
  // each into the history ring first, so ⏱ can undo it; that is the only reason this is offered at
  // all rather than left to a terminal.
  const discard = async (paths) => {
    if (!fileHost) return;
    setVcBusy(paths[0]);
    setVcError("");
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      if (!svc.Plugin.discardFiles)
        throw new Error("this project's plugin predates discard — restart the service");
      const res = await svc.Plugin.discardFiles({ paths });
      window.dispatchEvent(new CustomEvent("sv:git"));
      if (res && res.changed && res.changed.files)
        setChanged(
          new Map(
            res.changed.files.map((f) => [f.path, f.status ? f : { ...f, status: "modified" }]),
          ),
        );
      loadGitState.current();
    } catch (e) {
      setVcError((e && e.message) || "could not discard");
    } finally {
      setVcBusy(null);
    }
  };

  // COMMIT / PUSH, in the place he already stages from. Two-step, his call: the first
  // click arms, the second runs. Nothing here is reachable except by that click.
  const [gitState, setGitState] = useState(null);
  // THE BRANCH IS A CONTROL NOW, NOT A LABEL — the same verbs the ::branch block offers, so the
  // nav and the documents tell one git story. Click the name → the local branches; pick one →
  // `git switch`, whose refusal over dirty files is shown, never stashed around.
  const [branchPick, setBranchPick] = useState(null); // null closed · [] loading · rows
  const [branchErr, setBranchErr] = useState("");
  // THE HUB SENDS THE LIST, NOT A COUNT. `gitState.stagedCount` was the PLUGIN's field; the hub's
  // gitState returns `staged` as an array (repo/ok/root/branch/upstream/ahead/behind/log/staged/
  // unstaged/untracked/changed — no counts). This one call site never moved, so the commit box read
  // `undefined`: the tab said "undefined staged" and the button was disabled forever, on a tree
  // with 38 files in the index. His report — *"why is the commit button disabled?"* — and the fifth
  // instance of the same class from that transition: the contract is what the CALLER READS.
  const stagedCount = (gitState && (gitState.staged || []).length) || 0;
  // WHY there is no box, when there is no box. Drawing nothing until git answered meant the lens
  // could sit there with no sign the feature exists at all — "you don't even know the feature is
  // existing, you're wondering, like, hold on". loading | old | notrepo | error.
  const [gitProbe, setGitProbe] = useState("loading");
  const [message, setMessage] = useState("");
  const [typing, setTyping] = useState(false);
  const [armed, setArmed] = useState("");
  // changes | log — the same switch the ::commit block has, so the panel can show history too.
  const [vcTab, setVcTab] = useState("changes");
  // A message just arrived from a document's `::commit` block — the box glows briefly so the
  // hand-off is visible, then goes back to looking like the box it always was.
  const [took, setTook] = useState(false);
  const commitBoxRef = useRef(null);
  // git's own words from the last commit/push — including the sentence an aborting hook prints.
  const [gitOut, setGitOut] = useState("");
  // A LOG ROW OPENS — his ask: the row shows a clipped subject and nothing else, and that row is
  // the only place you go to read a commit. Fetched LAZILY and cached by sha: the 40-row log would
  // otherwise carry forty bodies and forty file lists nobody has asked to see.
  const [openCommit, setOpenCommit] = useState(null);
  const [commitInfo, setCommitInfo] = useState({});
  const toggleCommit = useCallback(async (sha) => {
    if (openCommit === sha) return setOpenCommit(null);
    setOpenCommit(sha);
    if (commitInfo[sha]) return;
    // A marker while it is in flight, so a slow repo shows "loading" rather than an empty drawer
    // that reads as "this commit touched nothing".
    setCommitInfo((m) => ({ ...m, [sha]: { loading: true } }));
    try {
      const api = hostFiles(projectCode, fileHost && fileHost.root);
      const info = api.showCommit ? await api.showCommit(sha) : { ok: false, error: "older host" };
      setCommitInfo((m) => ({ ...m, [sha]: info }));
    } catch (e) {
      setCommitInfo((m) => ({ ...m, [sha]: { ok: false, error: (e && e.message) || "could not read that commit" } }));
    }
  }, [openCommit, commitInfo, projectCode, fileHost]);

  const loadGitState = useRef(() => {});
  loadGitState.current = async () => {
    if (!fileHost) return;
    // Same quiet-when-dead rule as the status poller above — one shared parking brake, so a
    // down service can't be hammered from two directions on the same tick.
    if (Date.now() < pollDeadUntil.current) return;
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      // An older plugin has neither — the box says so instead of drawing dead buttons.
      if (!svc.Plugin.gitState) {
        setGitState(null);
        return setGitProbe("old");
      }
      const s = await svc.Plugin.gitState();
      pollDeadUntil.current = 0;
      setGitState(s);
      setGitProbe(s && s.repo ? "ok" : "notrepo");
    } catch {
      pollDeadUntil.current = Date.now() + 60000;
      setGitState(null);
      setGitProbe("error");
    }
  };
  const runGit = async (what) => {
    if (armed !== what) return setArmed(what);
    setArmed("");
    setVcBusy(what);
    setVcError("");
    try {
      const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
      if (what === "commit") {
        const res = await svc.Plugin.commit({ message: message.trim() });
        window.dispatchEvent(new CustomEvent("sv:git"));
        setMessage("");
        setGitState(res.state);
        setGitOut(res.output || `${res.sha} ${res.subject}`);
        // …AND SHOW IT — the ::commit block flips to its log after a commit and he liked exactly
        // that ("you don't do the same thing in the nav commit location"). Same move here: the
        // receipt is the point of the moment after a commit.
        setVcTab("log");
        if (res.changed && res.changed.files)
          setChanged(
            new Map(
              res.changed.files.map((f) => [f.path, f.status ? f : { ...f, status: "modified" }]),
            ),
          );
      } else {
        const res = await svc.Plugin.push();
        window.dispatchEvent(new CustomEvent("sv:git"));
        setGitState(res.state);
        setGitOut(res.pushed ? res.output : res.reason || "nothing to push");
        setVcTab("log");
        if (!res.pushed) setVcError(res.reason || "nothing to push");
      }
    } catch (e) {
      // git's own sentence, not ours — a hook that aborts explains itself.
      setVcError((e && e.message) || `${what} failed`);
      setGitOut((e && e.message) || `${what} failed`);
      setVcTab("log"); // a failure's explanation lives in the same place as a success's receipt
    } finally {
      setVcBusy(null);
    }
  };

  // THE `</>` BUTTON, ARRIVING. Opening the panel was not enough — it was usually open already, so
  // pressing it did nothing you could see. The card you pressed it from OPENS ITS FILES and scrolls
  // to itself; every other codebase folds away, so what you asked for is the thing in front of you.
  const cardRef = useRef(null);
  useEffect(() => {
    const onCodebase = (e) => {
      const target = ((e && e.detail) || {}).projectCode;
      if (target && target !== projectCode) {
        setServicesOpen(false);
        setCodeOpen(false);
        return;
      }
      setCodeOpen(true);
      setTimeout(() => {
        if (cardRef.current) cardRef.current.scrollIntoView({ block: "start", behavior: "smooth" });
      }, 120);
    };
    window.addEventListener("sv:codebase", onCodebase);
    return () => window.removeEventListener("sv:codebase", onCodebase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);

  // HAND THE MESSAGE OVER FROM A DOCUMENT. A `::commit` block can pass its message here instead of
  // running the commit itself — "sometimes I want to switch to the nav and make my commit". It only
  // ever SETS UP the box: the lens opens, the message lands in it, and the two clicks are still his.
  // Everything it flips is something the box needs to be visible at all (the code fold, the lens,
  // and git state, which is only fetched while the lens is on).
  useEffect(() => {
    const onTake = (e) => {
      const d = (e && e.detail) || {};
      if (d.projectCode && d.projectCode !== projectCode) return;
      delete window.__svCommitHandoff; // handled here — no other surface should replay it on mount
      setCodeOpen(true);
      setVcLens(true);
      localStorage.setItem(vcLensKey, "true");
      setVcTab("changes");
      setArmed("");
      if (d.message != null) setMessage(d.message);
      setTyping(false);
      loadGitState.current();
      // THE HAND-OFF LANDS WHEN THE BOX DOES. The box only exists once git state comes back from the
      // plugin — a network round-trip — so a fixed 140ms timer was scrolling to something that
      // wasn't there yet, and the glow expired before it appeared: "I swear it just popped up out of
      // nowhere". Wait for the box instead, up to a couple of seconds, then scroll and glow.
      setTook(true);
      const started = Date.now();
      const land = () => {
        if (commitBoxRef.current) {
          commitBoxRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
          setTimeout(() => setTook(false), 1600);
          return;
        }
        if (Date.now() - started < 4000) return setTimeout(land, 80);
        setTook(false); // no box after four seconds: an old plugin with no gitState, not a slow one
      };
      setTimeout(land, 60);
    };
    window.addEventListener("sv:commitInNav", onTake);
    // THE MAILBOX (his catch): when the hand-off is what OPENED this surface, the event fired
    // before this listener existed — an empty room. A just-mounted git bar checks for a held
    // message; fresh and for this project means it was meant for us, so consume it exactly once.
    const held = typeof window !== "undefined" && window.__svCommitHandoff;
    if (held && held.projectCode === projectCode && Date.now() - (held.ts || 0) < 20000) {
      delete window.__svCommitHandoff;
      onTake({ detail: held });
    }
    return () => window.removeEventListener("sv:commitInNav", onTake);
  }, [projectCode]);

  // Which files have comments — derived from the file list the tree ALREADY has, because a comment
  // sidecar is itself a file in `.systemview/`. No new plugin method and no extra call; the FIRST
  // thread on a file creates that sidecar, so the list has to be re-walked when one is written —
  // the same tick a `sv:refresh` uses.
  useEffect(() => {
    const bump = () => setRefreshTick((n) => n + 1);
    window.addEventListener("sv:comments", bump);
    return () => window.removeEventListener("sv:comments", bump);
  }, []);
  const commented = useMemo(() => commentedPathSet(files), [files]);

  // RFC-071's "who is on what" pills USED TO LIVE IN THIS ROW and are gone — his call, said four
  // times and finally plainly: *"what is this horror's boson to list showing agents and shit? MD is
  // the only one that makes sense."* They filtered the file tree to the documents an AGENT is named
  // on, which is a question about documents wearing the clothes of a file filter, and they ate the
  // width the search box needed. The fetch that fed them went with them — it asked the Agent
  // service for every document in the project on every mount and refresh, and nothing else in this
  // panel ever read the answer.
  //
  // THE SAVED VALUE IS CLEARED RATHER THAN IGNORED. A window that had one of those pills ON has
  // `sv.cbNav.memberOnly.<pc>` on disk, and leaving it would keep filtering his tree with the only
  // control that could turn it off no longer on screen — the exact trap the comments beside the
  // other pills are about.
  useEffect(() => {
    try {
      localStorage.removeItem(`sv.cbNav.memberOnly.${projectCode}`);
    } catch {}
  }, [projectCode]);

  const tree = useMemo(() => (files ? buildTree(files, knownDirs) : null), [files, knownDirs]);
  // Rollup: how many changed files live under each directory prefix (for the collapsed-dir badges).
  const changedCounts = useMemo(() => {
    const counts = {};
    changed.forEach((_v, p) => {
      const parts = p.split("/");
      parts.pop();
      let key = "";
      parts.forEach((seg) => {
        key = key ? `${key}/${seg}` : seg;
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    return counts;
  }, [changed]);
  const toggleDir = (key) =>
    setOpenDirs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // The file row menu — the same one the services already had, now over the codebase. Deliberately
  // basic: open it, move it in or out of the index, take its path. Nothing here deletes.
  const fileMenu = (e, f) => {
    if (!openRowMenu) return;
    const g = changed.get(f.path);
    const gone = g && g.status === "deleted";
    const name = f.path.split("/").pop();
    // A DELETED file has nothing to open — offering it only produces an ENOENT pane.
    const items = gone
      ? []
      : [
          {
            label: "Open",
            action: () =>
              onOpenFile({
                projectCode,
                serviceId: fileHost.serviceId,
                path: f.path,
                language: f.language,
              }),
          },
        ];
    // Staged AND edited since gets BOTH verbs — that file has something on either side.
    if (g && (!g.staged || g.partial))
      items.push({ label: "Stage", action: () => stage([f.path], false) });
    if (g && g.staged)
      items.push({ label: "Unstage", action: () => stage([f.path], true) });
    // THROWING WORK AWAY — two-step, and the only destructive pair in this menu. Every discarded
    // file is snapshotted into the history ring first, so ⏱ can bring it back.
    // ONE VERB PER STATE, named for what it actually does to THIS file. "Discard changes" on a file
    // you deleted is backwards — the change being discarded is the deletion, so the honest word is
    // restore. Same call underneath; only the label and the question change.
    // YOU CANNOT DISCARD WHAT YOU HAVE STAGED — you unstage it first. So discard/restore only
    // appear when there is an UNSTAGED difference to throw away, and they only ever touch the
    // working tree. A fully-staged file offers Unstage and nothing else; that is the real order of
    // operations, and it's what stops one click from destroying staged work.
    const unstagedPart = !!g && (!g.staged || g.partial);
    // NOT an untracked branch here: "Delete file" below deletes ANY file and snapshots it first, so
    // git's throw-away-the-new-file verb was the same words twice in one menu.
    // ...and an UNTRACKED file has no "changes" to discard either — throwing it away IS deleting it,
    // which the Delete item below says in the right words.
    if (gone && unstagedPart)
      items.push({
        label: "Restore file",
        // Bringing a file BACK isn't destruction — it still confirms, but it isn't red.
        confirm: `Bring back ${name}?`,
        action: () => discard([f.path]),
      });
    else if (g && unstagedPart && g.status !== "untracked")
      items.push({
        label: "Discard changes",
        danger: true,
        confirm: `Throw away the unstaged changes to ${name}? (kept in history)`,
        action: () => discard([f.path]),
      });
    // what you can do TO the file, as opposed to what git can do with it.
    // Both of these name the file ON THE ROW — the menu closes and an input opens where the file
    // is, rather than a browser dialog over the top of it.
    items.push({
      label: "Rename…",
      action: () => setEditing({ kind: "rename", path: f.path, value: name }),
    });
    items.push({
      label: "Duplicate",
      action: () => {
        const dot = name.lastIndexOf(".");
        const suggested = dot > 0 ? `${name.slice(0, dot)}-copy${name.slice(dot)}` : `${name}-copy`;
        setEditing({ kind: "duplicate", path: f.path, dir: dirOf(f.path), value: suggested });
      },
    });
    // DELETE, for any file — not just an untracked one. `discardFiles` was git's verb for throwing
    // away a NEW file; this is the plain one, and the snapshot ring holds what it removed.
    if (!gone)
      items.push({
        label: "Delete file",
        danger: true,
        confirm: `Delete ${name}? (kept in history)`,
        action: () => fileOp("deleteFile", { path: f.path }, `deleting ${name}`),
      });
    items.push({
      label: "Copy path",
      action: () => navigator.clipboard && navigator.clipboard.writeText(f.path),
    });
    items.push({
      label: "Copy name",
      action: () =>
        navigator.clipboard &&
        navigator.clipboard.writeText(f.path.split("/").pop()),
    });
    // THE MENU SAYS WHAT STATE THE FILE IS IN. The row's letter is `M` for a staged file AND for a
    // staged one edited again since — same letter, different options — so "why does this M offer
    // discard?" was unanswerable from the screen. Now the menu's own header answers it.
    const state = !g
      ? ""
      : g.status === "untracked"
        ? " · untracked"
        : g.staged && g.partial
          ? " · staged, edited since"
          : g.staged
            ? " · staged"
            : " · not staged";
    openRowMenu(e, `${f.path}${state}`, items);
  };

  // Folders get their own menu — the same verbs read at folder scale. `git add <dir>` would work
  // directly, but the explicit path list is what keeps the ignore rules the tree already applies
  // (node_modules and friends) in force.
  const dirMenu = (e, key, changedInside) => {
    if (!openRowMenu) return;
    const inside = [...changed.keys()].filter((p) => p.startsWith(`${key}/`));
    const stagedInside = inside.filter((p) => changed.get(p).staged);
    const openInside = inside.filter((p) => !changed.get(p).staged || changed.get(p).partial);
    const items = [
      {
        label: openDirs.has(key) ? "Collapse" : "Expand",
        action: () => toggleDir(key),
      },
      // A NEW FILE lands here. writeFile creates any missing folder on the way, so a name with
      // slashes in it makes the folders too — which is also the only way to make an empty folder
      // worth having (git doesn't keep one).
      {
        label: "New file…",
        action: () => {
          // The folder has to be OPEN for you to type in it — the ghost row lives inside it.
          setOpenDirs((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
          setEditing({ kind: "new", dir: key, value: "" });
        },
      },
      {
        // EXPAND EVERYTHING CASCADES NOW, because "everything" is not all loaded yet. Opening the
        // folders we know about fetches them; the effect below notices the subfolders that arrive
        // and opens those in turn, until there is nothing new. Deliberately only for a folder you
        // explicitly asked to blow open — this is the one gesture that reads a whole subtree.
        label: "Expand everything inside",
        action: () => {
          setExpandAll((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
          setOpenDirs((prev) => {
            const next = new Set(prev);
            next.add(key);
            knownDirs.forEach((d) => {
              if (d.startsWith(`${key}/`)) next.add(d);
            });
            return next;
          });
        },
      },
      {
        label: "Collapse everything inside",
        action: () => {
          // Stop the cascade too, or the next folder to answer would re-open what you just shut.
          setExpandAll((prev) => {
            if (!prev.size) return prev;
            const next = new Set(prev);
            [...next].forEach((k) => {
              if (k === key || k.startsWith(`${key}/`)) next.delete(k);
            });
            return next;
          });
          setOpenDirs((prev) => {
            const next = new Set(prev);
            [...next].forEach((k) => {
              if (k === key || k.startsWith(`${key}/`)) next.delete(k);
            });
            return next;
          });
        },
      },
    ];
    if (openInside.length)
      items.push({
        label: `Stage ${openInside.length} inside`,
        action: () => stage(openInside, false, key),
      });
    if (stagedInside.length)
      items.push({
        label: `Unstage ${stagedInside.length} inside`,
        action: () => stage(stagedInside, true, key),
      });
    items.push({
      label: "Copy path",
      action: () => navigator.clipboard && navigator.clipboard.writeText(key),
    });
    openRowMenu(
      e,
      `${key}${changedInside ? ` · ${changedInside} changed` : ""}`,
      items,
    );
  };

  const renderFile = (f, depth) => {
    // Renaming: this row IS the input. Duplicating: the row stays and the copy's name is typed on a
    // ghost row right under it, where the copy will appear.
    const editingHere = editing && editing.path === f.path;
    if (editingHere && editing.kind === "rename") return rowEdit(depth, `${CLASSNAME}__row--file`);
    const selected =
      openFile && openFile.projectCode === projectCode && openFile.path === f.path;
    // Pointed at from a document: expanded to and highlighted, but NOT open in the
    // centre. SELECTED beats REVEALED — being open outranks being pointed at.
    const isRevealed = !selected && !!revealedPath && revealedPath === f.path;
    const row = (
      <button
        key={f.path}
        data-path={f.path}
        type="button"
        // Scroll the selected (or revealed) row into view ONCE per file — arriving lands right on
        // it, without re-scrolling on every unrelated render.
        ref={
          selected || isRevealed
            ? (el) => {
                if (el && scrolledTo.current !== f.path) {
                  scrolledTo.current = f.path;
                  el.scrollIntoView({ block: "center" });
                }
              }
            : undefined
        }
        className={`${CLASSNAME}__row ${CLASSNAME}__row--file ${selected ? `${CLASSNAME}__row--selected` : ""}${isRevealed ? ` ${CLASSNAME}__row--revealed` : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "copyMove";
          e.dataTransfer.setData(FILE_MIME, JSON.stringify({ path: f.path, project: projectCode }));
        }}
        title={f.path}
        onClick={() =>
          onOpenFile({
            projectCode,
            serviceId: fileHost.serviceId,
            path: f.path,
            language: f.language,
            // OPENED OUT OF A SEARCH, SO IT ARRIVES WITH THE SEARCH ON IT — the pane marks every
            // hit and its own next/prev walk them. Only when this row IS a text hit: opening a
            // file that merely matched by name should not mark it for a word it does not contain.
            ...(f.hit && textQuery ? { find: textQuery } : {}),
          })
        }
        onContextMenu={(e) => fileMenu(e, f)}
      >
        {(() => {
          const { glyph, kind } = iconFor(f.name || f.path);
          return (
            <span className={`${CLASSNAME}__file-icon ${CLASSNAME}__file-icon--${kind}`} aria-hidden="true">
              {kind === "img" ? <img src={glyph} alt="" /> : glyph}
            </span>
          );
        })()}
        <span className={`${CLASSNAME}__file-name`}>{f.name || f.path}</span>
        {/* HOW MUCH OF THE TERM IS IN THIS FILE — his ask: *"it would have something in the row or
            the file that shows the number of matches or something."* Only drawn for a row the TEXT
            search found; a row that matched on its name has no count to give and a 0 beside it
            would read as "searched, found none", which is the opposite of what happened. */}
        {f.hit && f.hit.matches ? (
          <span
            className={`${CLASSNAME}__hits`}
            title={f.hit.line ? `${f.hit.matches} match${f.hit.matches > 1 ? "es" : ""} — first at line ${f.hit.line}` : `${f.hit.matches} matches`}
          >
            {f.hit.matches}
          </span>
        ) : null}
        {/* RFC-034 — this file has comments on it. "They'd be a good thing to know where they are":
            without a mark, a thread only exists for whoever remembers writing it. Free to compute —
            the sidecars are files in this same tree. */}
        {commented.has(f.path) && (
          <span className={`${CLASSNAME}__comment-mark`} title="This file has comments">
            💬
          </span>
        )}
        {(() => {
          const g = changed.get(f.path);
          if (!g) return null;
          const { mark, title } = GIT_MARK[g.status] || GIT_MARK.modified;
          return (
            <span
              className={`${CLASSNAME}__git-mark ${CLASSNAME}__git-mark--${g.status}${
                g.staged ? ` ${CLASSNAME}__git-mark--staged` : ""
              }`}
              title={`${title}${g.staged ? " · staged" : ""}${
                g.partial ? " · with unstaged edits on top" : ""
              }`}
            >
              {mark}
              {g.partial && <i className={`${CLASSNAME}__git-partial`} />}
            </span>
          );
        })()}
      </button>
    );
    if (!(editingHere && editing.kind === "duplicate")) return row;
    return (
      <React.Fragment key={`${f.path}:dup`}>
        {row}
        {rowEdit(depth, `${CLASSNAME}__row--file`)}
      </React.Fragment>
    );
  };

  // A version-control group: git's own heading, the count, one bulk action, then the rows. Each row
  // opens the file like any other row; the +/− on the right is the only thing that touches git.
  const renderVcGroup = (key, label, rows) => {
    if (!rows.length) return null;
    const unstage = key === "staged";
    const paths = rows.map((r) => r.path);
    // ONE STAGE-ALL FOR BOTH UNSTAGED GROUPS. Changed and untracked are worth SEEING apart — that's
    // the whole point of the split — but nobody stages one and not the other, and two buttons that
    // each say "stage all" while staging half is a lie about what they do (his call). The staged
    // group keeps its own unstage-all: that one really is about only those rows.
    const bothUnstaged = [...vcGroups.unstaged, ...vcGroups.untracked].map((r) => r.path);
    // It rides the FIRST unstaged group on screen, so it is there whether or not either half is empty.
    const showsAll = unstage || (key === "unstaged" ? true : !vcGroups.unstaged.length);
    const allPaths = unstage ? paths : bothUnstaged;
    return (
      <div className={`${CLASSNAME}__vc-group`} key={key}>
        <div className={`${CLASSNAME}__vc-head`}>
          <span className={`${CLASSNAME}__vc-head-label`}>{label}</span>
          <span className={`${CLASSNAME}__vc-head-n`}>{rows.length}</span>
          {showsAll && (
            <button
              type="button"
              className={`${CLASSNAME}__vc-all`}
              title={
                unstage
                  ? `Unstage all ${rows.length}`
                  : `Stage everything not staged — ${allPaths.length} file${allPaths.length === 1 ? "" : "s"}, changed and untracked`
              }
              disabled={vcBusy === key}
              onClick={() => stage(allPaths, unstage, key)}
            >
              {unstage ? "unstage all" : "stage all"}
            </button>
          )}
        </div>
        {rows.map((r) => {
          // Rename works from HERE too — the version-control lens is where he spends the time, and
          // a menu item that only worked in the tree would be a menu item that sometimes did nothing.
          if (editing && editing.kind === "rename" && editing.path === r.path)
            return <div key={`${key}:${r.path}`}>{rowEdit(0, `${CLASSNAME}__row--vc`)}</div>;
          const { glyph, kind } = iconFor(r.name);
          const { mark, title } = GIT_MARK[r.status] || GIT_MARK.modified;
          // A file that is staged AND edited since is legitimately in TWO groups, so the selection
          // has to know WHICH row you clicked — keyed on the path alone, both lit up at once.
          const side = key === "staged" ? "staged" : "unstaged";
          const selected =
            openFile &&
            openFile.projectCode === projectCode &&
            openFile.path === r.path &&
            (openFile.side || "unstaged") === side;
          const dir = r.path.includes("/") ? r.path.slice(0, r.path.lastIndexOf("/")) : "";
          return (
            <div
              key={`${key}:${r.path}`}
              className={`${CLASSNAME}__vc-row ${selected ? `${CLASSNAME}__row--selected` : ""}`}
              onContextMenu={(e) => fileMenu(e, r)}
            >
              <button
                type="button"
                // A deleted file has nothing to open — clicking it would only ever produce an
                // ENOENT pane. It still stages and unstages like anything else.
                className={`${CLASSNAME}__vc-open${r.status === "deleted" ? ` ${CLASSNAME}__vc-open--gone` : ""}`}
                disabled={r.status === "deleted"}
                title={r.status === "deleted" ? `${r.path} — deleted from disk` : r.path}
                onClick={() =>
                  onOpenFile({
                    projectCode,
                    serviceId: fileHost.serviceId,
                    path: r.path,
                    language: r.language,
                    // WHICH SIDE you asked for: from `staged` you want HEAD→index (what you would
                    // be committing), from `changes` you want index→working (what you haven't
                    // staged). Opening the same file from either row used to give the same view.
                    side,
                  })
                }
              >
                <span
                  className={`${CLASSNAME}__file-icon ${CLASSNAME}__file-icon--${kind}`}
                  aria-hidden="true"
                >
                  {kind === "img" ? <img src={glyph} alt="" /> : glyph}
                </span>
                <span className={`${CLASSNAME}__file-name`}>{r.name}</span>
                {/* THE 💬 SURVIVES THE LENS. It marks a commented file in the tree and vanished the
                    moment version control was on — the same file, the same fact, one of the two
                    views silently dropping it. Said twice before I heard it. */}
                {commented.has(r.path) && (
                  <span className={`${CLASSNAME}__comment-mark`} title="This file has comments">
                    💬
                  </span>
                )}
                {dir && <span className={`${CLASSNAME}__vc-dir`}>{dir}</span>}
                <span
                  className={`${CLASSNAME}__git-mark ${CLASSNAME}__git-mark--${r.status}${
                    unstage ? ` ${CLASSNAME}__git-mark--staged` : ""
                  }`}
                  title={title}
                >
                  {mark}
                </span>
              </button>
              <button
                type="button"
                className={`${CLASSNAME}__vc-act`}
                title={unstage ? `Unstage ${r.name}` : `Stage ${r.name}`}
                disabled={vcBusy === r.path}
                onClick={() => stage([r.path], unstage)}
              >
                {unstage ? "−" : "+"}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  // Filtering flips the tree into a flat result list — faster to scan than expanding branches.
  // The text query and the toggles COMPOSE (each narrows the same list). A `*.ext` query matches
  // by extension instead of substring.
  const query = filter.trim().toLowerCase();
  const matchText = (p) =>
    !query ||
    (query.startsWith("*.")
      ? p.toLowerCase().endsWith(query.slice(1))
      : p.toLowerCase().includes(query));
  const filterActive = !!query || docsOnly || commentsOnly;

  // A SEARCH OVER A PARTIAL TREE HAS TO GO TO DISK. Filtering the flat list was honest while that
  // list was the whole repo; now it holds only what has been opened, so the same code would answer
  // "no match" for a file that is sitting right there — the quietest possible lie, and the exact
  // shape of the bug this change exists to kill. So a query (or the `.md` pill, which is the query
  // `*.md`) is asked of the hub, which walks the folder itself.
  //
  // COMMENTS ARE THE EXCEPTION and do not need disk: the sidecars are loaded whole at mount, so that
  // set is already complete and filtering it locally is the true answer.
  const [diskHits, setDiskHits] = useState(null);
  const [diskTruncated, setDiskTruncated] = useState(false);
  const [diskState, setDiskState] = useState("idle"); // idle | loading | done | error
  const diskQuery = commentsOnly ? "" : query || (docsOnly ? "*.md" : "");
  useEffect(() => {
    if (!fileHost || !diskQuery) {
      setDiskHits(null);
      setDiskTruncated(false);
      setDiskState("idle");
      return;
    }
    let live = true;
    setDiskState("loading");
    // Typing is not a search per keystroke — the walk is real work on a big repo.
    const t = setTimeout(async () => {
      try {
        const api = hostFiles(projectCode, fileHost && fileHost.root);
        if (!api.searchNames) throw new Error("no name search");
        const res = await api.searchNames({ query: diskQuery, max: 500 });
        if (!live) return;
        setDiskHits(res.results || []);
        setDiskTruncated(!!res.truncated);
        setDiskState("done");
      } catch {
        if (live) setDiskState("error");
      }
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diskQuery, fileHost && fileHost.root, refreshTick]);

  // ─── SEARCHING THE TEXT, NOT THE NAMES ───────────────────────────────────────────────────────
  //
  // His ask, and the sentence that replaced the old box: *"I don't really need a file filter. I
  // need to be able to search text in the files and then have it filtered to the files that have
  // the text… it would have something in the row that shows the number of matches."*
  //
  // IT COMPOSES WITH THE NAME SEARCH RATHER THAN REPLACING IT. Typing `lazyTree` should find the
  // file called that AND the files that mention it, because at the moment of typing you do not yet
  // know which of the two you wanted — making it a mode would mean choosing before you know.
  //
  // NOT RUN FOR AN EXTENSION QUERY (`*.md`, and the `.md` pill is that query) — those are a shape
  // of NAME and grepping for the literal text "*.md" answers a question nobody asked. One character
  // is not a search either; it is a keystroke on the way to one.
  const textQuery = !commentsOnly && query.length >= 2 && !query.startsWith("*.") ? filter.trim() : "";
  const [textHits, setTextHits] = useState(null);
  const [textTruncated, setTextTruncated] = useState(false);
  const [textState, setTextState] = useState("idle"); // idle | loading | done | error
  useEffect(() => {
    if (!fileHost || !textQuery) {
      setTextHits(null);
      setTextTruncated(false);
      setTextState("idle");
      return;
    }
    let live = true;
    setTextState("loading");
    const t = setTimeout(async () => {
      try {
        const api = hostFiles(projectCode, fileHost && fileHost.root);
        if (!api.searchText) throw new Error("no text search");
        const res = await api.searchText({ query: textQuery, max: 300, matchCase, regex: rxMode, wholeWord });
        if (!live) return;
        const m = new Map();
        for (const h of res.results || []) m.set(h.path, h);
        setTextHits(m);
        setTextTruncated(!!res.truncated);
        setTextState("done");
      } catch {
        if (live) setTextState("error");
      }
    }, 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textQuery, fileHost && fileHost.root, refreshTick, matchCase, rxMode, wholeWord]);

  const langOf = (p) => {
    const e = entries && entries.get(p);
    return (e && e.language) || undefined;
  };
  const preTypeFiltered = useMemo(() => {
    if (!files || !filterActive) return null;
    // Where the candidate paths come from: the complete comment set, the disk answer, or — while
    // the disk is still walking, or if it could not — what is loaded, which the note below says.
    const paths = commentsOnly
      ? [...commented]
      : diskHits
        ? diskHits.map((h) => h.path)
        : files.map((f) => f.path);
    // A FILE WHOSE TEXT MATCHES IS A CANDIDATE EVEN THOUGH ITS NAME DOES NOT — which is the whole
    // point, and it is also why these paths skip `matchText` below: that test asks about the name
    // and would throw away every row the text search just found.
    const byText = textHits ? [...textHits.keys()] : [];
    return [...new Set([...paths, ...byText])]
      .filter(
        (p) =>
          (matchText(p) || (textHits ? textHits.has(p) : false)) &&
          (!docsOnly || /\.mdx?$/i.test(p)) &&
          (!commentsOnly || commented.has(p)),
      )
      // MOST MATCHES FIRST WHEN THE SEARCH WAS ABOUT TEXT, alphabetical when it was about names.
      // Sorting a text search alphabetically buries the file the term actually lives in under the
      // first file that merely mentions it once.
      .sort((a, b) => {
        const ha = textHits && textHits.get(a);
        const hb = textHits && textHits.get(b);
        if (ha && hb && ha.matches !== hb.matches) return hb.matches - ha.matches;
        if (!!ha !== !!hb) return ha ? -1 : 1;
        return a.localeCompare(b);
      })
      .slice(0, 300)
      .map((p) => ({ path: p, language: langOf(p), hit: (textHits && textHits.get(p)) || null }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, entries, filterActive, commentsOnly, docsOnly, query, commented, diskHits, textHits]);

  // THE CHIPS ARE COUNTED BEFORE THE TYPE FILTER IS APPLIED, which is the whole reason this list
  // is split in two. Counting the filtered list instead would delete every chip but the one he
  // just pressed — the same trap the version-control pill carries a comment about: a control that
  // is on must stay on screen, and so must the ones he could switch to.
  // A PICK DIES WITH THE SEARCH THAT EARNED IT. Holding `.scss` and then typing a term that
  // matches no stylesheet would otherwise answer "nothing found" about a search that found plenty
  // — a filter he cannot see doing it, because its chip is gone with the results that drew it.
  useEffect(() => {
    setTypePicks([]);
    setDirPicks([]);
  }, [query, commentsOnly]);

  // OPEN, THE CAP RISES — it does not come off. 40 was my first guess and LOOKING AT IT settled
  // it: searching `filter` drew 24 folder chips, eight rows deep, and pushed the query modes off
  // the bottom of the panel. His "maybe to an extent" is a real bound and 10 is where the tail
  // stops being worth a row — below that the chips are counts of 1 and 2.
  // BOTH AXES ARE COUNTED OFF THE SAME PRE-FILTER LIST, so neither one deletes the other's chips.
  // Across the two it is AND (a `.js` in `api/`), within one it is OR — the same shape the
  // dashboard filters landed on, and the only shape that does not make a chip mean two things.
  const typeRow = useMemo(
    () => typeTally((preTypeFiltered || []).map((f) => f.path), advanced ? 10 : 6),
    [preTypeFiltered, advanced],
  );
  const dirRow = useMemo(
    () => folderTally((preTypeFiltered || []).map((f) => f.path), advanced ? 10 : 5),
    [preTypeFiltered, advanced],
  );
  // THE PREVIEW AND THE WRITE ARE ONE CALL with one flag between them, so what the button counts
  // is what the write will do. `apply` is never defaulted on this side — the hub's default is
  // false and re-stating it here is how the two drift and one of them starts writing.
  const runReplace = React.useCallback(
    async (apply) => {
      const paths = (filteredRef.current || []).map((f) => f.path);
      if (!textQuery || !paths.length) return;
      setReplaceBusy(apply ? "writing" : "counting");
      setReplaceSaid("");
      try {
        const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
        const res = await svc.Plugin.replaceText({
          paths,
          query: textQuery,
          replacement: replaceWith,
          apply,
          matchCase,
          regex: rxMode,
          wholeWord,
        });
        if (apply) {
          setReplacePlan(null);
          const wrote = res.files.filter((f) => f.written).length;
          const failed = res.files.filter((f) => f.error);
          setReplaceSaid(
            `${res.total} replaced in ${wrote} file${wrote === 1 ? "" : "s"}` +
              (failed.length ? ` — ${failed.length} could not be written` : ""),
          );
        } else {
          setReplacePlan(res);
        }
      } catch (e) {
        setReplacePlan(null);
        setReplaceSaid(String((e && e.message) || e));
      } finally {
        setReplaceBusy("");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textQuery, replaceWith, matchCase, rxMode, wholeWord, projectCode, fileHost],
  );

  // WHAT EACH SCOPE WOULD LEAVE, counted on the list BEFORE the scopes are applied — the same
  // before/after split the type chips needed. Counting the filtered list would make every pill read
  // as the number it already produced, and the ones he could switch to read zero.
  const scopeShown = useMemo(() => {
    const rows = preTypeFiltered || [];
    const ctx = {
      changed,
      changedSize: changed.size,
      anyTest: rows.some((f) => isTest(f.path)),
      anyGenerated: rows.some((f) => isGenerated(f.path)),
      searching: !!textQuery,
    };
    return SCOPES.filter((sc) => sc.when(ctx)).map((sc) => ({
      ...sc,
      n: rows.filter((f) => sc.test(f, ctx)).length,
    }));
  }, [preTypeFiltered, changed, textQuery]);

  const filteredRef = React.useRef([]);
  const filtered = useMemo(
    () =>
      preTypeFiltered
        ? preTypeFiltered.filter(
            (f) =>
              keepsType(f.path, typePicks) &&
              keepsFolder(f.path, dirPicks) &&
              keepsScopes(f, scopePicks, { changed }),
          )
        : null,
    [preTypeFiltered, typePicks, dirPicks, scopePicks, changed],
  );
  filteredRef.current = filtered;

  // The three groups git itself uses. A file that is staged AND edited again since appears in
  // BOTH — that is the honest picture, and it's the state worth seeing twice.
  //
  // THE OTHER FILTERS NARROW THESE TOO. The lens is a VIEW, not a mode that swallows everything
  // else: picking `.md` or comments or typing in the box while version control is on used to do
  // nothing at all, so the two halves of the row looked like they belonged to different panels.
  const vcGroups = useMemo(() => {
    // A FILE WHOSE TEXT MATCHES IS A MATCH HERE TOO — the same clause the main list has used for a
    // while, two hundred lines above. Without it the lens tested the NAME only, so with a content
    // search running this pane printed "29 changed files — none match the filter" directly under
    // its own note saying 8 of them contain the text. Two sentences in one panel disagreeing about
    // one search, and the pane was the one that was wrong.
    const keep = (path) =>
      (matchText(path) || (textHits ? textHits.has(path) : false)) &&
      (!docsOnly || /\.mdx?$/i.test(path)) &&
      (!commentsOnly || commented.has(path));
    const staged = [];
    const unstaged = [];
    const untracked = [];
    changed.forEach((g, p) => {
      if (!keep(p)) return;
      const row = { ...g, path: p, name: p.split("/").pop() };
      if (g.status === "untracked") untracked.push(row);
      else {
        if (g.staged) staged.push(row);
        if (!g.staged || g.partial) unstaged.push(row);
      }
    });
    const byName = (a, b) => a.path.localeCompare(b.path);
    return {
      staged: staged.sort(byName),
      unstaged: unstaged.sort(byName),
      untracked: untracked.sort(byName),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changed, query, docsOnly, commentsOnly, commented, textHits]);

  // is this project's agent docked in here right now?
  // NOT INSIDE THE AGENT'S OWN PANEL. A docked agent renders itself through a portal into the slot
  // this card puts up — which is right in the side nav and circular in the hovering codebase panel,
  // because that panel is drawn BY the agent. The agent then portals itself into a slot inside its
  // own body, and the rest of the card below it never survives the move. That is why exactly two
  // projects were missing the branch, staged, logs and commit bar in hover: the two with a live
  // docked agent. Not a per-project bug — a per-AGENT one, which is why it followed us around.
  const dockedFlag = useNavDock(projectCode);
  const agentDocked = allowDock && dockedFlag;

  return (
    <div
      ref={cardRef}
      className={`${CLASSNAME}__codebase ${isCurrent ? `${CLASSNAME}__codebase--current` : ""}${reorder && reorder.dragging === projectCode ? ` ${CLASSNAME}__codebase--dragging` : ""}${reorder && reorder.over === projectCode ? ` ${CLASSNAME}__codebase--dropover` : ""}`}
      // DRAG A CARD TO REORDER — the same order the dock keeps. A drop on another card takes its
      // place; the dock's spots follow in the same instant (they read the same list).
      onDragOver={reorder ? (e) => { if (reorder.dragging) { e.preventDefault(); reorder.onOver(); } } : undefined}
      onDrop={reorder ? (e) => { if (reorder.dragging) { e.preventDefault(); reorder.onDrop(); } } : undefined}
    >
      {/* The header NAVIGATES — project-level docs/tests — it does not toggle (RFC-026: the card
          is the project's whole nav and stays open; the `code` fold below owns collapsing). */}
      {/* PINNED (tabs view): the same head, portaled above the column's scroller so it holds still
          while the card scrolls under it. `pinEl` is the target; without one it renders here. */}
      {(() => {
      const cbHead = (
      <button
        type="button"
        className={`${CLASSNAME}__cb-head`}
        draggable={!!reorder}
        onDragStart={reorder ? (e) => { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", projectCode); } catch {} reorder.onStart(); } : undefined}
        onDragEnd={reorder ? reorder.onEnd : undefined}
        title={`Open ${projectCode} — project documentation and tests — drag to reorder — right-click for options`}
        onClick={() => {
          onNavigate();
          history.push(withTab(`/specs/${projectCode}`));
        }}
        onContextMenu={(e) => {
          if (!openRowMenu || !onDeleteProject) return;
          // Whole-project removal — every connection goes; a HOSTED member is unhosted too, but
          // its committed folder stays (the user's data; init re-registers it).
          const hostedFolders = [...services, ...dynamicServices]
            .filter((s) => s.hosted)
            .map((s) => s.hosted);
          // A FOLDER IS FORGOTTEN, A PROJECT IS DISCONNECTED. Two different acts behind one label
          // was why removing a folder appeared to do nothing at all: `deleteProject` deregisters
          // SystemLynx connections, and a folder has none.
          openRowMenu(e, projectCode, [
            hostBacked
              ? {
                  label: "Forget this folder",
                  danger: true,
                  confirm: `Forget ${projectCode}? Nothing on disk is touched.`,
                  action: () => onDeleteProject(projectCode, true),
                }
              : {
                  label: "Remove project",
                  danger: true,
                  confirm: hostedFolders.length
                    ? `Remove ${projectCode}? ${[...new Set(hostedFolders)].join(", ")}/ stays`
                    : `Remove ${projectCode} and all its connections?`,
                  action: () => onDeleteProject(projectCode),
                },
          ]);
        }}
      >
        {/* HOW THIS PROJECT GOT HERE, on its face. He cannot tell by looking whether a project came
            in the new way (a folder the browser holds) or the old one (a SystemLynx connection) —
            *"there's no way for me to look and tell that you actually transferred things over."*
            One word settles it, and it is the word that decides everything else about the project:
            what removes it, whether it has services, where its files come from. */}
        {/* IT IS A CODEBASE EITHER WAY. Labelling the host-backed ones "folder" was me naming a
            project after the mechanism that registered it — his objection, and he is right: *"why
            would I bring a thing in here and call it folder?"* A project is a codebase; whether
            SystemLynx services happen to be running in it is a separate fact, and the services
            section already tells that story by being there or not. */}
        <span className={`${CLASSNAME}__cb-badge`}>codebase</span>
        {/* THE NAME IS THE FIELD. Not a menu item, not a form above the list — his correction,
            after I tried both: *"just bring the fucking project in and have the fucking name edited
            in place."* It reads as the title until you edit it, which is the point: a project code
            is the identity every other surface uses (the chat, `systemview test <project>`, `--as`,
            report filenames), so it should be changed where you read it. Double-click to edit.
            Enter or blur commits; Escape puts it back. */}
        {editingName ? (
          <input
            ref={nameInputRef}
            className={`${CLASSNAME}__cb-name ${CLASSNAME}__cb-name--editing`}
            value={nameDraft}
            spellCheck={false}
            onChange={(e) => setNameDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") cancelName();
            }}
            onBlur={commitName}
          />
        ) : (
          <span
            className={`${CLASSNAME}__cb-name${canRenameHostProject() && onRenameProject ? ` ${CLASSNAME}__cb-name--renamable` : ""}`}
            title={canRenameHostProject() && onRenameProject ? "Double-click to rename" : undefined}
            onDoubleClick={(e) => {
              if (!onRenameProject || !canRenameHostProject()) return;
              e.stopPropagation();
              onStartRename(projectCode);
            }}
          >
            {projectCode}
          </span>
        )}
        {/* VISIBLE, because hidden was the bug. Removing lived behind a right-click, so two folders
            added just to test adding folders could not be taken back out — *"I can't remove the
            projects that I put in just to test."* A thing you can add with one visible button has to
            be removable with one. Only on folders: a SystemLynx project keeps the menu, because
            disconnecting a live project is not a one-click act. */}
        {hostBacked && onDeleteProject && (
          <button
            type="button"
            className={`${CLASSNAME}__cb-forget`}
            title={`Forget ${projectCode} — nothing on disk is touched`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDeleteProject(projectCode, true);
            }}
          >
            ✕
          </button>
        )}
        {/* Project doc = `<projectCode>.md` at the repo root — only knowable once the file list is
            loaded, so the indicator renders only then. */}
        {files && (
          <span className={`${CLASSNAME}__dyn-icons`}>
            <DocIcon isSaved={files.some((f) => f.path === `${projectCode}.md`)} />
          </span>
        )}
        {/* THE COUNT IS WHAT IS LOADED, and says so — it used to be the whole repo because the whole
            repo was walked. A number that silently changed meaning would be read as a number that
            silently changed. */}
        {files && (
          <span
            className={`${CLASSNAME}__cb-count`}
            title={`${files.length} file${files.length === 1 ? "" : "s"} loaded so far — folders read themselves when you open them`}
          >
            {files.length}
            {files.length ? "+" : ""}
          </span>
        )}
        <span
          className={`${CLASSNAME}__cb-fold`}
          role="button"
          title={
            bulk && bulk.mode === "collapse"
              ? "Expand the services"
              : "Collapse everything in this project"
          }
          onClick={foldAll}
        >
          {bulk && bulk.mode === "collapse" ? "▸" : "▾"}
        </span>
      </button>
      );
      return pinEl ? createPortal(cbHead, pinEl) : cbHead;
      })()}
      <div
        className={`${CLASSNAME}__cb-body`}
        style={treeMax ? { "--sv-tree-max": `${treeMax}px` } : undefined}
      >
          {/* RFC-038 — WHERE A DOCKED AGENT LIVES. An empty slot, first thing in the card: the bot
              portals itself in here and this side knows nothing about what lands. First rather than
              last on purpose — under an expanded file tree it would be buried. */}
          {agentDocked && (
            <SectionPane pc={projectCode} name="agent" mode="height" className="cbnav-pane--agent">
              <div className={`${CLASSNAME}__agent`} id={slotId(projectCode)} />
            </SectionPane>
          )}
          {/* THE FIRST PROMPT, WHERE IT BELONGS. His catch on my earlier answer: *"where is the
              first prompt to you as a new user — do you have to try to open the chat to see the
              prompt? Think about where the first prompt is supposed to really be."* A codebase with
              no conversation says so HERE, on the codebase, and the button is the way in. Once one
              is attached this row is gone: it is a door, not a status. */}
          {/* A PROJECT WITH NO FOLDER SHOWS ONE PROMPT, AND IT IS THIS ONE. Not `code`, not
              `terminal`, not the agent door — his correction, and the reasoning is his too: *"the
              agent needs to be attached to the current directory… it's supposed to say choose a
              folder, not show code and show terminal. Just like how the agent one doesn't show the
              agent, it should show that prompt instead."* Every one of those slots depends on a
              directory, so offering them before there is one is offering doors that open onto
              nothing. One question at a time, in the order the answers are needed. */}
          {noFolder ? (
            onAttachFolder && canPickThenName() ? (
              <button
                type="button"
                className={`${CLASSNAME}__noagent`}
                title="Point this project at a folder on disk"
                onClick={(e) => {
                  e.stopPropagation();
                  onAttachFolder(projectCode);
                }}
              >
                no folder yet — <span className={`${CLASSNAME}__noagent-do`}>choose a folder</span>
              </button>
            ) : (
              <div className={`${CLASSNAME}__empty`}>no folder attached yet</div>
            )
          ) : (
            <AgentRow projectCode={projectCode} />
          )}
          {/* ALL of the project's services — real ones first, then project-defined
              (RFC-021 synthesized namespaces). Expandable IN PLACE: service → modules → methods;
              clicking a method points the page (and the scratchpad) at that namespace. */}
          {/* HIDDEN ENTIRELY when a folder has none — his answer to the question, in his words. A
              folder brought in the new way carries a stand-in entry so files and git have something
              to hang off; it is not a service and must not be drawn as one. The plugin adds real
              services on top, and the section appears when there are some. */}
          {realServices.length > 0 && (
          <SectionPane pc={projectCode} name="services" open={servicesOpen} className="cbnav-pane--services">
          <div className={`${CLASSNAME}__services${servicesOpen ? "" : ` ${CLASSNAME}__services--closed`}`}>
            {/* LOGS AND STATS RIDE ON THE SERVICES ROW ITSELF (his layout call). Both are
                SystemLynx's — what the services did, and how much — so they sit on the line with
                their subject rather than floating at the top of the window away from it. They are
                OPENERS, not folds: there is nothing to list here, only a place to go. Siblings of
                the fold button rather than inside it, because a button inside a button is not a
                thing. */}
            <div className={`${CLASSNAME}__services-row`}>
              <button
                type="button"
                className={`${CLASSNAME}__code-fold`}
                title={servicesOpen ? "Collapse the services" : "Expand the services"}
                onClick={flipServices}
              >
                <Chevron open={servicesOpen} />
                <span className={`${CLASSNAME}__code-fold-label`}>services</span>
                <span className={`${CLASSNAME}__lynx-tag`}>SystemLynx</span>
              </button>
              <span className={`${CLASSNAME}__section-openers`}>
                <button
                  type="button"
                  className={`${CLASSNAME}__section-opener`}
                  title={`Open ${projectCode}'s logs in a center tab`}
                  onClick={() => {
                    const q = new URLSearchParams(window.location.search);
                    ["file", "fproj", "fsvc", "flang", "flines", "fside", "help", "rdoc"].forEach((k) => q.delete(k));
                    q.set("tab", "logs");
                    history.push({ pathname: `/specs/${projectCode}`, search: q.toString() });
                  }}
                >
                  logs
                </button>
                <button
                  type="button"
                  className={`${CLASSNAME}__section-opener`}
                  title={`Open ${projectCode}'s call statistics in a center tab`}
                  onClick={() => {
                    const q = new URLSearchParams(window.location.search);
                    ["file", "fproj", "fsvc", "flang", "flines", "fside", "help", "rdoc"].forEach((k) => q.delete(k));
                    q.set("tab", "stats");
                    history.push({ pathname: `/specs/${projectCode}`, search: q.toString() });
                  }}
                >
                  stats
                </button>
              </span>
            </div>
            {!servicesOpen ? null : realServices.length ? (
              realServices.map((s) => (
                <ServiceNode
                  key={s.serviceId}
                  service={s}
                  projectCode={projectCode}
                  history={history}
                  selection={selection}
                  onNavigate={onNavigate}
                  revealNs={myRevealNs}
                  serviceStatus={serviceStatus}
                  bulk={bulk}
                  onOpenFile={onOpenFile}
                  onHostedOp={onHostedOp}
                  onDeleteService={onDeleteService}
                  openRowMenu={openRowMenu}
                />
              ))
            ) : (
              <div className={`${CLASSNAME}__empty`}>
                none yet — an agent can define them (agents/namespaces.md)
              </div>
            )}
          </div>
          </SectionPane>
          )}

          {/* The reports fold LEFT this panel (his call, 2026-10-16: "get rid of the other reports
              section — never needed to keep it there"): reports live in the chat band's mailbox
              now — counts on its header, approval flags up. RFC-054's fold served until then. */}
          {/* RFC-026 — the whole file region sits behind one `code` fold: root indentation, quiet,
              same section-label voice as `project services` above it. Hidden entirely when there is
              no folder: a fold over nothing is furniture. */}
          {!noFolder && (<>
          <button
            type="button"
            className={`${CLASSNAME}__code-fold`}
            title={codeOpen ? "Collapse the file tree" : "Expand the file tree"}
            onClick={flipCode}
          >
            <Chevron open={codeOpen} />
            <span className={`${CLASSNAME}__code-fold-label`}>code</span>
            {/* WHERE THIS PROJECT POINTS, on the row that IS the folder. His question — *"if I'm
                dealing with multiple folders in one window, how the fuck do I know that? … without
                ruining the aesthetics"* — answered in the one place it costs nothing: `code` is the
                directory, so the directory is written on `code`. Tail only, full path on hover; the
                card header stays clean. */}
            {root && (
              <span className={`${CLASSNAME}__code-dir`} title={root}>
                {String(root).split("/").filter(Boolean).slice(-2).join("/")}
              </span>
            )}
            {/* GIT SURVIVES THE FOLD. Everything about committing — the lens, the groups, the box —
                lives inside this fold, so with it closed the panel said nothing at all: no changes,
                no branch, no hint that a commit happens here ("why wouldn't it show something
                indicating, rather than you don't even know the feature is existing"). The same
                badge a collapsed FOLDER already wears, doing the same job one level up: press it
                and the fold opens straight into version control. */}
            {/* A CLEAN REPO STILL SAYS WHICH BRANCH. It used to appear only once something had
                changed, so the one moment you most want to be sure — nothing outstanding, am I even
                on the right branch? — was the moment the panel went silent. Branch and a 0 now, the
                count just reads quiet when there's nothing in it. */}
            {!codeOpen && gitProbe === "ok" && gitState && gitState.branch && (
              <span
                className={`${CLASSNAME}__code-git${changed.size ? "" : ` ${CLASSNAME}__code-git--clean`}`}
                role="button"
                tabIndex={0}
                title={`${changed.size || "no"} changed file${changed.size === 1 ? "" : "s"} on ${
                  gitState.branch
                } — open version control`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCodeOpen(true);
                  setVcLens(true);
                  localStorage.setItem(vcLensKey, "true");
                }}
              >
                <BranchIcon />
                <span className={`${CLASSNAME}__code-git-branch`}>{gitState.branch}</span>
                {changed.size}
              </span>
            )}
          </button>
          {/* AN EMPTY CODE SLOT IS AN OFFER, NOT AN ERROR. "no live service with file access" told
              him what SystemView lacked; it never told him what to do, and it named a mechanism
              (a service) for something that is a folder. His model: the project exists, code is one
              of its slots, and an empty slot carries the button that fills it. */}
          {codeOpen && error && <div className={`${CLASSNAME}__empty`}>{error}</div>}
          {codeOpen && fileHost && !files && !error && (
            <div className={`${CLASSNAME}__empty`}>loading files…</div>
          )}

          {/* BACK INSIDE THE FOLD, WHERE HE PUT IT. I lifted the git bar out so that collapsing the
              tree would not hide it — reasonable-sounding, and wrong: the section's fold is supposed
              to fold the SECTION. Minimised, a code section shows its one row and nothing else, and
              that is the behaviour he has had all along. What I shipped left the filter box and the
              staged/log/commit bar floating outside a collapsed section, which is not a smaller
              version of the thing, it is a different thing. His words: *"why aren't they disappearing
              with the section being minimised?"* They are again. */}
          {codeOpen && files && (
            <>
              {/* Filter row: text query (substring, or `*.ext`) + composing toggles. The clear ×
                  rides INSIDE the input's right end — one click exits the filter. */}
              <div className={`${CLASSNAME}__filter-row${advanced ? ` ${CLASSNAME}__filter-row--open` : ""}`}>
                <button
                  type="button"
                  className={`${CLASSNAME}__filter-caret${advanced ? " is-open" : ""}`}
                  title={advanced ? "Back to one line" : "More room — let the filters wrap"}
                  aria-expanded={advanced}
                  aria-label={advanced ? "Collapse the filters" : "Expand the filters"}
                  onClick={() => {
                    const next = !advanced;
                    setAdvanced(next);
                    try {
                      localStorage.setItem(advancedKey, String(next));
                    } catch {
                      /* storage off — the row still opens for this page life */
                    }
                  }}
                >
                  ›
                </button>
                <span className={`${CLASSNAME}__filter-wrap`}>
                  <input
                    type="text"
                    className={`${CLASSNAME}__filter`}
                    placeholder="filter files…"
                    title={'Substring match, or "*.js" for an extension'}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                  {filter && (
                    <span
                      className={`${CLASSNAME}__filter-clear`}
                      title="Clear the filter"
                      onClick={() => setFilter("")}
                    >
                      ×
                    </span>
                  )}
                </span>
                {/* THE QUERY MODES — behind the caret, because they change what the WORDS mean
                    rather than which files survive, and because two of them exist to undo a
                    default that was silently wrong. They are only drawn while a content search is
                    running: a control that cannot affect anything is a control that lies about
                    what it does. */}
                {advanced && textQuery
                  ? [
                      ["Aa", matchCase, setMatchCase, "Match case — off, 'usestate' finds the 131 files that say useState"],
                      [".*", rxMode, setRxMode, "Regular expression — off, every character is literal, so a typed [ is just a ["],
                      ["word", wholeWord, setWholeWord, "Whole word only — 'set' stops matching setFilter and setAdvanced"],
                    ].map(([label, on, set, why]) => (
                      <button
                        key={label}
                        type="button"
                        className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--mode ${
                          on ? `${CLASSNAME}__filter-pill--on` : ""
                        }`}
                        title={why}
                        aria-pressed={on}
                        onClick={() => set((v) => !v)}
                      >
                        {label}
                      </button>
                    ))
                  : null}
                {/* THE SCOPES — what STATE a file is in, where the chips above say where it is and
                    what it is. Each is drawn only when it could change the list and carries what it
                    would leave, so the cost of pressing it is visible before it is pressed. A pill
                    that would leave nothing is still drawn while it is ON, because a control that is
                    on must stay on screen — the rule the version-control pill below was taught. */}
                {advanced
                  ? scopeShown.map((sc) => {
                      const on = scopePicks.has(sc.key);
                      return (
                        <button
                          key={sc.key}
                          type="button"
                          className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--scope ${
                            on ? `${CLASSNAME}__filter-pill--on` : ""
                          }`}
                          title={`${sc.title} — ${sc.n} of ${(preTypeFiltered || []).length}`}
                          aria-pressed={on}
                          onClick={() => toggleScope(sc.key)}
                        >
                          {sc.label}
                          <span className={`${CLASSNAME}__filter-pill-n`}>{sc.n}</span>
                        </button>
                      );
                    })
                  : null}
                {/* A SCOPE THAT IS ON WHILE THE ROW IS SHUT IS A FILTER HE CANNOT SEE — so the shut
                    row says how many are holding, and pressing it opens the row rather than
                    clearing them silently. */}
                {!advanced && scopePicks.size > 0 ? (
                  <button
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--scope ${CLASSNAME}__filter-pill--on`}
                    title={`${scopePicks.size} filter${scopePicks.size > 1 ? "s" : ""} held behind the caret — open it to see them`}
                    onClick={() => {
                      setAdvanced(true);
                      try {
                        localStorage.setItem(advancedKey, "true");
                      } catch {
                        /* storage off */
                      }
                    }}
                  >
                    +{scopePicks.size}
                  </button>
                ) : null}
                {/* VERSION CONTROL — the branch icon IS the control, with the count riding on it.
                    Click to swap the tree for git's groups; click again to come back. */}
                {/* A CONTROL THAT IS ON MUST STAY ON SCREEN. Gated on `changed.size` alone, committing
                    everything removed the only way OUT of the lens — the tree was replaced by three
                    empty groups with nothing left to click. His words: "there's no way to get out of
                    it… there's nothing to unfilter". True of any toggle whose visibility depends on
                    the content it filters. */}
                {(changed.size > 0 || vcLens) && (
                  <button
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--vc ${vcLens ? `${CLASSNAME}__filter-pill--vc-on` : ""}`}
                    title={
                      vcLens
                        ? "Back to the file tree"
                        : `Version control — ${changed.size} file${changed.size > 1 ? "s" : ""} changed vs git HEAD, staged and unstaged`
                    }
                    onClick={flipToggle(vcLensKey, vcLens, setVcLens)}
                  >
                    <BranchIcon />
                    <span className={`${CLASSNAME}__filter-pill-n`}>{changed.size}</span>
                  </button>
                )}
                {/* Only files that have comments on them — the same icon they wear in the tree, and
                    the count of them. Drawn only when there ARE any: a 0 pill is a dead control. */}
                {/* Same rule — and I had just rebuilt the same trap here: delete the last comment
                    while filtered to comments and the pill would vanish with the filter still on. */}
                {(commented.size > 0 || commentsOnly) && (
                  <button
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--comments ${
                      commentsOnly ? `${CLASSNAME}__filter-pill--on` : ""
                    }`}
                    title={
                      commentsOnly
                        ? "Back to every file"
                        : `Only the ${commented.size} file${commented.size > 1 ? "s" : ""} with comments`
                    }
                    onClick={flipToggle(commentsOnlyKey, commentsOnly, setCommentsOnly)}
                  >
                    💬
                    <span className={`${CLASSNAME}__filter-pill-n`}>{commented.size}</span>
                  </button>
                )}
                {/* TWO CHIPS CANNOT BOTH READ `.md`. This standing pill is a lens on the TREE
                    (the query `*.md`); the derived chip below is the type axis of a SEARCH, and it
                    carries a count. Side by side during a search they are the same word twice, and
                    he would have to press one to find out which is which — so while a text search
                    is running the derived one owns the axis and this steps aside.

                    ONLY WHEN IT IS OFF. Hiding it while it is ON would strand an active filter with
                    nothing to unpress, which is the trap the version-control pill above carries a
                    comment about and which this panel has now rebuilt twice. */}
                {textQuery && !docsOnly ? null : (
                  <button
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${docsOnly ? `${CLASSNAME}__filter-pill--on` : ""}`}
                    title="Only markdown docs"
                    onClick={flipToggle(docsOnlyKey, docsOnly, setDocsOnly)}
                  >
                    .md
                  </button>
                )}
                {/* THE TYPES IN THE ANSWER — his landing: "the filter should be based on the list
                    that's showing". They appear with the results and go with them, so the row is
                    empty until there is something to narrow, and `.md` above keeps its place
                    because it is a lens on the TREE rather than on this search. */}
                {typeRow.shown.map((t) => (
                  <button
                    key={t.ext}
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--type ${
                      typePicks.includes(t.ext) ? `${CLASSNAME}__filter-pill--on` : ""
                    }`}
                    title={`${t.n} ${t.ext} file${t.n > 1 ? "s" : ""} in this list`}
                    aria-pressed={typePicks.includes(t.ext)}
                    onClick={() => holdType(t.ext)}
                  >
                    .{t.ext}
                    <span className={`${CLASSNAME}__filter-pill-n`}>{t.n}</span>
                  </button>
                ))}
                {/* WHERE THE ANSWER LIVES. The type axis SATURATES on exactly the searches that
                    need narrowing — `filter` returns 388 files and 323 of them are `.js`, 83%
                    behind one chip — while the same answer splits 270/30/18/11 by folder, and
                    deeper still once `src` is expanded. Same zero cost, and it discriminates where
                    the other axis cannot. */}
                {dirRow.shown.map((d) => (
                  <button
                    key={d.dir}
                    type="button"
                    className={`${CLASSNAME}__filter-pill ${CLASSNAME}__filter-pill--dir ${
                      dirPicks.includes(d.dir) ? `${CLASSNAME}__filter-pill--on` : ""
                    }`}
                    title={`${d.n} match${d.n > 1 ? "es" : ""} under ${d.dir}/`}
                    aria-pressed={dirPicks.includes(d.dir)}
                    onClick={() =>
                      setDirPicks((h) => (h.includes(d.dir) ? h.filter((x) => x !== d.dir) : [...h, d.dir]))
                    }
                  >
                    {d.dir.split("/").pop()}/
                    <span className={`${CLASSNAME}__filter-pill-n`}>{d.n}</span>
                  </button>
                ))}
                {/* NO SILENT CAP. If more types matched than there are chips, the row says how
                    many it is not showing rather than reading as the whole answer. */}
                {/* THE THING THAT SAYS THERE IS MORE IS THE WAY TO SEE IT. A "+2" he cannot
                    press is a notice; pressed, it is the caret. */}
                {/* A CONTROL ONLY WHILE IT HAS SOMEWHERE TO TAKE HIM. Opening the caret raises the
                    cap, so while it is already open this is a NOTICE — a button that re-opens what
                    is open is the do-nothing press this panel keeps being caught building. */}
                {typeRow.rest + dirRow.rest > 0 ? (
                  advanced ? (
                    <span
                      className={`${CLASSNAME}__filter-rest`}
                      title="the long tail is capped — narrow the search to see it"
                    >
                      +{typeRow.rest + dirRow.rest}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={`${CLASSNAME}__filter-rest`}
                      title={`${typeRow.rest + dirRow.rest} more matched — press to widen the row`}
                      onClick={() => {
                        setAdvanced(true);
                        try {
                          localStorage.setItem(advancedKey, "true");
                        } catch {
                          /* storage off */
                        }
                      }}
                    >
                      +{typeRow.rest + dirRow.rest}
                    </button>
                  )
                ) : null}
              </div>
              {/* THE PANEL — UNDERNEATH THE INPUT, which is the whole point of a caret. It used to
                  expand by letting the chips WRAP on the same row, and his verdict was exactly
                  right: *"the point of expanding when there's no expansion."* A control that
                  promises a drawer owes a drawer.

                  FIND AND REPLACE OPERATES ON THE LIST THAT IS SHOWING. Not the repo, not a second
                  scope he has to hold in his head — the rows in front of him, which is why the
                  button counts files rather than naming a folder. */}
              {advanced ? (
                <div className={`${CLASSNAME}__panel`}>
                  <div className={`${CLASSNAME}__panel-row`}>
                    <span className={`${CLASSNAME}__panel-label`}>replace</span>
                    <input
                      type="text"
                      className={`${CLASSNAME}__panel-input`}
                      placeholder={textQuery ? `replace "${textQuery}" with…` : "search for text first"}
                      disabled={!textQuery}
                      value={replaceWith}
                      onChange={(e) => {
                        setReplaceWith(e.target.value);
                        setReplacePlan(null);
                        setReplaceSaid("");
                      }}
                    />
                    <button
                      type="button"
                      className={`${CLASSNAME}__panel-btn`}
                      disabled={!textQuery || !!replaceBusy || !(filtered || []).length}
                      title="Count what would change — nothing is written"
                      onClick={() => runReplace(false)}
                    >
                      {replaceBusy === "counting" ? "counting…" : "preview"}
                    </button>
                    {/* THE WRITE IS ONLY REACHABLE THROUGH THE PREVIEW. A button that rewrites
                        files on a first click is a footgun; having to see the count first is the
                        confirmation, and it is a real one because the count is the truth. */}
                    {replacePlan && replacePlan.total ? (
                      <button
                        type="button"
                        className={`${CLASSNAME}__panel-btn ${CLASSNAME}__panel-btn--go`}
                        disabled={!!replaceBusy}
                        title="Write it — this changes the files on disk"
                        onClick={() => runReplace(true)}
                      >
                        {replaceBusy === "writing"
                          ? "writing…"
                          : `replace ${replacePlan.total} in ${replacePlan.files.length} file${
                              replacePlan.files.length === 1 ? "" : "s"
                            }`}
                      </button>
                    ) : null}
                  </div>
                  {/* WHAT IT FOUND, OR WHAT IT DID — said in the panel rather than a toast, because
                      the number is the thing he is deciding on and it has to stay on screen while
                      he decides. A preview of zero is an ANSWER and says so. */}
                  {replacePlan && !replacePlan.total ? (
                    <div className={`${CLASSNAME}__panel-said`}>
                      nothing to replace — "{textQuery}" is in the names but not in the text of these files
                    </div>
                  ) : null}
                  {replacePlan && replacePlan.capped ? (
                    <div className={`${CLASSNAME}__panel-said`}>
                      only the first {replacePlan.files.length} files — {replacePlan.capped} more matched
                    </div>
                  ) : null}
                  {replaceSaid ? <div className={`${CLASSNAME}__panel-said`}>{replaceSaid}</div> : null}
                </div>
              ) : null}
              {/* WHERE THE RESULTS CAME FROM. A filtered list that quietly means "of the folders you
                  happen to have opened" is worse than no filter, so the list says which question it
                  answered — and while the walk is running it says that too. */}
              {filterActive && !commentsOnly && (
                <div className={`${CLASSNAME}__searchnote`}>
                  {/* THE CONTENT ANSWER IS AN ADDITION TO THIS SENTENCE, NOT A REPLACEMENT FOR
                      IT. Written the other way it swallowed "from disk" — the one clause that says
                      the list means the whole folder rather than the folders already open — and
                      reported "0 by content" as though that were the headline when the real answer
                      was a name match. Each clause is only printed when it is true of this list. */}
                  {diskState === "loading" && !diskHits
                    ? "searching the whole folder…"
                    : diskState === "error"
                      ? "⚠ the disk search didn't run — showing only the folders already open"
                      : diskHits
                        ? `${filtered ? filtered.length : 0} from disk — the whole folder, not just what's open${
                            diskTruncated ? " (first 500)" : ""
                          }`
                        : "showing only the folders already open"}
                  {textState === "loading"
                    ? " · searching the text…"
                    : textState === "error"
                      ? " · ⚠ the text search didn't run"
                      : textHits
                        ? textHits.size
                          ? ` · ${textHits.size} contain the text${textTruncated ? " (capped)" : ""}`
                          : " · nothing contains that text"
                        : ""}
                </div>
              )}
              {/* A CAP IS NOW A FACT ABOUT ONE FOLDER, not a verdict on the repo. The old banner —
                  "big repo, the file list is capped" — was true of a walk that no longer happens,
                  and it never said what was missing. Nothing is cut off any more unless a SINGLE
                  folder holds more than the cap, and then it is named. */}
              {cappedDirs.size > 0 && (
                <div className={`${CLASSNAME}__truncated`}>
                  ⚠ {[...cappedDirs].map((d) => d || "the project root").join(", ")} — over 4000
                  entries in that one folder; the rest isn't listed
                </div>
              )}
              {vcError && <div className={`${CLASSNAME}__vc-error`}>{vcError}</div>}
              {/* THE LENS ALWAYS SAYS WHERE THE COMMIT GOES. It used to draw nothing at all until
                  git answered, so the panel could sit there with no sign the feature existed — you
                  can't wait for something you don't know is coming. Now the box's place is always
                  taken: reading git…, or the reason there will never be one. */}
              {vcLens && !(gitState && gitState.repo) && (
                <div
                  ref={commitBoxRef}
                  className={`${CLASSNAME}__commit ${CLASSNAME}__commit--waiting${took ? ` ${CLASSNAME}__commit--took` : ""}`}
                >
                  <span className={`${CLASSNAME}__commit-wait`}>
                    {gitProbe === "loading"
                      ? "reading git…"
                      : gitProbe === "old"
                        ? "commits need systemview-plugin@2.18.0 or newer — update and restart"
                        : gitProbe === "notrepo"
                          ? "not a git repo — nothing to commit to"
                          : "git isn't answering — the box comes back when it does"}
                  </span>
                </div>
              )}
              {vcLens && gitState && gitState.repo && (
                <div
                  ref={commitBoxRef}
                  className={`${CLASSNAME}__commit${took ? ` ${CLASSNAME}__commit--took` : ""}`}
                >
                  <div className={`${CLASSNAME}__commit-head`}>
                    <span
                      className={`${CLASSNAME}__commit-branch ${CLASSNAME}__commit-branch--btn`}
                      role="button"
                      tabIndex={0}
                      title="switch branch"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (branchPick) return setBranchPick(null);
                        setBranchPick([]);
                        setBranchErr("");
                        try {
                          const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
                          if (!svc.Plugin.branches) throw new Error("the hub predates branch switching — restart it");
                          const r = await svc.Plugin.branches();
                          if (!r.ok) throw new Error(r.error || "could not list branches");
                          setBranchPick(r.branches);
                        } catch (err) {
                          setBranchPick(null);
                          setBranchErr((err && err.message) || "could not list branches");
                        }
                      }}
                    >
                      {gitState.branch} ▾
                    </span>
                    {gitState.ahead > 0 && (
                      <span className={`${CLASSNAME}__commit-ahead`}>↑{gitState.ahead}</span>
                    )}
                    {branchPick && (
                      <div className={`${CLASSNAME}__branch-pick`}>
                        {branchPick.length === 0 ? (
                          <div className={`${CLASSNAME}__branch-row ${CLASSNAME}__branch-row--dim`}>reading branches…</div>
                        ) : (
                          branchPick.map((b) => (
                            <button
                              key={b.name}
                              type="button"
                              className={`${CLASSNAME}__branch-row${b.current ? ` ${CLASSNAME}__branch-row--on` : ""}`}
                              title={b.subject}
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (b.current) return setBranchPick(null);
                                try {
                                  const svc = { Plugin: hostFiles(projectCode, fileHost && fileHost.root) };
                                  const r = await svc.Plugin.switchBranch({ name: b.name });
                                  if (!r.ok) throw new Error(r.error || "switch refused");
                                  setBranchPick(null);
                                  setBranchErr("");
                                  window.dispatchEvent(new Event("sv:git"));
                                } catch (err) {
                                  setBranchErr((err && err.message) || "switch failed");
                                }
                              }}
                            >
                              {b.current ? "● " : ""}{b.name}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                    {branchErr && <div className={`${CLASSNAME}__branch-err`}>{branchErr}</div>}
                    {gitState.behind > 0 && (
                      <span className={`${CLASSNAME}__commit-behind`}>↓{gitState.behind}</span>
                    )}
                    {/* Same switch the block has — commit, flip to the log to watch it, come back. */}
                    <span className={`${CLASSNAME}__commit-tabs`}>
                      <button
                        type="button"
                        className={`${CLASSNAME}__commit-tab${vcTab === "changes" ? ` ${CLASSNAME}__commit-tab--on` : ""}`}
                        onClick={() => setVcTab("changes")}
                      >
                        {stagedCount} staged
                      </button>
                      <button
                        type="button"
                        className={`${CLASSNAME}__commit-tab${vcTab === "log" ? ` ${CLASSNAME}__commit-tab--on` : ""}`}
                        onClick={() => setVcTab("log")}
                      >
                        log
                      </button>
                    </span>
                  </div>
                  {/* Reads as TEXT until you click into it — his note: it shouldn't announce
                      itself as a form field before you touch it. */}
                  {/* The button rides WITH the message — no separate row underneath — and a long
                      message wraps rather than running off the side. */}
                  <div className={`${CLASSNAME}__commit-row`}>
                    {typing ? (
                      <textarea
                        className={`${CLASSNAME}__commit-msg`}
                        placeholder="commit message"
                        value={message}
                        rows={Math.min(5, Math.max(1, Math.ceil(message.length / 34)))}
                        autoFocus
                        onChange={(e) => setMessage(e.target.value)}
                        onBlur={() => setTyping(false)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setArmed("");
                            setTyping(false);
                          }
                        }}
                      />
                    ) : (
                      <div
                        className={`${CLASSNAME}__commit-msg${message ? "" : ` ${CLASSNAME}__commit-msg--empty`}`}
                        role="button"
                        title="Click to write the commit message"
                        onClick={() => setTyping(true)}
                      >
                        {message || "commit message"}
                      </div>
                    )}
                    <span className={`${CLASSNAME}__commit-acts`}>
                      <button
                        type="button"
                        className={`${CLASSNAME}__commit-btn${armed === "commit" ? ` ${CLASSNAME}__commit-btn--armed` : ""}`}
                        disabled={!stagedCount || !message.trim() || vcBusy === "commit"}
                        title={
                          !stagedCount
                            ? "Nothing is staged"
                            : !message.trim()
                              ? "A commit needs a message"
                              : "Commits what is staged — click twice"
                        }
                        onClick={() => runGit("commit")}
                      >
                        {vcBusy === "commit"
                          ? "…"
                          : armed === "commit"
                            ? "confirm"
                            : "Commit"}
                      </button>
                      {gitState.ahead > 0 && (
                        <button
                          type="button"
                          className={`${CLASSNAME}__commit-btn${armed === "push" ? ` ${CLASSNAME}__commit-btn--armed` : ""}`}
                          disabled={vcBusy === "push"}
                          title={`${gitState.branch} → ${gitState.upstream || "its upstream"}`}
                          onClick={() => runGit("push")}
                        >
                          {vcBusy === "push"
                            ? "…"
                            : armed === "push"
                              ? "confirm"
                              : `Push ↑${gitState.ahead}`}
                        </button>
                      )}
                      {armed && (
                        <button
                          type="button"
                          className={`${CLASSNAME}__commit-cancel`}
                          onClick={() => setArmed("")}
                        >
                          ✕
                        </button>
                      )}
                    </span>
                  </div>
                  {/* What git actually said — the "3 files changed" line, or why a hook stopped it. */}
                  {gitOut && <pre className={`${CLASSNAME}__commit-out`}>{gitOut}</pre>}
                </div>
              )}
              {/* The log, in the panel: same switch, same history the block shows. */}
              {vcLens && vcTab === "log" && gitState && gitState.repo && (
                <div className={`${CLASSNAME}__tree`}>
                  {/* THE LOG SAYS WHAT IS NOT PUSHED. A history where a committed line and a pushed
                      one look identical is a history you have to check somewhere else. The plugin
                      marks each commit (`upstream..HEAD`, git's own answer); on an older plugin the
                      top `ahead` rows are the unpushed ones, which is the same answer for a linear
                      history and is the most we can honestly say without it. */}
                  {gitState.log && gitState.log.length ? (
                    (() => {
                      const knows = gitState.log.some((c) => typeof c.pushed === "boolean");
                      const isUnpushed = (c, i) =>
                        knows ? !c.pushed : !gitState.upstream || i < (gitState.ahead || 0);
                      const n = gitState.log.filter(isUnpushed).length;
                      return (
                        <>
                          {n > 0 && (
                            <div className={`${CLASSNAME}__logmark`}>
                              ↑ {n} not pushed
                              {!gitState.upstream && " — this branch tracks nothing"}
                            </div>
                          )}
                          {gitState.log.map((c, i) => {
                            const open = openCommit === c.sha;
                            const info = commitInfo[c.sha];
                            return (
                            <React.Fragment key={c.sha}>
                            <div
                              className={`${CLASSNAME}__logrow${isUnpushed(c, i) ? ` ${CLASSNAME}__logrow--unpushed` : ""}${open ? ` ${CLASSNAME}__logrow--open` : ""}`}
                              title={`${c.subject} — ${c.who}${isUnpushed(c, i) ? " · not pushed" : ""}`}
                              role="button"
                              onClick={() => toggleCommit(c.sha)}
                            >
                              <code className={`${CLASSNAME}__logsha`}>{c.sha}</code>
                              <span className={`${CLASSNAME}__logsubj`}>{c.subject}</span>
                              <span className={`${CLASSNAME}__logwhen`}>{c.when}</span>
                            </div>
                            {open && (
                              <div className={`${CLASSNAME}__logdetail`}>
                                {!info || info.loading ? (
                                  <div className={`${CLASSNAME}__logdetail-note`}>reading…</div>
                                ) : info.ok === false ? (
                                  <div className={`${CLASSNAME}__logdetail-note`}>{info.error}</div>
                                ) : (
                                  <>
                                    {/* THE WHOLE SUBJECT, WRAPPED. The row clips it to one line —
                                        that clipping is the complaint, so the drawer must not
                                        reproduce it. */}
                                    <div className={`${CLASSNAME}__logsubj-full`}>{info.subject}</div>
                                    {info.body ? (
                                      <pre className={`${CLASSNAME}__logbody`}>{info.body}</pre>
                                    ) : null}
                                    <div className={`${CLASSNAME}__logmeta`}>
                                      <span>{info.who}</span>
                                      <span>{info.date}</span>
                                      <code>{info.full ? info.full.slice(0, 12) : c.sha}</code>
                                      {info.parents && info.parents.length > 1 ? <span>merge</span> : null}
                                    </div>
                                    <div className={`${CLASSNAME}__logstat`}>
                                      {info.files.length} file{info.files.length === 1 ? "" : "s"}
                                      <span className={`${CLASSNAME}__logadd`}>+{info.added}</span>
                                      <span className={`${CLASSNAME}__logdel`}>−{info.removed}</span>
                                    </div>
                                    {/* Each file OPENS — a commit you can read but not follow into
                                        makes you go find the file by hand, which is the trip the
                                        panel exists to save. */}
                                    <div className={`${CLASSNAME}__logfiles`}>
                                      {info.files.map((f) => (
                                        <div
                                          key={f.path}
                                          className={`${CLASSNAME}__logfile`}
                                          role="button"
                                          title={f.path}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onOpenFile &&
                                              onOpenFile({
                                                projectCode,
                                                serviceId: fileHost && fileHost.serviceId,
                                                path: f.path,
                                              });
                                          }}
                                        >
                                          {fileIcon(f.path)}
                                          <span className={`${CLASSNAME}__logfile-path`}>{f.path}</span>
                                          <span className={`${CLASSNAME}__logfile-n`}>
                                            {f.added === null ? "bin" : `+${f.added} −${f.removed}`}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                            </React.Fragment>
                            );
                          })}
                        </>
                      );
                    })()
                  ) : (
                    <div className={`${CLASSNAME}__empty`}>no commits yet</div>
                  )}
                </div>
              )}
              {vcLens ? (
                <div className={`${CLASSNAME}__tree`} hidden={vcTab === "log"}>
                  {/* SAY IT when there's nothing left, instead of drawing three empty headings that
                      read as a broken panel — this is what you see right after committing. */}
                  {changed.size === 0 ? (
                    <div className={`${CLASSNAME}__empty`}>
                      nothing to commit — the branch is clean
                    </div>
                  ) : (
                    !vcGroups.staged.length &&
                    !vcGroups.unstaged.length &&
                    !vcGroups.untracked.length && (
                      <div className={`${CLASSNAME}__empty`}>
                        {changed.size} changed file{changed.size === 1 ? "" : "s"} — none match the filter
                      </div>
                    )
                  )}
                  {renderVcGroup("staged", "staged", vcGroups.staged)}
                  {renderVcGroup("unstaged", "changes", vcGroups.unstaged)}
                  {renderVcGroup("untracked", "untracked", vcGroups.untracked)}
                </div>
              ) : (
              <div className={`${CLASSNAME}__tree`}>
                {filtered ? (
                  filtered.map((f) => (
                    <React.Fragment key={f.path}>
                      {renderFile({ name: f.path, path: f.path, language: f.language, hit: f.hit }, 0)}
                      {/* THE LINES THEMSELVES, UNDER THE FILE. His: *"it should be showing you the
                          lines that's found, like a preview… you gotta be able to see the success
                          of what you're searching."* A result list that only names files makes you
                          open each one to find out whether it was the one you meant — the count
                          says how much is in there and says nothing about what it IS.
                          Each line opens the file ON that line: `lines` becomes `flines` in the
                          address, which is the same door CodePane's own wide search already uses. */}
                      {f.hit && f.hit.lines && f.hit.lines.length ? (
                        <div className={`${CLASSNAME}__hitlines`}>
                          {f.hit.lines.map((l, i) => (
                            <button
                              key={`${l.line}:${i}`}
                              type="button"
                              className={`${CLASSNAME}__hitline`}
                              title={`Open ${f.path} at line ${l.line}`}
                              onClick={() =>
                                onOpenFile({
                                  projectCode,
                                  serviceId: fileHost.serviceId,
                                  path: f.path,
                                  language: f.language,
                                  lines: [l.line, l.line],
                                  find: textQuery,
                                })
                              }
                            >
                              <span className={`${CLASSNAME}__hitline-n`}>{l.line}</span>
                              <span className={`${CLASSNAME}__hitline-t`}>{markTerm(l.text, textQuery)}</span>
                            </button>
                          ))}
                          {/* WHAT IS NOT SHOWN, SAID. Five lines under a row that counts forty is a
                              preview; silence about the other thirty-five would make it read as all
                              of them. */}
                          {f.hit.matches > f.hit.lines.length ? (
                            <span className={`${CLASSNAME}__hitmore`}>
                              +{f.hit.matches - f.hit.lines.length} more in this file
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </React.Fragment>
                  ))
                ) : (
                  <>
                    {Object.keys(tree.dirs)
                      .sort()
                      .map((d) => (
                        <DirNode
                          key={d}
                          name={d}
                          node={tree.dirs[d]}
                          depth={0}
                          prefix=""
                          openDirs={openDirs}
                          toggleDir={toggleDir}
                          renderFile={renderFile}
                          renderNewIn={renderNewIn}
                          changedCounts={changedCounts}
                          dirMenu={dirMenu}
                          onDropFile={onDropFile}
                          dropDir={dropDir}
                          setDropDir={setDropDir}
                          dirState={dirState}
                        />
                      ))}
                    {tree.files.map((f) => renderFile(f, 0))}
                    {renderNewIn("", 0)}
                  </>
                )}
                {filtered && !filtered.length && (
                  // "no match" was the entire message while a filter hid an entire codebase. A
                  // filter that hides everything has to announce itself, name itself, and carry
                  // its own undo — anything quieter is a blank panel with a secret.
                  <div className={`${CLASSNAME}__filtered-out`}>
                    <span className={`${CLASSNAME}__filtered-out-line`}>
                      <b>Every file is hidden by a filter.</b>{" "}
                      {[query && `the search "${query}"`, docsOnly && "the .md filter", commentsOnly && "the 💬 comments filter"]
                        .filter(Boolean)
                        .join(" + ")}
                    </span>
                    <button
                      type="button"
                      className={`${CLASSNAME}__clear-filters`}
                      onClick={() => {
                        setFilter("");
                        setDocsOnly(false);
                        setCommentsOnly(false);
                        try {
                          localStorage.setItem(docsOnlyKey, "false");
                          localStorage.setItem(commentsOnlyKey, "false");
                        } catch {}
                      }}
                    >
                      ✕ Show all files
                    </button>
                  </div>
                )}
              </div>
              )}
            </>
          )}
          </>)}

          {/* THE SPLITTER. Drag it to set how tall the file tree may be; everything below —
              reports, logs, the shell — takes the rest. Double-click hands the cap back. Only
              shown while `code` is open, because with the fold shut there is nothing to size. */}
          {!noFolder && codeOpen && (
            <div
              className={`${CLASSNAME}__tree-grip`}
              title="Drag to size the file tree · double-click to let it flex again"
              onPointerDown={startTreeDrag}
              onDoubleClick={releaseTree}
            />
          )}

          {/* RFC-045 — THE LAST SECTION: a shell in this codebase. SystemView renders it; the
              embedding host runs it. In a plain browser tab it says so and stops. */}
          {/* The terminal keeps its OWN grip (now on its bottom edge) — wrapping it in a second
              pane gave it two grips, and the outer one could only ever shrink it. */}
          {!noFolder && (
            <TerminalSection projectCode={projectCode} CLASSNAME={CLASSNAME} Chevron={Chevron} bulk={bulk} />
          )}
        </div>
    </div>
  );
}

const CodebaseNav = ({
  connectedServices,
  projectCode,
  serviceId,
  moduleName,
  methodName,
  openFile,
  onOpenFile,
  // a pointer from a document (`:file[…]` or `:ns[…]`): expanded to and highlighted,
  // but not opened/selected.
  reveal = null,
  // live/down per serviceUrl — probed by SystemNavigator, shared by both lenses.
  serviceStatus = {},
  theme = "light",
  // configuration hand for HOSTED services (rename service, add/delete/rename modules).
  // (pc, op, payload) → null on success, an error message on failure.
  onHostedOp = null,
  // The help topics belong to the NAV, not to the card. Rendered inside the bot's pop-out codebase
  // panel they are a second thing in a space that has one job — his call: "get rid of the help part".
  showHelp = true,
  // The agent docks into the SIDE nav's slot. Inside the agent's own hovering codebase panel that
  // slot is circular — see `agentDocked`. False there, true everywhere else.
  allowDock = true,
  // Right-click removals — the old tree tab's delete buttons live in the row menu now.
  onDeleteService = null,
  onDeleteProject = null,
  onRenameProject = null,
  renaming = null,
  onRenamingChange = () => {},
  onAttachFolder = null,
  // tabs view — the element the card's head portals into, above the column's scroller
  pinEl = null,
}) => {
  // ONE context menu for the whole nav: { x, y, title, items } or null.
  const [menu, setMenu] = useState(null);
  const openRowMenu = (e, title, items) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY, title, items });
  };
  const selection = { projectCode, serviceId, moduleName, methodName };
  const onNavigate = () => onOpenFile(null); // namespace navigation closes the open code file
  const revealFile = reveal && reveal.kind === "file" ? reveal : null;
  const revealNs = reveal && reveal.kind === "namespace" ? reveal : null;
  // A codebase = a project. Its file host is a LIVE (non-dynamic) service exposing the plugin file
  // providers — siblings share a cwd, so one host serves the whole project's tree. It is chosen by
  // CAPABILITY, not by order: a sibling still on a plugin that predates version control can list the
  // changes and then fail on stage, so a git-capable sibling wins the job when there is one. The
  // card carries ALL the project's services plus the RFC-021 project-defined (dynamic) ones.
  const codebases = useMemo(() => {
    const byProject = {};
    connectedServices.forEach((s) => {
      if (!byProject[s.projectCode])
        byProject[s.projectCode] = {
          projectCode: s.projectCode,
          fileHost: null,
          root: "",
          services: [],
          dynamicServices: [],
        };
      const cb = byProject[s.projectCode];
      // THE ROOT IS THE PROJECT'S OWN FACT. Every registration carries it — a connected service
      // records where it runs from, a folder IS a directory — so the card learns its folder from
      // whichever entry knows it, and never from "which service should answer files".
      if (!cb.root && s.root) cb.root = s.root;
      // A HUSK IS A NAME AND NOTHING ELSE. Its entry exists only to put the card on screen; counting
      // it as a service drew a `husk://scratch` row under SERVICES, which is the opposite of what an
      // empty project should say. Every slot on this card must be genuinely empty until something
      // real attaches to it.
      if (s.husk) return;
      if (s.dynamic) cb.dynamicServices.push(s);
      else cb.services.push(s);
    });
    // THE CARD KNOWS ITS OWN FOLDER. No candidates, no picking, no service standing in for a
    // directory: if the shell can read files and this project has a root, the codebase is live.
    return Object.values(byProject).map((cb) => ({ ...cb, fileHost: cb.root ? { root: cb.root } : null }));
  }, [connectedServices]);

  // THE CARDS ARE IN THE DOCK'S ORDER, AND DRAGGING A CARD REORDERS THE DOCK (his rule: one order,
  // "when you switch the order in the dock it switches in the codebase" — and the other way).
  const dockOrderList = useDockOrder();
  const orderedCodebases = useMemo(() => {
    const byPc = Object.fromEntries(codebases.map((cb) => [cb.projectCode, cb]));
    return orderProjects(dockOrderList, codebases.map((cb) => cb.projectCode)).map((pc) => byPc[pc]).filter(Boolean);
  }, [codebases, dockOrderList]);
  const [dragPc, setDragPc] = useState(null);
  const [overPc, setOverPc] = useState(null);
  const allPcs = orderedCodebases.map((cb) => cb.projectCode);

  return (
    <div className={`${CLASSNAME} ${theme === "dark" ? `${CLASSNAME}--dark` : ""}`}>
      {codebases.length ? (
        orderedCodebases.map((cb) => (
          <Codebase
            allowDock={allowDock}
            pinEl={pinEl}
            key={cb.projectCode}
            entry={cb}
            reorder={{
              dragging: dragPc,
              over: overPc,
              onStart: () => setDragPc(cb.projectCode),
              onOver: () => dragPc && dragPc !== cb.projectCode && setOverPc(cb.projectCode),
              onDrop: () => {
                if (dragPc && dragPc !== cb.projectCode) moveInDock(dragPc, cb.projectCode, allPcs);
                setDragPc(null);
                setOverPc(null);
              },
              onEnd: () => {
                setDragPc(null);
                setOverPc(null);
              },
            }}
            isCurrent={cb.projectCode === projectCode}
            openFile={openFile}
            onOpenFile={onOpenFile}
            selection={selection}
            onNavigate={onNavigate}
            revealFile={revealFile}
            revealNs={revealNs}
            serviceStatus={serviceStatus}
            onHostedOp={onHostedOp}
            onDeleteService={onDeleteService}
            onDeleteProject={onDeleteProject}
            onRenameProject={onRenameProject}
            renaming={renaming}
            onStartRename={onRenamingChange}
            onAttachFolder={onAttachFolder}
            openRowMenu={openRowMenu}
          />
        ))
      ) : (
        <div className={`${CLASSNAME}__empty`}>No connected codebases.</div>
      )}
      {showHelp && (
        <HelpSection revealedTopic={reveal && reveal.kind === "help" ? reveal.topic : null} />
      )}
      <RowMenu menu={menu} onClose={() => setMenu(null)} />
    </div>
  );
};

// help topics live IN the nav, always at the bottom under every codebase: pick one like
// you pick anything else, the open topic highlights, and because the topic is just `?help=` in the
// URL, back and navigation behave — no modal state to get stuck inside. A `:help[…]` chip clicked
// in a document REVEALS its row here (same contract as `:ns`/`:file`), scrolled into view.
function HelpSection({ revealedTopic = null }) {
  const location = useLocation();
  const active = new URLSearchParams(location.search).get("help");
  const scrolledTo = useRef(null);
  return (
    <div className={`${CLASSNAME}__help`}>
      <div className={`${CLASSNAME}__section-label`}>help</div>
      {Object.entries(HELP_TOPICS).map(([key, t]) => {
        const isRevealed = revealedTopic === key && active !== key;
        return (
          <button
            key={key}
            type="button"
            ref={
              isRevealed
                ? (el) => {
                    if (el && scrolledTo.current !== key) {
                      scrolledTo.current = key;
                      el.scrollIntoView({ block: "center" });
                    }
                  }
                : undefined
            }
            className={`${CLASSNAME}__help-row${active === key ? ` ${CLASSNAME}__help-row--selected` : ""}${isRevealed ? ` ${CLASSNAME}__row--revealed` : ""}`}
            title={`Open the "${t.title}" help topic`}
            onClick={() => setHelpTopic(key)}
          >
            {t.title}
          </button>
        );
      })}
    </div>
  );
}

export default CodebaseNav;
