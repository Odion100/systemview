import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCapability, useCapabilityState } from "../capabilities";
import { useMarkdownScope } from "../context";
import { openAddress } from "../openRef";
import { useInDocument, InEmbedProvider, EmbedPathProvider, useWouldCycle } from "../context";
import { parseFileSpec } from "./FileLink";
import CodeEditor from "../../CodeView/CodeEditor";
import DiffView from "../../DiffView/DiffView";
import RowMenu from "../../RowMenu/RowMenu";
import { changeMarksOf, hunksOf, stagedContentFor, fileGitState } from "../../CodeView/gitLines";
import { useCodeComments } from "../../CodeView/codeComments";
import { useEditorDark } from "../../CodeView/editorTheme";
import { machineFiles, isMachineAddress } from "../../../utils/hostFiles";
import Markdown from "../Markdown";
import { passageKey } from "../../../utils/readAloud";
import { subscribe as speechSubscribe, view as speechView } from "../../../molecules/SpeakReply/speechQueue";

// the two story-pane kinds a document was still missing: a FILE pane and a DIFF pane.
//
//   ::file[src/atoms/Markdown/registry.js#L20-46]   the file itself, at a line range
//   ::diff[cli/index.js]                            working copy vs git HEAD
//
// Same distinction `run` uses: the INLINE form (`:file[…]`) is a chip that points at the file, the
// BLOCK form (`::file[…]`) brings the file into the document. Same atoms the story panes render
// (CodeView / DiffView), so a document and a story show a file identically.
//
// ONE EMBED, TWO VIEWS. `::file` and `::diff` are the same block — the name only picks which view
// it OPENS in. Whoever is reading gets the Diff toggle out of the header, exactly like a file open
// in the codebase panel, so a diff someone embedded is never a dead end when you want the whole
// file (or the other way round). Nothing changes for whoever WRITES the document: both directives
// stay, both mean what they always meant.

const EXT_LANG = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript",
  json: "json", md: "markdown", markdown: "markdown",
  scss: "scss", css: "css", html: "html", yml: "yaml", yaml: "yaml",
  sh: "shell", py: "python", sql: "sql",
};
const langOf = (p) => EXT_LANG[(String(p).split(".").pop() || "").toLowerCase()] || "text";

// Same host rule as the file CHIP: the document's own service, then its project, then any connected
// file host — a help topic has no project of its own and should still be able to show a file.
// THE FILE HOST IS THE PROJECT, NOT A SERVICE. This used to hunt through connected services for one
// carrying a plugin — so an embed in a project whose services were down, or that never had any,
// simply refused to render. That is why a `::file[...]` block dropped into the chat showed nothing
// while the very same file was open in the code panel beside it. Files come from the hub now, which
// knows every project's folder; the only question left is which PROJECT the document belongs to.
function useFileHost(attrs, scope, machinePath) {
  const projectCode = machinePath ? "" : attrs.project || scope.projectCode;
  // ONE OBJECT PER PROJECT, not one per render. A fresh `{ projectCode }` every render gave the
  // comment store a fresh `Plugin` every render, which re-read the sidecar, which set state, which
  // rendered again — 6,500 readFile calls in five seconds, the page pinned at 100%, the box at a
  // load average of 600 (measured). The identity is the project; it changes when the project does.
  // A ~/ABSOLUTE PATH IS A MACHINE ADDRESS — the lane-worktree embeds in reports are
  // exactly this. The host says so instead of hunting a project that cannot hold the file.
  return useMemo(
    () => (machinePath ? { machine: true, projectCode: "" } : projectCode ? { projectCode } : null),
    [projectCode, machinePath],
  );
}

const Embed = ({ label, attrs = {}, opens }) => {
  const scope = useMarkdownScope();
  const inDoc = useInDocument();
  const rawSpec = label || attrs.path || "";
  const specPath = rawSpec ? parseFileSpec(rawSpec).path : "";
  const isMachinePath = isMachineAddress(specPath);
  // Both spellings, because both fire the reader (`readAloud.findVoicedFiles`) and a mark that
  // only knew one of them would call a voiced chip silent.
  const voiced = attrs.voice !== undefined || attrs.read !== undefined;
  const projectCode = attrs.project || scope.projectCode;
  const host = useFileHost(attrs, scope, isMachinePath);
  // THE CYCLE GUARD, read before anything renders: is this file already open above us?
  const wouldCycle = useWouldCycle(specPath);
  const [editorDark] = useEditorDark("docs");
  const raw = label || attrs.path || "";
  const { path, lines } = parseFileSpec(raw);
  // NEVER OPENS AS A DIFF — his rule, 2026-10-17: *"there's no reason to even show diffs because
  // all the files are ready. You can always click it if you want. It should never default to
  // diff."* `::diff` stays a legal name (documents already carry it) but the embed opens on the
  // file; the Diff button is the reader's, not the writer's.
  const [view, setView] = useState("file");
  // AN EMBEDDED `.md` IS A DOCUMENT, NOT A LISTING — his catch: "embedded markdown should be able to
  // show it in preview". A file open in the pane already opens rendered; the same file dropped into
  // a document showed its raw source, which is the one place markdown is worth LESS than its text.
  // Same remembered preference key the pane uses, because it is the file's preference, not the
  // surface's: flip it here and the pane agrees.
  const isMd = langOf(raw ? parseFileSpec(raw).path : "") === "markdown";
  const [mdPreview, setMdPreview] = useState(true);
  // Stamped with the file it belongs to, so a changed path reads as absent rather than showing the
  // previous file's body for a frame.
  const key = `${path}@${host ? host.projectCode : ""}`;
  useEffect(() => {
    if (!isMd) return;
    try {
      setMdPreview(localStorage.getItem(`sv.mdPreview.${path}`) !== "false");
    } catch {}
  }, [path, isMd]);
  // ONE FETCH PAIR SERVES BOTH SIDES: readFile is the content (and the honest "no such file"), and
  // getDiff carries HEAD + the index, which is what the stripes, the diff and the right-click menu
  // are all made of. Nothing extra is read when you press Diff.
  const [file, setFile] = useState(null);
  const [git, setGit] = useState(null);
  const [err, setErr] = useState({});
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState(null);

  // RFC-053 — the reader comes from the HOST, not from an import. Here that resolves through the
  // hub; in the browser it resolves through Electron; this block is identical in both.
  const files = useCapability("files");
  const filesState = useCapabilityState("files");
  const Plugin = useMemo(
    () => (host && host.machine ? machineFiles() : host && files ? files(host.projectCode) : null),
    [host, files],
  );
  const data = file && file.key === key ? file : null;
  const gitData = git && git.key === key ? git : null;
  const error = err.key === key ? err.file : null;
  const content = data ? data.content || "" : null;
  // A VOICED CHIP NEVER READS ITSELF — his rule, after three old chips read the backlog at him on
  // every refresh: *"I don't need it to try to read automatically on load at all."* The markdown is
  // the instruction, and it executes when the reply ARRIVES (the chat's reader) and when the reply
  // is PRESSED (SpeakReply replays the segments) — never when a chip merely renders. This component
  // keeps the follow (below) and the grip; it starts no audio.

  // THE DOCUMENT KEEPS UP WITH THE VOICE (his: *"will the document scroll to keep with the
  // highlight? Definitely should."*) — whoever is reading this file's passage (the chat's reader or
  // this chip), the queue carries file-absolute lines per position; this lights the covering block
  // INSIDE the embed and scrolls the embed's own box, never the page. Markdown preview only — the
  // rendered body carries data-md-start/end; plain text reads voice-only.
  const followRef = useRef(null);
  useEffect(() => {
    const key = passageKey(host.projectCode || host.machine || "", path, lines);
    const clear = () => {
      const box = followRef.current;
      if (box) box.querySelectorAll(".md-karaoke").forEach((el) => el.classList.remove("md-karaoke"));
    };
    const un = speechSubscribe(() => {
      const box = followRef.current;
      if (!box) return;
      const v = speechView();
      const raw = v.playing ? v.playing.position : null;
      // Two ways this file can be the one talking: its own queue item (arrival read, key match) or
      // inside a reply's replay, where the position carries `file:` instead (the markdown is the
      // instruction — a press replays the chip too).
      const mine = v.playing && (v.playing.key === key || (raw && raw.file === path));
      const pos = mine ? raw : null;
      clear();
      if (!pos || !pos.lines) return;
      const at = pos.lines[0];
      let best = null;
      let span = Infinity;
      box.querySelectorAll("[data-md-start]").forEach((el) => {
        const a = Number(el.getAttribute("data-md-start"));
        const b = Number(el.getAttribute("data-md-end")) || a;
        if (a <= at && at <= b && b - a < span) {
          best = el;
          span = b - a;
        }
      });
      if (best) {
        best.classList.add("md-karaoke");
        // IN-BOX ONLY. scrollIntoView climbs every scrollable ancestor, so a read dragged his chat
        // list back to the embed — *"I don't want to go back. Period."* The math below moves the
        // embed's own scrollbox and nothing else; if the embed is off his screen, it stays off.
        try {
          const boxR = box.getBoundingClientRect();
          const elR = best.getBoundingClientRect();
          if (elR.top < boxR.top || elR.bottom > boxR.bottom) {
            box.scrollTop += elR.top - boxR.top - Math.max(0, (boxR.height - elR.height) / 2);
          }
        } catch {}
      }
    });
    return () => {
      un();
      clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, lines && lines.join("-")]);

  // RESIZE BY PULLING THE BOTTOM (his). The body is height-capped and scrollable — which is also
  // what lets the karaoke-follow scroll INSIDE the embed instead of dragging the chat around — and
  // the grip under it drags the cap. Per-mount state: a size is a reading posture, not a document
  // property.
  const [bodyH, setBodyH] = useState(null);
  const dragRef = useRef(null);
  const startDrag = (e) => {
    e.preventDefault();
    const box = dragRef.current;
    const fromY = e.clientY;
    const fromH = box ? box.getBoundingClientRect().height : 420;
    const move = (ev) => setBodyH(Math.max(120, fromH + (ev.clientY - fromY)));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const base = gitData ? gitData.base : null;
  const index = gitData ? gitData.index : null;

  const load = useCallback(async () => {
    if (!Plugin) return;
    // The diff is best-effort: no git, no stripes, but the file still reads.
    const [f, g] = await Promise.all([
      Plugin.readFile({ path }).catch((e) => ({ __err: (e && e.message) || "could not read the file" })),
      // A HOST WITHOUT getDiff IS A NULL DIFF, NOT A DEAD EMBED — machineFiles() has no git, and
      // calling an undefined verb threw synchronously past the .catch, so the file never rendered
      // ("getDiff is not a function" under a spinner — his report, 2026-10-17).
      Plugin.getDiff ? Plugin.getDiff({ path }).catch(() => null) : Promise.resolve(null),
    ]);
    if (f && f.__err) setErr({ key, file: f.__err });
    else {
      setErr({});
      setFile({ key, ...f });
    }
    if (g) setGit({ key, base: g.base, index: g.index == null ? null : g.index });
  }, [Plugin, path, key]);

  useEffect(() => {
    // Name the project AND the way out. Every block takes `{project=…}`, which is exactly what
    // you want when the file lives in another repo — and not knowing that is what makes people
    // copy files into their own project just to get them on screen.
    if (!path || !host || !files) {
      // ABSENT IS NOT DENIED, and neither is "no project" — three different sentences, because
      // they mean three different things to whoever is reading the document.
      const noHost = !files
        ? filesState === "denied"
          ? "reading files isn't allowed here"
          : "this surface can't read files"
        : projectCode
        ? `no connected service in ${projectCode} can read files — name another with {project=…}`
        : "no file host";
      return setErr((prev) => (prev.key === key && prev.file === noHost ? prev : { key, file: noHost }));
    }
    if (data || error) return;
    load();
    // Primitives only: `data` is derived and gets a fresh identity every render, which would spin
    // the effect on each paint even though it has nothing left to fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !!data, !!error, load]);

  // Anyone else's git move — the nav staged something, the pane discarded something — moves these
  // stripes too. Same broadcast the open pane listens to.
  useEffect(() => {
    const onGit = () => load();
    window.addEventListener("sv:git", onGit);
    return () => window.removeEventListener("sv:git", onGit);
  }, [load]);

  // the same threads the pane shows, from the same sidecar. Reading and replying only:
  // starting one needs a right-click on the code, and in a document that right-click is the
  // document's.
  const { threads, addReply, removeThread } = useCodeComments(Plugin, path);
  const [commentsOn, setCommentsOn] = useState(false);
  const onComment = useMemo(() => ({ addReply, removeThread }), [addReply, removeThread]);

  const changeMarks = useMemo(() => changeMarksOf(base, index, content), [base, index, content]);
  const hunks = useMemo(() => hunksOf(base, index, content), [base, index, content]);
  const state = useMemo(() => fileGitState(base, index, content), [base, index, content]);

  // STAGE ONE RUN from inside a document — the same index-only move the open pane makes. Reading is
  // still reading: nothing here writes the working tree.
  const stageHunkAt = async (h, unstage) => {
    if (!Plugin || !Plugin.stageHunk)
      return setNote("this project's plugin predates line-level staging — restart the service");
    const built = stagedContentFor(h, { base, index, content, unstage });
    if (built.error) return setNote(built.error);
    setNote("");
    try {
      await Plugin.stageHunk({ path, content: built.content });
      await load();
      window.dispatchEvent(new CustomEvent("sv:git"));
    } catch (e) {
      setNote((e && e.message) || "could not stage those lines");
    }
  };

  const runGit = async (fn) => {
    setNote("");
    try {
      await fn();
      await load();
      window.dispatchEvent(new CustomEvent("sv:git"));
    } catch (e) {
      setNote((e && e.message) || "git said no");
    }
  };

// CLICK OPENS. NOTHING HERE IS A WEB LINK. His ruling, twice over: *"no more only revealing…
// that's been annoying to me"* and *"they're not real links — none of these are really supposed to
// be links."* Reveal-only made a reference into a gesture you had to follow up by hand, and with
// the chat panel over the navigator the gesture was invisible — indistinguishable from a dead
// control. And being a real `<a href>` is what let the browser treat an app affordance as a web
// link (that is how every same-origin link ended up in a new tab: RFC-051 round, ChatLink).
// So: a BUTTON that opens. ⌘-click still opens too — one behaviour, no modifier to learn.
  const open = () => {
    if (!host) return;
    // ONE OPENER — the header press hands its address over; normalisation happens in openAddress.
    openAddress({ projectCode: host.projectCode, machine: host.machine, path, language: langOf(path), lines, beside: inDoc });
  };

  // The same right-click the file has in the codebase panel, on the same file — same verbs, same
  // order, same two-step on anything destructive. YOU CANNOT DISCARD WHAT YOU HAVE STAGED: unstage
  // first, so discard only appears when there is an unstaged difference to throw away.
  //
  // IT LIVES ON THE FILE'S OWN CHROME, NOT THE WHOLE BLOCK. On the whole block it swallowed the
  // DOCUMENT's own right-click, and a code embed became the one place you could no longer wrap a
  // block or use the block menu — his catch, within a minute. The split is the honest one: the
  // chrome is the file, the text is the document.
  //
  // THE GUTTER IS CHROME TOO — his follow-up: "I can highlight the numbers on the corner of the
  // file, but I still can't right click to do the native file features." The line-number column is
  // the file's edge, not its prose, so right-clicking there is the file's menu, exactly like the
  // bar. Everything over the actual code still belongs to the document.
  const openMenu = (e) => {
    if (!host || !path) return;
    e.preventDefault();
    e.stopPropagation();
    const name = path.split("/").pop();
    const items = [
      { label: "Open", action: () => open({ metaKey: true }) },
    ];
    if (state && (state.unstaged || state.untracked) && Plugin && Plugin.stageFiles)
      items.push({ label: "Stage", action: () => runGit(() => Plugin.stageFiles({ paths: [path] })) });
    if (state && state.staged && Plugin && Plugin.stageFiles)
      items.push({ label: "Unstage", action: () => runGit(() => Plugin.stageFiles({ paths: [path], unstage: true })) });
    if (state && state.untracked && Plugin && Plugin.discardFiles)
      items.push({
        label: "Delete file",
        danger: true,
        confirm: `Delete ${name}? (kept in history)`,
        action: () => runGit(() => Plugin.discardFiles({ paths: [path] })),
      });
    else if (state && state.unstaged && Plugin && Plugin.discardFiles)
      items.push({
        label: "Discard changes",
        danger: true,
        confirm: `Throw away the unstaged changes to ${name}? (kept in history)`,
        action: () => runGit(() => Plugin.discardFiles({ paths: [path] })),
      });
    items.push({ label: "Copy path", action: () => navigator.clipboard && navigator.clipboard.writeText(path) });
    items.push({ label: "Copy name", action: () => navigator.clipboard && navigator.clipboard.writeText(name) });
    // THE MENU SAYS WHAT STATE THE FILE IS IN, so "why does this offer discard?" is answerable
    // from the screen.
    setMenu({ x: e.clientX, y: e.clientY, title: `${path}${state ? state.label : ""}`, items });
  };

  if (!path) return <div className="md-embed md-embed--dead">::{opens} — name a path</div>;
  // A FILE ALREADY OPEN ABOVE THIS ONE IS REFUSED, AND THE REFUSAL IS SHOWN. Rendering it would
  // render this embed again, and so on until the main thread is gone — measured once, as a
  // document carrying its own path for evidence. The author is told which file and why, because
  // that is the sentence that says what to fix; a silent drop would read as a broken reference.
  if (wouldCycle)
    return (
      <div className="md-embed md-embed--dead">
        ::{opens}[{specPath}] — already open above this one, so embedding it would never end. A
        document cannot quote itself; link it with a <code>:file</code> chip instead.
      </div>
    );
  const range = lines ? `:${lines[0]}${lines[1] !== lines[0] ? `-${lines[1]}` : ""}` : "";
  const diffOn = view === "diff";
  const changed = !!state && !!state.label;

  return (
    <div className={`md-embed md-embed--${view}`}>
      <div className="md-embed__head" onContextMenu={openMenu} title="Right-click this bar — or the line numbers — for the file's own menu">
        {/* ONE KIND: code. The badge names the pane, not which side of it you're looking at —
            outside, a file open in the panel doesn't rename itself when you press Diff either. */}
        <span className="md-embed__kind md-embed__kind--quiet">code</span>
        <button type="button" className="md-embed__title md-embed__title--link" onClick={open} title="Open it">
          {path}
          {range}
        </button>
        {/* VOICED, AND IT SAYS SO. The chip is the instruction to read this passage aloud, and a
            silent one is indistinguishable from an agent that never asked for a reading — which
            is exactly the ambiguity he hit: nothing was spoken and the document gave him no way
            to tell a missed parameter from a failed read. The mark is on the chip because the
            chip is what carries the instruction. */}
        {voiced && (
          <span className="md-embed__voiced" title="This passage is read aloud when the reply arrives, and again when its Listen is pressed">
            🔊 voiced
          </span>
        )}
        {/* The nav's changed dot, on the embed: this file differs from HEAD, and the menu says how. */}
        {changed && <span className="md-embed__dot" title={`This file is${state.label.replace(" · ", " ")}`} />}
        <span className="md-embed__scope">{host ? host.projectCode : ""}</span>
        {/* Only when there IS a conversation — an embed with nothing on it stays a plain embed. */}
        {threads.length > 0 && !diffOn && (
          <button
            type="button"
            className={`md-embed__view ${commentsOn ? "md-embed__view--on" : ""}`}
            title={`${threads.length} comment thread${threads.length === 1 ? "" : "s"} on this file`}
            onClick={() => setCommentsOn(!commentsOn)}
          >
            💬 {threads.length}
          </button>
        )}
        {isMd && !diffOn && (
          <button
            type="button"
            className={`md-embed__view ${mdPreview ? "md-embed__view--on" : ""}`}
            title={mdPreview ? "Showing it rendered — click for the source" : "Show it rendered"}
            onClick={() => {
              const next = !mdPreview;
              setMdPreview(next);
              try {
                localStorage.setItem(`sv.mdPreview.${path}`, String(next));
              } catch {}
            }}
          >
            {mdPreview ? "Source" : "Preview"}
          </button>
        )}
        {/* NO BUTTON WHERE NOTHING CAN DIFF — a machine file has no HEAD to stand against, and a
            toggle to an empty pane is a dead end wearing a control. */}
        {Plugin && Plugin.getDiff && (
          <button
            type="button"
            className={`md-embed__view ${diffOn ? "md-embed__view--on" : ""}`}
            title={diffOn ? "Showing the diff against HEAD — click for the file" : "Show what changed against HEAD"}
            onClick={() => setView(diffOn ? "file" : "diff")}
          >
            Diff
          </button>
        )}
      </div>
      {note && <div className="md-embed__note">{note}</div>}
      <div
        className="md-embed__file-body"
        ref={(el) => {
          followRef.current = el;
          dragRef.current = el;
        }}
        style={bodyH ? { maxHeight: bodyH } : undefined}
        // Only the line-number column — `closest` because the gutter is a stack of elements and the
        // thing under the pointer is usually the number itself, not the column.
        onContextMenu={(e) => {
          if (e.target && e.target.closest && e.target.closest(".cm-gutters")) openMenu(e);
        }}
      >
        {error ? (
          <div className="report-chart-empty">{error}</div>
        ) : content === null ? (
          <div className="report-chart-empty">loading…</div>
        ) : diffOn ? (
          base === content ? (
            <div className="report-chart-empty">no change against HEAD</div>
          ) : (
            // `base` is the git-HEAD version, `content` the working file — the same fields a story's
            // diff pane passes. READ-ONLY here, unlike that pane: a document is something you read,
            // and editing a file by accident while scrolling past a diff is nobody's intent. Click
            // the path to open it properly if you mean to change it.
            <DiffView
              base={base || ""}
              head={content}
              language={data.language || langOf(path)}
              dark={editorDark}
            />
          )
        ) : isMd && mdPreview ? (
          // RENDERED, and read-only like everything else in an embed: no `onSourceChange`, so a
          // checklist here shows its state without writing to his file behind his back. Open it
          // properly (click the path) to change it.
          <div className={`md-view md-view--${editorDark ? "dark" : "light"}`}>
            {/* AND MARKED AS A QUOTATION, which is the other half of read-only: a registration leaf
                in these lines must RENDER without acting, because it is another document's identity
                being shown, not this one's. */}
            <InEmbedProvider>
              {/* AND THIS FILE JOINS THE ANCESTOR SET, so a `::file` nested inside the markdown we
                  are about to render can see that it would be reopening something already open. */}
              <EmbedPathProvider path={path}>
                <Markdown
                  dark={editorDark}
                  scope={{ projectCode: host ? host.projectCode : projectCode, serviceId: host ? host.serviceId : null }}
                  commentKey={`file-${path}`}
                >
                  {content}
                </Markdown>
              </EmbedPathProvider>
            </InEmbedProvider>
          </div>
        ) : (
          // The EDITOR, held read-only — that's what carries the change stripes, the panel a stripe
          // opens and the per-run staging. CodeView has none of that, and a file in a document was
          // the only place left where you couldn't see what had changed.
          <CodeEditor
            value={content}
            language={data.language || langOf(path)}
            dark={editorDark}
            readOnly
            focusLines={lines || null}
            changeMarks={changeMarks}
            hunks={hunks}
            onStageHunk={stageHunkAt}
            // the file's threads, read and replied to from inside the document. Same
            // sidecar the pane writes, so a conversation started in one is the same conversation in
            // the other. Writing a NEW one stays in the pane: the body's right-click belongs to the
            // document here, and that's the only way in.
            comments={threads}
            commentsOn={commentsOn}
            onComment={onComment}
          />
        )}
      </div>
      {isMd && mdPreview ? (
        <div className="md-embed__grip" title="Drag to resize" onPointerDown={startDrag} />
      ) : null}
      <RowMenu menu={menu} onClose={() => setMenu(null)} />
    </div>
  );
};

export const FileEmbed = (props) => <Embed {...props} opens="file" />;
export const DiffEmbed = (props) => <Embed {...props} opens="diff" />;
