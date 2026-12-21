import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { capFrom, readMax, writeMax, DEFAULT_MAX, MIN_CAP } from "../../pages/SystemView/tabsStore";
import ServiceContext from "../../ServiceContext";
import { hostFiles, machineFiles } from "../../utils/hostFiles";
import CodeEditor from "../../atoms/CodeView/CodeEditor";
import { changeMarksOf, hunksOf, stagedContentFor } from "../../atoms/CodeView/gitLines";
import { useCodeComments } from "../../atoms/CodeView/codeComments";
import { importBlocks, kindOfLine, originalName } from "../../atoms/CodeView/codeNav";
import RowMenu from "../../atoms/RowMenu/RowMenu";
import OwnerCrumb from "../../atoms/OwnerCrumb/OwnerCrumb";
import DiffView from "../../atoms/DiffView/DiffView";
import { useEditorDark, EditorThemeToggle } from "../../atoms/CodeView/editorTheme";
import Markdown from "../../atoms/Markdown/Markdown";
import { kindBadge } from "../../atoms/Markdown/registrationLeaf";
import { getAgent } from "../../utils/hub";
import { MarkdownScopeProvider } from "../../atoms/Markdown/context";
import { MarkdownCapabilitiesProvider } from "../../atoms/Markdown/capabilities";
import { systemviewCapabilities } from "../../markdownCapabilities";
import { renderChatMessage } from "../AgentChat/AgentChat";
import "./styles.scss";
import { markTerm } from "../../utils/markTerm";

// the CODE center. EDIT-FIRST: every file opens straight into the CM6 editor (the inversion
// of the read-first namespace lens). `.md` gets a Preview toggle in the header (edit ⇄ rendered,
// remembered per file). Save = the plugin's writeFile; dirty state shows until saved (⌘S / Ctrl+S or
// the Save button). Bytes come from the codebase's file host at render time — locators, not copies.

const CLASSNAME = "code-pane";

// WHERE YOU CAME FROM. Following an import, a search result or a trace hop is now one click, so
// coming BACK has to be one click too — and "reach for the browser's button at the top of the
// screen" is not that (his words). This is a trail of the files THIS PANE opened, kept outside the
// component because the pane is remounted for every file; it never leaves the app, and the button
// can say the name of the file it will take you to.
const stack = [];
let at = -1;
// Which button caused the next arrival, so the effect knows it is a MOVE along the stack rather than
// a new place to remember. Without it, pressing back would push where you came from all over again.
let moving = null;
const sameFile = (a, b) => a && b && a.path === b.path && a.projectCode === b.projectCode;

// HOW LONG THE TAB CAP WAITS FOR HIM TO FINISH TYPING. Long enough to get a second digit out —
// the whole reason this delay exists is that `1` is a legal cap and also the first half of `15`,
// and applying it trims the window irreversibly. Blur and Enter commit at once, so the wait is
// only ever paid by somebody who typed and then sat still.
const CAP_SETTLE = 900;

const CodePane = ({ file, onClose }) => {
  // DEGRADE, DON'T THROW, IN A HOST THAT SUPPLIES LESS (RFC-080). CodePane now travels — a floating
  // chat opens it in any host, where the ServiceContext may be an empty floor with no
  // `connectedServices`. Defaulting to [] here lets the pane render (and show "could not read file")
  // instead of crashing on `.length`; in SystemView's own window this is always a populated array,
  // so the default never fires there.
  const { connectedServices = [] } = useContext(ServiceContext) || {};
  const [content, setContent] = useState(null); // null = loading
  const [savedContent, setSavedContent] = useState(null);
  const [error, setError] = useState("");
  // AN ACTION'S FAILURE IS A LINE, NOT A BLANK FILE. `error` above means "this file could not be
  // shown" and hides the editor; a stage that failed is not that (his report: "the file goes blank,
  // can't read anymore"). Staging errors get their own line under the file.
  const [stageError, setStageError] = useState("");
  const [saving, setSaving] = useState(false);
  // THE PATH ALWAYS KNOWS; THE ROW SOMETIMES DOESN'T. This trusted `file.language`, which the file
  // TREE sets — but a file opened from the CHANGES list comes from `changedFiles`, whose rows carry
  // `path`/`status` and no language at all. So the same document opened from the tree rendered, and
  // opened from the changes list showed raw markdown. On a repo with forty changes that is where you
  // open things from, which is why it read as "preview disappeared".
  // THE PATH WINS WHEN THE PATH KNOWS. This trusted `language` FIRST, so one stored file object
  // carrying the wrong language rendered a .js through the markdown renderer — and because the tab
  // strip and `sv.codeFile` REMEMBER that object, it stayed wrong across restarts with nothing on
  // screen to explain it. An extension is a fact; `language` is a row someone filled in. Believe the
  // fact, and fall back to the row only where there is no extension to read.
  const ext = /\.([A-Za-z0-9]+)$/.exec(file.path || "");
  const isMd = ext ? /^mdx?$/i.test(ext[1]) : file.language === "markdown";
  // AN IMAGE IS NOT TEXT. Opening a .png from the tree read its bytes as a string and printed them
  // into the editor. The bytes never had to travel that way: the hub already serves repo files raw
  // at /sv-raw for the ::image block, so the pane just points an <img> at the same route — no read,
  // no base64, no megabyte of mangled binary through the service call.
  const isImage = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(file.path || "");
  // OPENED FROM A COMMIT RECORD. `file.sha` means this is the file AS IT STOOD at that commit, not
  // the working copy — same pane, same display, a different version loaded. It is read-only (the
  // past does not take edits), the freshness pulse does not touch it (a commit is immutable), and
  // its gutter stripes mark what THAT commit changed. The sha chip in the header drops back to live.
  const atCommit = !!file.sha;
  // Markdown opens in PREVIEW by default (the rendered document) — the per-file memory now stores
  // the opt-OUT, so only an explicit flip to Edit sticks.
  const [preview, setPreview] = useState(
    () => isMd && localStorage.getItem(`sv.mdPreview.${file.path}`) !== "false",
  );
  // Theme GROUPS by content: md files follow the docs family, code files the code family, diff the diff family.
  const [codeDark] = useEditorDark("code");
  const [docsDark] = useEditorDark("docs");
  const [diffDark] = useEditorDark("diff");

  // Git diff: `hasDiff` = the file differs from HEAD (the nav's orange dot, answered here);
  // `diffMode` flips the body to the side-by-side DiffView; `diffData` is fetched on entry.
  const [hasDiff, setHasDiff] = useState(false);
  // DIFF IS A MODE, NOT A PER-FILE CHOICE. Flip it once and the next file you open comes up as a
  // diff too — when it has one. It used to reset on every file, so a pass through five changed
  // files was five identical clicks.
  const [diffMode, setDiffMode] = useState(
    () => localStorage.getItem("sv.diffMode") === "true",
  );
  const [diffData, setDiffData] = useState(null);
  // base = the file at HEAD. Fetched for any changed file, not just on entering diff, because the
  // PLAIN view now marks its changed lines too.
  const [base, setBase] = useState(null);
  // The STAGED copy (git show :path). null = no index entry at all (untracked).
  const [index, setIndex] = useState(null);
  // The pane's EFFECTIVE theme + which family its header toggle flips.
  const themeScope = diffMode ? "diff" : isMd ? "docs" : "code";
  const editorDark = diffMode ? diffDark : isMd ? docsDark : codeDark;

  // THE FILE BELONGS TO A PROJECT, NOT TO A SERVICE. This looked up the exact SERVICE the file was
  // opened from and refused to read anything without it — so clicking a file in a project whose
  // services are down opened nothing at all, on a folder sitting right there on disk. Files come
  // from the hub now; the project code is the whole address.
  // A MACHINE FILE: absolute path, no project. It needs no host and must not be closed
  // for lacking one; everything a project enriches (git, comments, history) renders ABSENT below,
  // never broken.
  const isMachine = !!file.machine;
  // THE BADGE SAYS WHAT THE REGISTRY SAYS. The row is fetched, never derived from the text — a
  // document that merely CONTAINS a leaf (a skill showing one as an example) is not that kind, and
  // the registry is the one place that knows the difference. Re-asked when the saved content
  // changes, because a save is what registers a fresh leaf — a beat late is fine, wrong is not.
  const [registered, setRegistered] = useState(null);
  useEffect(() => {
    let dead = false;
    setRegistered(null);
    const agent = getAgent();
    if (isMachine || !agent || !agent.documentsRegistry || !/\.mdx?$/i.test(file.path || "")) return undefined;
    Promise.resolve(agent.documentsRegistry({ projectCode: file.projectCode || undefined }))
      .then((rows) => {
        if (dead) return;
        const row = (rows || []).find((r) => r && r.path === file.path) || null;
        setRegistered(row ? { kind: row.kind, id: row.id } : null);
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, [file.path, file.projectCode, isMachine, savedContent]);
  const badge = useMemo(() => kindBadge({ registered, machine: isMachine }), [registered, isMachine]);
  const host = isMachine ? { machine: true } : file.projectCode ? { projectCode: file.projectCode } : null;
  // The open file's codebase disconnected/was deleted → close the pane instead of sitting on a dead
  // error. Guarded on connectedServices being loaded (empty at boot ≠ gone).
  useEffect(() => {
    if (!host && onClose) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, connectedServices.length]);
  // Memoized because the comment store keys its load on it — an identity that changed every render
  // would re-read the sidecar every render.
  const Plugin = useMemo(
    () =>
      isMachine ? machineFiles() : host ? hostFiles(host.projectCode) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isMachine, host && host.projectCode],
  );

  useEffect(() => {
    setContent(null);
    setSavedContent(null);
    setError("");
    setPreview(isMd && localStorage.getItem(`sv.mdPreview.${file.path}`) !== "false");
    // The MODE survives the file change (that's the point of it); its DATA does not.
    setDiffData(null);
    setHasDiff(false);
    setBase(null);
    setIndex(null);
    // No host yet ≠ no access: on a refresh this effect fires before the services have connected.
    // Stay in the loading state — `!!host` in the deps re-runs the load the moment the host arrives
    // (and the auto-close effect above handles a host that's genuinely gone).
    if (!host) return undefined;
    // An image is fetched by the <img> tag, not read into state — don't pull the bytes twice.
    if (isImage) {
      setContent("");
      setSavedContent("");
      return undefined;
    }
    let live = true;
    (async () => {
      try {
        // THE FILE AT A COMMIT — one call answers everything the pane needs: the content as it stood
        // at `sha`, and `parent` (one commit earlier) as the base the gutter stripes diff against, so
        // the same change-mark pipeline the working copy uses marks exactly what THIS commit changed.
        if (atCommit && Plugin.fileAtCommit) {
          const r = await Plugin.fileAtCommit(file.sha, file.path);
          if (!live) return;
          if (r && r.ok === false) {
            setError(r.error || `could not read ${file.path} at ${String(file.sha).slice(0, 8)}`);
            return;
          }
          const body = (r && r.gone) ? "" : (r && r.content) || "";
          setContent(body);
          setSavedContent(body);
          const parent = r && r.parent != null ? r.parent : null;
          setBase(parent);
          setIndex(null); // a commit has no index — its stripes are parent → this commit, nothing staged
          setHasDiff(parent != null && parent !== body);
          setDiffData(parent != null ? { base: parent, language: langFor(file.path) } : null);
          return;
        }
        const res = await Plugin.readFile({ path: file.path });
        if (!live) return;
        setContent(res.content);
        setSavedContent(res.content);
        try {
          const ch = Plugin.changedFiles ? await Plugin.changedFiles() : null;
          const changed = !!(ch && ch.files && ch.files.some((f) => f.path === file.path));
          if (!live) return;
          setHasDiff(changed);
          // One extra call, only for a file that actually differs: it feeds BOTH the edge marks in
          // the plain view and the diff view if the mode is on, so nothing is fetched twice.
          if (changed) {
            const d = await Plugin.getDiff({ path: file.path });
            if (!live) return;
            setBase(d.base);
            setIndex(d.index == null ? null : d.index);
            setDiffData(d);
          }
        } catch {}
      } catch (e) {
        if (live) setError(e.message || "could not read file");
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.projectCode, file.serviceId, file.path, file.sha, !!host]);

  // THE WINDOW KEEPS ITSELF FRESH — his rule, said with heat about this exact pane: *"whenever you
  // change something like system context, I always have to refresh the fucking page… We should be
  // watching it for changes."* A slow pulse re-reads the open file and adopts the disk ONLY when
  // the pane is clean (content === savedContent) — unsaved text outranks the disk until he saves or
  // reverts, so nothing he typed can ever be swapped out from under him. Page-visible only, 4s, one
  // small read per open tab: the 154%-CPU scar (a read per browser event) is why this is a pulse
  // and not a listener on everything.
  const freshRef = useRef({ content, savedContent });
  useEffect(() => { freshRef.current = { content, savedContent }; });
  useEffect(() => {
    // A commit is immutable, so there is nothing to re-read — and reading the working copy here
    // would quietly swap the historical content for today's under a header that still names the sha.
    if (!host || isImage || atCommit) return undefined;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible") return;
      const { content: cur, savedContent: saved } = freshRef.current;
      if (cur == null || cur !== saved) return; // loading, or dirty — the disk waits
      busy = true;
      try {
        const res = await Plugin.readFile({ path: file.path });
        const now = freshRef.current;
        // re-check cleanliness AFTER the await — he may have typed while the read was in flight
        if (res && typeof res.content === "string" && res.content !== now.savedContent && now.content === now.savedContent) {
          setContent(res.content);
          setSavedContent(res.content);
          // the stripes follow the disk the same way the loader's do
          try {
            const ch = Plugin.changedFiles ? await Plugin.changedFiles() : null;
            const changed = !!(ch && ch.files && ch.files.some((f) => f.path === file.path));
            setHasDiff(changed);
            if (changed) {
              const d = await Plugin.getDiff({ path: file.path });
              setBase(d.base);
              setIndex(d.index == null ? null : d.index);
              setDiffData(d);
            } else {
              setBase(null);
              setIndex(null);
              setDiffData(null);
            }
          } catch {}
        }
      } catch {}
      busy = false;
    };
    const t = setInterval(tick, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, !!host, isImage, atCommit]);

  // Which lines differ from HEAD, recomputed against what's on screen — so a line you just typed
  // marks itself without saving first. Cheap: trimmed prefix/suffix, then LCS on what's left.
  // The arithmetic itself lives in gitLines.js, shared with the file embeds in a document.
  const changeMarks = useMemo(() => changeMarksOf(base, index, content), [base, index, content]);
  const hunks = useMemo(() => hunksOf(base, index, content), [base, index, content]);

  // STAGE JUST THIS RUN, not the whole file.
  const stageHunkAt = async (h, unstage) => {
    // SAY WHY when nothing happens. Every one of these used to be a silent return, which is how a
    // button that did nothing looked identical to a button that was broken.
    if (!Plugin) return setStageError("no file host for this project");
    if (!Plugin.stageHunk) return setStageError("this project's file host can't stage hunks");
    if (content == null) return;
    const built = stagedContentFor(h, { base, index, content, unstage });
    if (built.error) return setStageError(built.error);
    const out = built.content;
    setStageError("");
    try {
      await Plugin.stageHunk({ path: file.path, content: out });
      // Re-read rather than assume: the index is git's now, not ours.
      const d = await Plugin.getDiff({ path: file.path });
      setBase(d.base);
      setIndex(d.index == null ? null : d.index);
      // Tell the rest of the window. Staging here used to leave the nav on the old state until
      // something forced it — his report: "I had to unstage and stage it just for it to kick in".
      window.dispatchEvent(new CustomEvent("sv:git"));
    } catch (e) {
      setStageError(e.message || "could not stage those lines");
    }
  };

  // …and listen for everyone else's. Staging from the nav has to move these stripes too.
  useEffect(() => {
    const onGit = async () => {
      if (!Plugin || !hasDiff) return;
      try {
        const d = await Plugin.getDiff({ path: file.path });
        setBase(d.base);
        setIndex(d.index == null ? null : d.index);
      } catch {}
    };
    window.addEventListener("sv:git", onGit);
    return () => window.removeEventListener("sv:git", onGit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, hasDiff, !!host]);

  // Entering diff mode fetches a FRESH base/head (edits + saves since the last look must show).
  // The choice is a MODE and it sticks — leaving it off for the next file is what made this five
  // clicks for five files.
  const toggleDiff = async () => {
    if (diffMode) {
      localStorage.setItem("sv.diffMode", "false");
      return setDiffMode(false);
    }
    try {
      const d = await Plugin.getDiff({ path: file.path });
      setDiffData(d);
      setBase(d.base);
      setIndex(d.index == null ? null : d.index);
      setDiffMode(true);
      localStorage.setItem("sv.diffMode", "true");
    } catch (e) {
      setError(e.message || "could not load diff");
    }
  };

  const dirty = content !== null && content !== savedContent;

  // Doc undo: `conflict` = someone else saved since this tab loaded (the write was refused, their
  // version is in conflict.current); `hist` = the History dropdown ({loading, snaps}) or null.
  const [conflict, setConflict] = useState(null);
  const [hist, setHist] = useState(null);

  const save = useCallback(async (force) => {
    if (!Plugin || content === null) return;
    setSaving(true);
    try {
      // `base` = what this tab loaded — the plugin refuses the write if the disk moved meanwhile
      // (stale-tab guard). `force` resends without base after the human chose to overwrite.
      const res = await Plugin.writeFile(
        force ? { path: file.path, content } : { path: file.path, content, base: savedContent },
      );
      if (res && res.conflict) {
        setConflict(res);
      } else {
        setSavedContent(content);
        setConflict(null);
        setError("");
      }
    } catch (e) {
      setError(e.message || "save failed");
    }
    setSaving(false);
  }, [Plugin, content, file.path, savedContent]);

  const openHistory = async () => {
    if (!Plugin || !Plugin.fileHistory) return; // a machine file has no snapshot store — the button is absent too
    if (hist) return setHist(null);
    setHist({ loading: true, snaps: [] });
    try {
      const h = await Plugin.fileHistory({ path: file.path });
      setHist({ loading: false, snaps: h.snaps || [] });
    } catch (e) {
      setHist(null);
      setError(e.message || "could not load history");
    }
  };
  // Restoring is a normal write of the snapshot's content — the current version gets snapshotted
  // first (server-side), so undoing an undo is just another restore.
  const restoreSnap = async (ts) => {
    try {
      const snap = await Plugin.readSnapshot({ path: file.path, ts });
      await Plugin.writeFile({ path: file.path, content: snap.content });
      setContent(snap.content);
      setSavedContent(snap.content);
      setConflict(null);
      setHist(null);
      setError("");
    } catch (e) {
      setError(e.message || "restore failed");
    }
  };
  const ago = (ts) => {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
  };

  // ⌘S / Ctrl+S saves while the pane is mounted.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const togglePreview = () => {
    const next = !preview;
    setPreview(next);
    localStorage.setItem(`sv.mdPreview.${file.path}`, String(next));
  };

  // COMMENTS SHOW BY DEFAULT. They were hidden until you asked, and the cost of that was
  // writing one, refreshing, and finding it closed — "I hate the fucking refreshing it closed if I
  // just made a comment". They're his notes on his file; they should be on the page.
  const [commentsOn, setCommentsOn] = useState(true);
  const [draft, setDraft] = useState(null); // the range being written about
  const [compose, setCompose] = useState(null); // { id, record } — the comment being added to
  // Which comments are flipped AGAINST the file's default — held here, not in the editor, because
  // the editor is rebuilt whenever the theme changes and that used to close them all on a flip.
  const [openComments, setOpenComments] = useState([]);
  const toggleComment = useCallback(
    (id) => setOpenComments((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])),
    [],
  );
  const [clearArmed, setClearArmed] = useState(false);
  // THE COG — his ask, in his words: "files need a cog icon for things like search, shortcuts and
  // stuff". The same gear the terminal has, on the file: the keys this pane answers to (which were
  // invisible the moment they were built) and the searches it remembers, which had no home either.
  const [cog, setCog] = useState(false);
  // HOW MANY TABS MAY BE OPEN — his ask, and he named the place: *"on top of every document is a
  // cog right next to the light dot controls… just throw it in there."*
  //
  // It lives per PROJECT, beside the searches this cog already remembers per project, because a
  // sensible number for a repo he is reading through is not the number for one he is building in.
  // THE TYPED VALUE IS HELD AS A STRING AND COMMITTED SEPARATELY — his bug, 2026-11-12: *"I only
  // got one open. I try to open another tab and it's switching."*
  //
  // This input wrote on EVERY KEYSTROKE, and the comment beside it claimed that was the honest
  // thing to do. It is not. `writeMax` TRIMS the window as it saves, and typing `15` passes
  // through `1` — so reaching for a cap of fifteen closed every document but the one he was
  // looking at, on the first digit, with nothing to undo it. After that every open evicted the
  // last tab, which from the strip reads exactly as a tab SWITCHING instead of opening. The
  // intermediate state of a number input is not a setting anybody chose.
  //
  // So: `capDraft` is what he is typing and `maxTabs` is what is actually in force (the hint reads
  // the latter, so it never describes a rule that is not applied yet). The draft commits on a
  // pause, on blur, or on Enter — and an EMPTY field commits nothing, because `Number("") || 0` is
  // 0, 0 means no cap, and silently turning the limit off because he selected the text to retype
  // is the same fault wearing the opposite sign.
  const [maxTabs, setMaxTabs] = useState(() => readMax());
  const [capDraft, setCapDraft] = useState(() => String(readMax()));
  useEffect(() => {
    const at = readMax();
    setMaxTabs(at);
    setCapDraft(String(at));
  }, [file.projectCode]);
  const capTimer = useRef(0);
  useEffect(() => () => clearTimeout(capTimer.current), []);
  const commitCap = useCallback((raw) => {
    const n = capFrom(raw);
    if (n === null) return;
    const at = writeMax(file.projectCode || "", n);
    setMaxTabs(at);
    setCapDraft(String(at));
  }, [file.projectCode]);
  const typeCap = useCallback((raw) => {
    setCapDraft(raw);
    clearTimeout(capTimer.current);
    capTimer.current = setTimeout(() => commitCap(raw), CAP_SETTLE);
  }, [commitCap]);
  const settleCap = useCallback((raw) => {
    clearTimeout(capTimer.current);
    commitCap(raw);
  }, [commitCap]);
  // ONE SEARCH THAT ALSO TRACES CODE. The term is the pane's, not the editor's, because it has to
  // SURVIVE THE FILE — his ask: "the search follows you if you navigate to another file". Kept per
  // project, so opening the next file already has it running.
  const [term, setTerm] = useState(() => {
    try {
      return localStorage.getItem(`sv.codeSearch.${file.projectCode}`) || "";
    } catch {
      return "";
    }
  });
  const [hits, setHits] = useState([]);
  // ARRIVING FROM A SEARCH MARKS WHAT YOU SEARCHED. His: *"if you search something and it's in the
  // file, when you click on that file in the panel, that file should pop up in the tabs with the
  // selections on those searched areas."* `term` already drives the editor's marking (`search=`
  // below), so the whole of it is putting the nav's term into `term` on arrival.
  //
  // AN EFFECT, NOT A SEED. `term` is seeded once from localStorage, and by the time a file opens
  // this pane is usually already mounted — a one-shot initializer cannot see a term that arrives
  // later, which is the same shape of bug as a tile reading persisted state before its rows exist.
  //
  // IT DOES NOT CLOBBER A TERM YOU TYPED. Only an incoming `find` that differs sets it, so opening
  // a second file from the same search is not a write, and a file opened with no `find` leaves
  // whatever you are searching alone.
  useEffect(() => {
    const incoming = String(file.find || "");
    if (!incoming || incoming === term) return;
    setTerm(incoming);
    try {
      localStorage.setItem(`sv.codeSearch.${file.projectCode}`, incoming);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.find, file.path]);
  // THE 💬 IN THE HEADER IS A LIST, not a switch. "you can click on them and go straight to
  // those lines, you can delete them on the side, you can clear all of them": one row per comment,
  // the row takes you there, the × on it deletes that one, clear-all sits at the bottom instead of
  // being its own control up in the corner.
  const [listOpen, setListOpen] = useState(false);
  // The range a list row asked for. It carries a counter so clicking the SAME row twice jumps twice
  // — the editor keys its centring on the range, and a repeat of the same two numbers is not a change.
  const [jump, setJump] = useState(null);
  // THE POINTED-AT RANGE HAS TO BE DISMISSABLE. `#L17-40` (or an agent pointing you somewhere) marks
  // those lines and they stayed marked with nothing to press — "you can't unselect". So the range
  // says what it is and carries its own ×, and clearing it also takes `flines` out of the address so
  // the URL matches what you are looking at.
  // Every file the pane shows is pushed once; opening the SAME file again (a new line range, say)
  // is not a step in the trail.
  const here = { path: file.path, projectCode: file.projectCode, serviceId: file.serviceId, language: file.language };
  const [, setNav] = useState(0); // the setter only: just to re-render the two buttons when the stack moves
  useEffect(() => {
    if (sameFile(stack[at], here)) return; // same file again (a new line range) is not a step
    if (moving) {
      moving = null; // the cursor was already moved by the button that sent us here
    } else {
      // A NEW PLACE retires whatever was ahead — the same rule every back/forward pair has ever had.
      stack.splice(at + 1);
      stack.push(here);
      at = stack.length - 1;
    }
    setNav((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.projectCode]);
  const backTo = at > 0 ? stack[at - 1] : null;
  const fwdTo = at >= 0 && at < stack.length - 1 ? stack[at + 1] : null;
  const step = useCallback((d) => {
    const to = stack[at + d];
    if (!to) return;
    at += d;
    moving = true;
    window.dispatchEvent(new CustomEvent("sv:openFileInNav", { detail: to }));
  }, []);

  const [rangeOff, setRangeOff] = useState(false);
  useEffect(() => {
    setRangeOff(false);
  }, [file.path, String(file.lines)]);
  const shownRange = !rangeOff && !jump && file.lines && file.lines[0] ? file.lines : null;
  const clearRange = useCallback(() => {
    setRangeOff(true);
    setJump(null);
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("flines")) {
        u.searchParams.delete("flines");
        window.history.replaceState(window.history.state, "", u.toString());
      }
    } catch {}
  }, []);
  // THE BAR BELONGS TO THE EDITOR. A markdown file opens RENDERED and a changed file can be showing
  // the side-by-side diff — in both, the box was drawn over a surface it cannot search, which is a
  // box that does nothing (his catch: "the search shows over markdown documents and it doesn't
  // work"). Flip that .md to Edit and it comes back, because then there is something to search.
  const editorShowing = !isImage && !error && content !== null && !(diffMode && diffData) && !(preview && isMd);
  // WHICH definition you are on. "1 def" is not a label, it is the way to it — press it and you are
  // there; press it again and you are on the next one, when there is more than one.
  const [defAt, setDefAt] = useState(0);
  // ...and a walker over EVERY instance, which is the other half of reading a search: ‹ › steps
  // through them in order and wraps, the same gesture the changes already have.
  const [hitAt, setHitAt] = useState(-1);
  useEffect(() => {
    setDefAt(0);
    setHitAt(-1);
  }, [term, file.path]);
  // THE PAY-OFF. Hits arrive a render after the term is set, and an empty set can simply mean the
  // editor has not marked them yet — so nothing is decided until there IS something to decide on.
  useEffect(() => {
    if (!wantDef.current || wantDef.current !== term || !hits.length) return;
    const defs = hits.filter((h) => h.def);
    wantDef.current = null;
    if (!defs.length) return; // searched, found instances, none of them a declaration — stay put
    setDefAt(1); // pressing `1 def` next goes to the SECOND one, not back to this
    setJump([defs[0].line, defs[0].line, Date.now()]);
  }, [hits, term]);
  const stepHit = useCallback(
    (d) => {
      if (!hits.length) return;
      const next = (hitAt + d + hits.length + (hitAt < 0 && d < 0 ? 1 : 0)) % hits.length;
      const i = hitAt < 0 && d > 0 ? 0 : next;
      setHitAt(i);
      setJump([hits[i].line, hits[i].line, Date.now()]);
    },
    [hits, hitAt],
  );
  // THE GLOBAL HALF. Never automatic: a search across every file on every keystroke is a service
  // call per letter. One press, and what comes back is grouped by file with the definition-looking
  // lines on top — the same heuristic the in-file marks use, so the two halves agree.
  const [wide, setWide] = useState(null); // null = never asked · "loading" · { groups, truncated }
  // THE SAME THREE FLAGS THE SIDE PANEL HAS, AND REMEMBERED THE SAME WAY — per project, because
  // how you hunt in a repo you are reading is not how you hunt in one you are building.
  //
  // ALL THREE START OFF, EXACTLY AS THE PANEL DOES. The first cut started whole-word ON, reasoning
  // that it was already hard-coded on here and that flipping it would change the meaning of every
  // search he had run from a file pane. That reasoning cost the change its whole point: with the
  // default unchanged the results were identical, so there was nothing to see, and his read was
  // *"I know you didn't update it still… this ain't resolving yet nicely."* He asked for the same
  // search as the side panel; the panel starts all three off, and preserving an old default is not
  // a thing he asked to preserve.
  const flagKey = `sv.codeSearch.flags.${file.projectCode}`;
  const [flags, setFlags] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(flagKey) || "null");
      if (raw && typeof raw === "object") return { matchCase: !!raw.matchCase, rxMode: !!raw.rxMode, wholeWord: !!raw.wholeWord };
    } catch {}
    return { matchCase: false, rxMode: false, wholeWord: false };
  });
  const { matchCase, rxMode, wholeWord } = flags;
  const toggleFlag = useCallback(
    (name) =>
      setFlags((cur) => {
        const next = { ...cur, [name]: !cur[name] };
        try {
          localStorage.setItem(flagKey, JSON.stringify(next));
        } catch {}
        return next;
      }),
    [flagKey],
  );
  // Across the project a line is judged on its own (search returns lines, not files), so the shared
  // line rule is the right one here — the multi-line import case is what the OPEN file is for.
  const KIND = (t, text) => kindOfLine(t, text);
  const searchProject = useCallback(async () => {
    if (!Plugin || !Plugin.search || !term) return;
    setWide("loading");
    try {
      // THE SAME SEARCH THE SIDE PANEL RUNS — his ask, 2026-12-21: *"I need that to be the same
      // search, the same search as the side panel."* It already was the same DOOR; what differed
      // is that the flags stopped at the seam, so this button sent none and then applied a
      // hard-coded whole-word filter to whatever came back. That made the one rule you most want
      // to relax the one rule you could not reach: `set` would never show you `setFilter`, and
      // case sensitivity and regex were unavailable from inside a file at all. The flags go to
      // the server now, where they are what git grep is actually told, and the client filters
      // nothing — a client-side filter over a server-side match is two rules disagreeing by
      // construction the moment either is a regex.
      const res = await Plugin.search({ query: term, max: 400, matchCase, regex: rxMode, wholeWord });
      const byFile = new Map();
      (res.hits || []).forEach((h) => {
        if (!byFile.has(h.path)) byFile.set(h.path, []);
        const kind = KIND(term, h.text);
        byFile.get(h.path).push({ ...h, kind, def: kind === "decl" });
      });
      const score = (rows) => (rows.some((r) => r.kind === "decl") ? 2 : rows.some((r) => r.kind === "import") ? 1 : 0);
      const groups = [...byFile.entries()]
        .map(([path, rows]) => ({
          path,
          // Inside a file too: the declaration is the line you were looking for.
          rows: rows.slice().sort((a, b) => (b.def ? 1 : 0) - (a.def ? 1 : 0) || a.line - b.line),
          defs: rows.filter((r) => r.def).length,
          rank: score(rows),
        }))
        // The file that DECLARES it first, then the ones that merely import it, then plain users.
        .sort((a, b) => b.rank - a.rank || b.defs - a.defs || a.path.localeCompare(b.path));
      setWide({ groups, truncated: !!res.truncated });
    } catch (e) {
      setWide({ groups: [], error: (e && e.message) || "search failed" });
    }
  }, [Plugin, term, matchCase, rxMode, wholeWord]);
  // THE TRACE HOP. When the name is bound HERE by an import, the box can carry you into the file it
  // came from — the chain his design is built on: click the name, see it here, keep going. It reads
  // the import line for the specifier, and the ALIAS matters: `import { a as b }` means the other
  // file calls it `a`, so that is the name to chase over there.
  const trace = useMemo(() => {
    if (!term || content == null) return null;
    const text = String(content);
    const q = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const word = new RegExp(`\\b${q}\\b`);
    // A DESTRUCTURED IMPORT SPANNING LINES is the common case and the one a line-by-line reader
    // misses entirely — his catch. Ask the blocks first, by position, not by line.
    for (const b of importBlocks(text)) {
      if (word.test(b.members) && /^[./]/.test(b.spec))
        return { spec: b.spec, name: originalName(b.members, term) };
    }
    // Then the single-line forms: `import X from "y"`, `const X = require("y")`.
    for (const line of text.split("\n")) {
      if (!word.test(line)) continue;
      const from = line.match(/\bfrom\s*['"]([^'"]+)['"]/) || line.match(/\brequire\s*\(\s*['"]([^'"]+)['"]/);
      if (!from || !/^[./]/.test(from[1])) continue;
      const alias = line.match(new RegExp(`\\b([A-Za-z_$][\\w$]*)\\s+as\\s+${q}\\b`));
      return { spec: from[1], name: alias ? alias[1] : term };
    }
    return null;
  }, [term, content]);

  // A new term retires the old results rather than leaving last question's answer on screen.
  useEffect(() => {
    setWide(null);
  }, [term]);
  const setSearchTerm = useCallback(
    (t) => {
      setTerm(t);
      try {
        localStorage.setItem(`sv.codeSearch.${file.projectCode}`, t || "");
      } catch {}
    },
    [file.projectCode],
  );
  // PREVIOUS SEARCHES, THE WAY A SHELL KEEPS THEM — ↑/↓ in the box walks back through what you have
  // already looked for in this project. A term is remembered only when you MEAN it (Enter, ⌃D, or
  // the project button), never per keystroke, or the list would be every prefix you ever typed.
  const HIST_KEY = `sv.codeSearch.hist.${file.projectCode}`;
  const [pastTerms, setPastTerms] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(HIST_KEY));
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });
  const histAt = useRef(-1); // -1 = you are typing, not walking
  const histDraft = useRef(""); // what was in the box before ↑ took it over
  const rememberTerm = useCallback(
    (t) => {
      const v = (t || "").trim();
      histAt.current = -1;
      if (!v) return;
      setPastTerms((cur) => {
        const next = [v, ...cur.filter((x) => x !== v)].slice(0, 30);
        try {
          localStorage.setItem(HIST_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [HIST_KEY],
  );
  const walkHist = useCallback(
    (d) => {
      if (!pastTerms.length) return;
      const i = histAt.current + d;
      if (i < -1 || i >= pastTerms.length) return;
      if (histAt.current < 0) histDraft.current = term; // stepping off what you were typing
      histAt.current = i;
      setSearchTerm(i < 0 ? histDraft.current : pastTerms[i]);
    },
    [pastTerms, term, setSearchTerm],
  );
  // ⌃D IN THE EDITOR LANDS HERE. Same door the ⌘-click uses; the difference is that the keyboard
  // gesture also puts you IN the box, so the very next key (Enter) can walk the hits.
  const findRef = useRef(null);
  // ⌘-CLICK OWES YOU THE DEFINITION. His ask: the click already searches — but when the search can
  // SEE where the name is defined, sitting there showing you "1 def" and making you press it is a
  // step it didn't need to ask for. Armed here, paid off below once the editor reports its hits,
  // because the hits for a term the pane has only just set do not exist yet at this moment.
  const wantDef = useRef(null);
  const takeWord = useCallback(
    (word, opts) => {
      setSearchTerm(word);
      rememberTerm(word);
      // Only the CLICK. ⌃D is a search-where-I-am gesture — it puts you in the box so you can walk
      // the instances, and yanking the file to another line under your cursor is not that.
      wantDef.current = opts && opts.focus ? null : word;
      if (opts && opts.focus && findRef.current) {
        findRef.current.focus();
        findRef.current.select();
      }
    },
    [setSearchTerm, rememberTerm],
  );

  const [codeMenu, setCodeMenu] = useState(null);
  const { threads, error: commentError, addThread, addReply, removeReply, removeThread, removeAll } =
    // a machine file has no comment sidecar — the sidecar lives in a project; absent, not broken
    useCodeComments(isMachine ? null : Plugin, file.path);
  useEffect(() => {
    // A different file starts clean — its own comments, nothing half-written carried over.
    setDraft(null);
    setCompose(null);
    setOpenComments([]);
    setClearArmed(false);
    setListOpen(false);
    setJump(null);
  }, [file.path]);

  // CLICK AN IMPORT, OPEN THAT FILE (the editor marks the paths; resolving one is this pane's job,
  // because it owns the file host). Node's own resolution order, minus node_modules: the exact path,
  // then the usual extensions, then the folder's index. Each candidate is simply READ — the first
  // one that answers exists, and nothing needs an index or a parser.
  const EXTS = ["", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".json", ".scss", ".css", ".md"];
  const EXT_LANG = {
    js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
    ts: "typescript", tsx: "typescript", json: "json", md: "markdown", markdown: "markdown",
    scss: "scss", css: "css", html: "html", yml: "yaml", yaml: "yaml", sh: "shell", py: "python", sql: "sql",
  };
  const langFor = (p) => EXT_LANG[(String(p).split(".").pop() || "").toLowerCase()] || "text";
  const openImport = useCallback(
    async (spec, focusName) => {
      if (!Plugin || !spec) return;
      const dir = file.path.includes("/") ? file.path.slice(0, file.path.lastIndexOf("/")) : "";
      // Resolve `./x`, `../x` and `/x` against this file's own folder, flattening the dots by hand —
      // there is no path module in a browser and the answer has to be a repo-relative path anyway.
      const parts = (spec.startsWith("/") ? spec.slice(1) : `${dir}/${spec}`).split("/");
      const out = [];
      parts.forEach((seg) => {
        if (!seg || seg === ".") return;
        if (seg === "..") out.pop();
        else out.push(seg);
      });
      const base = out.join("/");
      const tries = [...EXTS.map((e) => `${base}${e}`), ...EXTS.slice(1).map((e) => `${base}/index${e}`)];
      for (const candidate of tries) {
        try {
          const res = await Plugin.readFile({ path: candidate });
          // LAND ON THE NAME, not at the top. We already have the bytes from the existence check, so
          // finding where the other file declares it costs nothing — and arriving at line 1 and
          // scrolling is the exact thing this whole feature exists to stop.
          let lines = null;
          if (focusName && res && res.content) {
            const rows = String(res.content).split("\n");
            const word = new RegExp(`\\b${focusName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
            let firstHit = -1;
            for (let i = 0; i < rows.length; i += 1) {
              if (!word.test(rows[i])) continue;
              if (firstHit < 0) firstHit = i + 1;
              if (KIND(focusName, rows[i]) === "decl") {
                lines = [i + 1, i + 1];
                break;
              }
            }
            if (!lines && firstHit > 0) lines = [firstHit, firstHit];
          }
          window.dispatchEvent(
            new CustomEvent("sv:openFileInNav", {
              detail: {
                projectCode: file.projectCode,
                serviceId: file.serviceId,
                path: candidate,
                language: langFor(candidate),
                ...(lines ? { lines } : {}),
              },
            }),
          );
          return;
        } catch {
          /* not this one — try the next */
        }
      }
      // SAY SO. A link that quietly does nothing is the thing that makes you doubt the whole feature.
      setError(`can't find ${spec} from ${file.path}`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Plugin, file.path, file.projectCode, file.serviceId],
  );

  const onComment = useMemo(
    () => ({
      addThread: (from, to, text) => {
        const id = addThread(from, to, text);
        setDraft(null);
        // The one you just wrote is SHOWN — it inherits the default, and any flip against it is
        // stale the moment the comment is new.
        if (id) setOpenComments((cur) => cur.filter((x) => x !== id));
      },
      addReply,
      removeReply,
      removeThread,
      cancelDraft: () => setDraft(null),
      // The reply renderer — the bubble's chat markdown, scoped to this file's project so a block
      // inside a reply resolves against the right repo. The widget mounts what this returns.
      // RFC-053 — CAPABILITIES DON'T CROSS THIS BOUNDARY EITHER. The widget mounts its own React
      // tree (`ReactDOM.render` into the CodeMirror widget's DOM), so every context has to be
      // re-provided here, exactly as the scope already is. Miss it and a `::file` written inside a
      // code comment goes inert while the identical block two panes over works.
      renderText: (text) => (
        <MarkdownCapabilitiesProvider value={systemviewCapabilities}>
          <MarkdownScopeProvider value={{ projectCode: file.projectCode }}>{renderChatMessage(text)}</MarkdownScopeProvider>
        </MarkdownCapabilitiesProvider>
      ),
      // The right-click ON a comment. Everything you can do to one lives here — reply, reply by
      // voice, delete it — because that is where this app keeps its verbs.
      threadMenu: (e, id) => {
        const t = threads.find((x) => x.id === id);
        if (!t) return;
        const tl = t.from === t.to ? `${t.from}` : `${t.from}-${t.to}`;
        setCodeMenu({
          x: e.clientX,
          y: e.clientY,
          title: `comment on ${tl}`,
          items: [
            { label: "Reply", action: () => setCompose({ id, record: false }) },
            { label: "🎙 Reply by voice", action: () => setCompose({ id, record: true }) },
            {
              label: "Delete this comment",
              danger: true,
              confirm: `Delete the comment on ${tl}?`,
              action: () => removeThread(id),
            },
          ],
        });
      },
    }),
    [addThread, addReply, removeReply, removeThread, threads, file.projectCode],
  );

  // The code's own right-click. The pane owns it because only the pane knows about the store; the
  // editor just reports which lines the pointer (or the selection) is on.
  const onCodeMenu = (e, range) => {
    const label = range.from === range.to ? `${range.from}` : `${range.from}-${range.to}`;
    const items = [
      {
        label: `Comment on ${label}`,
        action: () => {
          setCommentsOn(true);
          setDraft({ ...range, record: false });
        },
      },
      // START RECORDING ON THE CLICK — his ask, verbatim: "the recorder in the right-click option.
      // Boom. You click it, it starts recording your next comment."
      {
        label: `🎙 Comment on ${label} by voice`,
        action: () => {
          setCommentsOn(true);
          setDraft({ ...range, record: true });
        },
      },
    ];
    // DELETING A COMMENT LIVES HERE — "who needs a delete thing anyway, you just right click". Any
    // thread overlapping the lines you clicked is offered, named by its range so two on top of each
    // other stay tellable apart.
    threads
      .filter((t) => t.to >= range.from && t.from <= range.to)
      .forEach((t) => {
        const tl = t.from === t.to ? `${t.from}` : `${t.from}-${t.to}`;
        items.push({ label: `Reply to the comment on ${tl}`, action: () => setCompose({ id: t.id, record: false }) });
        items.push({ label: `🎙 Reply to ${tl} by voice`, action: () => setCompose({ id: t.id, record: true }) });
        items.push({
          label: `Delete the comment on ${tl}`,
          danger: true,
          confirm: `Delete the comment on ${tl}?`,
          action: () => removeThread(t.id),
        });
      });
    setCodeMenu({ x: e.clientX, y: e.clientY, title: `${file.path.split("/").pop()} · ${label}`, items });
  };

  const segments = file.path.split("/");

  return (
    <div className={CLASSNAME}>
      <div className={`${CLASSNAME}__header ${!editorDark ? `${CLASSNAME}__header--light` : ""}`}>
        {/* THE PAIR BRACKETS THE FILE: back before the badge, forward on the other side of the path.
            What was wrong was never the arrangement — it was that forward lived in `__actions`,
            which is pinned to the far right of the header, so it drifted away from the file it
            belongs to and ended up sitting next to the diff and theme buttons. His words: "they were
            on either side of the file, except it was being pushed all the way down to the end". */}
        {backTo && (
          <button
            type="button"
            className={`${CLASSNAME}__back`}
            title={`Back to ${backTo.path}`}
            onClick={() => step(-1)}
          >
            ‹
          </button>
        )}
        {/* THE BADGE SAYS WHAT THE DOCUMENT IS, and only falls back to where it sits.
            `code` / `machine` answers "where does this file live", which is the least interesting
            thing about a registered document — and it read as a contradiction one line under the
            dashboard legend, which teaches an RFC badge and then hands you a document labelled
            `code`. A file that declares a leaf now wears that leaf's kind, in the kind's own colour
            (`--sv-kind-*`, the same token the legend and the trail use — one source, not a copy).
            Everything else is unchanged: plain markdown and source files still say `code`, and a
            file outside every project still says `machine`, because for those it is the true and
            useful answer. */}
        <span
          className={`${CLASSNAME}__kind${badge.kind ? ` ${CLASSNAME}__kind--${badge.kind}` : ""}`}
          title={badge.id ? `${badge.kind.toUpperCase()} ${badge.id}` : undefined}
        >
          {badge.label}
        </span>
        {/* AT A COMMIT — the one line that says this is not the live file, and the way back out. His
            design: same pane, a version loaded, and the sha chip is the exit. Clicking it re-opens
            the file with no sha, so the URL drops `fsha` and the working copy returns. */}
        {atCommit && (
          <button
            type="button"
            className={`${CLASSNAME}__atcommit`}
            title={`${file.path} as it stood at ${file.sha} — click to return to the live file`}
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sv:openFileInNav", {
                  detail: { projectCode: file.projectCode, serviceId: file.serviceId, path: file.path },
                }),
              )
            }
          >
            at <code>{String(file.sha).slice(0, 8)}</code> <span className={`${CLASSNAME}__atcommit-x`}>✕</span>
          </button>
        )}
        {/* THE ONE QUIET LINE a machine file gets instead of dead git controls:
            outside every project, so nothing project-shaped exists here — said once, in the
            header, never as a broken button. */}
        {isMachine && (
          <span className={`${CLASSNAME}__machine-note`} title={file.path}>
            outside every project — no git, no comments
          </span>
        )}
        {/* Breadcrumb — WHOSE file first (the shared OwnerCrumb: project, then the service the
            file came through), then the path, its file name emphasized. His catch on a
            cross-project nav: a root-level index.js showed one bare segment — no project, no
            namespace, "where is it?". */}
        <OwnerCrumb dark={editorDark} segments={[file.projectCode, file.serviceId]} trail kind={badge.kind} />
        <span className={`${CLASSNAME}__crumb`} title={file.path}>
          {segments.map((seg, i) => (
            <span key={i}>
              {i > 0 && <span className={`${CLASSNAME}__crumb-sep`}>/</span>}
              {i === segments.length - 1 ? (
                // THE FILE NAME PULLS THE TREE TO IT. The nav scrolls away while you read; clicking
                // the name reveals this file in the codebase — expands, marks, scrolls it into view
                // — without changing anything else (his ask).
                <button
                  type="button"
                  className={`${CLASSNAME}__crumb-file ${CLASSNAME}__crumb-file--btn`}
                  title="Show this file in the codebase"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("sv:revealInNav", { detail: { kind: "file", path: file.path, projectCode: file.projectCode, at: Date.now() } }),
                    )
                  }
                >
                  {seg}
                </button>
              ) : (
                <span className={`${CLASSNAME}__crumb-dir`}>{seg}</span>
              )}
            </span>
          ))}
        </span>
        {fwdTo && (
          <button
            type="button"
            className={`${CLASSNAME}__back`}
            title={`Forward to ${fwdTo.path}`}
            onClick={() => step(1)}
          >
            ›
          </button>
        )}
        {dirty && <span className={`${CLASSNAME}__dirty`} title="unsaved changes" />}
        <span className={`${CLASSNAME}__actions`}>
          {/* FIRST IN THE ICONS — before the light/dark toggle. Not a pill: Diff / ⏱ / Save are
              things you DO to the file, the cog opens what the pane knows — a bare 20px glyph, the
              weight and hover his terminal tools carry. */}
          <button
            type="button"
            className={`${CLASSNAME}__cog-btn${cog ? " is-on" : ""}`}
            title="What this file answers to — the keys, and the searches it remembers"
            onClick={() => setCog(!cog)}
          >
            ⚙
          </button>
          <EditorThemeToggle scope={themeScope} />
          {/* Shown while the MODE is on even where this file has no diff — otherwise opening an
              unchanged file takes away the only control that turns the mode back off. */}
          {(hasDiff || diffMode) && (
            <button
              type="button"
              className={`${CLASSNAME}__btn ${diffMode ? `${CLASSNAME}__btn--pinned` : ""}`}
              title={
                diffMode
                  ? hasDiff
                    ? "Diff mode is on — every changed file opens like this. Click to leave it."
                    : "Diff mode is on, but this file matches HEAD. Click to leave it."
                  : "This file differs from git HEAD — show the diff, and keep showing diffs"
              }
              onClick={toggleDiff}
            >
              {/* Say which pair is on screen, so a staged row and a changes row read differently. */}
              {diffMode && file.side === "staged" && index != null ? "Diff · staged" : diffMode && file.side === "unstaged" && index != null ? "Diff · unstaged" : "Diff"}
            </button>
          )}
          {/* RFC-034 — one control for ALL of this file's comments, off by default. The count is on
              it so you can tell there's a conversation here without turning it on. */}
          {/* NOT PINNED. It was wearing the amber "this mode is on" look, which shouted at you about
              the normal state of the file — comments showing is not a mode you're in. */}
          {!isImage && !diffMode && threads.length > 0 && (
            <button
              type="button"
              className={`${CLASSNAME}__btn ${listOpen ? `${CLASSNAME}__btn--pinned` : ""}`}
              title={`${threads.length} comment${threads.length === 1 ? "" : "s"} on this file — open the list`}
              onClick={() => {
                setListOpen(!listOpen);
                setClearArmed(false);
              }}
            >
              💬{threads.length ? ` ${threads.length}` : ""}
            </button>
          )}
          {isMd && !(diffMode && hasDiff) && (
            <button type="button" className={`${CLASSNAME}__btn`} onClick={togglePreview}>
              {preview ? "Edit" : "Preview"}
            </button>
          )}
          {!isMachine && (
            <button
              type="button"
              className={`${CLASSNAME}__btn ${hist ? `${CLASSNAME}__btn--pinned` : ""}`}
              title="Saved versions of this file — click one to restore it (the current version is kept in history too)"
              onClick={openHistory}
            >
              ⏱
            </button>
          )}
          <button
            type="button"
            className={`${CLASSNAME}__btn ${CLASSNAME}__btn--save`}
            onClick={() => save()}
            disabled={!dirty || saving}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {onClose && (
            <button
              type="button"
              className={`${CLASSNAME}__btn ${CLASSNAME}__btn--close`}
              title="Close file"
              onClick={onClose}
            >
              ×
            </button>
          )}
        </span>
      </div>
      {/* THE SEARCH BAR. One box: type in it, or ⌘-click a name in the code and it fills itself.
          It says how many hits are in this file and how many of them look like a definition, and it
          carries across files — the whole point is that it follows you. */}
      {cog && (
        <div className={`${CLASSNAME}__cog`}>
          {/* THE TAB CAP, first in the panel because it is the only thing here that CHANGES the
              window rather than describing it. Measured before it was built: one file tab is 798
              DOM nodes, thirty-four is 11,882 and 22 live editors — every tab keeps its own pane
              mounted so its scroll survives, and all of that is paid for tabs nobody is looking
              at. */}
          <div className={`${CLASSNAME}__cog-row`}>
            <span className={`${CLASSNAME}__cog-label`}>open tabs in this window</span>
          </div>
          <div className={`${CLASSNAME}__cog-row ${CLASSNAME}__cog-row--cap`}>
            <label className={`${CLASSNAME}__cog-cap`}>
              <span>keep at most</span>
              <input
                type="number"
                onWheel={(e) => e.currentTarget.blur()}
                min="0"
                max="99"
                value={capDraft}
                // IT APPLIES WHEN THE NUMBER IS HIS, NOT WHILE HE IS REACHING FOR IT — a pause, a
                // blur, or Enter. The strip still answers him without a press; what it no longer
                // does is answer the first digit of a two-digit number by closing his documents.
                onChange={(e) => typeCap(e.target.value)}
                onBlur={(e) => settleCap(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") settleCap(e.target.value);
                }}
              />
              <span>tabs</span>
            </label>
            <span className={`${CLASSNAME}__cog-hint`}>
              {/* THE CONTROL SAYS WHAT IS IN FORCE, including when the number he is looking at is
                  not it. A value under the floor does nothing — stated here rather than left
                  silent, because a setting that is set and has no effect is the other half of the
                  fault that produced this floor. */}
              {maxTabs === 0
                ? "no limit — tabs accumulate until you close them"
                : maxTabs < MIN_CAP
                ? `${maxTabs} is below the floor, so there is NO limit — a document tab takes a slot of its own, so under ${MIN_CAP} every open would just replace the last one`
                : `the least recently opened go first; whatever you are looking at is never taken${
                    maxTabs === DEFAULT_MAX ? " · 0 turns the limit off" : ""
                  }`}
            </span>
          </div>
          <div className={`${CLASSNAME}__cog-row`}>
            <span className={`${CLASSNAME}__cog-label`}>keys</span>
          </div>
          <div className={`${CLASSNAME}__cog-keys`}>
            {[
              ["⌃D", "search the selected word — or the one under the cursor"],
              ["Enter", "next instance · ⇧Enter the previous one"],
              ["↑ ↓", "in the find box: the searches before this one"],
              ["Esc", "in the find box: clear the search"],
              ["⌘-click", "a name — search it without leaving the line"],
              ["⌘S", "save"],
              ["right-click", "comment on the selected lines"],
            ].map(([k, what]) => (
              <div className={`${CLASSNAME}__cog-key`} key={k}>
                <kbd>{k}</kbd>
                <span>{what}</span>
              </div>
            ))}
          </div>
          <div className={`${CLASSNAME}__cog-row`}>
            <span className={`${CLASSNAME}__cog-label`}>
              {`searches in ${file.projectCode} (${pastTerms.length})`}
            </span>
            {pastTerms.length > 0 && (
              <button
                type="button"
                className={`${CLASSNAME}__cog-clear`}
                title="Forget every remembered search in this project"
                onClick={() => {
                  setPastTerms([]);
                  histAt.current = -1;
                  try {
                    localStorage.removeItem(HIST_KEY);
                  } catch {}
                }}
              >
                forget them
              </button>
            )}
          </div>
          <div className={`${CLASSNAME}__cog-row`}>
            {!pastTerms.length ? (
              <span className={`${CLASSNAME}__cog-hint`}>nothing searched yet</span>
            ) : (
              pastTerms.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`${CLASSNAME}__cog-term${t === term ? " is-on" : ""}`}
                  title={`Search ${t} in this file`}
                  onClick={() => {
                    setSearchTerm(t);
                    histAt.current = -1;
                    if (findRef.current) findRef.current.focus();
                  }}
                >
                  {t}
                </button>
              ))
            )}
          </div>
        </div>
      )}
      {editorShowing && (
        <div className={`${CLASSNAME}__find`}>
          {shownRange && (
            <button
              type="button"
              className={`${CLASSNAME}__range`}
              title="These lines were pointed at — click to let go of them"
              onClick={clearRange}
            >
              {`L${shownRange[0]}${shownRange[1] && shownRange[1] !== shownRange[0] ? `–${shownRange[1]}` : ""}`}
              <span className={`${CLASSNAME}__range-x`}>×</span>
            </button>
          )}
          <input
            ref={findRef}
            className={`${CLASSNAME}__find-input`}
            value={term}
            placeholder="find in file — ⌃D on a word, ↑ for the last one"
            spellCheck={false}
            onChange={(e) => {
              histAt.current = -1; // typing is leaving the history, not walking it
              setSearchTerm(e.target.value);
            }}
            onKeyDown={(e) => {
              // Enter walks the hits forward (⇧Enter back) — the other half of ⌃D, so a search is
              // start-and-step without the hands leaving the keyboard. ↑/↓ are the earlier searches.
              if (e.key === "Escape") return setSearchTerm("");
              if (e.key === "Enter") {
                e.preventDefault();
                rememberTerm(term);
                return stepHit(e.shiftKey ? -1 : 1);
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                return walkHist(1);
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                return walkHist(-1);
              }
            }}
          />
          {term && hits.length > 0 && (
            <span className={`${CLASSNAME}__find-walk`}>
              <button type="button" title="Previous instance" onClick={() => stepHit(-1)}>
                ‹
              </button>
              <span className={`${CLASSNAME}__find-at`}>
                {hitAt < 0 ? "–" : hitAt + 1}
              </span>
              <button type="button" title="Next instance" onClick={() => stepHit(1)}>
                ›
              </button>
            </span>
          )}
          {term && (
            <span className={`${CLASSNAME}__find-count`}>
              {`${hits.length} here`}
              {hits.some((h) => h.def) && (
                <button
                  type="button"
                  className={`${CLASSNAME}__find-def`}
                  title={(() => {
                    const defs = hits.filter((h) => h.def);
                    const what = defs.find((d) => d.word);
                    const kind = what ? what.word : defs.some((d) => d.kind === "import") ? "import" : "definition";
                    return defs.length > 1
                      ? `Go to the ${kind} — press again for the next one`
                      : `Go to the ${kind}`;
                  })()}
                  onClick={() => {
                    const defs = hits.filter((h) => h.def);
                    if (!defs.length) return;
                    const d = defs[defAt % defs.length];
                    setDefAt((n) => n + 1);
                    setJump([d.line, d.line, Date.now()]);
                  }}
                >
                  {` · ${hits.filter((h) => h.def).length} def`}
                </button>
              )}
            </span>
          )}
          {trace && (
            <button
              type="button"
              className={`${CLASSNAME}__find-trace`}
              title={`Open ${trace.spec} and land on ${trace.name}`}
              onClick={() => openImport(trace.spec, trace.name)}
            >
              {`→ ${trace.spec}`}
            </button>
          )}
          {/* THE SAME TOGGLE ROW THE SIDE PANEL HAS, in the same order and wearing the same three
              labels, because they are the same three rules reaching the same search. A second
              vocabulary for one mechanism is how two surfaces start disagreeing about what a
              search means. They sit BEFORE the project button: they change what it will do, and a
              control you can only find after pressing the thing it modifies is a control you
              discover by being surprised. */}
          {term &&
            [
              ["Aa", matchCase, "matchCase", "Match case — off, 'usestate' finds every useState"],
              [".*", rxMode, "rxMode", "Regular expression"],
              ["word", wholeWord, "wholeWord", "Whole word only — off, 'set' also finds setFilter"],
            ].map(([label, on, name, hint]) => (
              <button
                key={name}
                type="button"
                className={`${CLASSNAME}__find-flag${on ? ` ${CLASSNAME}__find-flag--on` : ""}`}
                aria-pressed={on}
                title={hint}
                onClick={() => toggleFlag(name)}
              >
                {label}
              </button>
            ))}
          {term && (
            <button
              type="button"
              className={`${CLASSNAME}__find-wide`}
              title={`Search every file in ${file.projectCode}`}
              disabled={wide === "loading"}
              onClick={() => {
                rememberTerm(term);
                searchProject();
              }}
            >
              {wide === "loading" ? "searching…" : "project"}
            </button>
          )}
          {term && (
            <button
              type="button"
              className={`${CLASSNAME}__find-x`}
              title="Clear the search"
              onClick={() => setSearchTerm("")}
            >
              ×
            </button>
          )}
        </div>
      )}
      {/* THE PROJECT RESULTS. Files that DEFINE the name first, then the rest — and every row is the
          line itself, so you can usually answer the question without opening anything. */}
      {editorShowing && wide && wide !== "loading" && (
        <div className={`${CLASSNAME}__wide`}>
          {wide.error ? (
            <div className={`${CLASSNAME}__wide-note`}>{wide.error}</div>
          ) : !wide.groups.length ? (
            <div className={`${CLASSNAME}__wide-note`}>
              {`no other file in ${file.projectCode} has “${term}”`}
            </div>
          ) : (
            <>
              <div className={`${CLASSNAME}__wide-note`}>
                {`${wide.groups.reduce((n, g) => n + g.rows.length, 0)} in ${wide.groups.length} file${wide.groups.length === 1 ? "" : "s"}`}
                {wide.truncated ? " · capped" : ""}
              </div>
              {wide.groups.map((g) => (
                <div key={g.path} className={`${CLASSNAME}__wide-group`}>
                  <div className={`${CLASSNAME}__wide-file`}>
                    {g.path}
                    <span className={`${CLASSNAME}__wide-n`}>{g.rows.length}</span>
                    {g.defs > 0 && <span className={`${CLASSNAME}__find-def`}>{`${g.defs} def`}</span>}
                  </div>
                  {g.rows.map((r) => (
                    <button
                      key={`${r.path}:${r.line}`}
                      type="button"
                      className={`${CLASSNAME}__wide-row${r.def ? ` ${CLASSNAME}__wide-row--def` : ""}`}
                      title={`${r.path}:${r.line}`}
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("sv:openFileInNav", {
                            detail: {
                              projectCode: file.projectCode,
                              serviceId: file.serviceId,
                              path: r.path,
                              language: langFor(r.path),
                              lines: [r.line, r.line],
                            },
                          }),
                        )
                      }
                    >
                      <span className={`${CLASSNAME}__wide-line`}>{r.line}</span>
                      <span className={`${CLASSNAME}__wide-text`}>{markTerm(r.text, term, `${CLASSNAME}__hitmark`)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </>
          )}
        </div>
      )}
      {/* THE COMMENT LIST — what the 💬 opens. Every comment on this file: where it is, what it says,
          and an × to take it off. Clicking one goes to the lines and leaves the list. */}
      {listOpen && threads.length > 0 && (
        <div className={`${CLASSNAME}__clist`}>
          {threads.map((t) => {
            const range = t.from === t.to ? `${t.from}` : `${t.from}–${t.to}`;
            const first = ((t.replies || [])[0] || {}).text || "";
            return (
              <div key={t.id} className={`${CLASSNAME}__clist-row`}>
                <button
                  type="button"
                  className={`${CLASSNAME}__clist-go`}
                  title={`Go to line${t.from === t.to ? "" : "s"} ${range}`}
                  onClick={() => {
                    // Going TO a comment shows it — landing on a line whose comment is folded away
                    // would be arriving at nothing. `openComments` holds the flips AGAINST the
                    // file's default, so "shown" is a different list depending on that default.
                    setOpenComments((cur) =>
                      commentsOn ? cur.filter((x) => x !== t.id) : cur.includes(t.id) ? cur : [...cur, t.id],
                    );
                    setJump([t.from, t.to, Date.now()]);
                    setListOpen(false);
                  }}
                >
                  <span className={`${CLASSNAME}__clist-line`}>L{range}</span>
                  <span className={`${CLASSNAME}__clist-text`}>{first}</span>
                  {(t.replies || []).length > 1 && (
                    <span className={`${CLASSNAME}__clist-n`}>{t.replies.length}</span>
                  )}
                </button>
                <button
                  type="button"
                  className={`${CLASSNAME}__clist-x`}
                  title={`Delete the comment on ${range}`}
                  onClick={() => removeThread(t.id)}
                >
                  ×
                </button>
              </div>
            );
          })}
          <div className={`${CLASSNAME}__clist-foot`}>
            <button
              type="button"
              className={`${CLASSNAME}__clist-act`}
              title={commentsOn ? "Fold every comment away" : "Show every comment"}
              onClick={() => {
                setOpenComments([]);
                setCommentsOn(!commentsOn);
                if (commentsOn) setDraft(null);
              }}
            >
              {commentsOn ? "hide all" : "show all"}
            </button>
            <button
              type="button"
              className={`${CLASSNAME}__clist-act ${CLASSNAME}__clist-act--danger`}
              title="Delete every comment on this file — the sidecar goes with them"
              onClick={() => {
                if (!clearArmed) return setClearArmed(true);
                setClearArmed(false);
                removeAll();
                setListOpen(false);
              }}
              onBlur={() => setClearArmed(false)}
            >
              {clearArmed ? "delete them all?" : "clear all"}
            </button>
          </div>
        </div>
      )}
      {/* HISTORY — the snapshot ring: every save filed the previous version; click restores. */}
      {hist && (
        <div className={`${CLASSNAME}__history`}>
          {hist.loading ? (
            <span className={`${CLASSNAME}__history-note`}>loading…</span>
          ) : !hist.snaps.length ? (
            <span className={`${CLASSNAME}__history-note`}>
              no saved versions yet — history starts with the next save
            </span>
          ) : (
            hist.snaps.map((s) => (
              <button
                key={s.ts}
                type="button"
                className={`${CLASSNAME}__history-item`}
                title={new Date(s.ts).toLocaleString()}
                onClick={() => restoreSnap(s.ts)}
              >
                {ago(s.ts)} <span className={`${CLASSNAME}__history-bytes`}>{s.bytes}b</span>
              </button>
            ))
          )}
        </div>
      )}
      {/* CONFLICT — the stale-tab guard refused the save: someone else's version is on disk. */}
      {conflict && (
        <div className={`${CLASSNAME}__conflict`}>
          <span>
            Someone else saved this file after you loaded it — your save was held so it wouldn't
            wipe theirs.
          </span>
          <button type="button" className={`${CLASSNAME}__btn`} onClick={() => save(true)}>
            Save mine anyway
          </button>
          <button
            type="button"
            className={`${CLASSNAME}__btn`}
            onClick={() => {
              setContent(conflict.current);
              setSavedContent(conflict.current);
              setConflict(null);
            }}
          >
            Take theirs
          </button>
        </div>
      )}
      <div className={`${CLASSNAME}__body ${!diffMode && editorDark ? `${CLASSNAME}__body--dark` : ""} ${!editorDark ? `${CLASSNAME}__body--light` : ""}`}>
        {error && <div className={`${CLASSNAME}__error`}>{error}</div>}
        {!error && content === null && <div className={`${CLASSNAME}__loading`}>loading…</div>}
        {!error && isImage && (
          <div className={`${CLASSNAME}__image`}>
            <img
              className={`${CLASSNAME}__image-img`}
              // Bytes off disk, addressed by PROJECT — /sv-raw went through the project's plugin,
              // which is exactly why images broke the moment files stopped coming from plugins.
              src={isMachine
                ? `/sv-machine?path=${encodeURIComponent(file.path)}`
                : `/sv-file/${encodeURIComponent(file.projectCode)}?path=${encodeURIComponent(file.path)}`}
              alt={file.path}
            />
          </div>
        )}
        {!error && !isImage && content !== null && (diffMode && diffData ? (
          // WHICH PAIR depends on WHICH ROW you opened it from (his catch: the same file listed under
          // staged and under changes showed the same diff from both — both were HEAD → working).
          //   staged   HEAD → index    what you would be committing; read-only, the index is git's
          //   changes  HEAD → working  with the hunks ALREADY STAGED faded — still visible, not
          //                            what you are deciding on (his ask); editable
          //   (no side: opened from the tree) HEAD → working, editable, as before.
          // The diff EDITS the working file when the right side IS the working file: head = the
          // editor's live content (unsaved edits show), typing feeds the same dirty/Save/⌘S machinery.
          file.side === "staged" && index != null ? (
            <DiffView base={diffData.base} head={index} language={diffData.language} dark={editorDark} />
          ) : (
            <DiffView
              base={diffData.base}
              head={content}
              language={diffData.language}
              dark={editorDark}
              onChange={atCommit ? undefined : setContent}
              faded={file.side === "unstaged" && index != null && hunks ? hunks.filter((h) => h.staged) : null}
            />
          )
        ) : preview && isMd ? (
          <div className={`md-view md-view--${editorDark ? "dark" : "light"}`}>
            <Markdown
              dark={editorDark}
              // RFC-071 — `docPath` rides in scope so `::members` knows which document it is on;
              // nothing else needs it, and a block that had to be TOLD its own file would be a block
              // every surface has to remember to configure.
              scope={{ projectCode: file.projectCode, serviceId: file.serviceId, docPath: file.path }}
              commentKey={`file-${file.path}`}
              // A checklist toggled in Preview saves the file — same writeFile the editor uses.
              // Not at a commit: a toggle there would write last month's content over the live file.
              onSourceChange={
                !atCommit && Plugin
                  ? async (next) => {
                      setContent(next);
                      try {
                        const res = await Plugin.writeFile({ path: file.path, content: next, base: savedContent });
                        if (res && res.conflict) setConflict(res);
                        else setSavedContent(next);
                      } catch (e) {
                        setError(e.message || "save failed");
                      }
                    }
                  : null
              }
            >
              {content}
            </Markdown>
          </div>
        ) : (
          // Every file edits with syntax coloring; the GLOBAL editor theme (default dark) decides the
          // canvas — the rendered md Preview follows it too.
          // `file.lines` is set when a :file[path#L40-70] link opened this — select + center it.
          <CodeEditor
            value={content}
            // THE FILE KNOWS ITS OWN LANGUAGE. Doors that open a file without naming one — the
            // version-control lens, the changes list, the feed's diff button — handed `text` (or
            // nothing) here, and the same .js file was colored from the tree and gray from the
            // lens: his "sometimes", measured in his window (`flang: null` → language "text" →
            // zero token spans). The pane is where every door ends, so the fallback lives here:
            // the extension decides whenever the door did not.
            // …AND THE EXTENSION ALSO DECIDES WHEN THE DOOR NAMED THE WRONG ONE. The fallback above
            // only covered a MISSING language. A stored file object carrying a wrong-but-truthy one
            // ("markdown" on a .js, remembered by the tab strip) sailed straight through and the
            // editor loaded the wrong grammar — which is not an error, it is a file with almost no
            // token spans: gray text, no explanation, identical file colored correctly one panel
            // over. Whenever the path has an extension we recognise, the path is the answer.
            language={langFor(file.path) !== "text" ? langFor(file.path) : file.language || "text"}
            onChange={setContent}
            readOnly={atCommit}
            dark={editorDark}
            focusLines={jump || (rangeOff ? null : file.lines) || null}
            changeMarks={changeMarks}
            hunks={hunks}
            onStageHunk={atCommit ? undefined : stageHunkAt}
            comments={threads}
            commentsOn={commentsOn}
            onComment={onComment}
            commentDraft={draft}
            commentCompose={compose}
            commentOpen={openComments}
            onToggleComment={toggleComment}
            onCodeMenu={onCodeMenu}
            onOpenPath={openImport}
            search={term}
            onSearchHits={setHits}
            onWordClick={takeWord}
          />
        ))}
      </div>
      {commentError && <div className={`${CLASSNAME}__error`}>{commentError}</div>}
      {stageError && <div className={`${CLASSNAME}__error`}>{stageError}</div>}
      {/* The same two-step context menu the codebase tree uses — one menu, two surfaces. */}
      <RowMenu menu={codeMenu} onClose={() => setCodeMenu(null)} />
    </div>
  );
};

export default CodePane;
