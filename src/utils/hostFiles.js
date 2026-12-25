import { getHub } from "./hub";
// THE FILES ARE THE SHELL'S. Not a service, not a plugin, not a thing that can be down.
//
// This module IS the file layer now. It used to live in hostProject.js as `hostBackedPlugin` — a
// folder wearing a fake SystemLynx service costume so it could slide through code that expected
// services. That costume was a bridge while the transition ran, and a bridge you keep building on
// is just the old building. His call, and it ends the transition: *"the plugin does not deal with
// files and git anymore."*
//
// So: no marker, no candidates, no picking. A project has a root, and you ask ONE place for it. That
// place is the hub — it holds the connections registry, the hosted registry AND (since
// api/shellProjects.js) the shell's own `~/.autobot/projects.json`, so it can answer for a project
// however that project arrived. The plugin is documentation and tests, which is what it was designed
// for.
//
// WHAT THE SHELL IS STILL FOR, so the name of this file does not mislead: it owns the REGISTRY — it
// picks the folder, names it, renames it, forgets it. The hub reads that list; it never writes it.
// THERE IS NO `hasHostFiles` ANY MORE, and its absence is the fix rather than a tidy-up.
//
// It answered "is the shell bridge present" — `window.systemview.files` — and callers used it to
// decide whether they could touch files at all. That was true while this module routed through the
// bridge. It stopped: every verb below asks the hub, which knows the shell's registry. From then on
// the question was about a mechanism that is no longer the mechanism, and it answered NO in any
// window that is not the Electron shell — a plain browser tab on the hub, which is a perfectly
// ordinary way to use this package.
//
// It cost two surfaces before it was removed: the report picker sat permanently empty (caught
// 2026-10), and the board sat on "opening…" under the invented line "no live service for this
// project" while the code pane beside it read files fine (caught 2026-11-11, by opening it).
//
// The function is gone so the guard cannot come back by autocomplete. If you need to know whether
// files are reachable, TRY ONE and handle the refusal — that answers the question that actually
// matters, and it answers it about the hub, which is who serves them.

// WHAT THE SHAPE-WALKING USED TO BE. This file once carried a breadth-first `walkAll` over the
// shell's one-directory-at-a-time bridge, because the nav wanted the whole tree flat and the shell
// answered one folder. The hub serves files now and answers both shapes itself, so the walk, the
// ignore list and the row normaliser went with it rather than sitting here as a second way to build
// a tree that nobody calls. What is left is the one thing still needed on this side: a file's
// language, which the hub does not have to guess about.
const EXT_LANG = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript", json: "json", md: "markdown", markdown: "markdown",
  scss: "scss", css: "css", html: "html", yml: "yaml", yaml: "yaml", sh: "shell", py: "python", sql: "sql",
};
const languageOf = (p) => EXT_LANG[(String(p).split(".").pop() || "").toLowerCase()] || "text";

// THE MACHINE DOOR'S PLUGIN — a file with no project: ("", absolute path). Same
// object-arg shape as hostFiles so CodePane speaks one language, but it carries ONLY what a
// machine file has: read, write, delete. No changedFiles, no getDiff, no stageHunk, no
// fileHistory, no search — git is a property of a repo, and CodePane renders those absent rather
// than broken (it already guards every one).
// WHICH DOOR AN ADDRESS NEEDS, in one place. An absolute or `~` path has no project to resolve
// against, so the machine door is the only one that can open it — and this rule was written out
// twice (once in the embed, once nowhere at all): the chat's reader asked the project door for
// everything, which made a voiced machine path render perfectly and read silence.
export const isMachineAddress = (p) => {
  const s = String(p || "");
  return s.startsWith("/") || s.startsWith("~");
};

export const machineFiles = () => {
  const hub = () => {
    const h = getHub();
    if (!h) throw new Error("the hub is not connected yet");
    return h;
  };
  return {
    machine: true,
    readFile: async ({ path } = {}) => {
      const res = await hub().readPath({ path });
      if (res && res.ok === false) throw new Error(res.error || "could not read that file");
      return { path: res.path || path, content: res.content || "", language: languageOf(path) };
    },
    // G-129 — THE MACHINE PROVIDER CARRIES THE PRE-IMAGE TOO. Found by the source guard in
    // hostFiles.callsites.test.js on the day it was written: the project provider was fixed in step
    // 1, `hostBackedPlugin` was fixed weeks later, and this third one was still dropping it. A
    // CONFLICT IS RETURNED, NEVER THROWN — the same contract the project provider keeps, so a
    // surface addressing a file by absolute path reads one refusal story and not two.
    writeFile: async ({ path, content, base } = {}) => {
      const res = await hub().writePath({ path, content, base });
      if (res && res.conflict) return res;
      if (res && res.ok === false) throw new Error(res.error || "could not write that file");
      return res;
    },
    // ONE directory's children by absolute/~ address — the machine half of the + door's browse.
    listDir: async ({ path } = {}) => {
      const res = await hub().listPath({ path });
      if (res && res.ok === false) throw new Error(res.error || "could not list that folder");
      return (res && res.entries) || [];
    },
    deleteFile: async ({ path } = {}) => {
      const res = await hub().deletePath({ path });
      if (res && res.ok === false) throw new Error(res.error || "could not delete that file");
      return res;
    },
  };
};

// The object-arg shape every call site already speaks, mapped onto the host's positional calls.
// One place, so the two vocabularies meet exactly once.
export const hostFiles = (projectCode, root) => {
  const hub = () => {
    const h = getHub();
    if (!h) throw new Error("the hub is not connected yet");
    return h;
  };
  // ONE OWNER, AND THIS IS WHERE THE SECOND ONE USED TO BE STANDING. A `viaShellOrHub` helper sat
  // here — try `window.systemview.files`, fall back to the hub — written for the mirror-image bug and
  // never actually wired to a verb. It is gone rather than finally used: the shell's bridge carries
  // nine verbs of the thirty below, so routing files through it would have made a project added in
  // the window read its files and still refuse to commit, list a branch or open a file's history.
  // The hub knows the shell's registry now (api/shellProjects.js), so there is one list of folders
  // again and every verb here asks exactly one place.
  return {
    readFile: async ({ path } = {}) => {
      const res = await hub().readFile(projectCode, { path, root });
      if (res && res.ok === false) throw new Error(res.error || "could not read that file");
      const content = typeof res === "string" ? res : (res && (res.content != null ? res.content : res.text)) || "";
      return { path, content, language: languageOf(path) };
    },
    // `base` IS FORWARDED, and G-129 is why it has to be said out loud: this destructure named
    // `{ path, content }` and silently dropped it, which killed the stale-tab guard on every write
    // that goes through the hub while `Plugin.writeFile` kept it. A destructure discards what it does
    // not name and tells nobody, so the caller could not find out and the guard had no failures to
    // show. A CONFLICT IS RETURNED, NEVER THROWN — `CodePane` branches on `res.conflict` and this
    // path must hand it the same object the direct provider does, or there are two refusal stories
    // for one surface.
    writeFile: async ({ path, content, base } = {}) => {
      const res = await hub().writeFile(projectCode, { path, content, base, root });
      if (res && res.conflict) return res;
      if (res && res.ok === false) throw new Error(res.error || "could not write that file");
      // RFC-073 §3 — HIS PRESS REACHES THE SHELL. The hub wrote the file in its own process, so the
      // shell's parse-on-write (registration, fires, told=) never saw it; in the shell-hosted tab
      // the bridge carries the note across. Fire-and-forget: announcing is derived behaviour and
      // must never make a save fail. Outside the shell there is no bridge and no announce — honest.
      try {
        const sv = typeof window !== "undefined" && window.systemview;
        if (sv && sv.files && sv.files.noteDocument && /\.(md|markdown)$/i.test(String(path))) {
          sv.files.noteDocument(projectCode, path);
        }
      } catch {}
      return res;
    },
    deleteFile: async ({ path } = {}) => {
      const res = await hub().deleteFile(projectCode, { path, root });
      if (res && res.ok === false) throw new Error(res.error || "could not delete that file");
      return res;
    },
    // EVERY OPTION HAS TO BE FORWARDED BY HAND HERE, and one that isn't is a silent no-op: the call
    // succeeds, the hub never sees the flag, and you get the default answer looking exactly like the
    // one you asked for. `shallow` is the lazy tree's whole request — ONE folder's children, dirs
    // included — so it is listed explicitly rather than spread, which is also how you can see at a
    // glance that it made the trip.
    listFiles: async ({ dir = ".", shallow, max } = {}) => {
      const res = await hub().listFiles(projectCode, { dir, root, shallow, max });
      if (res && res.ok === false) throw new Error(res.error || "could not list that folder");
      // A HUB THAT DOES NOT KNOW `shallow` ANSWERS RECURSIVELY, and says nothing about it — the flag
      // is simply unread, `entries` is absent, and `files` arrives instead. Reading `entries` off
      // that answer gave an EMPTY tree on every project with no error anywhere, because the call
      // succeeded (2026-09-19, live). The two layers arm separately here — a rebuilt bundle against
      // a not-yet-restarted hub is a normal minute, not an exotic one — so the skew degrades to a
      // working tree: this folder's own children, derived from the flat list the old hub sent.
      if (shallow && !res.entries && Array.isArray(res.files)) {
        const base = res.dir ? `${res.dir}/` : "";
        const seen = new Map();
        res.files.forEach((r) => {
          const rel = String(r.path).startsWith(base) ? String(r.path).slice(base.length) : null;
          if (!rel) return;
          const cut = rel.indexOf("/");
          const name = cut === -1 ? rel : rel.slice(0, cut);
          const path = `${base}${name}`;
          if (!seen.has(path))
            seen.set(path, { name, path, dir: cut !== -1, language: cut === -1 ? r.language || languageOf(path) : undefined });
        });
        const entries = [...seen.values()].sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
        return { dir: res.dir || "", shallow: true, entries, truncated: !!res.truncated, derived: true };
      }
      if (shallow)
        return {
          dir: res.dir || "",
          shallow: true,
          entries: (res.entries || []).map((r) => ({
            name: r.name || String(r.path).split("/").pop(),
            path: r.path,
            dir: !!r.dir,
            language: r.dir ? undefined : r.language || languageOf(r.path),
            mtime: r.mtime,
          })),
          truncated: !!res.truncated,
        };
      return {
        dir: res.dir || "",
        files: (res.files || []).map((r) => ({ path: r.path, language: r.language || languageOf(r.path), size: r.size })),
        truncated: !!res.truncated,
      };
    },
    // BY CONTENT, PER LINE — what CodePane wants, because it jumps between hits. Same verb and the
    // SAME THREE FLAGS as `searchText`; only the SHAPE differs (`byFile` folds to files, and the
    // comment below says why that is the wrong answer here). The flags used to stop at this seam,
    // so the file pane's `project` button ran a flagless search and then hard-coded whole-word on
    // the client — no way to turn it off, no case sensitivity and no regex from inside a file,
    // while the side panel had all three. His ask, 2026-12-21: *"I need that to be the same
    // search, the same search as the side panel."* The hub honoured them all along.
    search: async ({ query, max, matchCase, regex, wholeWord } = {}) => {
      const res = await hub().searchFiles(projectCode, { query, max, root, matchCase, regex, wholeWord });
      if (res && res.ok === false) throw new Error(res.error || "search did not run");
      return res.results || [];
    },
    // BY NAME, ON DISK — what the tree's filter box means, and the one question a partially loaded
    // tree cannot answer for itself. Same verb as `search`, `names: true`; the envelope is kept here
    // (unlike `search`) because `truncated` is the difference between "that is all of them" and
    // "that is the first 500", and the filter has to be able to say which.
    // BY CONTENT, FOLDED TO FILES — "which files have this text, and how much of it". The same
    // verb again with `byFile`, because the per-line shape `search` returns is what CodePane wants
    // to jump between hits and is the wrong answer for a result LIST: one busy file would fill it.
    // `truncated` is kept for the same reason `searchNames` keeps it — "that is all of them" and
    // "that is the first 300" are different sentences and the box has to be able to say which.
    searchText: async ({ query, max, matchCase, regex, wholeWord } = {}) => {
      const res = await hub().searchFiles(projectCode, {
        query,
        max,
        root,
        byFile: true,
        matchCase,
        regex,
        wholeWord,
      });
      if (res && res.ok === false) throw new Error(res.error || "search did not run");
      return { results: res.results || [], truncated: !!res.truncated, total: res.total || 0 };
    },
    // FIND AND REPLACE, over the paths the panel is already showing. The SAME three flags the
    // search sent, because a preview that matched by different rules than the write would be a lie
    // about what is about to happen to his repo.
    //
    // `apply` IS NOT DEFAULTED HERE. The hub defaults it to false and the caller has to mean it;
    // re-stating the default in the seam is how the two drift and one of them starts writing.
    replaceText: async ({ paths, query, replacement, apply, matchCase, regex, wholeWord } = {}) => {
      const res = await hub().replaceFiles(projectCode, {
        paths,
        query,
        replacement,
        apply,
        root,
        matchCase,
        regex,
        wholeWord,
      });
      if (res && res.ok === false) throw new Error(res.error || "the replace did not run");
      return { files: res.files || [], total: res.total || 0, capped: res.capped || 0, applied: !!res.applied };
    },
    searchNames: async ({ query, max } = {}) => {
      const res = await hub().searchFiles(projectCode, { query, max, root, names: true });
      if (res && res.ok === false) throw new Error(res.error || "search did not run");
      return { results: res.results || [], truncated: !!res.truncated };
    },
    // GIT COMES FROM THE SHELL, which is where it belongs — his call and the right one: *"why would
    // we need the hub when we're the IDE running in the shell? That's a hack."* It is. The hub
    // version was built because the bridge had lost its git verbs the same day this file stopped
    // asking the plugin, and a dead code panel could not wait. autobot restored them; the shell is
    // the path again and the hub stays underneath ONLY so a gap on one side can never blank the
    // panel a second time. Two owners is what caused today; a fallback that is never the first
    // answer is not two owners.
    // ONE COMMIT, IN FULL — fetched only when a log row is opened, never with the 40-row log.
    showCommit: async (sha) => hub().showCommit(projectCode, { sha, root }),
    // THE RECORD OF A COMMIT THAT HAPPENED — `::record{sha=…}`. Separate from `showCommit` because
    // it reads with `--no-renames`: a record's files all have to OPEN, and a rename pathspec
    // (`{old => new}`) is a display string that no tree will answer to.
    commitRecord: async (sha) => hub().commitRecord(projectCode, { sha, root }),
    // UNDO — a SOFT reset to the commit's parent, so every change comes back staged and nothing
    // can be lost. Answers how many commits it took (a commit below the tip takes everything above
    // it) so the caller can say that before the press, not after.
    undoCommit: async (sha) => hub().undoCommit(projectCode, { sha, root }),
    // One file as it stood at that commit, with the commit's own changes as gutter marks. Never a
    // diff — the file itself, with the markers down the side.
    fileAtCommit: async (sha, path) => hub().fileAtCommit(projectCode, { sha, path, root }),
    gitState: async () => {
      const st = await hub().gitState(projectCode, { root });
      if (st && st.ok === false) throw new Error(st.error || "git did not run");
      return st;
    },
    // The branch-review verbs (::branch block, the nav's switcher). Same shape as everything
    // here: the hub answers, ok:false is thrown as the error it carries.
    branches: async () => {
      const r = await hub().branches(projectCode, { root });
      if (r && r.ok === false) throw new Error(r.error || "could not list branches");
      return r;
    },
    switchBranch: async ({ name } = {}) => {
      const r = await hub().switchBranch(projectCode, { name, root });
      // the refusal (dirty files, unknown branch) is the ANSWER — pass it through, do not throw
      return r;
    },
    // WHICH REPO OWNS A BRANCH. A lane row is drawn in the chat of the session that spawned it,
    // which is not necessarily the repo the lane worked in — so the row has to ask before it acts,
    // or it sends every git verb to the wrong repository. `projectCode` here is only the caller's
    // guess; the answer comes back with the real one.
    branchOwner: async ({ branch } = {}) => hub().branchOwner(projectCode, { branch, root }),
    worktrees: async () => {
      const r = await hub().worktrees(projectCode, { root });
      if (r && r.ok === false) throw new Error(r.error || "could not list worktrees");
      return r;
    },
    branchState: async ({ branch, base } = {}) => {
      const r = await hub().branchState(projectCode, { branch, base, root });
      if (r && r.ok === false) throw new Error(r.error || "could not read the branch");
      return r;
    },
    branchDiff: async ({ branch, base } = {}) => {
      const r = await hub().branchDiff(projectCode, { branch, base, root });
      if (r && r.ok === false) throw new Error(r.error || "could not diff the branch");
      return r;
    },
    // the user's cleanup — refusals pass through like switchBranch's: they are the answer
    removeWorktree: async ({ path, force } = {}) => hub().removeWorktree(projectCode, { path, force, root }),
    deleteBranch: async ({ name, force } = {}) => hub().deleteBranch(projectCode, { name, force, root }),
    // land: accept a reviewed branch onto the one you are standing on — a conflict is a refusal
    mergeBranch: async ({ branch } = {}) => hub().mergeBranch(projectCode, { branch, root }),
    // land from ON the branch: fast-forward the base up to here; non-ff is the refusal
    fastForward: async ({ branch, to } = {}) => hub().fastForward(projectCode, { branch, to, root }),
    // review-first accept: the branch's work arrives as uncommitted changes, his commit on top
    applyBranch: async ({ branch, base } = {}) => hub().applyBranch(projectCode, { branch, base, root }),
    // A BRING-IN HE DID HIMSELF, ON RECORD. The three accept verbs above change the tree and said
    // nothing about it, so a lane he landed had no receipt and the removal door later refused it for
    // lack of proof. Fire-and-forget by design: a receipt that failed to write must never make the
    // land look like it failed — the work is already in the tree by then.
    laneBroughtIn: async ({ branch, by } = {}) => hub().laneBroughtIn(projectCode, { branch, by, root }),
    changedFiles: async () => {
      const res = await hub().changedFiles(projectCode, { root });
      if (res && res.ok === false) throw new Error(res.error || "git did not run");
      // The panel reads `{ files: [{ path, status }] }` and keys rows on `status`; `partial` is what
      // lets a staged-then-edited file draw its second row instead of claiming to be fully staged.
      const files = ((res && res.files) || []).map((f) => ({ ...f, status: f.status || f.change || "modified" }));
      return { files };
    },
    getDiff: async ({ path, staged } = {}) => {
      const res = await hub().getDiff(projectCode, { path, staged, root });
      if (res && res.ok === false) throw new Error(res.error || "git did not run");
      return res;
    },
    stageFiles: async ({ paths, unstage } = {}) => {
      const res = await hub().stageFiles(projectCode, { paths, unstage, root });
      if (res && res.ok === false) throw new Error(res.error || "git did not run");
      return res;
    },
    // The HUB, like every other git verb — this one was still pointed at the shell (which has no
    // such verb), so "+ stage" on a hunk always failed. `content` is the rebuilt index copy.
    stageHunk: async ({ path, content } = {}) => {
      const res = await hub().stageHunk(projectCode, { path, content, root });
      if (res && res.ok === false) throw new Error(res.error || "git did not run");
      return res;
    },
    // Held on the shell side pending his word (write and destructive), so these stay on the hub.
    discardFiles: async ({ paths } = {}) => {
      const res = await hub().discardFiles(projectCode, { paths, root });
      if (res && res.ok === false) throw new Error(res.error || "discard failed");
      return res;
    },
    push: async () => {
      const res = await hub().push(projectCode, { root });
      if (res && res.ok === false) throw new Error(res.error || "push failed");
      return res;
    },
    fileHistory: async ({ path, limit } = {}) => {
      const res = await hub().fileHistory(projectCode, { path, limit, root });
      if (res && res.ok === false) throw new Error(res.error || "could not read that history");
      return res;
    },
    readSnapshot: async ({ path, sha } = {}) => {
      const res = await hub().readSnapshot(projectCode, { path, sha, root });
      if (res && res.ok === false) throw new Error(res.error || "could not read that snapshot");
      return res;
    },
    commit: async ({ message } = {}) => {
      const res = await hub().commit(projectCode, { message, root });
      if (res && res.ok === false) throw new Error(res.error || "commit failed");
      return res;
    },
  };
};

