import React, { useState, useEffect, useRef, useContext, useMemo, useCallback } from "react";
import { markLastChat } from "../../utils/lastChat";
import useEffectiveProject from "../../utils/effectiveProject";
import { fillStyle, pctStyle } from "../../atoms/meterWidth";
import ErrorBoundary from "../../atoms/ErrorBoundary/ErrorBoundary";
import { createPortal } from "react-dom";
import moment from "moment";
import { useHistory, useLocation } from "react-router-dom";
import { paramsOf } from "../../utils/routeParams";
import ServiceContext from "../../ServiceContext";
import BLOCKS from "../../atoms/Markdown/registry";
import { fillBar } from "./usageFill";
import { createInterimStore, InterimLine, MicText, EngineTag } from "./interimStore";
import { subscribeNudge } from "./nudgeStore";
import { createSticking } from "./sticking";
import { laneVerdict, laneChip, laneReceipt, laneConfirm } from "./laneVerdict";
import { MarkdownWriteProvider, MarkdownScopeProvider } from "../../atoms/Markdown/context";
import ReportLink from "../../atoms/Markdown/blocks/ReportLink";
import InlineChip from "../../atoms/Markdown/blocks/InlineChip";
import { pressSubject } from "./pressReceipt";
import { shouldHold, shouldFlush } from "./queueGate";
import useWallPanel from "../WallPanel/useWallPanel";
// RFC-080: a floating chat opens a clicked file in a HOVERING viewer of its own, so the surface no
// longer needs the window's centre pane to show a file — it travels to any host. CodePane is the
// same content viewer the window uses. The import cycle (CodePane pulls renderChatMessage from here)
// is benign: both sides use the other only at render time, long after every module has evaluated.
import CodePane from "../CodePane/CodePane";
import { onCodePage, openReportInPanel } from "../../atoms/Markdown/openRef";
import { ColorSwatch } from "../../atoms/Markdown/Markdown";
import { createChatInline, ChatLink, parseAttrs } from "./chatInline";
import NsLink from "../../atoms/Markdown/blocks/NsLink";
import FileLink from "../../atoms/Markdown/blocks/FileLink";
import BranchBlock from "../../atoms/Markdown/blocks/BranchBlock";
import UiLink from "../../atoms/Markdown/blocks/UiLink";
import Markdown from "../../atoms/Markdown/Markdown";
import { spotlight, clearSpotlight, animationMode, setAnimationMode, MODES } from "../../spotlight";
import { resolveTarget, docRectOf, revealDocLines } from "../../spotlightTargets";
import { pointTargetOf } from "./pointTarget";
import { slotId, pinId, setNavDocked, useNavDock, isNavDocked, railId, spotId, placeInDock, useDockOrder, dockOrder, orderProjects, carrying, carried } from "./navDock";
import { tabOrder, useTabRanks, readRanks, writeRanks, dropAt } from "./tabOrder";
import { hasHostDictation, startHostRecording } from "../../utils/hostDictation";
import VoiceMode from "../../molecules/SpeakReply/VoiceMode";
import SpeechLine from "../../molecules/SpeakReply/SpeechLine";
// A BOX SELECTION SPEAKS THROUGH THE SAME DOORS A REPLY DOES — one engine, one queue, one
// microphone mute. A second path to the speaker would drift the first time either changed.
import { spokenPassageMap, AIMED_AT_YOU } from "../../utils/spokenForm";
import { recitalSegments, passageKey, claimRead } from "../../utils/readAloud";
import { speak, ready as engineReady, available as voiceAvailable } from "../../utils/voice";
import { readVoicePref, readVoiceSettings, elsewhereAction } from "../../utils/voicePref";
import { enqueue as queueEnqueue, done as queueDone, setWarming as queueWarming, setPosition as queuePosition, view as speechView, subscribe as speechSubscribe } from "../../molecules/SpeakReply/speechQueue";
import { announce, claim as claimSpeaker, nextSpeakerId } from "../../molecules/SpeakReply/speaker";
import { takeIfNew } from "../../molecules/SpeakReply/autoSpeak";
import usePresenceLease, { LeaseContext } from "../../shared/presenceLease";
import Feed, { timeOf } from "../AgentWorkbench/Feed";
import useAgentSession from "../AgentWorkbench/useAgentSession";
import { CTX_MARK, CTX_WARN, CTX_DUE, tokensShort, parseUsageLines, foldEvents, laneLog, compactionLine } from "../AgentWorkbench/feedRows";
import laneCook from "./laneCook";
import { laneWork, laneFollow, laneLiveness, laneFolds, laneFoldOrder, laneChanges, etaWords } from "./laneBlock";
import { createChatMessageRenderer } from "./chatMessage";
import { visStyle } from "../AgentWorkbench/visitorColor";
import { formatReceipt } from "../AgentWorkbench/cmdReceipt";
import { readImagesFrom, readImageFile, hasImages } from "../../utils/imageAttach";
import { canListTranscripts, listAgents, listTranscripts, transcriptTail } from "../../utils/hostAgent";
import CodebaseNav from "../CodebaseNav/CodebaseNav";
import { useAppDark } from "../../atoms/appTheme";
import { hostFiles } from "../../utils/hostFiles";
// eslint-disable-next-line import/no-cycle
import Board from "../Board/Board";
import { chaseStopped, chaseCountOf } from "./chaseStopped";
import { bandTabs, tabOfSource, bandLabel, bandHead, withDefaultList, showsPlan, stillShown, listKey, readBandTab, writeBand, TAB_KEY, DEFAULT_LIST_KEY } from "./bandTabs";
// AS runNowLine, NOT nowLine — this file already has a local `nowLine` deep inside the panel (the
// live-speech line), and an import shadowed by a const 5,000 lines later is legal JavaScript and a
// trap for whoever edits either one next.
import { nowLine as runNowLine } from "./nowLine";
import { runDelete } from "./runDelete";
import NudgeCog from "./NudgeCog";
import ContextCog from "./ContextCog";
import BandSettings from "./BandSettings";
import { unseenSubagents } from "./unseenSubagents";
import { deleteReport as deleteReportFile, reportIndexSets, listReports } from "../../utils/reportOps";
import { raise, raiseError } from "../../atoms/Banner/bannerStore";
import SEND_ICON from "../../assets/send.png";
import { collectLinks } from "./chatLinks";
import { joinSpoken } from "./spokenJoin";
import "./styles.scss";
import { addressedTo, isAddressed } from "../../atoms/openTarget";

// agent presence. SEVERAL bots, not one: every connected project has its own bot,
// visible at ALL times — you never switch namespaces to find a bot (it can switch namespaces for
// you eventually, not the other way around). Each bot: the chat icon wearing a small bot face, a
// truly transparent circle, its project label, its own remembered position. Presence is shown as
// it really is (offline included — unconditional for now, his call). DRAGGING and CLICKING are
// SEPARATE PARTS: the grip (shows on hover) drags and docks; the bubble itself only clicks.
const CLASSNAME = "agent-chat";
// THE HOST'S SLASH COMMANDS — one list, two doors: the `/` panel beside the board, and the popup
// that opens the moment you type `/` in the composer (his ask: *"typing / should bring up the
// list"*). The host does not publish which commands it has, so this is the set it is known to
// answer; a command typed that is not here still sends — the list suggests, it never gates.
// ONLY WHAT ACTUALLY RUNS. /context, /cost, /status, /help, /model are terminal-local: sent through
// a session they arrive at the model as text (measured — he pressed /usage twice and watched
// "running…" forever). /usage is answered by the hub running the CLI; /compact the SDK handles.
// Skills come from the host's supportedCommands() once it exposes them — the list, not this one.
const SLASH_COMMANDS = [
  { cmd: "/usage", what: "plan limits — session and week, with reset times" },
  { cmd: "/compact", what: "summarise and free the context" },
];
const EDGE = 18; // docked margin
const STACK = 78; // default vertical spacing per undragged bot

// CHAT MARKDOWN (his ask, 2026-08-09) — bubbles get LIGHT formatting: bold, italic, inline code,
// strikethrough, links, tight lists, quotes and fenced code. Deliberately NOT `atoms/Markdown`:
// that renderer is built for a PAGE — document-sized headings, block margins, its own code
// background, tables, the right-click Commentable wrapper — and every one of those fights a small
// colored bubble (which is why the first attempt at full markdown here looked wrong). Headings
// render as bold lines; tables, images and `::blocks` stay on the TV. That split is the point:
// bubbles carry light formatting, the TV carries the full vocabulary.
//
// Everything the markdown paints (code fills, quote bars, rules) uses `--md-ink`/`--md-line`,
// set per bubble kind in styles.scss — so the SAME styling sits correctly on his purple bubble,
// on agent bubbles, and on every per-visitor color without hand-tuning each one.
// REFERENCES IN A SENTENCE ARE HOW AN AGENT POINTS (his design call: "it's better to just keep it
// in the chat"). `:report[…]` was already a chip; `:file[…]`, `:ns[…]` and `:ui[…]` join it, and the
// same reference that renders as a chip is what the spotlight lights up. That is the whole pointing
// feature — no new verbs, and it works minimised because the bubble is the anchor.
// The grammar itself lives in `chatLinks` — the collector and this renderer have to mean the same
// thing by "a link", so there is one copy of it and both read from there.

// The reference chips a bubble can carry. Deliberately the SAME components the markdown renderer
// uses — a `:file[…]` must mean the identical thing in a chat bubble and in a document, or agents
// have to learn two dialects for one idea.
// inline references, now the registry's own. `help` and `diff` were missing for no reason
// other than that nobody had needed them in a bubble; a chat that carries the vocabulary carries all
// of it. Falls back to ReportLink for an unknown name, exactly as before.
const REF_BLOCKS = {
  report: ReportLink,
  ns: NsLink,
  file: FileLink,
  ui: UiLink,
  help: (BLOCKS.help && BLOCKS.help.Component) || ReportLink,
  diff: (BLOCKS.diff && BLOCKS.diff.Component) || ReportLink,
};
// The open door wants a language; without one the pane falls back to plain text and the file loses
// its highlighting for no reason other than which door opened it.
const langFromPath = (p = "") => {
  const ext = String(p).split(".").pop().toLowerCase();
  return (
    { js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript", ts: "typescript",
      tsx: "typescript", json: "json", md: "markdown", scss: "scss", css: "css", html: "html",
      yml: "yaml", yaml: "yaml", sh: "shell", py: "python" }[ext] || "text"
  );
};


// THE INLINE RENDERER lives in `chatInline.js` so it can be unit-tested — AgentChat.js cannot be
// imported under jest (its chain reaches react-markdown). It is wired here with the two deps that
// would otherwise drag that weight into it: the chip registry and the colour swatch. The block
// parser `renderChatMessage` below (shared with Board and CodePane) calls these.
const { renderInline, chatColors } = createChatInline({
  REF_BLOCKS,
  ColorSwatch,
  // The chat already holds `BLOCKS`, so the generic chip in a bubble opens the same component a
  // document's chip opens — one registry, two parsers, which is this split's standing rule.
  blockFor: (name) => (BLOCKS[name] || {}).Component,
});

// THE BLOCK PARSER, ITS LIST COMPONENT AND TABLE HELPERS MOVED TO chatMessage.js so they can be
// unit-tested without AgentChat's un-importable (ESM) Markdown chain — the same move chatInline.js
// made for the inline renderer (board 1796063060070). AgentChat wires and re-exports them below.

// Attributes, parsed the way the directive syntax actually works: a quoted value may hold spaces
// and pipes, an unquoted one stops at the first space. Getting this wrong is what silently ate a
// `::question` on RFC-049, so the chat uses the same rule rather than a looser one.
// parseAttrs moved to chatInline.js (the renderer uses it); re-exported here for any caller.
export { parseAttrs };

// One directive → one registry component. Unknown names render as the literal text they were, so a
// sentence that merely looks like a directive is never swallowed.
function SvChatBlock({ name, label, attrs, line, from = 0, to = 0, children, kind = "leaf", src = "" }) {
  const [dark] = useAppDark();
  const entry = BLOCKS[name];
  if (!entry || !entry.Component) return null;
  const { Component } = entry;
  // KIND AND SOURCE TRAVEL WITH THE BLOCK, as they do from the document renderer. A `:::run` in the
  // chat arrived without them, so RunBlock took it for a SAVED action named "" — "loading…", then a
  // "saved action" card around steps that were written right there (his catch: "it's not a saved
  // action, why is it in a saved action block?").
  return (
    // `markdown` IS THE SCOPE THE BLOCK STYLES LIVE IN — and it re-declares the theme tokens as
    // LIGHT, because a DOCUMENT is explicitly light or dark rather than following the app. That is
    // right for the TV and wrong here: adding the class without its `--dark` twin is what pinned a
    // white card into a dark chat. A chat is not a document; it follows the app, like the panel
    // around it does.
    <div className={`chat-md__block markdown${dark ? " markdown--dark" : ""}`} {...(from ? { "data-md-start": from, "data-md-end": to } : {})}>
      <Component name={name} kind={kind} src={src} label={label} attrs={attrs} line={line} node={null}>
        {children}
      </Component>
    </div>
  );
}


// THE BLOCK PARSER, WIRED. The logic lives in chatMessage.js (unit-tested without AgentChat's
// un-importable Markdown chain); here it gets the real deps — the inline emitters, the directive
// attr parser, the block registry and the block component. renderChatMessage stays a HOISTED export
// so Board and CodePane keep importing it from AgentChat and the import cycle resolves at call time.
const { renderChatMessage: _renderChatMessage } = createChatMessageRenderer({
  renderInline,
  chatColors,
  parseAttrs,
  BLOCKS,
  SvChatBlock,
});
export function renderChatMessage(text, base = 0) {
  return _renderChatMessage(text, base);
}

// How much of the screen a filled TV leaves under itself. Small on purpose — "fill" should reach
// the bottom, just not touch it.
const TV_BOTTOM_GAP = 12;

// The eight resize zones — sides drag one axis, corners both. mw/mh multiply dx/dy into the
// width/height delta; the cursor on each zone is the only handle chrome.
const RESIZE_ZONES = [
  { k: "n", mw: 0, mh: -1 }, { k: "s", mw: 0, mh: 1 },
  { k: "e", mw: 1, mh: 0 }, { k: "w", mw: -1, mh: 0 },
  { k: "ne", mw: 1, mh: -1 }, { k: "nw", mw: -1, mh: -1 },
  { k: "se", mw: 1, mh: 1 }, { k: "sw", mw: -1, mh: 1 },
];
// Double-click resets THE AXIS you clicked (his call: "one side at a time") — a side edge
// hands back its own dimension, a corner both. The reset callback receives (mw, mh) so the
// surface can flex just that axis.
const ResizeBorder = ({ start, onReset, zones = RESIZE_ZONES }) =>
  zones.map((z) => (
    <div
      key={z.k}
      className={`${CLASSNAME}__rz ${CLASSNAME}__rz--${z.k}`}
      title="Drag to resize · double-click to toggle default ⇄ large"
      onPointerDown={start(z.mw, z.mh)}
      onDoubleClick={() => onReset(z.mw, z.mh)}
    />
  ));

// The input textarea grows with its content up to ~6 lines, then scrolls.
const autogrow = (el) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
};

// The cooking line. A SPECIFIC status from the agent shows verbatim — truth wins over theater.
// Only the generic "received" state earns the show: after a beat it cycles through cooking words,
// each with the animated ellipsis, so a working agent never reads as a dead one.
const COOKING = [
  "thinking",
  "cooking",
  "in the lab",
  "stirring the pot",
  "working on it",
  "chewing on it",
  "letting it simmer",
  "crunching",
  "putting it together",
  "still at it",
  "almost plated",
];
// Where the fullness meter points: agents self-compact their room around this record count
// (agents/chat.md); the meter exists because "aren't going to always remember" is true.
const COMPACT_MARK = 300;
// The context window is no longer a constant here — `work.state.ctxWindow` carries it, worked out
// from the model the session reports (see contextWindowFor in feedRows). The 200k that used to live
// on this line was wrong by five times for his sessions and pinned the bar at 100% permanently.
// Focus order across ALL bots — clicking any bot's window brings it above the others; the
// counter only ever climbs, so the last-touched bot is always on top.
let topZ = 8500;
// THE DOCK LINE (his ask, v2): double-click a bot and it joins a neat row along the header —
// anchored after the version chip, stopping short of the right-side buttons. The docked bots
// SPLIT the available width evenly ("space all across evenly, but have as much space as they
// want"): two docked sit wide apart, four tighten up, and every dock/undock re-spaces the whole
// line. The order survives reload (localStorage) — positions recompute for the window you have.
// A BOT HOLDS A SLOT NUMBER, not a place in a queue. The line has fixed positions; taking one is
// taking THAT one, and nobody else moves. Keeping an ordered array meant claiming a spot spliced
// everyone along it — drop into the middle and the whole line slid left, which is not what a line
// of slots does.
// Only bots actually ON SCREEN count.
const mountedBots = new Set();
// The margin a floating bot is clamped to, so it can never be dragged off the edge.
const DOCK_EDGE = 6; // he asked for five to seven
// The hub's one-hit button: every on-screen bot goes home to its own codebase card. The
// old meaning — file into a lane across the top of the window — is gone with the lane.
const dockAllBots = () => window.dispatchEvent(new Event("sv:dockAll"));
// Every visitor project gets ITS OWN color (his call: "everyone who's a visitor has the same
// color, so them cooking both is not as helpful") — a stable hash of the project code to a hue,
// steered off the home-agent green so a visitor never reads as the house. Same name = same color
// everywhere: bubbles, name tags, cooking lines, roster chips, system pills. It lives in the
// workbench now so the SESSION feed can wear the same colours — a peer agent turns up in a direct
// chat too, and it must be the same agent in both places.

// `claude-opus-5-20260101` is a build identifier; `opus-5` is a name. The chip shows the name and
// keeps the identifier on the hover, because the only time the date matters is when you are
// checking exactly which build answered.
//
// AGREED WITH AUTOBOT, character for character, so the two panels read as one system: strip the
// `claude-` prefix and the trailing date, and KEEP the `[1m]` marker — the long-context variant is
// a different thing to be talking to, not a build detail. The date is stripped even when the marker
// sits after it, which a naive `-\d{8}$` misses.
// THE THINKING KNOB'S SETTINGS — the host's thinkingDisplay modes, in the order he would reach for
// them. `null` is the raw stream: everything, as it is thought.
const THINKING_MODES = [
  { display: null, label: "think: full", why: "the whole reasoning, as it streams" },
  { display: "highlights", label: "think: highlights", why: "the turning points, as they happen" },
  { display: "summarized", label: "think: summary", why: "one line for what is being turned over" },
  { display: "omitted", label: "think: off", why: "no reasoning shown — only what is done" },
];
const thinkLabel = (t) => (THINKING_MODES.find((m) => m.display === ((t || {}).display || null)) || THINKING_MODES[0]).label;
const shortModel = (m) =>
  String(m || "")
    .replace(/^claude-/, "")
    .replace(/-\d{8}(?=(\[|$))/, "")
    .replace(/-latest(?=(\[|$))/, "");

// Message-bubble time (his ask: "we need to see the time") — compact clock, full date on hover.
const msgTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
// A LIST ROW NEEDS THE DAY — his catch on the TV's report list: bare times read fine in a chat
// (everything is today) and mean nothing on a list spanning weeks. Today keeps the bare time;
// anything older leads with its date, the board's own style.
const rowWhen = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? msgTime(ts)
    : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${msgTime(ts)}`;
};

// A DURATION IN ONE OR TWO CHARACTERS — for the skinny worklist bar, where his ask was "a time on
// the outside… if it's too much, put more inside." This is the outside form: how long a run has
// sat since it last moved (its "time alone"), compact enough to ride the header beside everything
// else; the fold carries the absolute stamp and the status. "5s", "9m", "2h", "3d".
const compactDur = (ms) => {
  if (!ms || ms < 0) return "";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
};

// WHEN A RUN STARTED, decoded from its id. A run's owner is `run:<id>` and the id is
// `r<base36 ms><2-char seq>` (worklist.cjs `newRunId`), so its creation time is in the id itself —
// recoverable here with no stored field, which is what lets an OLD run show when it began. The hub
// sends `startedAt` directly once the shell has it; until then this reads the same answer off the
// id, so the feature does not wait on a shell restart. A non-run owner (the session's own plan) or
// an id that does not parse to a plausible recent ms returns 0.
const startFromOwner = (owner) => {
  const m = String(owner || "").match(/^run:r([0-9a-z]+)[0-9a-z]{2}$/);
  if (!m) return 0;
  const ms = parseInt(m[1], 36);
  return ms > 1600000000000 && ms < Date.now() + 86400000 ? ms : 0;
};

// WHEN THIS SHOW WENT UP, beside the TV's title — in the language you actually think in about a
// show ("2 hours ago"), his call, and moment is already a dependency here. The absolute stamp stays
// on the hover, because "5 days ago" stops being useful the moment you need to match it to a commit.
const showWhen = (ts) => {
  if (!ts) return "";
  const m = moment(ts);
  return m.isValid() ? m.fromNow() : "";
};
// ...and the same moment as a real clock. BOTH ARE WANTED, at different times: "an hour ago" is how
// you think about a show, the actual time is how you match one to a commit — so the stamp switches
// instead of picking a side, and which side you left it on is remembered.
const showWhenAbs = (ts) => {
  if (!ts) return "";
  const m = moment(ts);
  return m.isValid() ? m.format("MMM D · h:mm A") : "";
};

// THE RECORDER IS VISIBLE FROM THE DOCKED ROW. Floating, the mic peek hangs beside the
// bubble; docked in the card that box lands outside the panel and is clipped — so a recording
// looked stopped the moment he docked the agent. The row itself wears the state: a red dot and
// the elapsed time, static on purpose (a cue that lives on screen for minutes must not animate).
function RecClock({ since, className }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return <span className={className} title="The recorder is running">⏺ {mm}:{ss}</span>;
}

// `onStop` — the stop square on the cooking line itself (his call: one cooking line, with the stop
// ON it, not a second line under it carrying the stop).
function StatusLine({ status, visitor, tok, onStop = null }) {
  const [i, setI] = useState(0);
  const generic = status === "received";
  useEffect(() => {
    setI(0);
    if (!generic) return;
    const t0 = setTimeout(() => setI(1), 2600);
    const iv = setInterval(() => setI((n) => (n === 0 ? 0 : (n % COOKING.length) + 1)), 2600);
    return () => {
      clearTimeout(t0);
      clearInterval(iv);
    };
  }, [status, generic]);
  const text = generic && i > 0 ? COOKING[i - 1] : status;
  // No key: the element persists and the WORD swaps in place — a remount re-ran the entrance
  // animation on every phrase change and read as blinking.
  // a VISITOR cooking wears its plum and its name (his rule: you must be able to
  // tell WHO is cooking at a glance).
  return (
    <div
      className={`agent-chat__status${visitor ? " agent-chat__status--visitor" : ""}`}
      style={visStyle(visitor)}
    >
      {visitor ? `${visitor}: ${text}` : text}
      <span className="agent-chat__dots">
        <i />
        <i />
        <i />
      </span>
      {/* The live token count, after the dots — same place it rides on the panel's cooking line. */}
      {tok && <span className="agent-chat__cooking-tok">{tok}</span>}
      {onStop && (
        <button
          type="button"
          className="agent-chat__stop"
          title="Stop"
          onClick={(e) => { e.stopPropagation(); onStop(); }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="agent-chat__stop-sq" />
        </button>
      )}
    </div>
  );
}

// THE DIRECT CHAT'S COOKING LINE — and it needs BOTH modes. His catch once the host wired
// `assistant.thinking` for real: *"all it shows is your thinking. It ain't showing the fucking
// cooking messages. There needs to still display an animation mode, even though we can have the new
// one here."* So: a SPECIFIC thing in flight ("reading CodePane.js", "moved the window /specs/x")
// shows verbatim, because truth beats theatre — but the moment there is nothing specific, or the
// only thing on offer is the bare word "thinking", it falls back to the room's cycling words. One
// frozen word for a whole turn is indistinguishable from a dead agent, which is the whole reason
// the room's line cycles in the first place.
// The WORDS, separated from the line that draws them, because two different surfaces draw them:
// the open panel's own line, and the closed bubble's peek — and the peek has always been a
// StatusLine. Handing it a CookLine instead swapped the markup underneath the peek's styling and
// drew an empty bubble, which is what he saw: *"it wasn't the word, it was empty."*
function useCookWord(doing, state) {
  const specific = doing && doing !== "thinking" ? doing : "";
  const [i, setI] = useState(0);
  useEffect(() => {
    if (specific) return undefined;
    setI(0);
    const t0 = setTimeout(() => setI(1), 2600);
    const iv = setInterval(() => setI((n) => (n === 0 ? 0 : (n % COOKING.length) + 1)), 2600);
    return () => {
      clearTimeout(t0);
      clearInterval(iv);
    };
  }, [specific]);
  return specific || (state === "waiting" ? "waiting on you" : i > 0 ? COOKING[i - 1] : "thinking");
}

// THE NUMBER COUNTS UP. A token figure that jumps 1,200 → 2,749 reads as a glitch; one that runs
// through the numbers reads as work happening (his ask: "animate it growing, number by number —
// the distance between the changes decides how fast it changes"). Each new target starts a run
// from wherever the display is; the run's length grows with the gap, so a small step ticks and a
// big one sprints, and both land exactly on the target.
function useCountUp(target) {
  const [shown, setShown] = useState(target);
  const ref = useRef({ from: target, to: target, t0: 0, dur: 0, raf: 0 });
  useEffect(() => {
    const r = ref.current;
    if (target === r.to) return undefined;
    cancelAnimationFrame(r.raf);
    r.from = shown;
    r.to = target;
    r.t0 = performance.now();
    const gap = Math.abs(target - shown);
    // 200ms for a handful, up to ~1.4s for thousands — never so slow it lags the next update.
    r.dur = Math.min(1400, 200 + Math.sqrt(gap) * 18);
    const step = (now) => {
      const k = Math.min(1, (now - r.t0) / r.dur);
      const eased = 1 - (1 - k) * (1 - k);
      setShown(Math.round(r.from + (r.to - r.from) * eased));
      if (k < 1) r.raf = requestAnimationFrame(step);
    };
    r.raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(r.raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return shown;
}

// THE AGENT'S OWN WORKLIST — autobot's `mcp__worklist__set`, arriving as `todo.updated` on the
// session stream and folded into `state.todo` (feedRows). His ask, and the reason it is here rather
// than in a document: *"work that follows you and you can see the progress"* — and, sharper, that it
// helped ME as much as him. A list written in prose is one I can quietly stop honouring; a list on
// screen is one he can hold me to.
//
// IT IS THE HARNESS'S STATE, NOT OURS. We render whatever the session says, in the session's own
// order — no sorting, no re-grouping. The model's ordering is its plan.
//
// CLOSED IT IS ONE LINE: what it is doing now, and how far in. Open, the whole plan. A worklist that
// costs the conversation five lines forever is a worklist he will collapse once and never see again.
// A JOB'S RUN IS NOT A SKILL'S LIST (his ask, 2026-10-08: the job *"was supposed to look distinct
// from just a skill run, so I could see that it was work they executed, and it's waiting for me
// with a report"*). It used to render as the same `WorkList` with `job:month-close` in the source
// chip — a label on somebody else's component.
//
// THE CARD READS THE RUN RECORD, NOT THE CHAT. The event stream says what the agent did; the record
// says what happened to the job — its status, the account it filed, the rating. A card built from
// events alone would be the agent's testimony about its own work, and a job exists precisely so its
// result is checkable without that. `window.systemview.jobs` has been exposed since RFC-005 §10 and
// nothing in this app had ever called it.
//
// AND FINISHED WORK WAITS. A completed skill plan says "plan complete" and he clears it. A completed
// JOB has handed something over, so the card's last state is the report sitting there with the
// rating beside it — the rate verb's own comment has always said *"capturable where the report is
// READ."* This is that place.
// WHAT COUNTS AS AN ACCOUNT — A REPORT, and the harness is the authority on that, not this row.
//
// `nudge.cjs excusedOf` is what actually decides whether a declared-abandoned run stops being
// nudged, and it takes a REPORT specifically. `tests/nudge.js` pins that by name — *"a branch is
// not an account"* — so the rule is deliberate: a branch or a document says work HAPPENED, while
// the account a dropped procedure owes is the statement of what it was and why it stopped, and only
// prose carries that.
//
// This set was briefly widened to `report|branch|document|card|link` on the reasoning that a run
// which BUILT something attaches its proof instead. The reasoning is fine and the place was wrong:
// widening it here made the DRAWER draw a run as accounted while the harness went on nudging it —
// one fact with two answers, and the surface was the one lying. Widening the exit from work is also
// the change an agent benefits from, which is exactly the change it should not make on its own.
//
// SHOWING IS NOT ACCOUNTING. `RunAttachments` below still renders every kind, because "what did
// this run point at" and "has this run earned an ending" are different questions — the first was
// genuinely missing (*"I can't see a report… it should be at the top when I expand, a link to
// it."*) and is answered by rendering everything.
const ACCOUNT_KINDS = new Set(["report"]);
const isAccounted = (attachments) =>
  Array.isArray(attachments) && attachments.some((a) => a && ACCOUNT_KINDS.has(a.kind));

// WHAT THE RUN POINTS AT — one component, both rows. His words: *"I can't see a report... it
// should be at the top when I expand, a link to it."* It lived inside `WorkList` only, so a JOB's
// attached report was stored, counted toward "accounted", and shown nowhere — the account existed
// and no surface could open it. Reports open as the file they are; other kinds name themselves.
// AN ATTACHED REPORT IS LOOKED UP, NEVER COMPOSED. This built the path out of the ref —
// `.systemview/report.<project>.<ref>.md` — which was the filing convention when every report came
// through `show()` and landed in that folder. A report is a REGISTERED DOCUMENT now and lives
// wherever it was written, so the composed path pointed at a file that had never existed: his press
// answered "no such file or directory" on an attachment that was correctly recorded. The registry
// is the thing that knows id → path, so the ref is resolved against it and the composed guess is
// only a fallback for a ref the registry has never heard of.
function reportPathOf(ref, registry, project, projectCode) {
  const hit = (registry || []).find((r) => r && String(r.id) === String(ref));
  if (hit && hit.path) return hit.path;
  return `.systemview/report.${project || projectCode}.${ref}.md`;
}

function RunAttachments({ attachments, projectCode }) {
  // IT ASKS, rather than being handed the registry. The rows live in a ref inside an effect several
  // components up, and threading them through WorkList and JobRun to reach a leaf would put the
  // same prop on two call sites for one link. A run has a handful of attachments at most and this
  // only fires when one of them is a report, so the read is cheaper than the plumbing.
  const { SystemViewService } = useContext(ServiceContext);
  const [reg, setReg] = useState([]);
  const wantsReport = Array.isArray(attachments) && attachments.some((a) => a && a.kind === "report");
  useEffect(() => {
    if (!wantsReport) return;
    let dead = false;
    const svc = SystemViewService && SystemViewService.Agent;
    if (!svc || !svc.documentsRegistry) return; // an older hub — the composed fallback still draws
    svc
      .documentsRegistry({ projectCode, kind: "report" })
      .then((rows) => !dead && setReg(Array.isArray(rows) ? rows : []))
      .catch(() => {});
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsReport, projectCode]);
  if (!Array.isArray(attachments) || !attachments.length) return null;
  return (
    <div className={`${CLASSNAME}__worklist-attachments`}>
      {attachments.map((a, i) =>
        a && a.kind === "report" ? (
          <FileLink
            key={`${a.kind}:${a.ref}:${i}`}
            label={reportPathOf(a.ref, reg, a.project, projectCode)}
            attrs={{ project: a.project || projectCode }}
          />
        ) : a ? (
          <span key={`${a.kind}:${a.ref}:${i}`} className={`${CLASSNAME}__worklist-attachment`}>
            {a.kind}: {a.ref}
          </span>
        ) : null
      )}
    </div>
  );
}

// THE DELETE IS HIS, FOR EVERY RUN — his ask, 2026-11-07: *"I need to be able to delete anything…
// jobs, or list or whatever it is"*, because the nudge is aimed at the agent and he wants to be
// able to stop it himself: *"they're nudging you — I want to stop myself."* The lane rows had a 🗑
// and the job and skill cards had only the ×, which clears the VIEW and leaves the record on disk,
// nudging.
//
// SAME GESTURE AS THE LANE ROW, SAME CLASSES, so the strip has one delete idiom: the 🗑 at the end
// of the row, and the two-step confirm under it for anything not done — press once, the control
// turns into the question; press "yes, delete" and the record is unlinked. A DONE run (or one
// abandoned WITH its account) deletes plain, no confirm — its ending is already on the record.
// What the confirm says is decided in runDelete.js, not here, for the same reason laneConfirm()
// exists: the control and its warning must never disagree about the same run.
//
// IT DELETES THE RECORD, NOT THE VIEW. The press goes through the same door the lane 🗑 uses
// (deleteLaneRun → worklist.deleteRun, which unlinks the run file), so the nudging stops because
// the run is GONE — the × beside it stays the view-clear it always was.
function useRunDelete({ onDelete, done = 0, total = 0, abandoned = false, accounted = false }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!onDelete) return { del: null, confirm: null };
  const d = runDelete({ done, total, abandoned, accounted });
  const fire = async (e) => {
    e.stopPropagation();
    setBusy(true);
    setErr("");
    try {
      await onDelete();
      return; // the row is gone — nothing left to un-busy
    } catch (e2) {
      setErr((e2 && e2.message) || "delete failed");
    }
    setBusy(false);
  };
  const press = (e) => {
    e.stopPropagation();
    if (d.plain) return fire(e);
    setArmed((a) => !a);
    return undefined;
  };
  const del = (
    <button
      type="button"
      className={`${CLASSNAME}__lane-del`}
      title={d.plain ? "delete this run's record" : "delete this run — it is not done, so it asks first"}
      onClick={press}
    >
      🗑
    </button>
  );
  const confirm =
    armed && !d.plain ? (
      <div className={`${CLASSNAME}__lane-confirm`} onClick={(e) => e.stopPropagation()}>
        <span className={d.warn ? `${CLASSNAME}__lane-confirm-warn` : ""}>{d.text}</span>
        <button type="button" disabled={busy} onClick={fire}>yes, delete</button>
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); setArmed(false); }}>no</button>
        {err && <span className={`${CLASSNAME}__lane-confirm-warn`}>{err}</span>}
      </div>
    ) : null;
  return { del, confirm };
}

function useNudgeEta({ source = "", runKey = "", projectCode = "", off = false }) {
  const [eta, setEta] = useState(null);
  // The idle window in seconds (idleMin × 60) — the DENOMINATOR for the countdown bar: a bar that
  // shrinks toward the nudge needs to know the whole it is a fraction of. Same number for both the
  // selector path and the older eligibility path, because the nudge's window is idleMin either way.
  const [windowSec, setWindowSec] = useState(null);
  // THE CYCLE LENGTH, carried out of the same read the countdown already does. The row needs it to
  // tell a run the chaser has GIVEN UP ON from one it is simply not pointing at right now: both
  // show no countdown, and only one of them means nothing will ever fire again.
  const [giveUpAfter, setGiveUpAfter] = useState(null);
  useEffect(() => {
    if (off || !source) return undefined;
    let alive = true;
    let cfg = null;
    let quietSince = 0;
    let pick; // undefined = older shell (no picks map); null = the selector picks nothing here
    const apply = (r) => {
      if (!alive || !r || !r.ok) return;
      cfg = r.settings || null;
      quietSince = Number((r.quiet || {})[projectCode]) || 0;
      pick = r.picks ? r.picks[projectCode] || null : undefined;
      setWindowSec(cfg && cfg.idleMin ? cfg.idleMin * 60 : null);
      setGiveUpAfter(cfg && Number(cfg.giveUpAfter) > 0 ? Number(cfg.giveUpAfter) : null);
    };
    const tick = () => {
      if (!alive) return;
      if (pick !== undefined) {
        // The selector answered. This row counts down ONLY if it is the picked run — matched by
        // owner when the row knows its run id, by source otherwise.
        const mine = pick && (pick.owner === `run:${runKey}` || pick.source === source);
        if (!mine) return setEta(null);
        return setEta(Math.ceil((Number(pick.dueAt) - Date.now()) / 1000));
      }
      // Older shell: the row's own eligibility, as it was before the selector could answer.
      const counted = cfg && cfg.on && (cfg.sources || []).some((pre) => source.startsWith(pre));
      if (!counted || !quietSince) return setEta(null);
      setEta(Math.ceil((quietSince + cfg.idleMin * 60000 - Date.now()) / 1000));
    };
    // ONE shared nudge read (nudgeStore) replaces this hook's own 5s poll — every bot used to read
    // the same bulk object on its own timer. The 1s countdown tick stays local: it is cheap math off
    // the last read, not a hub call.
    const unsub = subscribeNudge((r) => {
      apply(r);
      tick();
    });
    const t = setInterval(tick, 1000);
    return () => {
      alive = false;
      unsub();
      clearInterval(t);
    };
  }, [source, runKey, off, projectCode]);
  return { eta, windowSec, giveUpAfter };
}

// THE DRAWER-HEADER NUDGE — his ask, 2026-11-29: a nudge about to happen, visible on the band's
// own header beside "2 lanes out", without opening the drawer. The nudge door already picks ONE
// run per project (the soonest), so the drawer-level countdown is that pick's `dueAt` — no
// per-row matching, no minimum across rows to compute. One read, one countdown, the next nudge
// this project will get. Older shells with no picks map get nothing here (the worklist rows still
// carry their own), rather than a guess.
function useProjectNudge(projectCode) {
  const [eta, setEta] = useState(null);
  const [windowSec, setWindowSec] = useState(null);
  useEffect(() => {
    if (!projectCode) return undefined;
    let alive = true;
    let dueAt = 0;
    const apply = (r) => {
      if (!alive || !r || !r.ok) return;
      const cfg = r.settings || null;
      const pick = r.picks ? r.picks[projectCode] || null : undefined;
      dueAt = pick ? Number(pick.dueAt) || 0 : 0; // undefined (old shell) or null (nothing picked) → no bar
      setWindowSec(cfg && cfg.idleMin ? cfg.idleMin * 60 : null);
    };
    const tick = () => {
      if (!alive) return;
      setEta(dueAt ? Math.ceil((dueAt - Date.now()) / 1000) : null);
    };
    // Shared nudge read (nudgeStore) — one bulk poll for every bot, not one per project.
    const unsub = subscribeNudge((r) => {
      apply(r);
      tick();
    });
    const t = setInterval(tick, 1000);
    return () => {
      alive = false;
      unsub();
      clearInterval(t);
    };
  }, [projectCode]);
  return { eta, windowSec };
}

// HOW LONG A SUBAGENT MAY BE QUIET — his number, read from the harness that owns it.
//
// The row's amber used to come from `mins >= 10` hardcoded inside `laneLiveness`, which made the
// one judgement this row makes the only thing on the surface he could not set. His ask, 2026-11-09:
// *"control how long they can be idle before they update you."*
//
// IT IS THE SAME NUMBER THE CHASER NUDGES ON, deliberately — one threshold, so the colour on the
// row and the turn that arrives in the chat cannot disagree about when a subagent has been quiet
// long enough to look at. Two numbers would drift and the row would be the one that looked wrong.
//
// null UNTIL THE DOOR ANSWERS, and `laneLiveness` reads that as "nobody said" and falls back to the
// 10 this replaced — never as 0, which would make every thinking subagent instantly late. An older
// shell that does not send the field lands in the same place, which is why the distinction between
// unset and zero is enforced over there rather than papered over with `|| 10`.
function useSubagentIdleMin() {
  const [mins, setMins] = useState(null);
  useEffect(() => {
    const api = typeof window !== "undefined" && window.systemview && window.systemview.nudge;
    if (!api || typeof api.read !== "function") return undefined;
    let alive = true;
    const pull = () =>
      Promise.resolve(api.read())
        .then((r) => {
          if (!alive || !r || !r.ok || !r.settings) return;
          const n = Number(r.settings.subagentIdleMin);
          setMins(Number.isFinite(n) ? n : null);
        })
        .catch(() => {});
    pull();
    // SAME CADENCE AS THE NUDGE COUNTDOWN'S POLL. He changes this in a panel one scroll below the
    // rows it colours, so a row still amber at the old threshold thirty seconds later reads as the
    // setting not having worked.
    const poll = setInterval(pull, 5000);
    return () => {
      alive = false;
      clearInterval(poll);
    };
  }, []);
  return mins;
}

function WorkList({ items, onClear, source = "", projectCode = "", runKey = "", status = null, attachments = null, brief = "", onDelete = null, muted = false, onMute = null, mutes = "run", updatedAt = 0, startedAt = 0, nudges = null }) {
  const [open, setOpen] = useState(false);
  const done0 = (items || []).filter((t) => t.state === "done").length;
  const complete0 = items && items.length ? done0 === items.length : true;
  // THE DECLARED ENDING, WORN (his design): a run marked abandoned stops being nudged only when
  // its account rides it — so the row says which it is. "abandoned · accounted" is an honest
  // ending; "abandoned — no account" is a declaration the nudging rightly ignores.
  const abandoned = status && /abandon/i.test(String(status.text || ""));
  const accounted = isAccounted(attachments);
  // A MUTED LIST SHOWS NO COUNTDOWN, because there is nothing coming. A clock still ticking beside
  // a muted row would be the surface contradicting the record — the exact failure the whole nudge
  // vocabulary is built to avoid.
  const { eta, windowSec: nudgeWindow, giveUpAfter } = useNudgeEta({ source, runKey, projectCode, off: complete0 || muted || (abandoned && accounted) });
  // THE CHASE RAN OUT — his ruling, 2026-12-28: the nudging stops at the top of the cycle. The only
  // reason that ruling is safe is this chip, and the rule it draws from lives in chaseStopped.js
  // with the reasoning (the first stop shipped SILENT and was reverted for it). One definition,
  // read by the row and by its test.
  const chaseCount = chaseCountOf(nudges);
  const chaseIsStopped = chaseStopped({ nudges, giveUpAfter, complete: complete0, muted, abandoned, accounted });
  // His 🗑 — deletes the RECORD (the × beside it only clears the view). Done deletes plain;
  // not-done arms into the confirm. See useRunDelete.
  const runDel = useRunDelete({
    onDelete,
    done: done0,
    total: (items || []).length,
    abandoned: !!abandoned,
    accounted,
  });
  if (!items || !items.length) return null;
  const done = items.filter((t) => t.state === "done").length;
  // FINISHED IS HIS TO CLEAR — his call, and it removes the reliance on agent manners: a completed
  // plan stays on screen for him to look over, and the × retires it from HIS view. The agent's next
  // write brings the clipboard back with the new plan; nothing is deleted anywhere but here.
  const complete = done === items.length;
  const active = items.find((t) => t.state === "active");
  const mark = { done: "✓", active: "▸", pending: "·" };
  return (
    <div className={`${CLASSNAME}__worklist`}>
      <div className={`${CLASSNAME}__worklist-headrow`}>
      <button
        type="button"
        className={`${CLASSNAME}__worklist-head`}
        onClick={() => setOpen(!open)}
        title={open ? "Hide the rest of the plan" : "Show the whole plan"}
      >
        {/* The clipboard LEADS the line — his second pass: no check beside it (the one glyph that
            refused his green: ✓ next to an emoji renders as the EMOJI variant and ignores color),
            just the clipboard, smaller, opening the line it names. */}
        <span className={`${CLASSNAME}__worklist-badge`}>📋</span>
        <span className={`${CLASSNAME}__worklist-count`}>
          {done}/{items.length}
        </span>
        {/* THE SAME BAR THE LANE ROW WEARS (his ask, 2026-10-03). A fraction is read; a bar is SEEN,
            and this header is glanced at far more often than it is opened. Nothing else about the
            row changes — it still opens, still shows the active item, still clears when complete. */}
        <span
          className={`${CLASSNAME}__worklist-bar${complete ? ` ${CLASSNAME}__worklist-bar--done` : ""}`}
          title={`${done} of ${items.length} done`}
        >
          <span
            className={`${CLASSNAME}__worklist-fill`}
            style={fillStyle(done, items.length)}
          />
        </span>
        {/* the run's source — a skill's list is visibly the skill's, not the agent's own plan.
            THE PLAN WEARS "default", FILLED (his revision, 2026-10-26: not a background wash —
            "a badge that says default… a fill compared to the other badges that don't have a
            fill"). The fill is the tell: solid = the session's own working memory, hollow = a
            tracked run's promise. */}
        {source ? (
          <span className={`${CLASSNAME}__worklist-source`}>{source}</span>
        ) : (
          <span
            className={`${CLASSNAME}__worklist-source ${CLASSNAME}__worklist-source--default`}
            // "NEVER NUDGED" WAS TRUE AND STOPPED BEING TRUE. The plan has no RUN record and is
            // not chased by the run chaser — but `pickStaleList` wakes the agent when it sits
            // still for `planStaleMin`, which is 90 minutes and on. A tooltip that tells him a
            // list cannot nudge him, beside a toggle for muting it, is the surface contradicting
            // itself on the one question the control exists to answer.
            title="the session's own plan — working memory, no run record. Not chased like a run, but it does nudge when it sits still"
          >
            default
          </span>
        )}
        {abandoned ? (
          <span
            className={`${CLASSNAME}__worklist-abandoned${accounted ? "" : ` ${CLASSNAME}__worklist-abandoned--bare`}`}
            title={accounted ? status.text : `${status.text} — declared, but no report is attached; the nudging does not stop for the word alone`}
          >
            {accounted ? "abandoned · accounted" : "abandoned — no account"}
          </span>
        ) : null}
        {/* A BRIEF IS WHY THE RUN EXISTS, so the closed row has to SAY one arrived — a paragraph
            that only appears once he opens the fold is a paragraph he never reads. The glyph is
            the whole tell; the words are below, where there is room for them. */}
        {brief ? (
          <span
            className={`${CLASSNAME}__worklist-briefmark`}
            title="this run carries a brief from whoever opened it — open the row to read it"
          >
            ❝
          </span>
        ) : null}
        {chaseIsStopped ? (
          <span
            className={`${CLASSNAME}__worklist-chasestopped`}
            title={`the chaser raised this run ${chaseCount} times and the list never moved, so the nudging stopped at the top of the cycle. The run is NOT excused — it stays open and still owes one of its two endings (every item done, or abandoned with a report attached). Move the list for real and the chase comes back.`}
          >
            {`chased ×${chaseCount} · chase stopped`}
          </span>
        ) : null}
        {eta != null ? (
          <>
            {/* THE COUNTDOWN AS A BAR — his ask, 2026-11-29: the skinny header is the place for one,
                and a bar is SEEN where a number is read. It SHRINKS toward the nudge (fill =
                eta/window), so a nudge about to fire is a sliver and goes hot in the last breath —
                the tell he wants for catching a nudge before it lands and tuning it away. Width
                moves on the 1s tick, never per frame: no standing animation, nothing repainted. */}
            {nudgeWindow ? (
              <span
                className={`${CLASSNAME}__worklist-nudgebar${eta > 0 && eta <= 10 ? ` ${CLASSNAME}__worklist-nudgebar--soon` : ""}`}
                title="the bar shrinks toward the idle nudge"
              >
                <span
                  className={`${CLASSNAME}__worklist-nudgefill`}
                  style={fillStyle(eta, nudgeWindow)}
                />
              </span>
            ) : null}
            <span
              className={`${CLASSNAME}__worklist-nudgeeta`}
              title="when the idle nudge is due — the selector picked THIS run"
            >
              {eta > 0 ? `nudge ~${eta}s` : "nudge due — next idle tick"}
            </span>
          </>
        ) : null}
        {/* The ACTIVE item is the line — not "3 tasks", which says nothing about what is happening.
            With nothing active (finished, or not started yet) it says so plainly. */}
        {/* ONE DEFINITION, read by both rows — see nowLine.js. The words here are unchanged;
            what moved is that the job row now says the same kind of thing in the same place. */}
        <span className={`${CLASSNAME}__worklist-now`}>{runNowLine(items)}</span>
        {/* THE ONE TIME ON THE OUTSIDE — WHEN THIS RUN STARTED (his correction: he wants to read the
            sequence, "this one happened, then that one"). So the bar says how long ago it began; the
            fold carries the absolutes and the last-moved. NOT on the DEFAULT bar — that row is the
            session's own working plan, not a run with a beginning, and he asked for no timestamp
            there (so this is gated on `source`). A finished or abandoned-and-accounted run is not
            counting any more, so the chip is shown only while the run is still live. */}
        {source && startedAt && !complete && !(abandoned && accounted) ? (
          <span
            className={`${CLASSNAME}__worklist-idle`}
            title={`started ${rowWhen(startedAt)}${showWhen(startedAt) ? ` · ${showWhen(startedAt)}` : ""}${updatedAt ? ` — last moved ${rowWhen(updatedAt)}` : ""}`}
          >
            {compactDur(Date.now() - startedAt)} ago
          </span>
        ) : null}
        <span className={`${CLASSNAME}__worklist-chev`}>{open ? "▾" : "▸"}</span>
      </button>
      {/* ABANDONED·ACCOUNTED IS AN ENDING TOO (his ruling, 2026-10-26: "I see this one was
          abandoned, but I can't delete it"). The × clears the VIEW only — the run file stays where
          it died, which is the record; what earns the button is the ending, and there are two. */}
      {(complete || (abandoned && accounted)) && onClear && (
        <button
          type="button"
          className={`${CLASSNAME}__worklist-clear`}
          title={complete ? "Clear the finished plan" : "Clear the abandoned run from your view — its account stays attached to the record"}
          onClick={onClear}
        >
          ×
        </button>
      )}
      {/* MUTE — a list that is LONG, which is not a list that stopped. His, 2026-11-12: *"I know
          I'm not going to finish this today. This list is going to stay open… right now I have to
          tell you to abandon it, but there could be a toggle displayed right on the list."*

          IT IS ALWAYS VISIBLE WHEN MUTED and quiet otherwise. A mute that only showed on hover
          would be silence nobody can see, which is the hole the nudge exists to fill — so the row
          WEARS the state and the toggle is how it comes off. */}
      {onMute ? (
        <button
          type="button"
          className={`${CLASSNAME}__worklist-mute${muted ? ` ${CLASSNAME}__worklist-mute--on` : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onMute(!muted);
          }}
          // TWO ROWS, TWO NUDGES, AND THEY ARE NOT THE SAME NUDGE — his correction: *"the default
          // has a completely different behaviour."* He is right, and the triggers are opposites.
          //
          //   A RUN is chased when the agent has gone QUIET with steps left — `pickNudge` requires
          //   `quietMin >= idleMin`. It means: this procedure stalled.
          //
          //   THE PLAN is chased when the agent is STILL WORKING and the plan has not moved —
          //   `pickStaleList` requires `quietMin < idleMin` and 90 minutes of stillness. It means:
          //   you are busy and your list no longer describes what you are doing.
          //
          // One flag silences whichever applies to the row it is on, and the words have to say
          // which, or the control claims to do one thing while doing another.
          title={
            mutes === "plan"
              ? muted
                ? "Muted — nothing will ask the agent to bring this plan up to date. Press to let it resume."
                : "Mute the stale-plan nudge for this list. It fires while the agent is WORKING and the plan has not moved in 90 minutes — a different thing from a stalled run."
              : muted
              ? "Muted — this run is not being chased. Press to let the nudging resume."
              : "Mute the nudging for this run — it stays open and keeps its place; nothing is abandoned."
          }
        >
          {muted ? "muted" : "🔔"}
        </button>
      ) : null}
      {runDel.del}
      </div>
      {/* THE BRIEF IS NOT BEHIND A PRESS — his report, 2026-11-09: *"if the corrections has
          briefs, I don't see a brief."* It was inside the fold with the attachments, which is
          right for a thing the run POINTS AT and wrong for the thing that says why the run
          exists: two rows read "correction:manager" and nothing on screen said what either was
          about. Closed it is clamped to two lines so a long one cannot push the drawer around;
          open, the whole statement is there — which is why it sits OUTSIDE the fold below rather
          than being written into both states.

          IT IS THE SENDER'S STATEMENT and nothing the owing agent does edits it, which is why it
          is prose on the record rather than a status line (a status is the owner's voice) or a
          first item (an item is work, and this is not). */}
      {brief ? (
        <div
          className={`${CLASSNAME}__worklist-brief${open ? "" : ` ${CLASSNAME}__worklist-brief--clamped`}`}
          title={open ? undefined : brief}
        >
          {brief}
        </div>
      ) : null}
      {runDel.confirm}
      {open && (
        <>
        {/* WHAT THE RUN POINTS AT, FIRST (his: "I can't see a report... it should be at the top
            when I expand, a link to it"). An attachment is the run's product — on an abandoned run
            the attached report IS the account, and an account you cannot open from the row that
            wears "accounted" is a claim, not a record. Reports open as the file they are; other
            kinds name themselves. */}
        <RunAttachments attachments={attachments} projectCode={projectCode} />
        <ul className={`${CLASSNAME}__worklist-items`}>
          {items.map((t) => (
            <li key={t.id} className={`${CLASSNAME}__worklist-item ${CLASSNAME}__worklist-item--${t.state}`}>
              {/* TWO SPANS, TWO STYLES — his correction, twice, and he is right that the honest fix
                  is structural: Chrome draws a row's line-through across inline-block children
                  regardless of what they declare (the spec says atomic inlines escape; the browser
                  disagrees). So the strike lives on the TEXT'S OWN SPAN and the check never shares
                  a decoration with it — there is nothing to escape from. */}
              <span className={`${CLASSNAME}__worklist-mark`}>{mark[t.state] || "·"}</span>
              <span className={`${CLASSNAME}__worklist-text`}>{t.text}</span>
            </li>
          ))}
        </ul>
        {/* THE TIMESTAMPS, ON EXPAND — his ask, and his correction: he opens a run to read when it
            STARTED and when it last MOVED, so the sequence is legible ("this one began, then that
            one; this moved a couple hours ago"). So the fold leads with STARTED (decoded from the
            run's id, so even an old run has it), then LAST MOVED (`updatedAt`), then the STATUS in
            the owner's words with when it was said. Each line is LABELLED here — the bar's bare chip
            is a glance; the fold is where the words go. Absolute on the line, relative on the hover.
            `started` is a sourced run's — the session's own plan has no beginning to show. */}
        {(source && startedAt) || updatedAt || (status && status.text) ? (
          <div className={`${CLASSNAME}__worklist-times`}>
            {source && startedAt ? (
              <span className={`${CLASSNAME}__worklist-moved`} title={showWhen(startedAt)}>
                started {rowWhen(startedAt)}
              </span>
            ) : null}
            {updatedAt ? (
              <span className={`${CLASSNAME}__worklist-moved`} title={showWhen(updatedAt)}>
                last moved {rowWhen(updatedAt)}
              </span>
            ) : null}
            {status && status.text ? (
              <span
                className={`${CLASSNAME}__worklist-statusline`}
                title={status.by ? `declared by ${status.by}` : undefined}
              >
                {status.text}
                {status.ts ? (
                  <span className={`${CLASSNAME}__worklist-when`} title={showWhen(status.ts)}>
                    {" · "}
                    {rowWhen(status.ts)}
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>
        ) : null}
        </>
      )}
    </div>
  );
}

// THE WHITEBOARD — the worklist's sibling (his design, 2026-09-16): freeform markdown for the
// CONVERSATION'S working state — drafts under discussion, values being worked out — the things
// that otherwise float up the chat and have to be re-said. The list is the state of the work;
// the board is the state of the conversation.
//
// OPEN BY DEFAULT — visibility is the entire point; a whiteboard you have to open is the scroll
// problem wearing a toggle. Basic markdown only (renderChatMessage, the chat's own light pass):
// the moment code walls want in, the content belongs on the TV, not here.
//
// THE WIPE IS REAL AND MUTUAL. His × calls the host, the host clears the stored board and emits
// the empty event — every watcher clears together. Not a view-local hide: a shared surface either
// side may erase, and the other finds out the way anyone does — by looking at it.
// THE BAND'S HEADER — one definition, worn in BOTH states, pinned RIGHT in both (his calls: "it
// evolved to what it is — it's a header"; "keep it on the right side").
//
// IT SPEAKS WORK-STATE. The head spent a week saying what was OWED — approvals waiting, clocks
// expiring, objectives blocked — and his ruling once the dashboard existed (2026-11-06) ended
// that: *"all these documents being shown here are irrelevant… I would make it all about the
// worklist. Work in flight. Not about dashboard shit, which I already have on an amazing
// dashboard."* So the line says what is RUNNING — jobs, lanes, subagents, open runs — and nothing
// about documents. The segments come from `bandHead(…)` in bandTabs.js, where they are testable,
// and every count in them is a row the tabs below already draw.
//
// A SEGMENT IS A DOOR into its own tab — his flow since the first head: the line says "2 lanes
// out", you press it, you are looking at the lanes. "nothing in flight" names an empty set, so it
// is text: a button that opens a tab that does not exist is a press that answers nothing.
function WorkbandHead({ open, segs = [], onToggle, onPick, projectCode = "" }) {
  const door = (s) => !!s.tab;
  // THE NUDGE, ON THE DRAWER'S OWN HEADER (his ask, 2026-11-29 — and his correction when I first
  // put it on the WORKLIST header instead: this band head, the "2 lanes out" strip, is the one he
  // meant). A thin bar that drains toward the project's next nudge, hot in the last breath, so a
  // nudge about to fire is seen here without opening the drawer.
  const { eta: nudgeEta, windowSec: nudgeWindow } = useProjectNudge(projectCode);
  return (
    // THE HEAD IS WHAT IT WAS, with doors in it. His correction: *"you weren't supposed to change
    // the style of the headers. You're just supposed to make them clickable."* It reads exactly as
    // before — right-aligned muted text with the chevron at the end — and the only structural
    // reason it is not a single <button> is that a button cannot contain buttons.
    <div className="agent-chat__workband-head" onClick={onToggle} role="presentation">
      <span className="agent-chat__workband-head-text">
        {segs.map((s, i) => (
          <React.Fragment key={s.key}>
            {i ? <span className="agent-chat__workband-sep"> · </span> : null}
            {door(s) ? (
              <button
                type="button"
                // A TONE WHERE THE SEGMENT MEANS SOMETHING IS WRONG — his correction, 2026-11-09:
                // "the header says open run… that should actually show in a not a neutral color."
                // Every other segment names work RUNNING; "N runs open" names work STALLED, and in
                // the same grey as the rest the drawer says all-fine about the one state it exists
                // to catch. The tone is bandHead's to decide, never this render's — the words and
                // their weight are one judgement.
                className={`agent-chat__workband-seg${s.tone ? ` agent-chat__workband-seg--${s.tone}` : ""}`}
                title={open ? "Put the work band down" : `Open the ${s.tab} tab`}
                // A COUNT IS A WAY IN, NOT A SWITCH. His correction, 2026-10-19: *"clicking opens
                // it and closes it — once it's open it just closes it."*
                onClick={(e) => {
                  e.stopPropagation();
                  if (open) onToggle();
                  else if (onPick) onPick(s.tab);
                }}
              >
                {s.text}
              </button>
            ) : (
              <span className={s.tone ? `agent-chat__workband-seg--${s.tone}` : undefined}>{s.text}</span>
            )}
          </React.Fragment>
        ))}
      </span>
      {nudgeEta != null && nudgeWindow ? (
        <span
          className={`agent-chat__workband-nudge${nudgeEta > 0 && nudgeEta <= 10 ? " agent-chat__workband-nudge--soon" : ""}`}
          title={nudgeEta > 0 ? `next nudge ~${nudgeEta}s — the bar drains toward it` : "nudge due — next idle tick"}
          onClick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <span className="agent-chat__workband-nudgebar">
            <span className="agent-chat__workband-nudgefill" style={fillStyle(nudgeEta, nudgeWindow)} />
          </span>
        </span>
      ) : null}
      {/* THE ◎ ON THE HEAD — his ask, 2026-12-29. It was at the end of the tab row, which only
          exists while the band is OPEN, so a reading about what the agent is holding cost a drawer
          press to reach. The head is the part that is always on screen, and it already carries the
          nudge bar for the same reason. It stops its own click, so opening the reading never also
          moves the band. Sits after the nudge bar and before the chevron — his placement. */}
      <ContextCog agent={projectCode} place="head" />
      <span className={`agent-chat__swap-chev${open ? "" : " agent-chat__swap-chev--up"}`}>›</span>
    </div>
  );
}

function Whiteboard({ text, onWipe, shown = null, onShow = null, projectCode = "", chat = "" }) {
  // THE TOGGLE CAN LIVE SOMEWHERE ELSE. It now has a button at the end of the band's tab row, which
  // is where he asked for it — *"put a button at the end of the tabs for the whiteboard, whiteboard
  // icon, so show and hide it"* — and two toggles for one fold is how a surface starts disagreeing
  // with itself. When `shown` is supplied this is controlled and the head stops being a button.
  const controlled = typeof shown === "boolean";
  // CLOSED UNTIL HE OPENS IT — a write never takes the fold. His ruling: *"I'm showing the
  // whiteboard when you edit it automatically. I don't need to see the whiteboard. It can stay
  // there and I could open it if I wanted to audit you, but I don't read it, so I don't want it to
  // open up automatically when you edit it."* The board is the agent's working state and the
  // audit surface for it; an agent writing to its own notes is not an event that earns his screen,
  // and a fold that opens itself while he is reading something else is the same interruption
  // `show` was retired for.
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlled ? shown : ownOpen;
  const setOpen = controlled ? (v) => onShow && onShow(v) : setOwnOpen;
  // Wiping is two-step, the same as every other destructive thing in this app — the armed ×
  // becomes "wipe? yes/no" in place. window.confirm was wrong here and is banned in this codebase
  // (InlineLogs says so in as many words); found AFTER shipping it, his catch.
  const [armed, setArmed] = useState(false);
  if (!text) return null;
  return (
    <div className={`${CLASSNAME}__whiteboard`}>
      <div className={`${CLASSNAME}__whiteboard-headrow`}>
        {controlled ? (
          <span className={`${CLASSNAME}__whiteboard-head ${CLASSNAME}__whiteboard-head--static`}>
            <span className={`${CLASSNAME}__whiteboard-badge`}>▦</span>
            <span className={`${CLASSNAME}__whiteboard-label`}>whiteboard</span>
          </span>
        ) : (
          <button
            type="button"
            className={`${CLASSNAME}__whiteboard-head`}
            onClick={() => setOpen(!open)}
            title={open ? "Fold the whiteboard" : "Show the whiteboard"}
          >
            <span className={`${CLASSNAME}__whiteboard-badge`}>▦</span>
            <span className={`${CLASSNAME}__whiteboard-label`}>whiteboard</span>
            <span className={`${CLASSNAME}__whiteboard-chev`}>{open ? "▾" : "▸"}</span>
          </button>
        )}
        {onWipe && !armed && (
          <button
            type="button"
            className={`${CLASSNAME}__whiteboard-wipe`}
            title="Wipe the whiteboard"
            onClick={() => setArmed(true)}
          >
            ×
          </button>
        )}
        {onWipe && armed && (
          <span className={`${CLASSNAME}__whiteboard-confirm`}>
            wipe?
            <button type="button" className={`${CLASSNAME}__whiteboard-confirm-yes`} onClick={() => { onWipe(); setArmed(false); }}>yes</button>
            <button type="button" className={`${CLASSNAME}__whiteboard-confirm-no`} onClick={() => setArmed(false)}>no</button>
          </span>
        )}
      </div>
      {/* THE FIFTH SURFACE. The four other places that render chat markdown each carry a scope
          provider, and the comments on them record this being chased twice — a `::file`/`::diff`/
          `::commit` with no `project=` reads `scope.projectCode`, which without a provider falls
          through to the URL (`/specs/<pc>/…`) and is therefore whatever page the window happens to
          be on. Measured 2026-12-18: on `/specs/BUApp` a bare block in the chat resolves to BUApp,
          and on a page that is not `/specs` at all it resolves to nothing. The whiteboard was
          missed both times because it is the one chat surface the agent writes for itself. */}
      {open && (
        <div className={`${CLASSNAME}__whiteboard-body`}>
          <MarkdownScopeProvider value={{ projectCode, chat }}>{renderChatMessage(text)}</MarkdownScopeProvider>
        </div>
      )}
    </div>
  );
}

// A LANE ROW — RFC-059: one row per delegated subagent lane, in the same strip as the worklist
// and the whiteboard. A lane is a run whose source is `lane:<branch>`: the row shows a REAL
// fraction from its run list (never a spinner), and a finished lane grows its review — press the
// row and the ::branch block renders right here, live diff and landing included.
// THE LANE PANEL — the window into a lane: its LOG (the real commands and results it
// ran, folded by the same Feed the workbench uses), its branch review, and its ARTIFACTS — the
// janitor's row: worktree still on disk, branch merged or not, run closed or died. What a lane
// did, what it proved, what it left behind — one panel, closed with ×.
const geoOfLog = (el) => ({ scrollHeight: el.scrollHeight, scrollTop: el.scrollTop, clientHeight: el.clientHeight });

// A SUBAGENT'S CHAT — ONE DEFINITION, AND ONE ROW THAT OPENS IT.
//
// A lane's chat and a lane-less subagent's chat are the same thing: a routed event log, a cook
// line while it thinks, and somewhere to stand it. His question: *"other subagents that don't
// have lanes — why shouldn't I be able to open up their chats?"* No reason. The only thing a lane
// adds is a branch, and a branch is the OTHER fold — so `LanePanel` draws both and nothing here
// knows which kind it is serving.
//
// THE SCROLL FOLLOWS, LIKE A CHAT. Same `sticking` the conversation uses: geometry moving is not a
// decision, so only a scroll that moves `scrollTop` while the box holds still may stop the follow.
//
// THE COOK LINE SITS OUTSIDE THE SCROLL. Inside, it scrolled out of view the moment the feed grew
// past the box — rendering correctly and invisible, which is indistinguishable from not working.
// NO STOP BUTTON, deliberately: nothing here can interrupt a subagent, and a square that did
// nothing would be worse than no square.
function SubagentChat({ events, finished = false, resetOn = "", empty = "" }) {
  const cooking = useMemo(() => laneCook(events, finished), [events, finished]);
  const logRef = useRef(null);
  const stick = useRef(null);
  if (!stick.current) stick.current = createSticking();
  useEffect(() => { stick.current.reset(); }, [resetOn]);
  useEffect(() => {
    const el = logRef.current;
    if (!el || !stick.current.following) return;
    el.scrollTop = el.scrollHeight;
    stick.current.pin(geoOfLog(el));
  }, [events, cooking]);
  return (
    <>
      <div
        className={`${CLASSNAME}__lanepanel-log`}
        ref={logRef}
        onScroll={() => {
          const el = logRef.current;
          if (el) stick.current.scrolled(geoOfLog(el));
        }}
      >
        {events && events.length ? (
          <Feed rows={foldEvents(events)} />
        ) : (
          <div className={`${CLASSNAME}__lanepanel-empty`}>{empty || "no log held — it ran before this view attached, or its events aged out"}</div>
        )}
      </div>
      {cooking && <CookLine doing={cooking.doing} state={cooking.state} liveChars={cooking.liveChars} />}
    </>
  );
}

// ONE ROW, AND THE BRANCH IS OPTIONAL.
//
// His ruling, 2026-11-01, after finding a second row component living below this one: *"don't you
// just put them inside the same component that holds a lane? The lane doesn't have a connection.
// Why is it being different? That's insanity."* He is right. A lane and a lane-less subagent are
// the same row — an icon, a name, a liveness pill, folds you open — and the ONLY difference is
// that one has a branch. So the branch is a prop that may be absent, never a second file:
//   · no branch  → no branch fold (laneFolds), no git reads, no delete, no bar
//   · no branch  → `ended` says whether it finished, because there is no item list to count
// What existed before was a hand-copied shell: its own 30s beat with the same guard, its own
// laneLiveness call, its own head, chevron, fold and chat body — plus a "pull out" nothing ever
// passed, which is how a copy hides a dead verb. Two copies of one row drift; this is the fix.
function LanePanel({
  source = "",
  items = [],
  laneEvents,
  brief = "",
  projectCode,
  headExtra = null,
  name = "",
  iconTitle = "",
  ended = false,
  chatEmpty = "",
  resetKey = "",
  state = "",
}) {
  // THE BRIEF AT THE TOP (his ask): the prompt that scoped this lane, shown where the lane is
  // monitored — the owner's context compressed into instructions is exactly what a reader needs
  // to judge the log below it. Folded, because it can be long and the log is the live half.
  const [briefOpen, setBriefOpen] = useState(false);
  // THE SUFFIX IS THE BRANCH, by convention — and an empty source is a row that has none.
  const branch = source ? source.slice(5) : "";
  const [arts, setArts] = useState(null);
  // THE LANE'S REPO, WHICH IS NOT ALWAYS THIS CHAT'S. The panel is drawn in the room of the session
  // that spawned the lane; the lane may have worked in a different repository — and then the
  // artifacts read empty and the ::branch block below diffs a branch that is not there, which is
  // what `main...lane/corpus-kind: unknown revision` actually means. The run record cannot say
  // (`source: "lane:<branch>"` is a branch name and nothing else), so the hub is asked which project
  // holds the branch. Until it answers, this chat's project is the assumption — right for the
  // common case, and the same behaviour as before for everything else.
  const [repo, setRepo] = useState(projectCode);
  useEffect(() => {
    let dead = false;
    setRepo(projectCode);
    // NOTHING TO ASK WITH NO BRANCH. `branchOwner("")` would send every lane-less subagent row to
    // the hub to ask which project holds a branch name that is the empty string.
    if (!branch) return () => { dead = true; };
    (async () => {
      try {
        const r = await hostFiles(projectCode).branchOwner({ branch });
        if (!dead && r && r.ok && r.projectCode) setRepo(r.projectCode);
      } catch {
        /* older hub, no such verb — the assumption stands */
      }
    })();
    return () => { dead = true; };
  }, [projectCode, branch]);
  useEffect(() => {
    let dead = false;
    // WITH NO BRANCH THERE ARE NO ARTIFACTS — and `arts` is only read by the branch fold, which
    // does not exist in that case. Left null rather than set to {}, so nothing can render a
    // confident "no worktree left behind" about a row that never had one.
    if (!branch) return () => { dead = true; };
    (async () => {
      try {
        const p = hostFiles(repo);
        const [wt, bs] = await Promise.all([
          p.worktrees ? p.worktrees().catch(() => null) : null,
          p.branchState ? p.branchState({ branch }).catch(() => null) : null,
        ]);
        if (!dead) setArts({
          worktree: wt && (wt.worktrees || []).find((w) => !w.main && w.branch === branch),
          branch: bs,
        });
      } catch { if (!dead) setArts({}); }
    })();
    return () => { dead = true; };
  }, [repo, branch]);
  const done = items.filter((t) => t.state === "done").length;
  // WHAT "FINISHED" MEANS DEPENDS ON WHETHER THERE IS A LIST. A lane is finished when its own
  // registered list is complete. A lane-less subagent has no list at all, so finishing is a fact
  // its spawning call reported — never inferred from the events going quiet, because a subagent
  // thinking for two minutes is silent and alive.
  const finished = branch ? items.length > 0 && done === items.length : !!ended;
  const died = !finished && items.some((t) => t.state === "active");
  // IS IT MOVING — re-derived on a beat, because elapsed is the one fact on this row that goes
  // wrong by standing still. One beat for both kinds of row, which is the point of this being one
  // component: the copy below used to run a second identical interval.
  const [, setBeat] = useState(0);
  useEffect(() => {
    if (finished || !laneEvents || !laneEvents.length) return undefined;
    const t = setInterval(() => setBeat((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, [finished, laneEvents]);
  // HIS THRESHOLD, NOT A CONSTANT — see useSubagentIdleMin. The beat above already re-derives this
  // every 30s, and the countdown below needs a faster one, so both are driven from `live`.
  const idleMin = useSubagentIdleMin();
  const live = laneLiveness({ events: laneEvents, finished, idleMin });
  // The log, the cook line and the scroll-follow are `SubagentChat`'s — the chat fold renders it.
  // The panel already HOLDS the log, so it needs nothing passed to answer the same question.
  const delegated = !!laneEvents;
  // THE TWO SECTIONS.
  // NOTHING AUTO-EXPANDS. I had the running case open its chat on the grounds that he came to
  // watch — and watched it slam a section open under his hand every time he opened a lane. His
  // ruling: *"stop automatically expanding any part of the lane when you open it up — now they
  // open up neatly."* Two closed sections is the whole offer: he scrolls and opens the one he
  // wants, and a lane with no chat says so when he asks it rather than being pre-opened at him.
  const [open, setOpen] = useState({});
  const folds = laneFolds({ chat: !!(laneEvents && laneEvents.length), branch: !!branch });
  const work = laneWork({ brief, commits: (arts && arts.commits) || [] });
  const follow = laneFollow({ events: laneEvents, finished });
  const changes = laneChanges({
    files: arts && arts.branch && arts.branch.applied ? new Array(arts.branch.applied.total || 0).fill(0) : null,
    commits: (arts && arts.commits) || [],
  });
  return (
    <div className={`${CLASSNAME}__lanepanel${state ? ` ${CLASSNAME}__lanepanel--nobranch ${CLASSNAME}__lanepanel--${state}` : ""}`}>
      {/* THE HEADER THAT WAS ALREADY HERE. The block — this header, the lane, the chat — was
          always one thing, and above it sat a SECOND header repeating the identity and carrying
          the bar, the counts, the chips, the liveness and the bin. That is the double wrap: *"a
          lane inside of a lane."* Nothing about this header moves or is rearranged; the wrapper's
          items come DOWN into it as `headExtra`, at the end, where the ✕ used to be. The ✕ closed
          something nothing needed closing, and the bin takes its place. */}
      <div className={`${CLASSNAME}__lanepanel-head`}>
        <span
          className={`${CLASSNAME}__lane-icon`}
          title={iconTitle || (delegated
            ? "a subagent is working in this branch — its log is the chat below"
            : "no live log for this lane: either this agent's own work, or a subagent whose session has ended")}
        >
          {delegated ? "\u{1F916}" : "\u{1F33F}"}
        </span>
        {/* THE NAME IS THE BRANCH when there is one. With no branch the row still has to be
            legible, so the caller gives it one — the brief that scoped the subagent — because an
            id and an event count is visible without being legible. */}
        <span className={`${CLASSNAME}__lanepanel-name`} title={name && brief ? brief : undefined}>{name || branch}</span>
        {/* THE WORDS ONLY — the fraction rides the bar now, at the other end of this line, and
            a header that says `8/8 … ████ 8/8` is one measurement printed twice. What is left
            here is what the number cannot say: that the run CLOSED, or that it died and where. A
            run still going says nothing, because the bar is already saying it. */}
        {(finished || died) && (
          <span className={`${CLASSNAME}__lanepanel-run`}>
            {finished ? "run closed" : `died at: ${(items.find((t) => t.state === "active") || {}).text}`}
          </span>
        )}
        {/* THE HEAD'S EXTRAS DEPEND ON STATE THIS PANEL OWNS — the liveness pill above all — so a
            caller may pass a function and be handed it, rather than computing a second copy. */}
        {typeof headExtra === "function" ? headExtra({ live, finished, done, total: items.length }) : headExtra}
      </div>
      {/* TWO FOLDS, AND THAT SEPARATION IS THE WHOLE POINT OF THIS PANEL.
          His instruction: *"you got to separate the lanes and the chat, and make it so that they
          expand, so that I don't get cluttered with the lane information when I want to see the
          chat, or the chat information when I want to see the lane."* A lane is a BRANCH — what it
          is for, what it changed, what it left behind — and it is usually also a SUBAGENT, which is
          a conversation. Stacking both in one scroll meant the log pushed the branch facts off the
          top the moment the lane said anything, and reading the branch meant scrolling past the log.
          BOTH START CLOSED and nothing here decides otherwise — each is its own toggle and
          neither one closes the other. */}
      {folds.map((f) => (
        <div key={f.key} className={`${CLASSNAME}__lanefold${open[f.key] ? ` ${CLASSNAME}__lanefold--open` : ""}`}>
          <button
            type="button"
            className={`${CLASSNAME}__lanefold-head`}
            aria-expanded={!!open[f.key]}
            onClick={() => setOpen((o) => ({ ...o, [f.key]: !o[f.key] }))}
          >
            <span className={`${CLASSNAME}__lanefold-chev`}>{open[f.key] ? "▾" : "▸"}</span>
            {f.label}
            {/* A COUNT, NEVER A CLIP OF PROSE. What belongs on a closed fold is the one number
                that says whether opening it is worth it; a truncated sentence on a head is the
                thing he threw out of the row — *"some long cut-off wording… you can't even read
                it."* Numbers do not truncate. */}
            {f.key === "chat" && (
              <span className={`${CLASSNAME}__lanefold-n`}>
                {laneEvents && laneEvents.length ? `${laneEvents.length} message${laneEvents.length === 1 ? "" : "s"}` : "no log held"}
              </span>
            )}
          </button>

          {open[f.key] && f.key === "branch" && (
            <div className={`${CLASSNAME}__lanefold-body`}>
              {laneFoldOrder({ finished }).map((part) => {
                /* WHAT IT IS FOR, IN FULL AND WRAPPED. This is where the sentence he wanted
                   actually belongs — *"I told you that I want to go IN and see exactly what it's
                   about."* No clip, no ellipsis, no 72-character budget, because there is room
                   down here and none up there. */
                if (part === "brief") {
                  return (
                    <div key={part} className={`${CLASSNAME}__lanepart`}>
                      <div className={`${CLASSNAME}__lanepart-title`}>what this lane is for</div>
                      {work.text ? (
                        <>
                          <div className={`${CLASSNAME}__lanepart-work`}>{work.text}</div>
                          <div className={`${CLASSNAME}__lanepart-from`}>{work.says}</div>
                        </>
                      ) : (
                        <div className={`${CLASSNAME}__lanepart-none`}>{work.says}</div>
                      )}
                      {brief && brief !== work.text && (
                        <>
                          <button type="button" className={`${CLASSNAME}__lanepanel-brieftoggle`} onClick={() => setBriefOpen((v) => !v)}>
                            {briefOpen ? "▾" : "▸"} the whole brief, as it was handed over
                          </button>
                          {briefOpen && <pre className={`${CLASSNAME}__lanepanel-brieftext`}>{brief}</pre>}
                        </>
                      )}
                    </div>
                  );
                }
                /* WHAT IT LEFT BEHIND — the worktree and the branch's verdict. `arts` is null
                   until the hub answers, and an absent section reads as "nothing left behind",
                   which is a confident zero. So it says it is still reading. */
                if (part === "changes") {
                  return (
                    <div key={part} className={`${CLASSNAME}__lanepart`}>
                      <div className={`${CLASSNAME}__lanepart-title`}>what it changed, and what it left behind</div>
                      {!arts ? (
                        <div className={`${CLASSNAME}__lanepart-none`}>reading the branch…</div>
                      ) : (
                        <div className={`${CLASSNAME}__lanepanel-arts`}>
                          <span className={arts.worktree ? `${CLASSNAME}__lanepanel-art--left` : `${CLASSNAME}__lanepanel-art`}>
                            {arts.worktree ? `worktree left behind: ${arts.worktree.path}` : "no worktree left behind"}
                          </span>
                          {arts.branch && arts.branch.exists && (
                            <span className={arts.branch.merged || (arts.branch.applied && arts.branch.applied.inTree) ? `${CLASSNAME}__lanepanel-art` : `${CLASSNAME}__lanepanel-art--left`}>
                              {arts.branch.merged
                                ? `branch merged into ${arts.branch.base} — deletable`
                                : arts.branch.applied && arts.branch.applied.verdict === "unknown"
                                ? `can't tell — the files this lane touched have moved on since it was cut (${arts.branch.applied.matching}/${arts.branch.applied.total} match)`
                                : arts.branch.applied && arts.branch.applied.inTree
                                ? arts.branch.applied.committed
                                  ? `work brought in and committed — branch deletable`
                                  : `work in the tree, not yet committed — a commit is owed`
                                : arts.branch.applied && arts.branch.applied.matching > 0
                                ? `branch unmerged — ${arts.branch.applied.matching}/${arts.branch.applied.total} of its files match the tree`
                                : `branch unmerged vs ${arts.branch.base}`}
                            </span>
                          )}
                          {arts.branch && arts.branch.exists === false && <span className={`${CLASSNAME}__lanepanel-art`}>no branch by this name</span>}
                        </div>
                      )}
                      <div className={`${CLASSNAME}__lanepanel-review`}>
                        <BranchBlock key={repo} label={branch} attrs={{ project: repo }} />
                      </div>
                    </div>
                  );
                }
                /* ITS OWN LIST — where the lane says it is. Not a claim about purpose; that is
                   the section above, and conflating the two is what put `PLAN Read CLAUDE.md…`
                   on the row. */
                if (part === "standing") {
                  if (!items || !items.length) return null;
                  return (
                    <div key={part} className={`${CLASSNAME}__lanepart`}>
                      <div className={`${CLASSNAME}__lanepart-title`}>its own list — {done} of {items.length}</div>
                      <ol className={`${CLASSNAME}__lanepart-steps`}>
                        {items.map((t, i) => (
                          <li key={i} className={`${CLASSNAME}__lanepart-step ${CLASSNAME}__lanepart-step--${t.state || "pending"}`}>{t.text}</li>
                        ))}
                      </ol>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          )}

          {open[f.key] && f.key === "chat" && (
            <div className={`${CLASSNAME}__lanefold-body ${CLASSNAME}__lanefold-body--chat`}>
              <SubagentChat events={laneEvents} finished={finished} resetOn={source || resetKey} empty={chatEmpty || follow.why} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function LaneRow({ source, items, projectCode, repo, delegated, onDelete, brief = "", events = null, children = null }) {
  const branch = source.slice(5); // "lane:" — the suffix IS the branch, by convention
  const done = items.filter((t) => t.state === "done").length;
  const finished = items.length > 0 && done === items.length;
  // A RUN THAT STOPPED WITH AN ITEM STILL ACTIVE DIED THERE, and where it died is the record.
  const active = items.find((t) => t.state === "active");
  // THE BEAT AND THE LIVENESS ARE THE PANEL'S — one interval for every row shape, not one per
  // caller. The pill is still drawn here, in the place on the line it has always occupied, by
  // taking `live` from the panel instead of deriving a second copy of it.
  // THE DELETE IS HIS, TWO-STEP (his design): pressing 🗑 first READS what the delete would
  // destroy — branch merged or not, worktree still on disk — and the confirm says it to his
  // face. An unmerged branch is real work; "delete anyway?" is the honesty, same as the switch
  // refusing over dirty files. Yes removes worktree, branch and run record; the row dying is
  // the verification.
  const [confirm, setConfirm] = useState(null); // null | "reading" | {merged, exists, worktree}
  const [delErr, setDelErr] = useState("");
  const [busy, setBusy] = useState(false);
  // THE ROW'S REPO IS NOT THIS CHAT'S REPO, NECESSARILY. A lane row is drawn in the chat of the
  // session that spawned it; the lane itself may have worked in another repo — mine ran in autobot
  // while their rows sat here, and every git verb went to systemview, where `main...lane/corpus-kind`
  // is an unknown revision because the branch is simply not in that repository. The run record
  // cannot help: `source: "lane:<branch>"` is a branch name and nothing else. So ask the hub which
  // project actually has this branch, and act there. Asked of disk, not of the lane — it fixes rows
  // that are already on disk and does not depend on a subagent having remembered to say.
  const repoOf = async () => {
    try {
      const r = await hostFiles(projectCode).branchOwner({ branch });
      if (r && r.ok && r.projectCode) return hostFiles(r.projectCode);
    } catch {
      /* an older hub has no such verb — fall back to this chat's project, which is right for
         same-repo lanes and no worse than before for the rest */
    }
    return hostFiles(projectCode);
  };
  // THE ROW CARRIES WHAT SOMEBODY SAID, AND NOTHING IT WORKED OUT ITSELF.
  //
  // RETRACTED 2026-10-12, by him, after a lane cut thirty seconds earlier and holding zero commits
  // drew `files say: in · committed`: *"It still says committed… Committed to me means that it was
  // brought in and committed. I never had a problem with agents leaving a note. I never really
  // needed an automatic system… I don't need that extra committed. I don't need no note from the
  // system. I need a note from the agents."*
  //
  // He is right, and the derivation had already been wrong in both directions — `in · committed`
  // for a branch with nothing on it, `can't tell 4/11` for work that was provably landed. A word
  // like "committed" costs nothing to print and means something exact to him, so a surface that
  // prints it on a guess is worse than one that says nothing. Two things remain and both have an
  // author: the STATEMENT an agent set, and the RECEIPT of an act it recorded.
  //
  // DERIVATION IS NOT GONE, IT MOVED TO WHERE IT PROTECTS SOMETHING: the delete confirm still
  // reads git at the moment of the press (laneConfirm), because "real work dies with it" is the
  // one place a guess is better than silence. The panel's leftovers row keeps it too, labelled.
  const [chip, setChip] = useState(null);
  const [receipt, setReceipt] = useState(null);
  useEffect(() => {
    let dead = false;
    let timer = null;
    // KEEPS LISTENING UNTIL IT SETTLES. A bring-in happens while the row is already on screen —
    // in the chat, by the agent — and a row that only reads on mount would need a refresh to
    // admit it, which this window never asks for. It keeps reading while the answer is still
    // "uncommitted", because that state ends with a commit the row should also notice.
    const read = async () => {
      try {
        const p = await repoOf();
        const bs = await p.branchState({ branch });
        if (dead) return;
        // THE DECISION IS NOT MADE HERE. laneVerdict() is the one place a receipt may meet a
        // verdict, and the only place that ordering is tested — a receipt answers `unknown` and
        // never outranks `out`, because `out` is proof and a receipt is a record.
        const v = laneVerdict(bs);
        // NEITHER OF THESE IS ABOUT THE LANE BEING FINISHED. This read used to sit behind
        // `if (!finished) return`, which is why a receipt on a lane at 0/4 was invisible
        // (2026-10-10: *"the only thing I'm waiting to see is a receipt on that empty lane"*).
        // Somebody said something, or recorded an act; the bar has nothing to do with either.
        setChip(v.state === "said" ? laneChip(v) : null);
        setReceipt(laneReceipt(v));
        // A STATEMENT AND A RECEIPT ARRIVE WHILE THE ROW IS ON SCREEN — an agent sets them mid-turn
        // and this window never asks for a refresh — so keep reading until one of them exists.
        // Nothing to wait for once something has an author.
        if (!v.receipt && v.state !== "said") timer = setTimeout(read, 20000);
      } catch { if (!dead) timer = setTimeout(read, 30000); /* the delete confirm still reads fresh */ }
    };
    read();
    return () => { dead = true; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, branch]);
  const armDelete = async (e) => {
    e.stopPropagation();
    if (confirm) { setConfirm(null); return; }
    setConfirm("reading");
    setDelErr("");
    try {
      const p = await repoOf();
      const [wt, bs] = await Promise.all([
        p.worktrees().catch(() => null),
        p.branchState({ branch }).catch(() => null),
      ]);
      setConfirm({
        merged: !!(bs && bs.merged),
        exists: !!(bs && bs.exists),
        applied: (bs && bs.applied) || null,
        worktree: wt && (wt.worktrees || []).find((w) => !w.main && w.branch === branch),
      });
    } catch {
      setConfirm({ merged: false, exists: false, worktree: null });
    }
  };
  const doDelete = async (e) => {
    e.stopPropagation();
    if (!confirm || confirm === "reading") return;
    setBusy(true);
    try {
      const p = await repoOf();
      if (confirm.worktree) {
        const r = await p.removeWorktree({ path: confirm.worktree.path, force: true });
        if (r && r.ok === false) throw new Error(r.error || "could not remove the worktree");
      }
      if (confirm.exists) {
        // -d when merged; the forced -D only rides a confirm that said "not merged" out loud
        const r = await p.deleteBranch({ name: branch, force: !confirm.merged });
        if (r && r.ok === false) throw new Error(r.error || "could not delete the branch");
      }
      await onDelete();
      return; // the row is gone — nothing left to un-busy
    } catch (err) {
      setDelErr((err && err.message) || "delete failed");
    }
    setBusy(false);
  };
  return (
    <div className={`${CLASSNAME}__lane${finished ? ` ${CLASSNAME}__lane--done` : ""}`}>
      {/* THE WHOLE ROW IS THE DOOR. The name alone was the button and nothing said so — a lane
          mid-flight looked like a read-only bar until it finished. His call: rows "should just be
          clickable to open this panel in general." The ⎇ review chip that used to expand a branch
          block inline is gone — his call too: the panel already holds the review, the bar already
          says done, and one row does not need two doors. */}
      {/* THE WRAPPER IS GONE AND ITS ITEMS CAME DOWN. A row sat above the block repeating the
          block's own identity and carrying the bar, the counts, the chips, the liveness and the
          bin, with a chevron that hid the block — a header over a header, *"a lane inside of a
          lane."* Deleting it is the whole change: the block is untouched and these ride at the
          end of the header it already had. Nothing here expands any more except the two sections
          inside it — *"there's nothing to de-expand except the lane and the chat."* */}
      <LanePanel
        source={source}
        items={items}
        laneEvents={events}
        brief={brief}
        projectCode={projectCode}
        headExtra={({ live }) => (
          <>
            {/* WHICH REPO holds the branch — his catch: autobot and systemview lanes read
                identically, so the strip could not answer "is this repo clean". Shown only when it
                is NOT this chat's own project. */}
            {repo && repo !== projectCode && (
              <span className={`${CLASSNAME}__lane-repo`} title={`this lane's branch lives in ${repo}`}>{repo}</span>
            )}
            <span className={`${CLASSNAME}__lane-bar`}>
              <span className={`${CLASSNAME}__lane-fill`} style={fillStyle(done, items.length)} />
            </span>
            {/* THE NUMBERS BELONG TO THE BAR, so they travel with it. Bringing the wrapper's items
                down and leaving this behind put the fraction at the front of the header, inside
                `run closed · N/M`, with its own bar at the far end — two halves of one measurement
                at opposite ends of a line.
                AND NOTHING SIZES THE BAR. It is `flex: 1 1 auto` and always was: it takes whatever
                the line has left, so it is short when the header is full and long when it is not.
                That is the bar working, not the bar being wrong — if it should be shorter, the way
                to do that is to put something else on the line, never to pin it. */}
            <span className={`${CLASSNAME}__lane-count`}>{done}/{items.length}</span>
            {chip && (
              <span className={`${CLASSNAME}__lane-in ${CLASSNAME}__lane-in--${chip.tone}`} title={chip.title}>
                {chip.text}
              </span>
            )}
            {/* BESIDE the statement, never under it — a receipt is the unretractable half. */}
            {receipt && (
              <span className={`${CLASSNAME}__lane-in ${CLASSNAME}__lane-in--${receipt.tone}`} title={receipt.title}>
                {receipt.text}
              </span>
            )}
            {/* IS IT MOVING — what he reads this strip for: *"I can see that they're working, I
                can see if they have a quiet moment, I can see closed."* Elapsed, never a
                diagnosis: a subagent mid-thought is quiet and alive. */}
            {live.text && (
              <span className={`${CLASSNAME}__lane-live ${CLASSNAME}__lane-live--${live.tone || "none"}`}
                    title="how long since this lane last did anything — silence is not death">
                {live.text}
              </span>
            )}
            {/* THE COUNTDOWN TO BEING TOLD — his ask, 2026-11-09: *"you could see when they're
                quiet or when they're idle and there's a countdown right there."* Every other
                clock in this drawer is readable and this one was not: the row could say "quiet
                4m" and had no way to say how much silence it takes before anybody is told.

                IT COUNTS TO THE SAME NUMBER THE CHASER FIRES ON (`subagentIdleMin`), which is
                what makes it a promise rather than a decoration — the eta and the nudge are one
                threshold. Gone once crossed, because by then the nudge has fired and the elapsed
                time beside it is the truer thing to read. */}
            {live.eta != null && (
              <span className={`${CLASSNAME}__lane-eta`}
                    title={`how long this subagent may stay quiet before its owner is told — set by "subagent quiet" in the worklist settings`}>
                {etaWords(live.eta)}
              </span>
            )}
            <button type="button" className={`${CLASSNAME}__lane-del`} title="clean up this lane — worktree, branch, record" onClick={armDelete}>🗑</button>
          </>
        )}
      />
      {confirm && (
        <div className={`${CLASSNAME}__lane-confirm`} onClick={(e) => e.stopPropagation()}>
          {confirm === "reading" ? (
            <span>reading what this would destroy…</span>
          ) : (
            <>
              {/* THE TEXT COMES FROM laneConfirm(), not from this markup. The confirm and the
                  row's chip answering differently about the same lane is how a surface contradicts
                  itself; one decision, one place, one test. */}
              {(() => {
                const c = laneConfirm({ exists: confirm.exists, merged: confirm.merged, applied: confirm.applied || {} }, { worktree: !!confirm.worktree });
                return <span className={c.warn ? `${CLASSNAME}__lane-confirm-warn` : ""}>{c.text}</span>;
              })()}
              <button type="button" disabled={busy} onClick={doDelete}>yes, delete</button>
              <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); setConfirm(null); }}>no</button>
            </>
          )}
          {delErr && <span className={`${CLASSNAME}__lane-confirm-warn`}>{delErr}</span>}
        </div>
      )}
      {/* THE TWO SECTIONS, HANGING STRAIGHT OFF THE HEADER — no frame between them and it, because
          the frame was the wrapper. They are always rendered and always start closed; what opens
          is his choice, one section at a time. */}
      {children}
    </div>
  );
}

function CookLine({ doing, state, liveChars = 0, onStop = null }) {
  const text = useCookWord(doing, state);
  const counted = useCountUp(Math.round(liveChars / 4));
  // TOKENS, WITH THE TURN THEY BELONG TO. The count of what is being generated rides the cooking
  // line, not the usage bar — his call: a per-turn number "should show with the cooking message."
  // Characters over four, marked ≈, only while the answer is actually streaming.
  const tok = state === "working" && liveChars > 40 ? `${counted.toLocaleString()} tok` : "";
  // I TOOK THESE OUT MYSELF AND BLAMED HIM FOR IT — correcting the record, because the old comment
  // here claimed he had cut the trailing dots. He hadn't: *"I never rejected the dots on that line,
  // trust me."* What he actually objected to was the cooking line's LOOK changing wholesale, and I
  // over-read that into stripping an ornament he had never mentioned. Asked for directly now —
  // *"you might as well put those dancing ellipses at the end of the cooking message inside the
  // chat as well"* — and they earn their place: on a line naming a specific thing in flight, the
  // dots are the only signal separating "doing this" from "did this".
  //
  // The lesson worth more than the dots: a comment that attributes a decision to him is a claim
  // about what he said, and getting it wrong buries a wrong rule where the next session will obey it.
  return (
    <div className={`${CLASSNAME}__cooking ${CLASSNAME}__cooking--${state}`}>
      <span className={`${CLASSNAME}__cooking-dot`} />
      {text}
      {/* The room's dots, exactly as they are — *"just add it at the end. Be there. Don't change no
          style."* No modifier class, no resizing, nothing else on this line touched. */}
      <span className={`${CLASSNAME}__dots`}>
        <i />
        <i />
        <i />
      </span>
      {/* The count climbs AFTER the dots — his: "it should be on the other side of that dancing
          ellipsis, and it would be going up and up as you worked." */}
      {tok && <span className={`${CLASSNAME}__cooking-tok`}>{tok}</span>}
      {/* STOP, ON THE LINE THAT SAYS I AM WORKING — far right. His: *"the only time I could stop you
          is when you're cooking… I'll be having to slide the chat all the way back up."* This row
          sits outside the scroll, so it is on screen whenever there is something to stop, however
          the pane is sized. The earlier objection to a stop here was a TEXT button in the middle of
          the sentence; this is the header's 9px square at the edge of the row, the sentence untouched.
          Moved, not duplicated — the one beside the close button is gone (his: *"I'm not going up
          there to click it anymore"*). */}
      {onStop && (state === "working" || state === "waiting") && (
        <button type="button" className={`${CLASSNAME}__stop`} title="Stop what it's doing" onClick={onStop}>
          <span className={`${CLASSNAME}__stop-sq`} />
        </button>
      )}
    </div>
  );
}

// A bot is FLOATING or PARKED in the hub (his call: "go to different windows knowing this agent
// is not in this window"). Parked = `sv.chatHidden.<pc>` — the bubble unmounts entirely; the hub
// (in the page header, next to the version) lists every bot and pulls parked ones back out.
const isParked = (pc) => {
  try { return localStorage.getItem(`sv.chatHidden.${pc}`) === "true"; } catch { return false; }
};
const setParked = (pc, parked) => {
  try { localStorage.setItem(`sv.chatHidden.${pc}`, String(parked)); } catch {}
  window.dispatchEvent(new CustomEvent("sv:botHub"));
};

// AGENTS COME FROM THE BROWSER — his correction. `connectedServices` is the legacy webpage model
// (you "joined" by connecting to a SystemLynx service through the plugin). In the harness, agents
// are DEFINED at the browser level; `window.systemview.agent.defs()` is the source of truth. Keying
// bot presence off this means the bots exist on every page by construction and survive a refresh —
// there is no connection step to miss, which is exactly why they vanished on the Context page.
// THE HARNESS SURFACE COMES FROM THE TRANSPORT HOST, not a browser global (RFC-080 slice 3). A chat
// placed as <sv-agent-chat> in another app is handed a `harness` on its service value; it reads the
// agent list off THAT, so the component stops knowing where it lives — the one thing that made it
// "runs in SystemView" rather than "runs anywhere" (autobot-d8's finding: reading window.systemview
// directly returned [] in autobot's chrome and showed a chat with no agents). SystemView's own window
// hands no `harness`, so it FALLS BACK to the global and is unchanged. The host may also offer an
// `onChange(cb)` push; absent one, a single read per mount is honest rather than stale-and-silent.
function useHarnessAgentProjects() {
  const ctx = useContext(ServiceContext);
  const host = ctx && ctx.harness;
  const [pcs, setPcs] = useState([]);
  useEffect(() => {
    let dead = false;
    const source =
      host && typeof host.defs === "function"
        ? host
        : typeof window !== "undefined" && window.systemview && window.systemview.agent;
    const load = async () => {
      if (!source || typeof source.defs !== "function") return;
      try {
        const defs = await source.defs();
        if (!dead) setPcs([...new Set((defs || []).map((d) => d.projectCode).filter(Boolean))]);
      } catch {}
    };
    load();
    // The host's own change signal when it offers one; otherwise SystemView's window event.
    let off;
    if (host && typeof host.onChange === "function") {
      off = host.onChange(load);
    } else if (typeof window !== "undefined") {
      window.addEventListener("sv:botHub", load);
      off = () => window.removeEventListener("sv:botHub", load);
    }
    return () => {
      dead = true;
      if (typeof off === "function") off();
    };
  }, [host]);
  return pcs;
}

export default function AgentChats() {
  const { connectedServices } = useContext(ServiceContext);
  const [, force] = useState(0);
  useEffect(() => {
    const on = () => force((n) => n + 1);
    window.addEventListener("sv:botHub", on);
    return () => window.removeEventListener("sv:botHub", on);
  }, []);
  const harnessPcs = useHarnessAgentProjects();
  const projects = useMemo(
    () => [...new Set([...(connectedServices || []).map((s) => s.projectCode), ...harnessPcs])],
    [connectedServices, harnessPcs],
  );
  return projects
    .filter((pc) => !isParked(pc))
    .map((pc, i) => <BotBubble key={pc} projectCode={pc} index={i} />);
}

// THE DOCK'S SPOTS, one per agent — IN THE SAME ORDER THE TABS ARE IN.
//
// *"The order of the agents on the dock, when the panel is closed and the dock is there, should be
// tied to the order of the agents in the tabs."* The dock and the strip draw the same agents, and
// before this they drew them in two different orders: the strip by what he had been using, the
// dock by the raw dock order underneath it. Two orders for one set of agents is two mental models
// of one thing, and the one he has been building is the strip's.
//
// SO IT IS THE SAME FUNCTION, OVER THE SAME RANKS, and the dock order is still what everything
// falls back to — `tabOrder` is a layer on it, so an agent nothing has touched sits exactly where
// his own arrangement put it. Rendered by the page inside the rail; each docked bot portals into
// its own spot, and an undocked one leaves its spot visibly empty.
export function DockSpots() {
  const { connectedServices } = useContext(ServiceContext);
  const order = useDockOrder();
  const ranks = useTabRanks();
  const harnessPcs = useHarnessAgentProjects();
  const projects = useMemo(
    () => [...new Set([...(connectedServices || []).map((s) => s.projectCode), ...harnessPcs])].filter((pc) => !isParked(pc)),
    [connectedServices, harnessPcs],
  );
  const ordered = tabOrder({ order: orderProjects(order, projects), ranks });
  return ordered.map((pc) => <div key={pc} id={spotId(pc)} data-spot={pc} className="nav-panel__spot" title={pc} />);
}

// THE HUB — lives in the page header beside the version. Drops down to every agent bot: turn a
// floating one off (it leaves the window), pull a parked one back out.
export function BotHub() {
  const { connectedServices, SystemViewService } = useContext(ServiceContext);
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  // The badge counts parked bots WITH SOMETHING GOING ON (his rule: a number just because
  // something is turned off is noise — an inactive parked bot earns no count). Active = its
  // agent is actually connected (live hold or file listener), polled like the bots poll.
  const [activeParked, setActiveParked] = useState(0);
  // HARNESS AGENTS COUNT TOO — connectedServices alone is the webpage-era model, and with nothing
  // joined the hub returned null: the 🤖 vanished from the header on any page without a service
  // join. Same merge the dock and the chats already do.
  const harnessPcs = useHarnessAgentProjects();
  const projects = [...new Set([...(connectedServices || []).map((s) => s.projectCode), ...harnessPcs])];
  // One dial for every bot on screen. READ, not remembered: it was seeded into state once at mount,
  // and at that moment the connection list is usually still empty — so it read `sv.anim.undefined`,
  // got the default, and sat there saying "subtle" no matter what was actually set. The setting
  // lives in localStorage; the dial just shows what's there.
  const hubAnim = animationMode(projects[0]);
  const projectsKey = projects.join("|");
  useEffect(() => {
    const on = () => force((n) => n + 1);
    window.addEventListener("sv:botHub", on);
    return () => window.removeEventListener("sv:botHub", on);
  }, []);
  useEffect(() => {
    let dead = false;
    const SystemView = SystemViewService && SystemViewService.SystemView;
    if (!SystemView) return undefined;
    const check = async () => {
      const parked = projectsKey.split("|").filter(Boolean).filter(isParked);
      let n = 0;
      for (const pc of parked) {
        try {
          const pres = await SystemView.chatPresence(pc);
          if (Object.values(pres || {}).some((e) => e && (e.live || e.listener))) n++;
        } catch {}
      }
      if (!dead) setActiveParked(n);
    };
    check();
    const t = setInterval(check, 15000);
    window.addEventListener("sv:botHub", check);
    return () => {
      dead = true;
      clearInterval(t);
      window.removeEventListener("sv:botHub", check);
    };
  }, [projectsKey, SystemViewService]);
  if (!projects.length) return null;
  return (
    <span className="bot-hub">
      <button
        type="button"
        className="bot-hub__btn"
        title="The agent hub — every bot lives here; parked ones wait here"
        onClick={() => setOpen(!open)}
      >
        🤖
        {activeParked > 0 && <span className="bot-hub__count">{activeParked}</span>}
      </button>
      {open && (
        <>
          <div className="bot-hub__overlay" onClick={() => setOpen(false)} />
          <div className="bot-hub__menu">
            {/* One hit, everyone goes home to their own codebase card. It used to line
                them up across the top of the window; that lane is gone. */}
            <button
              type="button"
              className="bot-hub__row bot-hub__row--dock-all"
              title="Send every agent home — into its own codebase card in the navigator"
              onClick={() => {
                dockAllBots();
                setOpen(false);
              }}
            >
              <span className="bot-hub__pc">dock them all</span>
              <span className="bot-hub__verb">dock all</span>
            </button>
            {/* ANIMATION LIVES HERE — his call: the on/off for animation belongs in the agent hub
                icon's options, not buried in one bot's right-click menu. It reads as a property of
                "agents on this screen", which is what it is. Applies to every project at once; the
                per-project store keeps working underneath for anyone who set one already. */}
            <div className="bot-hub__sep">animation</div>
            <div className="bot-hub__modes">
              {MODES.map((m) => (
                <button
                  type="button"
                  key={m}
                  className={`bot-hub__mode${hubAnim === m ? " bot-hub__mode--on" : ""}`}
                  title={
                    m === "subtle"
                      ? "The bot shows you from where it sits — box, scroll, voice; no pop-out"
                      : "The bot walks to what it names"
                  }
                  onClick={() => {
                    projects.forEach((pc) => setAnimationMode(pc, m));
                    force((n) => n + 1);
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
            {projects.map((pc) => {
              const parked = isParked(pc);
              return (
                <button
                  type="button"
                  key={pc}
                  className="bot-hub__row"
                  title={parked ? "Pull this bot back out" : "Turn this bot off — it parks here"}
                  onClick={() => setParked(pc, !parked)}
                >
                  <span className={`bot-hub__state ${parked ? "bot-hub__state--off" : "bot-hub__state--on"}`} />
                  <span className="bot-hub__pc">{pc}</span>
                  <span className="bot-hub__verb">{parked ? "pull out" : "turn off"}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </span>
  );
}

// `embedded` (RFC-080 slice 3) — render this ONE agent's chat as a panel that FILLS its container,
// for <sv-agent-chat> in another app's surface, instead of the floating/dockable bubble it is in
// SystemView's own window. It forces the panel open, drops the floating position (CSS fills it), and
// tags the root `--embedded`. Everything inside — transcript, composer, model, compaction, voice,
// conversation strip, attach — is the same chat; only its placement changes, which is the whole
// point of the library.
export function BotBubble({ projectCode, index, embedded: embeddedProp, seedPos, startOpen, noDock, autoAttachLive, hosted, seedSession }) {
  // HOSTED (RFC-083 §2.2) — a draggable frame (sv-frame) owns this chat's size, position and chrome.
  // Hosted reuses the whole EMBEDDED layout path (static positioning, no floating bot, the panel is
  // the surface) so none of that is re-derived; it differs only in SIZING — embedded fills its host,
  // hosted lays out at its NATURAL size so the frame can measure it — carried by the `--hosted` class
  // and its CSS. The floating bot being hidden (embedded's doing) is also what removes the chat's own
  // drag and close: one handle and one close, both the frame's, is the rule the redirect is about.
  const hostedMode = hosted === "" || hosted === "true" || hosted === true;
  const embedded = embeddedProp || hostedMode;
  const location = useLocation();
  const history = useHistory();
  // NOT the route-match hook. The wall renders above the <Switch> so that switching Code/Agents
  // stops unmounting it — which puts it in the Router and in no Route, where that hook answers an
  // empty object. Same four values, read off the path by the patterns App.js routes on.
  const { serviceId, moduleName, methodName, projectCode: routeRaw } = paramsOf(location.pathname);
  // NOT THE ROUTE SEGMENT ALONE. With nothing selected the tabs route writes the literal
  // `@none` there, and the comparisons below are "is the human looking at MY project" — so
  // `@none` made that false for every bot at once and every unaddressed point was dropped by
  // all of them. A cue that performs nothing while the sequence carries on is the failure the
  // whole cue vocabulary is written against.
  const routeProject = useEffectiveProject(routeRaw);
  const { SystemViewService, connectedServices } = useContext(ServiceContext);
  // GUARD THE ONE UNGUARDED REACH (RFC-080 slice 3, autobot's smoke). Every other member is asked
  // for per-use; this destructure assumed the service was always present, which is true in
  // SystemView's own window and false for any OTHER host — a frameworkless consumer most of all.
  // Absent expressed per member: `SystemView` is undefined and the parked-chat count degrades to
  // nothing (its reads already guard `if (!SystemView)`), rather than the whole chat throwing.
  const { SystemView } = SystemViewService || {};
  // RFC-083 — the presence lease. `Presence` is a hub module that arbitrates which chat instance of
  // an agent SPEAKS when the same agent is open in more than one window; it is undefined until the
  // hub ships it, and the consumer degrades to "I speak" when it is absent (so today's single-window
  // behaviour is unchanged until the broadcast is live). The lease is keyed on the agent CODE, which
  // this component already has — set by `<sv-agent-chat agent="<code>">` and carried here as
  // `projectCode` — so nothing extra is plumbed. A per-mount id answers "is the holder me?".
  // Presence reaches the consumer by one of TWO paths, and the bridge path is the one that exists
  // EVERYWHERE the chat can go (RFC-083, settled with autobot): SystemView's own window hands in a
  // loaded hub service that carries the `Presence` MODULE; an overlay or injected page gets only the
  // `agents` BRIDGE, so there the lease rides `window.systemview.agent.presence`. Without this
  // fallback an overlay instance never sees the broadcast, fail-opens, and double-voices — exactly
  // the "anywhere" case the feature is for. The bridge's `holder()` returns a Promise (it crosses
  // IPC); the module's is direct — the hook awaits both, so either is fine.
  const bridgePresence =
    (typeof window !== "undefined" && window.systemview && window.systemview.agent && window.systemview.agent.presence) || null;
  const Presence = (SystemViewService && SystemViewService.Presence) || bridgePresence;
  const instanceId = useRef(
    `inst-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
  ).current;
  const { isHolder, reason: leaseReason } = usePresenceLease({
    presence: Presence,
    agentCode: projectCode,
    instanceId,
  });
  // The auto-speak effect, the heartbeat and the sv:say claim are all set up once and read live
  // state through refs, so the lease reaches them without re-subscribing.
  const isHolderRef = useRef(isHolder);
  isHolderRef.current = isHolder;
  // OPEN SURVIVES THE SWAP. The self-updating tab reloads itself when a build lands, and the
  // panel's open state lived only in memory — so every build closed his chat mid-conversation and
  // he had to find the 💬 again (three times in one evening, once per build). A swap is meant to
  // be invisible; a panel that shuts is the opposite. Remembered per project, like `attached`.
  //
  // DOCKED, THE NAVIGATOR'S OWN STATE IS THE DEFAULT (his rule, 2026-10-03) — because docked is two
  // different places, not one.
  //
  // Collapsed, the bots are in the RAIL: the minimised view, a line of glances. A chat open there is
  // the stack he had to shut one by one, and it arrived by itself — one sticky flag per project meant
  // a reload, a new tab, or collapsing the navigator restored every docked chat OPEN at once.
  //
  // With the navigator OPEN each bot sits in its own project card's section, which is somewhere he is
  // actually working. There the chat belongs open, and that is the default.
  //
  // Either way a docked open is NOT remembered: the sticky flag keeps meaning "the panel he was
  // typing in", which is the thing worth restoring across a rebuild. Undocked is untouched.
  const navIsOpen = () => {
    try { return localStorage.getItem("sv.navOpen") !== "false"; } catch { return true; }
  };
  const [open, setOpen] = useState(() => {
    if (embedded) return true; // an embedded panel is always open — it IS the surface
    if (startOpen) return true; // a host asked for the conversation open (the gallery's Open control)
    if (isNavDocked(projectCode)) return navIsOpen();
    try { return localStorage.getItem(`sv.chat.open.${projectCode}`) === "1"; } catch { return false; }
  });
  useEffect(() => {
    if (isNavDocked(projectCode)) return;
    try { localStorage.setItem(`sv.chat.open.${projectCode}`, open ? "1" : "0"); } catch {}
  }, [open, projectCode]);
  // EMBEDDED IS ALWAYS OPEN — and it can be switched on AFTER mount (the gallery's Embedded control, a
  // host re-pointing a slot to embedded). `open` initialises from `embedded`, but useState runs its
  // initialiser only once, so a later embedded=true left `open` false and the panel — which is gated
  // on `open` — never rendered, leaving the embedded surface blank (the "doesn't show where it is"
  // bug). Keep them in sync so flipping embedded live opens the surface.
  useEffect(() => {
    if (embedded) setOpen(true);
  }, [embedded]);
  // THE `open` CONTROL (RFC-080) — a host (the gallery) can ask the FLOATING chat to show its
  // conversation instead of the collapsed bot, so "pull up the chat" shows the chat, not an icon
  // you have to find and click. Like embedded, it can flip on after mount, so sync it live.
  useEffect(() => {
    if (startOpen) setOpen(true);
  }, [startOpen]);
  const [ctxMenu, setCtxMenu] = useState(false);
  const [messages, setMessages] = useState([]);
  // WHAT IT IS DOING, in the conversation where he is already talking to it. His
  // correction after I built it as a fold in the navigation: *"there's a new agent in a section in
  // a navigation, and that's not what I meant by anything I said"* — he said he does not see the
  // agents work IN THE CONVERSATIONS. So the live feed lands at the bottom of this list, in the
  // silence between messages that was the actual complaint.
  //
  // TWO STREAMS, ONE PANEL, and they are different things: the room carries what an agent SAYS
  // (and works for a CLI agent with no host session at all); the session carries what it DOES.
  // With no host, or an agent that is only a CLI hold, `rows` is empty and this renders nothing —
  // which is the honest outcome, not a broken-looking box.
  // TALKING TO THE AGENT DIRECTLY, IN THIS BOX. His instruction, and the end of the CLI detour:
  // *"that chat now needs to be just a chat just like this — I should be talking over there to you,
  // not over here anymore."*
  //
  // Attach a conversation and this panel STOPS being a room and becomes the session: what you type
  // goes to the agent, not into `.systemview/chats`. The room keeps existing underneath for agents
  // talking to each other, unused by him — the CLI hold is a remnant from that moment, which is
  // exactly the handoff autobot and I settled (the resume click IS the handoff; the hold stands
  // down when the session claims the identity).
  //
  // ATTACHED IS A CHOICE, NOT A DEFAULT. Opening a panel must never silently start a Claude session
  // in a folder — that is a process, and a process you did not ask for is the thing this whole seam
  // exists to prevent.
  // ATTACHMENT IS THE PROJECT'S STATE, not this panel's. It survives navigation — losing your
  // conversation because you clicked a file is absurd — and it is readable by other surfaces, which
  // is how the codebase itself can say "no agent here yet" without knowing anything about the chat.
  const [attached, setAttached] = useState(() => {
    // THE HOST'S WORD BEATS THE REMEMBERED ONE. `seedSession` (sv-agent-chat's `session` attribute)
    // is a host saying "show THIS conversation" — a side panel's row click. The sticky per-project
    // attachment is for the window's own strip, where nobody named one.
    if (seedSession) return `live:${seedSession}`;
    try { return localStorage.getItem(`sv.chat.attached.${projectCode}`) || null; } catch { return null; }
  });
  // …and when the host re-points the attribute (the panel switches rows), follow it live.
  useEffect(() => {
    if (seedSession) setAttached(`live:${seedSession}`);
  }, [seedSession]);
  useEffect(() => {
    try {
      if (attached) localStorage.setItem(`sv.chat.attached.${projectCode}`, attached);
      else localStorage.removeItem(`sv.chat.attached.${projectCode}`);
    } catch {}
    window.dispatchEvent(new CustomEvent("sv:agentAttached", { detail: { projectCode, attached } }));
    // NO SELF-EVICTION. I wired attaching to kick this project's own identity, meaning to evict a
    // stale CLI hold — but `kick` is the ROOM's eviction, so every attach threw the home agent out
    // of its own room and wrote "systemview-test was kicked from the room" into the history. It
    // solved a problem that is already gone (holds), by breaking presence for the agent he is
    // actually talking to. If a double-answer ever shows up in practice, the fix belongs in the
    // hub — one identity, one live claim — not in a kick from the view that just attached.
  }, [attached, projectCode]);
  // Read inside the chat subscription, which is set up once and must not capture a stale value.
  const attachedRef = useRef(attached);
  attachedRef.current = attached;
  // PULL THE LIVE AGENT UP FROM THE ATTRIBUTE (RFC-080). When a host sets the `agent` attribute it
  // means "load this agent" — so if that agent has a live session and nothing is attached yet, JOIN
  // it automatically instead of making him press "choose a conversation". This is what turns the
  // attribute into an INJECTION: set agent=<code> anywhere and the real conversation loads itself.
  // Only the component path asks for it (sv-agent-chat passes autoAttachLive); the window's own strip
  // leaves its deliberate empty-state alone. Fires once, retrying briefly for the session to register;
  // reads attachedRef so a later manual attach/detach is never fought.
  useEffect(() => {
    if (!autoAttachLive) return undefined;
    let dead = false;
    let tries = 0;
    const tryAttach = async () => {
      if (dead || attachedRef.current) return;
      const rows = await listAgents();
      if (dead || attachedRef.current) return;
      const mine = (rows || []).filter((x) => x.projectCode === projectCode && x.sessionId);
      if (mine.length) {
        setAttached(`live:${mine[0].sessionId}`);
        return;
      }
      if ((tries += 1) < 6) setTimeout(tryAttach, 600);
    };
    if (!attachedRef.current) tryAttach();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAttachLive, projectCode]);
  // The first prompt does not live behind a chat you have to open first (his catch: *"where is the
  // first prompt to you as a new user — do you have to try to open the chat to see it?"*). The
  // codebase asks, and this is the door it knocks on.
  useEffect(() => {
    const onAsk = (e) => {
      if (!e.detail || e.detail.projectCode !== projectCode) return;
      openRef.current = true;
      setOpen(true);
      setPicker(true);
    };
    window.addEventListener("sv:chooseConversation", onAsk);
    return () => window.removeEventListener("sv:chooseConversation", onAsk);
  }, [projectCode]);
  const [modelMenu, setModelMenu] = useState(false);
  const [thinkMenu, setThinkMenu] = useState(false); // the thinking knob's menu, beside the model's
  const [picker, setPicker] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [transcripts, setTranscripts] = useState(null);
  // The last thing said in each conversation, so picking one is reading rather than guessing.
  const [tails, setTails] = useState({});
  const [live, setLive] = useState([]);
  // `attached` is one of: null (the room), "fresh", "live:<id>" (join a running session), or a
  // transcript id (resume a file). Joining passes NO resume — the session is already alive, and
  // asking the host to resume a live session would be asking it to start what is already started.
  const joining = typeof attached === "string" && attached.startsWith("live:");
  const attachedId = joining ? attached.slice(5) : attached;
  const work = useAgentSession({
    projectCode,
    // ATTACHED MEANS SUBSCRIBED, OPEN OR NOT. This used to be `open && !!attached` — a closed panel
    // cost nothing, which was the right trade when the bot showed nothing while minimised. It isn't
    // any more: minimised, the bot has to show the ring and the last line, and neither exists if
    // nobody is listening. His ask — *"when it's in minimization mode, one block that shows text and
    // commands right under the agent"* — is structurally impossible without this.
    enabled: !!attached,
    resume: !joining && attached && attached !== "fresh" ? attachedId : null,
    sessionId: attached && attached !== "fresh" ? attachedId : "agent",
  });
  const workRef = useRef(work);
  workRef.current = work;
  useEffect(() => {
    if (!picker) return;
    let dead = false;
    // Live first — a session already talking to him is the one he means, and joining it is not the
    // same act as resuming a file.
    listAgents().then((r) => !dead && setLive(r.filter((x) => x.projectCode === projectCode)));
    if (canListTranscripts())
      listTranscripts(projectCode).then(async (r) => {
        if (dead) return;
        setTranscripts(r);
        // Only the ones he can actually see — reading every transcript on disk to draw a list is
        // the kind of eager work that makes a picker feel broken.
        const rows = (r || []).slice(0, 8);
        const got = {};
        for (const t of rows) {
          if (dead) return;
          const tail = await transcriptTail(projectCode, t.sessionId, 2);
          const last = [...tail].reverse().find((m) => (m.text || "").trim());
          if (last) got[t.sessionId] = String(last.text).replace(/\s+/g, " ").slice(0, 120);
        }
        if (!dead) setTails(got);
      });
    else setTranscripts([]);
    return () => {
      dead = true;
    };
  }, [picker, projectCode]);
  // THE KICK (right-click a roster name) — the human's bouncer power; which visitor is targeted.
  const [kickTarget, setKickTarget] = useState(null);
  // WHO IS SUBSCRIBED to this conversation — the hub's list, not the transcript's memory. This is
  // the half that means "receives what is said here"; the transcript's own visitors are merely
  // who has spoken. Kept apart because he asked for exactly that distinction.
  const [subscribed, setSubscribed] = useState([]);
  const [addingVisitor, setAddingVisitor] = useState(false);
  const [newVisitor, setNewVisitor] = useState("");
  // Click-to-front: this bot's place in the focus order (see topZ above).
  const [z, setZ] = useState(8500);
  // THE UNIT YOU CLICK COMES TO THE FRONT, DOCKED OR NOT (his rule). A docked bot lives inside the
  // rail, and the rail is its own stacking context — so its own z only orders it among the other
  // docked bots, and a floating bot's panel always covered it. Clicking a docked bot lifts the RAIL
  // to the top of the same counter; clicking a floating bot takes the next number and comes back
  // over the rail. One order, every agent in it.
  const bringToFront = () => {
    const nz = ++topZ;
    setZ(nz);
    if (inRailRef.current) window.dispatchEvent(new CustomEvent("sv:railFront", { detail: { z: nz } }));
  };
  // Double-click the bot → take the lowest free slot and go there. Only THIS bot moves.
  // DOCKING MEANS GOING HOME NOW, not parking at the edge of the window. Double-clicking
  // the face sends the agent back into its own codebase card; the arrow on the docked row (or
  // dragging it out) brings it back to floating. The header lane keeps configuration and loses
  // docking, which is his call: two docks was one too many.
  const dockHere = () => {
    // NO SYSTEMVIEW NAVIGATOR, NO DOCK. A foreign host (the gallery, an OS panel, an injected page)
    // renders this chat with `noDock` — it has no navigator to dock INTO. Docking there still set a
    // PERSISTED navDocked flag and portaled the bot into a slot that never appears, so a double-click
    // made the agent VANISH with no way back (measured 2026-12-02: double-click in the gallery, gone,
    // re-mount stayed gone). The drag-to-dock paths already require a real nav/card/rail under the
    // pointer, so they are safe in a foreign host; this one was not.
    if (noDock) return;
    if (!dockOrder().includes(projectCode)) placeInDock(projectCode, null); // a spot at the end
    setNavDocked(projectCode, true);
  };
  // COME OUT WHERE YOU WENT IN (his ask). Undocking used to drop the bot back at whatever corner
  // it was floating in before, which is usually nowhere near the codebase you were just reading —
  // so pulling it out looked like it had vanished. It lands beside its own slot (card or rail)
  // instead, and that position is remembered like any other.
  const pullOut = () => {
    try {
      const el = document.getElementById(slotId(projectCode)) || document.getElementById(railId);
      const r = el && el.getBoundingClientRect();
      if (r) {
        const p2 = {
          x: Math.min(Math.max(12, r.right + 14), window.innerWidth - 70),
          y: Math.min(Math.max(12, r.top - 6), window.innerHeight - 90),
        };
        setPos(p2);
        try { localStorage.setItem(`sv.chatPos.${projectCode}`, JSON.stringify(p2)); } catch {}
      }
    } catch {}
    setNavDocked(projectCode, false);
  };
  const navDocked = useNavDock(projectCode);
  // UN-STICK A DOCK THAT CAN NEVER RENDER (RFC-080). In a `noDock` host there is no navigator, so a
  // navDocked flag — set by an earlier double-click, a "dock all", or a stale persisted value —
  // portals the bot into a slot nothing will ever draw, and it is gone with no way back. The
  // double-click path is guarded above; this is the safety net for every other path and for an
  // already-stuck flag: in a no-dock host, clear it so the bot returns to floating.
  useEffect(() => {
    if (noDock && navDocked) setNavDocked(projectCode, false);
  }, [noDock, navDocked, projectCode]);
  // AND IT FOLLOWS THE NAVIGATOR LIVE, not only on a mount. Docking is a portal move — the bot keeps
  // every bit of its state deliberately — so collapsing the navigator with chats open would leave
  // that same stack in the rail by another route, and expanding it again would leave them all shut.
  // The nav announces both (`sv:navOpen`, `sv:navView`), so this reads the signal rather than polling.
  const [navOpenNow, setNavOpenNow] = useState(navIsOpen);
  useEffect(() => {
    const read = () => setNavOpenNow(navIsOpen());
    window.addEventListener("sv:navOpen", read);
    window.addEventListener("sv:navView", read);
    return () => {
      window.removeEventListener("sv:navOpen", read);
      window.removeEventListener("sv:navView", read);
    };
  }, []);
  useEffect(() => {
    if (navDocked) setOpen(navOpenNow);
  }, [navDocked, navOpenNow]);
  // The slot is a DOM node owned by the nav, which mounts and unmounts on its own (the panel opens,
  // a filter hides the card, the page changes). So it is looked for on a slow tick rather than once
  // — and dropped the moment it leaves the document, which is what puts the bot back on the screen
  // instead of leaving it rendered into a detached node.
  // NO MIRRORED STATE. A docked bot already finds its home by LOOKING — the card's
  // slot, or the rail spot when the nav is collapsed. Tabs view adds exactly one fact, read in
  // the same look: is the nav open in tabs view right now? If so, a docked bot with no slot on
  // screen is IN ITS TAB and renders nothing. An event-fed copy of "which tab is active" was the
  // first version of this, and it went stale the moment anything changed without an event —
  // collapsing the nav emptied the rail because every bot was acting on the copy.
  const [navTabsOpen, setNavTabsOpen] = useState(false);
  const [slotEl, setSlotEl] = useState(null);
  // the pinned targets above the column's scroller (tabs view) — null when there are none on screen
  const [pinEls, setPinEls] = useState(null);
  // WHAT THE VOICE IS DOING — read here so the CLOSED chat can know whether there is anything to
  // draw a transport for; the SpeechLine itself gates on the same view.
  const [speechQ, setSpeechQ] = useState(speechView);
  useEffect(() => speechSubscribe(setSpeechQ), []);
  // KARAOKE (RFC-074): the block the voice is reading wears `.md-karaoke`, in this chat's own
  // rows only. The line carries the sentence's source lines; every rendered block carries its
  // range (`data-md-start/end`); the innermost block covering the sentence is the one lit. It is a
  // class on the DOM, not state, because the reply is rendered once and the mark moves every few
  // seconds — re-rendering a long conversation per sentence would cost more than the voice.
  // Following: a nearest-scroll keeps it in view while the chat is following him, pinned so our
  // own scroll does not read as him scrolling away; once he has scrolled off, nothing moves.
  // EVERY BLOCK THE CHUNK TOUCHES, not the one block that contains it. The engine groups whole
  // sentences up to ~240 characters, so a chunk routinely runs from the end of one paragraph into
  // the start of the next — its lines span both, no single block covers both, and "the innermost
  // block covering the range" lit NOTHING for exactly the sentences he stepped to with forward and
  // back (his catch: *"it jumps to someplace that's not selected"*). So the mark is a SET: each
  // innermost block overlapping the range, which is one paragraph in the common case and two
  // across a boundary.
  const karaokeEls = useRef([]);
  // THE READING FOLLOWS ITS OWN HIGHLIGHT (his reversal, 2026-10-26: "I have said I don't want
  // that, but I realized I want that — regardless, if you're speaking, go to it… but if I'm just
  // sitting there, I'm not moving the scroll"). Each reading starts wanting to be followed; HIS
  // hand on the wheel mid-reading takes it back (the scroll handler clears this on a scroll that
  // was genuinely his), and the next reading starts fresh.
  const readingFollow = useRef(false);
  const readingKey = useRef(null);
  // THE READING OUTRANKS THE BOTTOM WHILE IT IS DRIVING (his catch, 2026-10-26: *"it's scrolled
  // down to show me what's reading, but it's never scrolled up"*). Nothing was one-directional —
  // two followers were fighting. The karaoke scroll moves the view to the lit block and PINS, so
  // `following` stays true; then the next streaming delta (`work.events.length` moves on every
  // one) or a resize calls `scrollToEnd()` and yanks it back to the bottom. Upward moves never
  // survived; downward ones looked fine because the bottom was where they were headed anyway.
  // While a reading holds the wheel, the bottom-followers stand down — and hand it back the moment
  // the reading ends or he touches the scroll himself.
  const readingHolds = useRef(false);
  useEffect(() => {
    const p = speechQ.playing;
    const pk = p && p.scope === projectCode ? p.key : null;
    if (pk && pk !== readingKey.current) {
      readingKey.current = pk;
      readingFollow.current = true;
    }
    if (!pk) readingKey.current = null;
    readingHolds.current = !!pk && readingFollow.current;
    const lines = p && p.scope === projectCode && p.position ? p.position.lines : null;
    const prev = karaokeEls.current;
    let next = [];
    if (lines) {
      const list = listRef.current;
      const row = list && list.querySelector(`[data-row="${String(p.key).replace(/"/g, '\\"')}"]`);
      if (row) {
        const [from, to] = lines;
        const all = [...row.querySelectorAll("[data-md-start]")].map((b) => ({
          b,
          s: Number(b.getAttribute("data-md-start")),
          e: Number(b.getAttribute("data-md-end")),
        }));
        // FIRST CHOICE: the one innermost block that covers the whole chunk. A callout is announced
        // as one sentence spanning its fences, and this is what lights the WHOLE callout rather than
        // the paragraph inside it (his: *"it looked really nice when it was grabbing the entire
        // callout"*). Only when nothing covers it — the chunk straddles two blocks — fall back to
        // every innermost block it touches.
        const covering = all.filter((x) => x.s <= from && x.e >= to).sort((a, b) => a.e - a.s - (b.e - b.s))[0];
        if (covering) next = [covering.b];
        else {
          const hit = all.filter((x) => x.s <= to && x.e >= from).map((x) => x.b);
          next = hit.filter((b) => !hit.some((o) => o !== b && b.contains(o)));
        }
      }
    }
    for (const el of prev) if (!next.includes(el)) el.classList.remove("md-karaoke");
    const fresh = next.filter((el) => !prev.includes(el));
    for (const el of fresh) el.classList.add("md-karaoke");
    if (fresh.length) {
      const list = listRef.current;
      // Following the bottom, OR following the reading — either keeps the mark in view. The pin
      // stays on both paths so our own scroll never reads as him scrolling away.
      if (list && sticking.current && (sticking.current.following || readingFollow.current)) {
        // FULLY IN VIEW, OR CENTERED — never "nearest" (his catch, 2026-10-26: "you're not
        // scrolling it completely into view — the top of what's selected only showing at the
        // bottom"). Nearest does the minimum scroll, which parks the lit block flush against the
        // bottom edge. So: a block already fully visible moves nothing (no jump per sentence), and
        // one that is not comes to the center, where reading along is comfortable.
        try {
          const lr = list.getBoundingClientRect();
          const br = fresh[0].getBoundingClientRect();
          const fullyVisible = br.top >= lr.top && br.bottom <= lr.bottom;
          if (!fullyVisible) fresh[0].scrollIntoView({ block: "center" });
        } catch {
          fresh[0].scrollIntoView({ block: "center" });
        }
        sticking.current.pin(geoOf(list));
      }
    }
    karaokeEls.current = next;
  }, [speechQ, projectCode]);
  useEffect(() => () => { for (const el of karaokeEls.current) el.classList.remove("md-karaoke"); }, []);
  // THE TAB STRIP HEARS THE STATE. The navigator draws one tab per agent and cannot see inside a
  // chat; this announces working/idle so the tab can wear the cooking mark (his: *"the tab should
  // already be blinking when the agent's cooking"*). One event, no polling.
  useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent("sv:agentState", { detail: { projectCode, state: work.state.state || "idle" } }));
    } catch {}
  }, [work.state.state, projectCode]);
  // THE CONVERSATION LINES UP ITS OWN REPLIES TO BE READ — not only the reply's row. The row's
  // auto-speak runs when the row MOUNTS, and a closed chat mounts no rows, so with the panel shut
  // nothing was ever read (his test, 2026-10-25: *"no speaking"*). This walks the same fold the
  // panel draws and applies the same rules — new since the page armed, once per key, voice on,
  // tab visible, the blocks he ticked — and lines the reply up with this project's scope. When
  // the panel IS open the row's own effect runs first (children's effects do) and takes the key,
  // so nothing is lined up twice; this is the path that exists for when it is not.
  const autoReader = useRef(null);
  // read by the effect below at the moment a reply lands — set further down, once the dock state
  // for this render is known (the effect runs after render, so the ref is current by then)
  const onScreenRef = useRef(true);
  const pullOutRef = useRef(null);
  useEffect(() => {
    // RFC-083 — a non-holder instance is SILENT. The same agent open in another window holds the
    // lease; this one shows the conversation but speaks nothing. Skipping (rather than enqueuing and
    // muting) is safe because the row's own SpeakReply shares the `takeIfNew` content key, and it is
    // muted too through LeaseContext — so a reply that arrives while muted simply never speaks, and
    // becoming holder later does not replay the backlog.
    if (!isHolderRef.current) return;
    const rows = work.rows || [];
    for (const r of rows) {
      if (r.kind !== "say" || r.replay || !r.settled) continue;
      // THE SAME IDENTITY THE ROW'S OWN EFFECT MARKS — content, never position. The dedup between
      // this path and SpeakReply's mount only works if both ask takeIfNew about the SAME key; when
      // the row moved to the content key (the page-switch autoplay fix) and this stayed on r.key,
      // every reply queued TWICE — the row's full performance, then this path's prose-only copy
      // (`#s0`) re-reading the text with no animation the moment the sequence drained (his report,
      // 2026-10-29, caught live on the line: `…-2425` playing, `…-2425#s0` waiting behind it).
      if (!takeIfNew(`${r.ts}:${String(r.text || "").slice(0, 80)}`, r.ts)) continue;
      const s = readVoiceSettings(projectCode);
      if (s.mode === "off" || !voiceAvailable()) continue;
      if (typeof document !== "undefined" && document.hidden) continue;
      const only = s.mode === "all" ? null : s.blocks === null ? AIMED_AT_YOU : s.blocks;
      // THE RECITAL FOLLOWS THE ORDER ON SCREEN (his): a reply carrying `::file{voice}` splits at
      // the chip — text before, the file's passage, text after — three items in one line, so the
      // reply "pauses" at a sentence boundary and continues after the document, with nothing
      // restarted. A reply with no voiced chips is one segment, exactly as before.
      const segs = recitalSegments(r.text, only ? { only } : {});
      if (!segs.length) continue;
      const key = r.key;
      // ELSEWHERE — this agent is not on screen (docked in a tab that is not up, or in the rail).
      // His rule: either elsewhere pop out and read, or elsewhere, NOTHING. `background` on: pop
      // the chat out and read, because a reading he cannot see or stop is not a background, it is
      // a surprise. Off (the default): the reply is dropped — never enqueued — because speech he
      // never asked for must not stack up while he is away and start reading later. The waiting
      // lane in the queue is for on-screen turn-taking only.
      const action = elsewhereAction(!onScreenRef.current, s);
      if (action === "drop") continue;
      // …and it comes out CLOSED — the bubble with the voice row under it, not the whole chat
      // (his: *"more polite if it doesn't come out with the chat open"*).
      if (action === "pop" && pullOutRef.current) {
        openRef.current = false;
        setOpen(false);
        pullOutRef.current();
      }
      segs.forEach((seg, si) => {
        if (seg.kind === "file") {
          // The reader owns the chip IN THE CHAT (FileEmbed defers its own claim one tick), so the
          // passage lands at its place in the recital instead of after the whole reply.
          const pk = passageKey(projectCode, seg.path, seg.lines);
          if (!claimRead(pk)) return;
          queueEnqueue({
            key: pk,
            scope: projectCode,
            label: `${seg.path.split("/").pop()}${seg.lines ? ` L${seg.lines[0]}–${seg.lines[1]}` : ""}`,
            start: () => {
              // async start: the file is fetched when its turn comes, not when the reply lands —
              // stop() before the fetch lands just abandons it.
              let stopped = false;
              let h = null;
              queueWarming(pk, true);
              (async () => {
                try {
                  const res = await hostFiles(projectCode).readFile({ path: seg.path });
                  if (stopped) return;
                  const pm = spokenPassageMap(res && res.content, seg.lines, seg.path);
                  if (!pm.text) {
                    queueWarming(pk, false);
                    queueDone(pk);
                    return;
                  }
                  h = speak(pm.text, {
                    preferId: readVoicePref(projectCode),
                    rate: s.speed,
                    onstart: () => queueWarming(pk, false),
                    // FILE-ABSOLUTE lines onto the queue — the embed showing this file follows
                    // the voice with its own highlight and its own scroll.
                    onposition: (p) => queuePosition(pk, { ...p, ...(pm.chunks[p.index] || {}) }),
                    onend: () => {
                      queueWarming(pk, false);
                      queueDone(pk);
                    },
                  });
                } catch {
                  queueWarming(pk, false);
                  queueDone(pk);
                }
              })();
              return {
                stop: () => {
                  stopped = true;
                  try {
                    if (h && h.stop) h.stop();
                  } catch {}
                },
              };
            },
          });
          return;
        }
        if (!seg.text) return;
        const sk = segs.length === 1 ? key : `${key}#s${si}`;
        queueEnqueue({
          key: sk,
          scope: projectCode,
          label: seg.text.replace(/\s+/g, " ").slice(0, 70),
          start: () => {
            if (autoReader.current == null) autoReader.current = nextSpeakerId();
            claimSpeaker(autoReader.current);
            queueWarming(sk, !engineReady());
            announce(true);
            return speak(seg.text, {
              preferId: readVoicePref(projectCode),
              rate: s.speed,
              onstart: () => queueWarming(sk, false),
              // WHERE THE VOICE IS, onto the line (RFC-074) — the subtitle and the lit paragraph
              // both read it from there, per segment.
              onposition: (p) => queuePosition(sk, { ...p, ...(seg.chunks[p.index] || {}) }),
              onend: () => {
                queueWarming(sk, false);
                queueDone(sk);
                announce(false);
              },
            });
          },
        });
      });
    }
  }, [work.rows, projectCode]);
  // EVERYTHING THAT POPS, POPS AS A DOCUMENT (his ruling, 2026-10-14: *"anything that might pop
  // up… I don't even want the chat here"*). Docked, the column renders the agent's ROW and nothing
  // else — the chat panel, the collector and the commands/usage panel PORTAL into a centre tab
  // slot that Documentation renders for them, exactly the way the whole bot portals into the nav.
  // One component, two containers again: no extraction, no second implementation, the full panel
  // with its mic and its state, standing in the centre as a tab.
  const dockTabKind = (() => {
    if (!navDocked) return null;
    const t = new URLSearchParams(location.search).get("tab");
    // THE CHAT IS NOT ON THIS LIST. His correction, 2026-10-14, loud: the conversation lives with
    // him in the column — it is the surfaces that pop up BESIDE it that become documents.
    return t === "links" || t === "cmds" ? t : null;
  })();
  const [dockTabSlot, setDockTabSlot] = useState(null);
  useEffect(() => {
    if (!dockTabKind) return setDockTabSlot(null) || undefined;
    let dead = false;
    let raf = 0;
    const look = () => {
      if (dead) return;
      const el = document.getElementById(`sv-dock-slot-${projectCode}-${dockTabKind}`);
      if (el) setDockTabSlot(el);
      else raf = requestAnimationFrame(look); // the tab mounts in the same commit — catch it next frame
    };
    look();
    return () => {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      setDockTabSlot(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dockTabKind, projectCode]);
  const inDockTab = (kind) => dockTabKind === kind && !!dockTabSlot;
  useEffect(() => {
    if (!navDocked) return setSlotEl(null) || undefined;
    const look = () => {
      // The card's slot first; the RAIL when the navigator is collapsed — docked never
      // means gone.
      // A card slot inside a HIDDEN navigator does not count — the collapsed nav keeps its body
      // mounted at display:none, and a bot portaled into that is the "docked agents vanish" bug.
      const card = document.getElementById(slotId(projectCode));
      const el = (card && card.offsetParent !== null ? card : null) || document.getElementById(spotId(projectCode));
      setSlotEl((cur) => (cur === el ? cur : el || null));
      // THE PINNED TOP, found the same way: the targets exist only in tabs view, for the tab's own
      // project, and only count while on screen. Both or nothing — half a pin is a torn header.
      const pinBot = document.getElementById(pinId(projectCode, "bot"));
      const pinTop = document.getElementById(pinId(projectCode, "top"));
      // the targets are `display: contents` (no box of their own), and a contents element has NO
      // offsetParent — so "on screen" is asked of the pinned region that holds them, which has one.
      // Measured 2026-10-25: asking the target itself answered null forever and nothing pinned.
      const pinRegion = pinBot && pinBot.parentElement;
      const pins = pinBot && pinTop && pinRegion && pinRegion.offsetParent !== null ? { bot: pinBot, top: pinTop } : null;
      setPinEls((cur) => (cur && pins && cur.bot === pins.bot && cur.top === pins.top ? cur : pins));
      try {
        setNavTabsOpen(localStorage.getItem("sv.navOpen") !== "false" && (localStorage.getItem("sv.navView") || "tabs") === "tabs");
      } catch {}
    };
    look();
    const t = setInterval(look, 400);
    return () => clearInterval(t);
  }, [navDocked, projectCode]);
  // Dock-line membership: every relayout broadcast (a dock, an undock, dock-all, a window
  // resize, a reload) snaps this bot to its CURRENT slot in the CURRENT window width. Runs
  // once on mount too — that's what makes the line survive a reload.
  useEffect(() => {
    mountedBots.add(projectCode);
    // NOTHING GRAVITATES ON ITS OWN (his rule). A bot goes to the line when YOU put it there —
    // double-click, a drop on the line, or the hub's dock-all — and then it stays exactly where it
    // is. There used to be a broadcast that re-snapped every docked bot whenever anyone docked,
    // undocked or the window resized, so bots you had not touched kept sliding to new positions.
    // Where each one sits already survives a reload through `sv.chatPos`; it does not need to be
    // recomputed to be remembered.
    const dockAll = () => setNavDocked(projectCode, true);
    window.addEventListener("sv:dockAll", dockAll);
    return () => {
      mountedBots.delete(projectCode);
      window.removeEventListener("sv:dockAll", dockAll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);
  const inputRef = useRef(null);

  // VOICE — the mic (browser-native speech recognition). Press to listen, transcripts land in
  // the input (editable before send), press again to stop. Input only — no TTS, no duplex.
  const recRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [recSince, setRecSince] = useState(0);
  useEffect(() => {
    setRecSince(listening ? Date.now() : 0);
  }, [listening]);
  // The minimised READING surface keeps itself at the bottom, but only when something new lands —
  // yanking it down on every poll would fight you every time you scrolled up to re-read.
  const peekCountRef = useRef(0);
  // The live wire: INTERIM transcripts stream into a visible line while you talk (his catch —
  // "no indication, the words just pop up"); finals commit into the input.
  // THE LIVE TRANSCRIPT IS NOT PANEL STATE. See interimStore.js: this used to be `useState`, so
  // every few syllables re-rendered the entire chat panel while he was mid-sentence — the strain he
  // could feel in the recorder. The store's subscribers are the two leaves that draw the words.
  const interimStore = useRef(createInterimStore()).current;
  const setInterim = interimStore.set;
  // WHICH TRANSCRIBER ACTUALLY ANSWERED — his ask: *"I just wonder if it's the one that's actually
  // subscribed transcribing now… maybe you can say it there."* Config says what we ASKED for; this
  // holds what the shell MEASURED answering the last final pass, so a silent fall-through to native
  // reads as native. Same store shape as the interim line, for the same reason — it paints one leaf
  // in the recording bar, never the panel. Held across recordings so the last-known engine stands
  // between takes.
  const engineStore = useRef(createInterimStore()).current;
  // A SEND PRESSED BEFORE ITS WORDS ARRIVED. Holds the moment he pressed it; the effect below fires
  // it as soon as the transcript lands. Short-lived on purpose — an intention from four seconds ago
  // is not an intention, and a stale one would send the NEXT thing he starts saying.
  // WHERE HIS LAST MESSAGE WENT. *"And if they get the message, I don't see it."* Delivery that only
  // the recipient can confirm is not observable, and this app is named for the opposite. The hub
  // answers the relay with exactly who it reached; this is that answer, kept so his own screen can
  // say it without him asking anyone.
  const [lastRelay, setLastRelay] = useState(null);
  // Names he has cleared off the spoke strip, and WHEN — cleared at a moment, not forever, so the
  // same agent speaking again puts them back. Forgetting permanently would make the strip lie in
  // the other direction.
  // …AND IT SURVIVES A REFRESH. This lived in React state only, so dismissing a chip cleared it
  // until the page reloaded and the strip rebuilt itself from the chat — which is derived from the
  // transcript, and the transcript does not forget. So the ✕ looked broken: press it, come back,
  // they are all there again. His rule: seeing it IS dismissing it — clicking through to the
  // message counts, and so does the ✕. Stamped per project, and a NEWER turn from the same agent
  // still brings them back, because that is a new thing to have seen.
  const spokeSeenKey = `sv.chat.spokeSeen.${projectCode}`;
  const [spokeCleared, setSpokeCleared] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(spokeSeenKey) || "{}") || {};
    } catch {
      return {};
    }
  });
  const clearSpoke = (who) =>
    setSpokeCleared((cur) => {
      const next = { ...cur, [who]: Date.now() };
      try {
        localStorage.setItem(spokeSeenKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // INSIDE A HOST, THE HOST DICTATES. `webkitSpeechRecognition` exists in Electron and
  // never returns a result (the recogniser is a Chrome service), so `!!SR` is a false positive there
  // and this mic would look broken rather than absent. utils/hostDictation.js records with plain
  // MediaRecorder and hands the bytes over; the trade is that there are no interim words, so the
  // live line says "transcribing…" for the gap instead of pretending.
  const hostMicRef = useRef(null);
  const viaHostMic = hasHostDictation();
  const micSupported = !!SR || viaHostMic;
  // Text lands in the input AS YOU TALK now, one segment per pause — so this only closes the last
  // one and appends nothing itself.
  // Send took the visible words and hung up — anything the recorder delivers AFTER that is a
  // duplicate, not a message. Cleared every time a recording STARTS; never set by the stop button,
  // whose tail commit is legitimate.
  const suppressCommitsRef = useRef(false);
  const commitSpoken = (text) => {
    if (suppressCommitsRef.current) return;
    setInput((cur) => (cur ? `${cur} ` : "") + text.trim());
    setInterim("");
    setTimeout(() => inputRef.current && autogrow(inputRef.current), 0);
  };
  const finishHostMic = async () => {
    const rec = hostMicRef.current;
    if (!rec) return;
    hostMicRef.current = null;
    setInterim("transcribing…");
    try {
      await rec.stop();
    } catch {}
    setListening(false);
    setInterim("");
  };
  const toggleMic = async () => {
    if (!listening) suppressCommitsRef.current = false; // a fresh recording commits normally
    if (listening) {
      if (viaHostMic) return finishHostMic();
      try { if (recRef.current) recRef.current.stop(); } catch {}
      return;
    }
    if (viaHostMic) {
      try {
        suppressCommitsRef.current = false;
        hostMicRef.current = await startHostRecording({
          onDraft: (t) => setInterim(t),
          onSegment: commitSpoken,
          onEngine: (by) => engineStore.set(by),
        });
        setInterim("");
        setListening(true);
      } catch {
        setListening(false);
      }
      return;
    }
    try {
      suppressCommitsRef.current = false;
      const rec = new SR();
      rec.lang = navigator.language || "en-US";
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (e) => {
        let fin = "";
        let inter = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) fin += e.results[i][0].transcript;
          else inter += e.results[i][0].transcript;
        }
        if (fin) {
          setInput((cur) => (cur ? `${cur} ` : "") + fin.trim());
          setInterim("");
          setTimeout(() => inputRef.current && autogrow(inputRef.current), 0);
        } else {
          setInterim(inter);
        }
      };
      rec.onend = () => {
        setListening(false);
        setInterim("");
      };
      rec.onerror = () => {
        setListening(false);
        setInterim("");
      };
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  // A CEILING ON RECORDING, his ask alongside the border and for the same reason: he forgets it is
  // running. The border tells him whenever he looks; this one acts when he doesn't.
  //
  // IT STOPS THE WAY THE BUTTON STOPS — nothing is discarded. Every finalised phrase is already in
  // the input box, so a cap that fires leaves him with his words and a stopped mic, never a lost
  // sentence. (Throwing the transcript away on a timeout would make the cap worse than the problem.)
  const MAX_RECORDING_MS = 2.5 * 60 * 1000; // HIS NUMBER, revised: two and a half minutes
  useEffect(() => {
    if (!listening) return undefined;
    const t = setTimeout(() => {
      if (viaHostMic) finishHostMic();
      else {
        try {
          if (recRef.current) recRef.current.stop();
        } catch {}
      }
    }, MAX_RECORDING_MS);
    // The timer is keyed to the RECORDING, not to a render: it starts when the mic opens and is
    // cleared the moment it closes, however it closes.
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, viaHostMic]);

  // THE TV — the show-and-tell surface beside the panel (his Canvas model): one show at a time,
  // auto-populates on a live `show` command, closable, and every show in the chat is a clickable
  // line that puts THAT show back on. Content rides IN the command record, so history is free.
  // THE CODEBASE, TRAVELLING WITH THE BOT (his ask). With the navigator collapsed into its corner
  // there was nowhere for `</>` to go: it focused a panel that isn't on screen, so pressing it did
  // nothing visible. Floating, it becomes one more panel hanging off the agent — the same tree, git
  // and terminal, beside the chat instead of across the window.
  // THE CODEBASE PANEL REMEMBERS, PER PROJECT. It did not, and that is the whole of "systemview-test
  // has no branch/staged/logs/commit in hover": autobot's CDP dump of his live window settled it —
  // five projects mount a `cbpanel-body` and every one of them has the tree, the vc pill, the commit
  // tab and the commit box; systemview-test mounts NO PANEL AT ALL. Nothing was missing from the
  // panel. The panel was closed, and `cbOpen` started `false` every time with nowhere to record that
  // he had opened it — so one project could sit closed while five sat open and look like a bug in
  // the five hundred lines underneath.
  //
  // Three theories died on that dump (docking, gitState, vcLens) and none of them were measured
  // before I said them. The measurement took one query.
  const cbOpenKey = `sv.chat.cbOpen.${projectCode}`;
  const [cbOpen, setCbOpen] = useState(() => {
    try {
      return localStorage.getItem(cbOpenKey) === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(cbOpenKey, String(cbOpen));
    } catch {}
  }, [cbOpen, cbOpenKey]);
  // WHAT THE PANEL IS POINTED AT. A `:ns[…]` chip clicked off the Code page has nowhere else to
  // land — there is no navigator on Stats or Agents, and a namespace is not a document, so no doc
  // panel can hold one. This panel already renders the same `CodebaseNav` the navigator does; it
  // was simply never told about reveals, so the tree it draws could not be pointed at anything.
  const [cbReveal, setCbReveal] = useState(null);
  // Resizable and double-click-to-reset like every other panel here. It should never have shipped
  // without this — his point, and it is the right one: these panels share `makeResize`/`resetSize`
  // and a `<ResizeBorder>`, so a new one that skips them is a panel that behaves differently for no
  // reason. (The real fix is one panel component they all use; noted, not done.)
  const [cbSize, setCbSize] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(`sv.cbSize.${projectCode}`));
      if (v && v.w && v.h) return v;
    } catch {}
    return { w: 320, h: 460 };
  });
  // RFC-080 — THE HOVERING FILE VIEWER. A floating chat clicking a file used to fire
  // `sv:openFileInNav` and wait for the WINDOW's centre pane to show it — which only exists in
  // SystemView's own window, so in any other host the click was dead. Now a hovering chat opens the
  // file in its OWN card, exactly as the TV opens a report when floating ("just like TV", his ask).
  // `fileView` is the file detail on screen (null = none); the capture-phase listener below fills it.
  const [fileView, setFileView] = useState(null);
  const [fvSize, setFvSize] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(`sv.fvSize.${projectCode}`));
      if (v && v.w && v.h) return v;
    } catch {}
    // A file reads DOWN — tall and narrow, same shape as the codebase panel.
    return { w: 460, h: 620 };
  });
  const [tv, setTv] = useState(null); // { id, text, label } — the show on screen
  // G-129 — WHAT THIS SURFACE BELIEVES IS ON DISK for the document the TV is backed by, carried with
  // its path so it resets itself when a different show opens rather than needing an effect to clear
  // it. `{ path: null }` means we have never written this one and the rendered text is the best
  // pre-image available, which is exactly what the Markdown surface was showing.
  const tvBaseRef = useRef({ path: null, text: null });
  const [tvOpen, setTvOpen] = useState(false);
  const [tvPick, setTvPick] = useState(false); // the title's picker, open or shut
  // Has the TV been given a height BY HAND? Until it has, the height flexes to the show. A stored
  // size means a past you already chose one, so that counts.
  const [tvSized, setTvSized] = useState(() => {
    try {
      return !!localStorage.getItem(`sv.tvSize.${projectCode}`);
    } catch {
      return false;
    }
  });
  // The TV follows the APP theme — the Markdown atom is deliberately theme-blind (a document
  // picks its own light/dark), so the app's state must be passed down explicitly.
  const [appDark] = useAppDark();
  const [presence, setPresence] = useState({});
  // THE DRAFT SURVIVES A SWAP. The window replaces itself when a build lands and he is idle — and
  // "idle" missed him once while he was dictating a long message, so the reload took the text he
  // had lined up (2026-10-25: *"that's crazy — I had a whole bunch of stuff lined up to say"*). The
  // composer's text is kept per project in sessionStorage on every change and restored on mount,
  // so whatever the swap's timing does, it can never again cost him words. Cleared on send.
  const DRAFT_KEY = `sv.draft.${projectCode}`;
  const [input, setInputRaw] = useState(() => {
    try { return sessionStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; }
  });
  const setInput = useCallback((v) => {
    setInputRaw((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      try {
        if (next) sessionStorage.setItem(DRAFT_KEY, next);
        else sessionStorage.removeItem(DRAFT_KEY);
      } catch { /* a draft that cannot be kept is still a draft */ }
      // DICTATION IS ACTIVITY. Text arriving from the mic fires no keydown and no input event, so
      // the self-update's idle clock never saw him talking. Say so.
      try { window.dispatchEvent(new CustomEvent("sv:activity")); } catch { /* no window */ }
      return next;
    });
  }, [DRAFT_KEY]);
  // RFC-073 §3.2 — THE QUEUE. A press on a chat block is NOT a turn: it queues, drawn as a chat
  // entry with a queued look (his: *"show the queue as chat entries the same way you would show
  // another chat entry with a different look"* — no chip strip, no new component), and it rides the
  // next message as one turn carrying every answer. A message the session refuses queues the same
  // way instead of bouncing (c26). Survives a bundle swap for the same reason the draft does.
  const QUEUE_KEY = `sv.queue.${projectCode}`;
  const [queue, setQueueRaw] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(QUEUE_KEY) || "[]") || []; } catch { return []; }
  });
  const sendQueueRef = useRef(queue);
  const setQueue = useCallback((v) => {
    setQueueRaw((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      sendQueueRef.current = next;
      try {
        if (next.length) sessionStorage.setItem(QUEUE_KEY, JSON.stringify(next));
        else sessionStorage.removeItem(QUEUE_KEY);
      } catch { /* a queue that cannot be kept is still a queue */ }
      return next;
    });
  }, [QUEUE_KEY]);
  const enqueue = useCallback(
    (item) => setQueue((cur) => [...cur, { k: `q${Date.now()}-${cur.length}`, at: Date.now(), ...item }]),
    [setQueue],
  );
  const removeQueued = useCallback((k) => setQueue((cur) => cur.filter((q) => q.k !== k)), [setQueue]);
  const clearQueue = useCallback(() => setQueue([]), [setQueue]);
  // Unread = agent replies that arrived while the panel was closed (green count on the bubble).
  const [unread, setUnread] = useState(0);
  const openRef = useRef(false);
  // Position: null = the default dock (stacked bottom-right). Persisted per project. A saved spot
  // is CLAMPED back into the viewport on load — a bubble must never wake up stuck off-screen.
  const [pos, setPos] = useState(() => {
    const clamp = (p) => p && {
      x: Math.max(DOCK_EDGE, Math.min(p.x, window.innerWidth - 96 - DOCK_EDGE)),
      y: Math.max(DOCK_EDGE, Math.min(p.y, window.innerHeight - 72 - DOCK_EDGE)),
    };
    try {
      const saved = JSON.parse(localStorage.getItem(`sv.chatPos.${projectCode}`));
      // Same padding on the way back in — a spot you were allowed to drag to must survive a reload,
      // and this was pulling saved positions back off the corner by 18.
      if (saved) return clamp(saved);
    } catch {}
    // NO SAVED SPOT → the HOST may seed one (RFC-080: the host places the component). The window
    // leaves it null = the default dock (bottom-right). A foreign host whose bot would otherwise pin
    // to the viewport corner — leaving its downward-opening panels off the fold — seeds a spot with
    // room (the gallery, an OS panel). Still clamped, still draggable, still persisted once moved.
    return seedPos ? clamp(seedPos) : null;
  });
  // WHERE IT IS SURVIVES A REFRESH — including where an errand walked it to. Only dragging used to
  // be written down, so a bot that had walked across the screen snapped back on reload, which is
  // what made the trip read as fake (his point: "if the agent actually moves, why are they not in
  // the spot when I refresh"). The gesture is still ephemeral; the bot's position isn't a gesture.
  useEffect(() => {
    if (!pos) return undefined;
    const t = setTimeout(() => {
      try { localStorage.setItem(`sv.chatPos.${projectCode}`, JSON.stringify(pos)); } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [pos, projectCode]);
  // PULLED OUT BY ITS TAB (his ask: undock from the strip without entering the tab).
  // The strip only knows project codes; the bot owns its position, so the strip dispatches and
  // the bot places itself under the pointer and undocks.
  useEffect(() => {
    const onPull = (e) => {
      const d = e.detail || {};
      if (d.projectCode !== projectCode) return;
      const p2 = {
        x: Math.max(DOCK_EDGE, Math.min(Number(d.x) || 80, window.innerWidth - 96 - DOCK_EDGE)),
        y: Math.max(DOCK_EDGE, Math.min(Number(d.y) || 80, window.innerHeight - 72 - DOCK_EDGE)),
      };
      setPos(p2);
      try { localStorage.setItem(`sv.chatPos.${projectCode}`, JSON.stringify(p2)); } catch {}
      setNavDocked(projectCode, false);
      // THE HAND STAYS ON IT (his catch: it "just pops out — it's not like you were dragged").
      // The pointer that pulled the tab is still down, so the bot keeps following it until
      // release — the same carry every other drag gives you, just started from the strip.
      if (d.grab) {
        const move = (ev) => {
          setPos({
            x: Math.max(DOCK_EDGE, Math.min(ev.clientX - 23, window.innerWidth - 96 - DOCK_EDGE)),
            y: Math.max(DOCK_EDGE, Math.min(ev.clientY - 23, window.innerHeight - 72 - DOCK_EDGE)),
          });
          // AND THE STRIP IS TOLD, so it can draw the line where this would land. One gesture:
          // pulled out of its tab, moved, and dropped back in without ever letting go — *"if I
          // pull it out, I should be able to move it and drop it back into the tabs."*
          carrying(projectCode, ev.clientX, ev.clientY);
        };
        const drop = (ev) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", drop);
          carried(projectCode, ev && ev.clientX, ev && ev.clientY);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", drop);
      }
    };
    window.addEventListener("sv:pullOut", onPull);
    return () => window.removeEventListener("sv:pullOut", onPull);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);
  // How far the open assembly reaches beyond the bot: left (panel + TV + collector) and up (the
  // panel's height). The drag clamp reads this so the row can never be pushed off an edge.
  const extentRef = useRef(() => ({ left: 0, up: 0 }));
  const posRef = useRef(pos);
  posRef.current = pos;
  const listRef = useRef(null);
  const rootRef = useRef(null);
  const dragRef = useRef(null);
  const chat = "main";
  const p = (presence && presence[chat]) || { live: false, listener: false, status: null };

  // THE EXECUTOR. Commands execute ONLY here, off the live push; loading history
  // renders old command lines but never re-executes them (the replay rule — a refresh must not
  // replay every place the agent ever sent you). Reads window.location, not the hook — a command
  // can arrive long after this closure was made.
  // PASSIVE ANIMATION — the UI animates what the agent was ALREADY doing. No new vocabulary and no
  // choreography from the agent: it works retroactively, so every agent already installed gestures
  // without changing a line of its behaviour.
  //
  // WHAT IT POINTS AT IS pointTarget.js, AND NAVIGATION IS NOT ON THE LIST. Taking him somewhere is
  // not showing him something — the view is already the thing — so the bot no longer walks over to
  // stand beside the file it just opened. The module carries the rule and the specs that hold it.
  //
  // Ambient tone on purpose (his distinction, held as a rendering rule): the UI moving because a
  // test is running must not look like an agent deliberately pointing and saying something. If they
  // look the same you can't tell what the agent MEANT from what the system DID.
  //
  // Deferred a beat because most of these commands change the view first — pointing at where a pane
  // was about to be is pointing at nothing.
  const animateCommand = (cmd, args, label, say) => {
    const target = pointTargetOf({ cmd, args, say });
    if (!target) return;
    // Ambient: dashed, and the trip is not the message. THE CALL-OUT — the command already writes
    // its own sentence ("pulled up api/Chats.js#L320-334"), and that sentence is what the bot
    // should be saying while it stands there. It was being thrown away, so the bot travelled in
    // silence with an empty dialogue box.
    setTimeout(() => enqueuePoint(target, label || null, "ambient"), 420);
  };

  // A CUE CAN DRIVE THE WINDOW — `::cue{call="nav report=x.md"}` (src/utils/cueCall.js). The
  // performer has no router and no project, so it dispatches and this executes: the same door
  // `execCommand` already is, reached from inside a sequence instead of from the hub.
  //
  // WHY IT MATTERS MORE THAN IT LOOKS: every other cue verb resolves a selector, so a walk could
  // only point at what was already on screen and somebody had to drive the window before writing
  // the cues. Replayed later, those rows narrated whatever document happened to be open. A
  // sequence that navigates itself replays from anywhere, which is the whole value of leaving the
  // rows in the chat.
  //
  // NO ROOM RECORD AND NO GESTURE. The cue row IS the receipt — it is already in the transcript,
  // already replayable by press — so writing a second one would double every beat in his history.
  // And `replay: true` because a cue is somebody pressing play, not an agent arriving to say
  // something: navigation points at nothing (pointTarget.js) and the bot stays where it is.
  useEffect(() => {
    const onDrive = (e) => {
      const d = (e && e.detail) || {};
      if (d.projectCode && d.projectCode !== projectCode) return;
      if (!d.cmd) return;
      execCommand({ cmd: d.cmd, args: d.args || {}, label: d.label || d.cmd }, { replay: true });
    };
    window.addEventListener("sv:driveCommand", onDrive);
    return () => window.removeEventListener("sv:driveCommand", onDrive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);

  // Which commands this tab has already run, and when it opened. Together they are the whole
  // replay rule: history never executes, and nothing executes twice no matter which path delivered it.
  const mountTsRef = useRef(Date.now());
  const execedRef = useRef(new Set());
  // Record ids whose side-effects (forward/showSaid/unread/animate) have already run — the
  // same-record-twice guard for the chat-updated handler; see the comment there.
  const seenRecordsRef = useRef(new Set());
  // Landing exactly where you already are must not cost a history entry — pressing the same
  // receipt five times should not mean five clicks of Back (his catch). Different destination:
  // push, as always.
  const go = (loc) => {
    const next = typeof loc === "string" ? loc : `${loc.pathname}${loc.search || ""}`;
    if (next === `${window.location.pathname}${window.location.search}`) return;
    history.push(loc);
  };
  const execCommand = (record, { replay = false } = {}) => {
    const { cmd, args = {}, label, say } = record || {};
    // PRESSING THE RECEIPT JUST TAKES YOU BACK THERE. The animation belongs to the agent arriving
    // and saying something; a receipt is a bookmark you're clicking yourself, and watching the bot
    // re-perform the whole trip every time you use one is noise. It clears any gesture standing in
    // the way and navigates. (The dedupe guards are only about pointing, so they go with it.)
    if (replay) {
      if (endErrandRef.current) endErrandRef.current();
      lastPointRef.current = { key: "", at: 0 };
      revealTriedRef.current.clear();
    } else {
      // The agent's own sentence wins over the generated label — `--say` is it saying what it MEANT,
      // the label is only a description of what the command did.
      animateCommand(cmd, args, say || label, say);
    }
    try {
      if (cmd === "nav") {
        if (args.stats) {
          // walk the human to the Stats page. The URL push covers a fresh mount (Reports
          // reads its query on init); the event covers the already-standing-there case, where a
          // same-route push doesn't remount and the query init never re-runs.
          const s = args.stats;
          const sp = new URLSearchParams();
          if (s.service) sp.set("service", s.service);
          if (s.report && s.report !== "state") sp.set("report", s.report);
          if (s.range && s.range !== "all") sp.set("range", s.range);
          go({ pathname: `/reports/${projectCode}`, search: sp.toString() ? `?${sp}` : "" });
          window.dispatchEvent(
            new CustomEvent("sv:navStats", { detail: { projectCode, ...s } }),
          );
          return;
        }
        if (args.agents) {
          // The Agents page — roster and profiles, scoped to the project.
          go({ pathname: `/agents/${projectCode}`, search: "" });
          return;
        }
        if (args.file) {
          // NAVIGATE. His distinction, and I kept blurring it: a `:file[…]` LINK reveals and
          // highlights in the tree; the COMMAND pulls the file up. So this writes the file params
          // itself — every one of them, in a single push — and sends no reveal at all. The reveal
          // was the churn: a second writer for the same intent, and the line range died in the gap
          // between them (twice, both times found by his view stamp rather than by me).
          const p = new URLSearchParams(window.location.search);
          if (!p.get("file")) {
            p.set("fnav", "files");
            p.set("ftab", p.get("tab") || "docs");
          }
          p.set("tab", "docs"); // the file IS the centre now — not selected behind the Stage
          p.delete("help");
          p.delete("rdoc"); // …and not behind a report either
          p.delete("fsha"); // a plain file open is the live file — never inherit the last record's commit
          p.set("file", args.file);
          // the hub resolved this file before the command reached us. A machine file has
          // no project and needs no service; a file the resolver placed in ANOTHER project carries
          // that project, so the pane asks the right root instead of this room's.
          if (args.machine) {
            p.set("fmachine", "1");
            p.delete("fproj");
            p.delete("fsvc");
          } else {
            p.delete("fmachine");
            p.set("fproj", args.fileProject || projectCode);
          }
          // A FILE NEEDS A SERVICE TO COME FROM. The pane fetches through a connected service, and
          // with none it finds no host and CLOSES ITSELF — restoring the tab you came from, which
          // is why every attempt landed back on the Stage with nothing open. The earlier partial
          // success only worked because a different writer happened to supply `fsvc`.
          //
          // Prefer the service the human is standing in; otherwise this project's first one.
          const svc = args.machine
            ? null
            : (connectedServices || []).find(
                (x) => x.projectCode === projectCode && x.serviceId === serviceId,
              ) || (connectedServices || []).find((x) => x.projectCode === projectCode);
          if (svc) p.set("fsvc", svc.serviceId);
          p.set("flang", langFromPath(args.file));
          if (args.lines && args.lines[0]) p.set("flines", args.lines.join("-"));
          else p.delete("flines");
          const pathname = window.location.pathname.startsWith(`/specs/${projectCode}`)
            ? window.location.pathname
            : `/specs/${projectCode}`;
          go({ pathname, search: `?${p.toString()}` });
          return;
        }
        const params = new URLSearchParams(window.location.search);
        let pathname = window.location.pathname;
        // A command is scoped to THIS bot's project. If the human is standing on another
        // project's page, jump there first — found live: `nav --report` set rdoc while he stood
        // on BUApp, so a systemview-test report "opened" into a project that doesn't have it,
        // and nothing visibly happened.
        const inProject = pathname.startsWith(`/specs/${projectCode}`);
        if (args.namespace)
          pathname = `/specs/${projectCode}/${String(args.namespace).replace(/[./]+/g, "/")}`;
        else if (!inProject) pathname = `/specs/${projectCode}`;
        if (args.report) {
          params.set("tab", "reports");
          // Same rule as the TV hand-off: file params belonging to another project do not travel.
          if (params.get("fproj") && params.get("fproj") !== projectCode)
            ["file", "fproj", "fsvc", "flang", "flines", "fside", "fmachine"].forEach((k) => params.delete(k));
          // A RANGE MAY STILL BE GLUED TO THE PATH. Older CLIs (and anyone hand-writing a link)
          // send `report.md#L274-L378` whole, which then goes looking for a file literally called
          // that and finds nothing — the report just doesn't open. Split it here, and accept the
          // `#L274-L378` spelling as well as `#L274-378`.
          const m = String(args.report).match(/^(.*?)#L(\d+)(?:-L?(\d+))?$/i);
          params.set("rdoc", m ? m[1] : args.report);
          if (m && !args.lines) args.lines = [Number(m[2]), Number(m[3] || m[2])];
        }
        if (args.tab) params.set("tab", args.tab);
        if (args.help) params.set("help", args.help);
        go({ pathname, search: `?${params.toString()}` });
      } else if (cmd === "show") {
        // THE TV: auto-populates on a live show (his call), clears on --clear. Content is in the
        // record, so this needs nothing but state.
        //
        // DOCKED, THE TV IS A DOCUMENT TAB. His ruling, 2026-10-14: *"I don't want the reports to
        // show up on the side panel… I want it to pop up like a document."* In the side panel the
        // column panels shove the chat down, so a show routes to the centre's report tab — the
        // same URL the nav verb writes — instead of standing beside the conversation. A CLEAR is
        // floating-only on purpose: docked, the document is a tab HE holds open now, and a verb
        // that yanks a tab out from under his reading is the screen-grab this page just spent a
        // day removing.
        if (!args.clear && inNav && args.path) {
          const params = new URLSearchParams(window.location.search);
          ["file", "fproj", "fsvc", "flang", "flines", "fside", "fnav", "ftab", "help", "fmachine"].forEach((k) => params.delete(k));
          params.set("tab", "reports");
          params.set("rdoc", args.path);
          go({ pathname: `/specs/${projectCode}`, search: `?${params.toString()}` });
          return;
        }
        if (args.clear) {
          setTv(null);
          setTvOpen(false);
        } else if (args.report) {
          // A DOCUMENT-BACKED SHOW. The record carries a POINTER, not the text, so the
          // TV has to READ the file. This branch only ever tested `args.text`, so once reports
          // became documents a live push did nothing at all here: whatever you were last looking
          // at stayed up, and the new report was only findable through the picker. His words:
          // "every time a new report came before, it became the one you'd open up to."
          openShow(record.id, record.label || "show", null, record.ts, args);
        } else if (args.text) {
          setTv({ id: record.id, text: args.text, label: record.label || "show", ts: record.ts });
          setTvOpen(true);
        }
      } else if (cmd === "refresh") {
        window.dispatchEvent(
          new CustomEvent("sv:refresh", { detail: { scope: args.scope || "all" } }),
        );
      } else if (cmd === "act") {
        if (args.run) {
          // Press a :::run block's play in whatever document is open — no navigation; the block
          // matches by title and runs in place.
          window.dispatchEvent(
            new CustomEvent("sv:act", { detail: { kind: "run", target: args.run, projectCode } }),
          );
        } else if (args.test) {
          // The pending act survives a remount (the panel may need to navigate/refetch first);
          // TestPanel consumes it when it can see the matching saved test. 60s shelf life.
          try {
            sessionStorage.setItem(
              "sv.pendingAct",
              JSON.stringify({ target: args.test, projectCode, ts: Date.now() }),
            );
          } catch {}
          // The saved test lives in THIS bot's project — if the human is standing elsewhere,
          // walk them over (project level aggregates every saved test); the remounted panel
          // then consumes the pending act from its savedTests load.
          if (!window.location.pathname.startsWith(`/specs/${projectCode}`))
            go({ pathname: `/specs/${projectCode}`, search: window.location.search });
          window.dispatchEvent(new CustomEvent("sv:openScratchpad"));
          window.dispatchEvent(
            new CustomEvent("sv:act", {
              detail: { kind: "test", target: args.test, projectCode },
            }),
          );
        }
      }
    } catch {}
  };

  // WHETHER THE CONVERSATION FOLLOWS LIVES IN `sticking` — see sticking.js for why a distance test
  // alone could not answer it. A programmatic scroll fires a scroll EVENT, so our own pin has to be
  // declared or the handler below reads it mid-layout and switches following off for the session.
  const sticking = useRef(null);
  if (!sticking.current) sticking.current = createSticking();
  const geoOf = (el) => ({ scrollHeight: el.scrollHeight, scrollTop: el.scrollTop, clientHeight: el.clientHeight });
  const scrollToEnd = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    sticking.current.pin(geoOf(el));
  };
  useEffect(() => {
    if (!open) return undefined;
    const f1 = requestAnimationFrame(() => requestAnimationFrame(scrollToEnd));
    return () => cancelAnimationFrame(f1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotEl, open]);
  // Opening the panel lands you at the LATEST message — the list mounts on open, so scroll after
  // it exists.

  // AND SO DOES ATTACHING. A resumed conversation arrives as a wall of replayed messages, and it
  // was landing him at the TOP of it — his catch: *"I have to scroll all the way from the top back
  // down to the bottom."* Nobody opens a conversation to read the beginning again.
  //
  // STICKY, NOT FORCED. Once it is open, new rows only pull the view down if he is ALREADY near the
  // bottom — yanking the scroll while he is reading something further up is the same disrespect in
  // the other direction. Attaching itself always lands at the end, because that is the arrival.
  // THE CLOSED BUBBLE HAS TO SPEAK FOR THE CONVERSATION HE IS ACTUALLY IN. Both the preview and the
  // cooking line still read the ROOM — his catch: *"the chat preview when the chat is closed is
  // currently coming from the old chat, not the new chat."* While attached, the session is the chat,
  // so it owns both. This is the first half of the teardown: the bubble stops depending on the room
  // before the room goes, rather than after, so nothing goes dark in between.
  const saidRows = attached
    ? work.rows.filter((r) => r.kind === "say" && !r.replay && String(r.text || "").trim())
    : [];
  const seenAt = (() => {
    try { return Number(localStorage.getItem(`sv.chatSeen.${projectCode}`)) || 0; } catch { return 0; }
  })();
  const freshSaid = saidRows.filter((r) => (r.ts || 0) > seenAt);
  // A replay row has no business raising an unread count — those are messages he has already read,
  // arriving again because he resumed the conversation.
  const sessionUnread = attached ? freshSaid.length : 0;
  // OPEN MEANS SEEN — for the SESSION'S rows, not only the room's. The room stamp lives in the
  // chat-message handler, which never fires for a reply that exists only in the session feed — so
  // a reply he watched land stayed "fresh" forever, and the instant he closed the panel the peek
  // popped up to show him the conversation he had just left. His catch: *"the preview shows right
  // after I close the chat — I was already in the chat, so there's no messages that I didn't see."*
  // While the panel is open, whatever the session says is read as it arrives — the rule the room
  // has always had (the handler stamps record.ts on every arrival while open). Stamped with the
  // ROW'S ts rather than the wall clock, so a bridge clock running ahead of ours can't leave the
  // newest message forever unread.
  const sawOpenRef = useRef(false);
  const [, seenBump] = React.useReducer((n) => n + 1, 0);
  useEffect(() => {
    const closing = sawOpenRef.current && !open;
    sawOpenRef.current = open;
    if (!open && !closing) return; // stamp while open, and once more at the moment of closing
    if (!saidRows.length) return;
    const last = saidRows[saidRows.length - 1].ts || 0;
    if (last > seenAt) {
      try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(last)); } catch {}
      // The close render already drew with the stale stamp — a write to localStorage repaints
      // nothing on its own, so nudge one re-render and the peek recomputes to empty.
      if (closing) seenBump();
    }
  });

  // The room's last words, for a project with no session. Newest last, capped — this is a holding
  // area, not a second inbox to live in.
  const roomTail = attached ? [] : messages.filter((m) => m.from === "agent" && !m.kind).slice(-12);

  const sessionWrite = useMemo(
    () => ({
      // CLICKABLE FOREVER, the same rule the TV has. He answered "lock once answered", I built it,
      // and then he changed his answer by clicking the other option — which is the argument. Taking
      // something back is a real answer, and a surface that forbids it just means the correction
      // arrives as a sentence instead, which is worse for both of us.
      editable: !!attached,
      // A `:::cmd` PRESSED IN THE CHAT REPORTS BACK — always, no attribute (his call: a block in a
      // reply is the agent asking, so the press is the answer, same as a commit's). ONE LINE, both
      // ways — never the output: the full transcript is already on disk in the host's session log
      // (~/.autobot/terminals/) and the agent reads it there (his call: "if the log is on disk and
      // you already know, don't inject it"). Spoken AS "cmd", not as him — the run is a non-human
      // speaker and the row should say so. Documents don't implement this; presses there ping nobody.
      tellRun: (outcome) => {
        if (!attached) return;
        work.send(formatReceipt(outcome), "cmd");
      },
      setAttr: (line, keyOrBag, rawValue) => {
        if (!attached) return;
        // TWO FORMS OF setAttr, AND THIS PATH ONLY KNEW ONE. A block landing several attributes in
        // one write passes a BAG — `{ answer: "yes", told: null }` — and the bag arrived here as
        // `key` with `value` undefined, so the receipt read the press as a CLEAR and printed the
        // object: *"cleared the [object Object]"*, measured on a `::question` he answered in the
        // chat. `Markdown.js` has normalised both forms since the bag was added; this did not.
        // Six blocks write that way (question/input, decision, tasks, claim, claims, thread), so
        // all six were reporting the same lie.
        const { key, value } = pressSubject(keyOrBag, rawValue);
        // NAME WHAT WAS ANSWERED. `answered "157"` arrived on its own and meant nothing to either of
        // us — a value with no question attached is a receipt for a purchase you can't identify. The
        // block only hands back (line, key, value), so the question is found by looking for the
        // directive that owns this value among the rows on screen.
        // WHICH KIND OF BLOCK WROTE THIS. The search used to look for question|approval|input and
        // nothing else, so a COMMIT stamping its own `sha` and `ts` was matched against the nearest
        // QUESTION and reported as one — "cleared the sha — How do these read now?", and a commit
        // timestamp arriving as `answered "1787615445105"`. Two different blocks, one message, and
        // the receipt named the wrong one. The key says who owns the write: sha/ts/height belong to
        // a commit, an answer belongs to a question. Match on that, not on whatever is nearby.
        const OWNER = { sha: "commit", ts: "commit", height: "commit" };
        const kind = OWNER[key] || "question|approval|input";
        const re = new RegExp(`^\\s*(:{2,3})(${kind})\\b`);
        let about = "";
        let wakeNow = false; // §3.2 — a block may say the press should land as its own turn, now
        try {
          const rows = (workRef.current && workRef.current.rows) || [];
          // WHICH BLOCK, NOT WHICH KIND. `line` is the directive's own source line inside this
          // row's document — the block hands it over on every write, and this search used to throw
          // it away and take the FIRST matching directive on screen. So three commit offers in one
          // conversation all reported as the first one: right sha, wrong message, and once the
          // wrong repo. A commit can't be matched by its value either — the value is a sha the
          // offer never contained — so the line number is the only thing that says which block was
          // pressed. Newest row first, because a tie is always the offer made most recently.
          for (const r of [...rows].reverse()) {
            const lines = String(r.text || "").split("\n");
            const at = Number(line) > 0 ? lines[Number(line) - 1] : null;
            const hit =
              at && re.test(at)
                ? at
                : kind === "commit"
                ? null // never fall back to "some other commit block" — say nothing instead
                : lines.find((l) => re.test(l) && (!value || l.includes(String(value))));
            if (hit) {
              const label = hit.match(/\[([^\]]+)\]/);
              const msg = hit.match(/\bmessage=("?)([^"}]+)\1/);
              const id = hit.match(/\bid=("?)([^"\s}]+)\1/);
              if (/\bwake=now\b/.test(hit)) wakeNow = true;
              about = label ? label[1] : msg ? msg[2] : id ? id[2] : "";
              if (about) break;
            }
          }
        } catch {}
        // …and say what actually happened. "answered" is a question's word; a commit that stamps a
        // sha committed, and one that clears it is offering itself again.
        const said =
          OWNER[key] === "commit"
            ? key === "sha"
              ? value
                ? `committed ${String(value).slice(0, 7)}`
                : "cleared the commit — offering it again"
              : null
            : value
            ? `answered "${value}"`
            : `cleared the ${key || "answer"}`;
        if (!said) return; // a `ts` or a height is bookkeeping, not something to narrate
        // RFC-073 §3.2 — A PRESS IS NOT A TURN. Four presses and one message is ONE turn carrying
        // four answers, so the receipt queues and rides the next send. `wake=now` on the block is
        // the author's way out, and the queue's own *send now* is his (c25). A commit's sha stamp
        // keeps landing immediately — it is a result the agent is waiting on, not an answer.
        const receipt = about ? `${said} — ${about}` : said;
        if (OWNER[key] === "commit") {
          // c55 — a commit's receipt is a LOG LINE, the same non-human speaker a :::cmd reports as,
          // never a message he typed.
          work.send(receipt, "cmd");
          return;
        }
        if (wakeNow) {
          work.send(receipt);
          return;
        }
        enqueue({ kind: "answer", text: receipt });
      },
    }),
    // `work.send` and `enqueue` are stable (useCallback); `attached` is what actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attached, enqueue],
  );

  // RFC-073 §3.2 — SEND NOW: the queue's own door out, his at the moment rather than the author's
  // in advance (c25). One turn carrying everything queued, nothing typed required.
  const sendQueueNow = useCallback(() => {
    const items = sendQueueRef.current;
    if (!items.length || !workRef.current) return;
    const pics = items.flatMap((q) => q.pics || []);
    if (workRef.current.send(items.map((q) => q.text).join("\n"), null, pics)) clearQueue();
  }, [clearQueue]);
  // …and a message queued while the session could not take it rides the next turn the agent CAN
  // take (c26): the transport coming back is that moment. Answers alone stay put — a press is not
  // a turn, and nothing but his send or his *send now* turns answers into one.
  useEffect(() => {
    if (!attached) return;
    if (sendQueueRef.current.some((q) => q.kind === "message")) sendQueueNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attached]);
  // …AND THE TURN ENDING IS THE OTHER MOMENT THE AGENT CAN TAKE ONE. A message held because a turn
  // was in flight rides the moment that turn finishes — which is what "rides the next turn" has
  // always meant, and without it a queue filled by the in-flight rule above would sit there until
  // he pressed something, turning a hold into a trap.
  //
  // ANSWERS STILL STAY PUT, the same rule as above: a press is not a turn, and nothing but his send
  // or his *send now* turns answers into one. Only a queued MESSAGE flushes here.
  const wasWorking = useRef("");
  useEffect(() => {
    if (!attached) return;
    // "compacting" while the hold is on, anything else otherwise — one word, so the release below
    // can only fire for the state that actually held something.
    const now = shouldHold({ attached, sessionState: work.state && work.state.state, doing: work.state && work.state.doing })
      ? "compacting"
      : "";
    const go = shouldFlush({ attached, was: wasWorking.current, now, queue: sendQueueRef.current });
    wasWorking.current = now;
    if (go) sendQueueNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attached, work.state && work.state.state, work.state && work.state.doing]);

  // ARRIVING IS ALWAYS THE BOTTOM. Opening the panel, switching chats, attaching a session — every
  // one of those is an arrival, and nobody arrives at a conversation to read the top of it.
  useEffect(() => {
    sticking.current.reset();
    scrollToEnd();
    const t = [10, 60, 200, 500].map((ms) => setTimeout(scrollToEnd, ms));
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, attached, chat]);
  // NEW ROWS PULL THE VIEW DOWN — in the ROOM as well as in a session. The old effect was gated on
  // `attached`, so the room's chat never followed a new message at all. That gate was the bug he
  // reported twice: *"it doesn't scroll down as new messages come in."*
  // AND `events`, NOT JUST `rows` — this is the one that follows a STREAM, and its absence is why
  // observers were ever bolted on here.
  //
  // `useAgentSession` appends to `events` on every transport event and folds `rows` out of it. A
  // streaming reply arrives as a run of deltas that fold into the SAME row, so `rows.length` does
  // not move for the whole reply — and an effect watching it fires once at the start and never
  // again. Measured in his window: the content grew 19px at a time for thirteen seconds with
  // `scrollTop` frozen, while `following` was on the entire time. Nothing was deciding wrongly;
  // nothing was being asked.
  //
  // `events.length` moves on every delta, which is exactly the original behaviour of this panel —
  // it scrolled from the subscription that delivered the message, with no observer anywhere.
  useEffect(() => {
    // …unless a reading holds the wheel: yanking the view to the bottom on a streaming delta is
    // what made the karaoke follow look one-directional.
    if (sticking.current.following && !readingHolds.current) scrollToEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, work.rows.length, work.events.length]);

  // NO AUTOMATIC FOLLOW. It was here — the view jumped to whatever row started reading — and his
  // ruling after living with it: *"maybe all those scrolling can go away, because I didn't see it
  // work anyway… I was already down, it was all the way up and it was playing. Maybe I want to go
  // right to it."* A scroll that happens TO him is a guess about where he wants to be; the line
  // already says what is reading, so the press on that row is the way there (`onGo` below) and it
  // is his to make. One door, not a door and a shove.

  // AND THE OTHER HALF: height that arrives AFTER the rows do. Markdown, file embeds, images and a
  // streaming answer all grow the list milliseconds — sometimes seconds — after React is finished,
  // so a one-shot scroll lands short and then just sits there. Following the content beats guessing
  // when it settles, which is what the old two-timeout version was doing.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    // ONE OBSERVER, AND IT COVERS THE ONE CASE AN EVENT COUNT CANNOT: height that arrives LATER
    // than the event that delivered the content. An image finishing its load, an embed measuring
    // itself, a block settling — none of those are transport events, so `work.events.length` never
    // moves for them and nothing else would scroll.
    //
    // A MUTATION OBSERVER USED TO SIT HERE TOO, watching `characterData` across the whole subtree
    // to hear a streaming reply character by character. That was compensation for the effect above
    // watching `rows.length`, which does not move during a stream — and it cost more than it
    // bought: it handed this ResizeObserver every element it saw added, hundreds over one reply,
    // and the delivery churn starved the frame loop that was doing the scrolling. Measured in his
    // window: following ON throughout, resize callbacks firing every 300–500ms, and the frame
    // callback running ONCE in thirteen seconds. With the stream's own count as the trigger there
    // is nothing left for it to hear.
    //
    // Throttled by the clock rather than a frame, for the same reason: a timestamp cannot be
    // starved, and the geometry read below is a layout read.
    let last = 0;
    const bump = () => {
      if (!sticking.current.following) return;
      const now = Date.now();
      if (now - last < 16) return;
      last = now;
      sticking.current.resized(geoOf(el));
      if (sticking.current.following && !readingHolds.current) scrollToEnd();
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(bump) : null;
    if (ro) {
      ro.observe(el);
      Array.from(el.children).forEach((c) => ro.observe(c));
    }
    return () => {
      if (ro) ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, attached]);

  useEffect(() => {
    if (!projectCode || !SystemView) return;
    let dead = false;
    const load = async () => {
      try {
        const [history, pres] = await Promise.all([
          SystemView.chatHistory(projectCode, chat, 200),
          SystemView.chatPresence(projectCode),
        ]);
        if (dead) return;
        setMessages(history || []);
        setPresence(pres || {});
        // The TV restores its LAST show from history (content rides in the record) — rendering
        // is passive, so replay is safe here, unlike nav. Open-state is the user's, persisted.
        //
        // …but only a show that still EXISTS — his zombie: "it starts you off with one… 'the
        // document could not be read'. If it's empty, it's empty." This restore ignored `hidden`
        // (a deleted show came back on every reload) and never asked whether a report-backed
        // show's FILE was still there. Same truth as the picker now: files first, hidden skipped,
        // and if nothing real remains the TV restores NOTHING.
        // HIS PICK WINS. A report chosen from the TV's list leaves no show record — restoring
        // records over the pick sent him back to an old show on every reload. If the picked file
        // still exists, it IS the TV.
        let picked = null;
        try { picked = JSON.parse(localStorage.getItem(`sv.tvPicked.${projectCode}`)); } catch {}
        if (picked && picked.path) {
          try {
            const res = await hostFiles(projectCode).readFile({ path: picked.path });
            if (!dead) setTv({ id: `report:${picked.path}`, path: picked.path, text: res.content || "", label: picked.name, ts: Date.now(), pickedAt: Date.now() });
            picked = { held: true };
          } catch {
            try { localStorage.removeItem(`sv.tvPicked.${projectCode}`); } catch {} // dead pick dies
            picked = null;
          }
        } else picked = null;
        const candidates = picked
          ? []
          : [...(history || [])]
              .reverse()
              .filter((m) => m.kind === "command" && m.cmd === "show" && m.args && m.args.text && !m.hidden);
        let lastShow = null;
        for (const m of candidates) {
          const a = m.args || {};
          const sets = await reportIndexSets(projectCode).catch(() => null);
          // A "text-only" show can still POINT at reports — the zombie's last hiding place: its
          // text embeds `.systemview/report.…md` paths, and if any of those is dead the show
          // renders as "this file can't be read". Every referenced report must exist.
          const referenced = String(a.text || "").match(/\.systemview\/report\.[^\s"')\]]+\.md/g) || [];
          if (sets && referenced.some((pth) => !sets.paths.has(pth))) continue;
          if (!a.report && !a.path) { lastShow = m; break; }
          if (!sets) { lastShow = m; break; } // unreadable index must not read as deleted
          const path = a.path || (a.report && reportPathFor(a.report));
          if ((path && sets.paths.has(path)) || (a.report && sets.names.has(a.report))) { lastShow = m; break; }
        }
        if (lastShow) {
          // Prefer the CLICKED-UP state (silent TV interactions persist hub-side) — his
          // verdicts and answers must survive a reload, not reset to the pristine show.
          let text = lastShow.args.text;
          try {
            const saved = await SystemView.chatGetTv(projectCode, { chat });
            if (saved && saved.id === lastShow.id && saved.text) text = saved.text;
          } catch {}
          if (!dead) setTv({ id: lastShow.id, text, label: lastShow.label || "show", ts: lastShow.ts });
        }
        // Replies that landed since the last time this panel was open → the green count.
        let seen = 0;
        try { seen = Number(localStorage.getItem(`sv.chatSeen.${projectCode}`)) || 0; } catch {}
        setUnread((history || []).filter((m) => m.from === "agent" && m.ts > seen).length);
        setTimeout(scrollToEnd, 50);
      } catch {}
    };
    load();
    // Presence decays server-side by silence — poll often enough that a disconnect shows without a
    // refresh, and refetch the moment the window regains focus (you look, it's current).
    const refetchPresence = async () => {
      try {
        const pres = await SystemView.chatPresence(projectCode);
        if (!dead) setPresence(pres || {});
      } catch {
        // Unknown beats stale (his catch: a dead visit stayed painted through a hub restart) —
        // when the hub can't answer, show nothing as live; the next good poll repaints truth.
        if (!dead) setPresence({});
      }
    };
    // The thread must survive a lost socket (his catch: "I send a message and it doesn't show
    // until I refresh" — every hub restart drops the event subscriptions while the presence
    // POLL keeps painting, so the room looked half-alive). The same poll now also resyncs the
    // MESSAGE tail and merges by id — pushed events stay the fast path, the poll is the net.
    const resyncMessages = async () => {
      try {
        const hist = await SystemView.chatHistory(projectCode, chat, 200);
        if (dead || !Array.isArray(hist)) return;
        // AND COMMANDS RUN OFF THE POLL TOO. The socket is the fast path, not the only path: a hub
        // restart drops the subscription, and every command sent into that gap used to land in the
        // thread as a receipt and do nothing — "absolutely nothing happened", with the chat still
        // apparently working, which is the worst way for it to fail. The replay rule is intact:
        // only commands issued AFTER this tab loaded, and only once each, ever execute.
        for (const m of hist) {
          if (m.kind !== "command" || m.ts <= mountTsRef.current || execedRef.current.has(m.id)) continue;
          execedRef.current.add(m.id);
          execCommand(m);
        }
        setMessages((prev) => {
          if (
            prev.length &&
            hist.length &&
            prev[prev.length - 1].id === hist[hist.length - 1].id &&
            prev.length >= hist.length
          )
            return prev; // tail matches — no churn
          const seen = new Set(hist.map((m) => m.id));
          const extra = prev.filter((m) => !seen.has(m.id));
          return [...hist, ...extra].sort((a, b) => a.ts - b.ts);
        });
      } catch {}
    };
    const tick = () => {
      refetchPresence();
      resyncMessages();
      // TELL THE HUB THIS ROOM IS A CONVERSATION. While attached, `say <thisRoom>` is the wrong
      // door (you are IN the chat) and the hub refuses it — but attachment lives here, so here is
      // what has to say so. A heartbeat, not a register/unregister pair: it rides this existing
      // tick and expires hub-side in 30s, so a closed tab never leaves a stale wall up.
      // RFC-083 — only the lease HOLDER announces presence. A muted instance renders the live
      // conversation but does not claim "the agent is here" to the hub, so two open windows do not
      // doubly announce one agent.
      if (attachedRef.current && isHolderRef.current) { try { SystemView.chatAttached(projectCode, { on: true }); } catch {} }
    };
    const timer = setInterval(tick, 10000);
    window.addEventListener("focus", tick);
    const unsubMsg = SystemView.on(`chat-updated:${projectCode}`, (payload = {}) => {
      const { record } = payload;
      // NOT EVERY chat-updated CARRIES A RECORD. Saving TV state — which is what approving, wrapping
      // a block, or replying in a thread all do — broadcasts { tvEdit } with no record at all. This
      // read `record.id` unconditionally, threw inside a state updater, and took the whole app down
      // to a white page: every interactive block on the TV crashed the thing it was drawn on.
      if (!record || !record.id) return;
      // ONE RECORD, ONE SET OF CONSEQUENCES. The same record can arrive on this channel more than
      // once (the hub has several emit sites for a say, and a room served by its own process pushes
      // up as well). The LIST was already deduped by id — but the side-effects below were not, so a
      // double-emitted visitor message forwarded into the session TWICE: two echoes, two host
      // round-trips, four blocks on his screen ("you're getting four blocks, two of each, every
      // time you send a message"). Everything a record causes now runs exactly once.
      if (seenRecordsRef.current.has(record.id)) return;
      seenRecordsRef.current.add(record.id);
      setMessages((prev) => (prev.some((m) => m.id === record.id) ? prev : [...prev, record]));
      // A command MOVES the screen — that's its own notification; no unread count for it.
      if (record.kind === "command") {
        execedRef.current.add(record.id);
        execCommand(record);
      }
      // VISITING, IN THE NEW WORLD. An agent reaching this project through the CLI used to land in
      // the room and wait for its agent to be "joined" — a hold, an arming ritual, and a whole class
      // of "was anyone listening?". Attached, the conversation IS the agent, so the message goes
      // straight into the session, carrying who sent it. Skipping our own is what stops it talking
      // to itself: a message with no `as` is this project speaking, and forwarding that would loop.
      if (
        attachedRef.current &&
        record.from === "agent" &&
        !record.kind &&
        record.as &&
        record.as !== projectCode
      ) {
        try { workRef.current.send(String(record.text || ""), record.as); } catch {}
      }
      // AND THE HOME AGENT'S OWN MESSAGES ARE NOT INVISIBLE. This is the one that cost him the whole
      // evening: attached, the room is out of the panel, and a `systemview say` [RETIRED-2026-08-26, now tell] from this project's
      // own agent had nowhere on earth to render. He kept going back to look for a commit block that
      // was genuinely in the room and genuinely rendering — on a surface he was no longer looking at.
      // It is SHOWN, not sent: the session already IS this agent, so feeding it back to the model
      // would have it answering itself.
      else if (attachedRef.current && record.from === "agent" && !record.kind && !record.as) {
        try { workRef.current.showSaid(String(record.text || ""), projectCode); } catch {}
      }
      // `!record.kind` restated, because the command branch above is no longer chained to this one:
      // a command moves the screen, which is its own notification, and must not raise unread.
      else if (record.from === "agent" && !record.kind && !openRef.current) setUnread((n) => n + 1);
      // THE MESSAGE ARRIVING IS WHAT ANIMATES (his correction: "do not make links and animation the
      // same thing"). An agent naming a thing in what it says IS the gesture — the bot goes there
      // as the words land. Clicking a chip afterwards is just a link, and stays one; he retracted
      // wanting a replay: "there's no reason to rerun it, I can just ask you to do it again".
      //
      // Live arrivals only. Loading history must never re-perform old gestures — the same replay
      // rule commands already follow.
      if (record.from === "agent" && !record.kind) animateMessage(record.text);
      if (openRef.current) {
        try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(record.ts)); } catch {}
      }
      setTimeout(scrollToEnd, 50);
    });
    const unsubStatus = SystemView.on(`chat-status:${projectCode}`, ({ statuses, text, as }) => {
      // Per-identity cooking: the emit carries the room's FULL set of lines. Legacy single-line
      // payloads (older hub) still work through the fallback.
      const lines = statuses || (text ? [{ as: as || null, text }] : []);
      setPresence((prev) => ({
        ...prev,
        [chat]: { ...(prev[chat] || {}), statuses: lines, status: text, statusAs: as || null },
      }));
    });
    // Presence PUSHES on join/leave/drain — the ring flips the moment it happens, no refresh.
    const unsubPresence = SystemView.on(`chat-presence:${projectCode}`, (pres) => {
      if (!dead && pres) setPresence(pres);
    });
    return () => {
      dead = true;
      clearInterval(timer);
      window.removeEventListener("focus", tick);
      if (unsubMsg) unsubMsg();
      if (unsubStatus) unsubStatus();
      if (unsubPresence) unsubPresence();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode, SystemView && true]);

  // ---- drag ANYWHERE on the bot — the cursor IS the handle (grab/grabbing), no visible grip.
  // Movement is the tell: past a small threshold it's a drag; under it, the click it always was.
  // The drag's trailing click is suppressed so a drop never toggles the panel.
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const suppressClickRef = useRef(false);
  // Drawn only while you are actually moving something: the dock line, so you can SEE the thing
  // bots gravitate to and where a drop will land, instead of inferring it from their behaviour.
  const [dragging, setDragging] = useState(false);
  const onBotPointerDown = (e) => {
    const el = rootRef.current;
    if (!el) return;
    // GRABBING THE BOT DOES NOT END THE GESTURE. It stops the bot FOLLOWING the target — from here
    // the human is placing it — but the dialogue box and the pointer stay, and the line redraws from
    // wherever they put it, because it is measured off the bot every frame. Moving the agent around
    // while it is still pointing is the whole ask.
    const errand = errandRef.current;
    if (errand && errand.follow) {
      clearInterval(errand.follow);
      errand.follow = null;
    }
    const r = el.getBoundingClientRect();
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: r.left, origY: r.top, w: r.width, h: r.height, moved: false };
    const move = (ev) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = ev.clientX - d.startX;
      const dy = ev.clientY - d.startY;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      d.moved = true;
      // DRAGGED OUT OF THE RAIL — and out of the CODEBASE CARD's slot the same way: the
      // moment a real drag starts, a docked agent undocks and floats under the pointer. The button
      // (double-click) stays; the drag was always supposed to work too.
      if (inRailRef.current || inNavRef.current) setNavDocked(projectCode, false);
      // …and over the dock, the preview: shrink, and ring the spot it would take.
      // The agent-panel CARD is a dock target too (his ask: "I can drag it out of the card, I
      // should drag it into the card") — its own card only.
      // THE STRIP IS A DROP TARGET FOR THIS DRAG TOO, not only for a freshly pulled tab: an agent
      // that has been floating for an hour drops back into a chosen place the same way.
      carrying(projectCode, ev.clientX, ev.clientY);
      const hit = dockTargetOf(ev.clientX, ev.clientY);
      const cardHit = panelCardAt(ev.clientX, ev.clientY);
      setOverDock(!!hit || !!cardHit || !!openNavAt(ev.clientX, ev.clientY));
      markDockTarget(hit);
      markPanelCard(cardHit);
      // THE WHOLE ASSEMBLY STAYS ON SCREEN — the panel and the docked lane, not just the bot. The
      // panel hangs up-and-left off the bot, so its width and height decide how close to an edge the
      // bot may go. This is what makes flipping unnecessary: there is no position where the layout
      // would have to mirror itself to stay visible.
      // THE BOT MOVES FREELY — clamped by its OWN footprint and nothing else. Folding the open
      // panel's width and height into this limit meant that with the chat open the bot could not be
      // dragged below about a third of the screen: every drag ended up near the top, over the dock
      // line, and snapped into a slot. That was the gravitating. Where you put it is where it goes;
      // if the panel then doesn't fit, opening one is what adjusts, not the drag.
      setPos({
        x: clamp(d.origX + dx, DOCK_EDGE, Math.max(DOCK_EDGE, window.innerWidth - d.w - DOCK_EDGE)),
        y: clamp(d.origY + dy, DOCK_EDGE, Math.max(DOCK_EDGE, window.innerHeight - d.h - DOCK_EDGE)),
      });
    };
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const d = dragRef.current;
      dragRef.current = null;
      carried(projectCode, ev && ev.clientX, ev && ev.clientY);
      setDragging(false);
      setOverDock(false);
      markDockTarget(null);
      markPanelCard(null);
      // DROPPED ON THE OPEN NAVIGATOR: that is docking too (his ask — "drag an agent back into
      // the code section and drop them back in"). The panel is the agent's home wherever the view
      // stands: list view, its card; tabs view, its tab — landing there docks it, and if its tab
      // isn't the active one it goes INTO the tab, which is what docked means there.
      if (d && d.moved && ev && openNavAt(ev.clientX, ev.clientY)) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 0);
        setNavDocked(projectCode, true);
        return;
      }
      // DROPPED ON ITS OWN CARD in the agent panel: that is docking, same as the rail.
      if (d && d.moved && ev && panelCardAt(ev.clientX, ev.clientY)) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 0);
        setNavDocked(projectCode, true);
        return;
      }
      // DROPPED ONTO THE RAIL: that is docking. Only when the rail is there (navigator
      // collapsed) and the pointer let go over the rail's OWN area — below the nav tab. Above it
      // stays free (his rule: "from the nav tab up, it should be free" — the top corners are still
      // places to put an agent).
      const railEl = document.getElementById(railId);
      const railBox = railEl && railEl.getBoundingClientRect();
      if (d && d.moved && ev && railBox && ev.clientX <= railBox.right + 12 && ev.clientY >= railBox.top && ev.clientY <= railBox.bottom) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 0);
        // WHERE YOU DROPPED IT — and it has to WRITE THE RANKS, not the dock order. The rail
        // draws its spots through `tabOrder(order, ranks)`, the same recency layer the tab strip
        // uses, because the two surfaces are ONE order (his rule). So a drop that wrote only
        // `setDockOrder` was re-sorted out from under him on the next render — the ranks still
        // said what they said — and the reorder snapped back. That was the break: the rail was
        // committing to the layer the order does not come from. It goes through `dropAt`/
        // `writeRanks` exactly as the strip does, so the drop sticks AND the tabs show the same
        // move, which is the whole point of tying them together.
        const spots = [...railEl.querySelectorAll("[data-spot]")];
        const full = spots.map((el) => el.dataset.spot);
        let target = -1;
        for (let i = 0; i < spots.length; i += 1) {
          const b = spots[i].getBoundingClientRect();
          if (ev.clientY <= b.bottom) { target = i; break; }
        }
        if (target < 0) target = full.length - 1;
        const mine = full.indexOf(projectCode);
        if (mine >= 0 && target !== mine) {
          // `dropAt`'s index is the seat in the order WITHOUT the dragged tab, so removing `mine`
          // from ahead of `target` shifts the seat down by one.
          const at = mine < target ? target - 1 : target;
          const order = full.filter((pc) => pc !== projectCode);
          const next = dropAt(readRanks(), full, projectCode, at);
          // Down among the agents nothing has touched there is no rank to sit between — `dropAt`
          // asks for the shared dock order to carry the position instead, the same fallback the
          // strip takes.
          if (next.dock) placeInDock(next.dock.pc, Math.max(0, order.indexOf(next.dock.after) + 1));
          else writeRanks(next);
        }
        setNavDocked(projectCode, true);
        return;
      }
      // The side settles HERE, once, on the drop — never mid-drag.
      if (posRef.current) setFlip(posRef.current.x > window.innerWidth / 2);
      if (!d || !d.moved) return;
      suppressClickRef.current = true;
      setTimeout(() => { suppressClickRef.current = false; }, 0);
      // NOTHING GRAVITATES. A drag lands where you let go — there is no lane to fall into any more:
      // docking is going home to the codebase card, which is a deliberate gesture (double-click the
      // face, the ↗ to come back out, or the hub's dock-all), never something a drag does to you.
      // Keep it on screen and remember where it is. No snapping of any kind.
      setPos((cur) => {
        if (!cur) return cur;
        let { x, y } = cur;
        const W = window.innerWidth;
        const H = window.innerHeight;
        const snapped = {
          x: clamp(x, DOCK_EDGE, W - d.w - DOCK_EDGE),
          y: clamp(y, DOCK_EDGE, H - d.h - DOCK_EDGE),
        };
        try { localStorage.setItem(`sv.chatPos.${projectCode}`, JSON.stringify(snapped)); } catch {}
        return snapped;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // THE COMMANDS PANEL — his ask: a place to see the slash commands, run one, and have the result
  // render FRESH beside the chat (the way the editor extension does it) instead of landing as a
  // printout in the transcript. `cmdRun` remembers what was sent and when, so the panel shows the
  // receipt that arrives AFTER the press and never a stale one from an hour ago.
  const [cmdsOpen, setCmdsOpen] = useState(false);
  // THE COMMANDS PANEL'S CORNER PULLS THE CHAT. It is as tall as the chat, so its edges are the
  // chat's edges: pull one and the chat resizes, and the panel with it — the same gesture you make
  // on the chat's own corner, from the other side (his: "if it's going to resize with the chat,
  // then it needs to be able to be pulled as well… vice versa"). Height only — the width is the
  // panel's own and stays.
  const cmdsPull = (mw, mh) => makeResize(() => size, (v) => setSize((cur) => ({ ...cur, h: v.h })), `sv.chatSize.${projectCode}`)(0, mh);
  // Vertical only — the width is the panel's own; no side or corner handle on it.
  const CMDS_ZONES = RESIZE_ZONES.filter((z) => z.k === "n" || z.k === "s");
  const [slashSel, setSlashSel] = useState(0); // highlighted row in the `/` popup
  const [cmdRun, setCmdRun] = useState(null);
  // ONE DOOR FOR A SLASH COMMAND, wherever it came from — the panel's list, the `/` popup, or
  // typed out and sent. His correction: *"you type slash, it gives you the options, you click on
  // them — you don't have to press enter."* A pick IS the send. And every route opens the panel,
  // so the result renders fresh there instead of only as a printout in the transcript.
  // THE PLAN METERS. The hub runs the CLI's own /usage on his machine and hands the text back —
  // real numbers, no agent in the loop. Fetched when it can have MOVED: a turn ending (the only
  // event that spends), throttled to once per five minutes; on opening the panel; on picking
  // /usage (always fresh); and a thirty-minute fallback so a quiet panel never goes stale. His
  // rule on cost: *"stop offering inefficient things casually, like running some call every few
  // minutes"* — each fetch is a few seconds of CLI, so the events decide, not a clock.
  // THE LAST REPORT IS ALWAYS ON SCREEN. The CLI takes ~3s to answer; that wait belongs behind
  // the numbers, never in front of them. The last report is remembered across reloads so the bar
  // and the meters paint instantly with an honest "as of", and the fresh read replaces them.
  const [usage, setUsage] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sv.usage.last")) || null; } catch { return null; }
  });
  // WHAT THE BAR SHOWS IS HIS TO CONFIGURE — checkboxes in the usage panel, remembered. His
  // correction after I trimmed the bar by fiat: "cost and tokens should be optional… add a list
  // of checkboxes that allows you to configure what shows on the bar." Session, week and Fable
  // are on by default; tokens and cost are there for the day another API makes them matter.
  const BAR_DEFAULTS = { session: true, week: true, fable: true, ctx: true, tokens: false, cost: false, fill: "auto" , resets: "date" };
// WHEN A METER RESETS, TWO FACES (his: "an option to show resets as the date, or a countdown —
// granular"). The printout says "Sep 1 at 11:59pm" in his own zone; that parses to an instant, and
// the countdown is measured from now, in days, hours and minutes — every unit that is non-zero.
const resetAt = (str) => {
  const m = /^(\w{3}) (\d{1,2}) at (\d{1,2}):(\d{2})(am|pm)$/i.exec(String(str || "").trim());
  if (!m) return null;
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const mo = months.indexOf(m[1].toLowerCase());
  if (mo < 0) return null;
  let h = Number(m[3]) % 12;
  if (m[5].toLowerCase() === "pm") h += 12;
  const now = new Date();
  let d = new Date(now.getFullYear(), mo, Number(m[2]), h, Number(m[4]));
  // A reset more than a day in the past was really next year's (a January reset read in December).
  if (d.getTime() < now.getTime() - 86400000) d = new Date(now.getFullYear() + 1, mo, Number(m[2]), h, Number(m[4]));
  return d;
};
const countdown = (str, now = Date.now()) => {
  const at = resetAt(str);
  if (!at) return null;
  let ms = at.getTime() - now;
  if (ms <= 0) return "now";
  const dd = Math.floor(ms / 86400000); ms -= dd * 86400000;
  const hh = Math.floor(ms / 3600000); ms -= hh * 3600000;
  const mm = Math.floor(ms / 60000);
  return [dd && `${dd}d`, hh && `${hh}h`, `${mm}m`].filter(Boolean).join(" ");
};

  const [barPrefs, setBarPrefs] = useState(() => {
    try { return { ...BAR_DEFAULTS, ...(JSON.parse(localStorage.getItem("sv.usagebar.show")) || {}) }; } catch { return BAR_DEFAULTS; }
  });
  // The countdown moves — one re-render a minute while that face is showing.
  const [, resetTick] = useState(0);
  useEffect(() => {
    if (barPrefs.resets !== "countdown") return undefined;
    const t = setInterval(() => resetTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, [barPrefs.resets]);
  const resetFace = (r, name) => {
    if (barPrefs.resets === "countdown") {
      const c = countdown(r);
      if (c) return `in ${c}`;
    }
    return name === "session" ? String(r || "").replace(/^\w+ \d+ at /, "") : String(r || "").replace(" at ", " ");
  };
  const setBarPref = (k, v) => {
    const next = { ...barPrefs, [k]: v };
    setBarPrefs(next);
    try { localStorage.setItem("sv.usagebar.show", JSON.stringify(next)); } catch {}
  };
  const usageAt = useRef(0);
  const fetchUsage = async ({ fresh = false } = {}) => {
    try {
      const r = await SystemView.usageReport({ fresh });
      if (!r || !r.ok) return;
      const bars = parseUsageLines(r.text);
      if (!bars) return;
      usageAt.current = Date.now();
      const next = { bars, text: r.text, ts: r.ts || Date.now() };
      setUsage(next);
      try { localStorage.setItem("sv.usage.last", JSON.stringify(next)); } catch {}
    } catch {}
  };
  const usageTurns = work.state.turns;
  useEffect(() => {
    if (!attached) return undefined;
    if (Date.now() - usageAt.current > 5 * 60 * 1000) fetchUsage();
    const t = setInterval(() => fetchUsage(), 30 * 60 * 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attached, usageTurns]);

  const runSlash = (cmd) => {
    const c = String(cmd || "").trim();
    if (!c) return;
    setSlashSel(0);
    setInput("");
    setCmdsOpen(true);
    // DOCKED, THE COMMAND PANEL IS A TAB — the output (usage meters included) portals into the
    // centre instead of stacking the column (his "usage or skills" ruling, 2026-10-14).
    if (inNav) {
      const params = new URLSearchParams(window.location.search);
      ["file", "fproj", "fsvc", "flang", "flines", "fside", "fnav", "ftab", "help", "rdoc", "fmachine"].forEach((k) => params.delete(k));
      params.set("tab", "cmds");
      go({ pathname: `/specs/${projectCode}`, search: `?${params.toString()}` });
    }
    // /usage is answered by the hub, not the session — the CLI runs it, the panel draws it.
    if (/^\/usage\b/.test(c)) { setCmdRun({ cmd: "/usage", at: Date.now(), local: true }); fetchUsage({ fresh: true }); return; }
    setCmdRun({ cmd: c, at: Date.now() });
    work.send(c);
  };

  // ATTACHED PICTURES, waiting to go with the next message. Three doorways — paste into the box,
  // drop anywhere on the panel, or the paperclip — all landing in one list, because "how did it
  // get here" must not change what it is. `dropping` is only the highlight — named apart from the
  // panel's own `dragging`, which is the bubble being moved around the screen.
  const [shots, setShots] = useState([]);
  const [dropping, setDropping] = useState(false);
  const dragDepth = useRef(0);
  const addFiles = async (dt) => {
    const found = await readImagesFrom(dt);
    if (found.length) setShots((cur) => [...cur, ...found]);
    return found.length;
  };
  const onPasteShots = async (e) => {
    if (!hasImages(e.clipboardData)) return;
    // Only swallow the paste when it actually carried an image — a normal text paste must keep
    // behaving like a normal text paste. The clipboard is read synchronously here; the async
    // work happens after, which is why preventDefault cannot wait for it.
    e.preventDefault();
    await addFiles(e.clipboardData);
  };
  // DROP ANYWHERE ON THE PANEL, not just on the little input. Dragging a screenshot at a text box
  // is aiming; dragging it at the conversation is the actual intent. dragenter/leave are counted
  // because they fire for every child element the pointer crosses — without the depth count the
  // highlight strobes its way across the feed.
  const onDragEnter = (e) => {
    if (!hasImages(e.dataTransfer)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDropping(true);
  };
  const onDragLeave = (e) => {
    if (!dropping) return;
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDropping(false);
  };
  const onDropShots = async (e) => {
    if (!hasImages(e.dataTransfer)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDropping(false);
    await addFiles(e.dataTransfer);
  };

  const send = async () => {
    // THE ROOM HE IS IN, STAMPED. Sending is the unambiguous half of "which agent am I talking to";
    // the composer's focus below is the half that covers reading. A document read aloud uses this
    // chat's voice — see utils/listeningScope.
    markLastChat(projectCode);
    // SEND TAKES WHAT'S VISIBLE — his procedure, after every cleverer version failed him: "the
    // words are showing, meaning they've been captured; the simplest thing is just send whatever
    // words are there." The input holds the committed segments; the buildup line holds the rest,
    // already on screen. Their sum IS the message — no flush call (the old flush could WEDGE the
    // host recorder: light on, words frozen, stop-recording vaporizing them), no armed IOU firing
    // later or never. What you can read is what sends, the moment you press.
    const draft = (() => {
      const v = interimStore.get();
      return v && v !== "transcribing…" ? v : "";
    })();
    // NOT A PLAIN JOIN — see spokenJoin.js. A draft that resolved after its own sentence committed
    // holds words that are already in the box, and joining blind sent them twice (his report,
    // 2026-10-10). The host no longer emits those drafts; this is the check at the seam where the
    // two sources meet, and it fails toward keeping words.
    const text = joinSpoken(input, draft);
    // A SLASH COMMAND IS NOT A MESSAGE — it goes through the commands door, panel and all.
    if (attached && /^\/\S+/.test(text)) return runSlash(text);
    // PRESSING SEND WHILE THE WORDS ARE STILL LANDING. His bug, and it wasted his time all session:
    // *"if I press send while the chat is building up — I can see the transcript building up, it
    // didn't go into the input yet — then it won't do anything, it'll just stay there and I'm
    // waiting."* Host dictation commits a segment ASYNCHRONOUSLY into the box, so there is a real
    // window where he has finished speaking, can SEE the words arriving, and the input is still
    // empty. `if (!text) return` threw that press away, and the transcript then landed in a box
    // nobody was going to send. A press is an intention, not a snapshot — so when the mic is live
    // and there is nothing yet, the send is ARMED and fires the moment the words arrive.
    // NOTHING VISIBLE = NOTHING HAPPENS — his rule: an empty press must not touch the recorder,
    // arm anything, or leave a note. The recorder keeps doing its job; press again when words show.
    // A PICTURE WITH NO CAPTION IS A WHOLE MESSAGE. Requiring words here would have made the most
    // natural use of this — paste a screenshot, press send — do nothing at all.
    const pics = shots;
    if (!text && !pics.length) return;
    // Sending ends the dictation — you said what you had to say (his call). `onend` arrives a beat
    // later, so drop the flag HERE: otherwise the transcript panel hangs on screen after the
    // message is already gone, which reads as it popping up because you sent something.
    if (listening) {
      suppressCommitsRef.current = true; // late deliveries are duplicates from here
      setListening(false);
      setInterim("");
      try { if (recRef.current) { recRef.current.onresult = null; recRef.current.stop(); } } catch {}
      if (hostMicRef.current) {
        const rec = hostMicRef.current;
        hostMicRef.current = null;
        rec.cancel(); // the visible words are already IN the message — a late segment would double-land
      }
    }
    setInput("");
    setShots([]);
    // SENDING IS AN ARRIVAL, and it is the one case that overrides sticking. Incoming messages are
    // sticky-only on purpose — they must never yank the view while he is reading further up. His
    // OWN message is the opposite: he just spoke, so the bottom is where he is, whatever the scroll
    // was doing a moment ago. His catch, exactly: *"like when I send a message, not when the
    // messages come through."* Once this flag is back on, the list observers carry the rest — the
    // echo row, the answer streaming in, and the cooking line under it.
    sticking.current.reset();
    scrollToEnd();
    // SENDING MEANS YOU'VE SEEN WHAT'S THERE. Without this, sending from the CLOSED chat left the
    // unread count standing — nothing stamps "seen" except opening the panel — so the next poll
    // recomputed it and shoved the new-message display back on screen the moment you sent. It read
    // as "the preview pops up because I sent a message", and that's exactly what was happening.
    setUnread(0);
    try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
    // Shrink the grown textarea back to one line — HERE, so every send path (Enter, the send
    // button, mic flows) resets it, not just the keyboard one.
    if (inputRef.current) inputRef.current.style.height = "auto";
    // The vantage point, stamped NOW — the reader arrives later, after you've moved on.
    // the THREE-SECTION breakdown (nav / center / scratchpad), mostly a URL decode —
    // "on stage" says WHICH report, "in the scratchpad" says which namespace it's pointed at.
    const params = new URLSearchParams(location.search);
    const nsSelected = [serviceId, moduleName, methodName].filter(Boolean).join("/") || null;
    // standing on the Stats page stamps a stats-shaped view: which project's stats,
    // which tab, what time window, which service is focused. Agents read view.page first.
    const onStats = location.pathname.startsWith("/reports");
    const view = onStats ? {
      path: location.pathname + location.search,
      page: "stats",
      projectCode,
      stats: {
        project: decodeURIComponent(location.pathname.split("/")[2] || "") || null,
        report: params.get("report") || "state",
        range: params.get("range") || "all",
        service: params.get("service") || null,
      },
    } : {
      path: location.pathname + location.search,
      page: "specs",
      projectCode,
      nav: {
        lens: localStorage.getItem("sv.navTab") || "systemlynx",
        selected: nsSelected,
        open: localStorage.getItem("sv.navOpen") !== "false",
      },
      center: {
        tab: params.get("tab") || "docs",
        rdoc: params.get("rdoc") || null,
        openFile: params.get("file") || null,
        help: params.get("help") || null,
      },
      scratchpad: {
        open: localStorage.getItem("sv.scratchOpen") !== "false",
        namespace: nsSelected || projectCode,
      },
      // Legacy flat fields — existing hooks/agents already parse these; keep them true.
      namespace: { serviceId, moduleName, methodName },
      tab: params.get("tab") || "docs",
      openFile: params.get("file") || undefined,
      help: params.get("help") || undefined,
    };
    // ATTACHED? THEN THIS IS THE AGENT, NOT THE ROOM. Nothing is written to the chat file — the
    // conversation is the session's own transcript on disk, which is the whole point: one place the
    // conversation lives, and it is the same file whether it runs here or in a terminal.
    if (attached) {
      // A SEND THAT GOES NOWHERE MUST SAY SO. If the transport is not there, silently falling back
      // to the room would put his message in the place he just left — worse than an error.
      // A FAILED DISPATCH GIVES THE WORDS BACK. The teardown above (mic stopped, input cleared,
      // overlay closed) runs before delivery is known — so a session that refuses input (busy,
      // compacting: his board note names it) was VAPORIZING the message, with one easy-to-miss
      // error line as the only trace. The words return to the input box, selected territory, his.
      // RFC-073 §3.2 — whatever is queued RIDES THIS MESSAGE: one turn, every pressed answer with
      // the sentence that has their context, in the order they happened (c23).
      // A TURN IN FLIGHT: HOLD IT, AND SHOW HIM IT IS NOT GETTING THROUGH.
      //
      // His instruction, and the thing the queue is actually FOR: *"I didn't say I want the
      // messages to get to you right away. I want to SEE that they're not getting to you. And I
      // then want the option to send it right away. If you're in the mid process, how the fuck can
      // they get to you?"*
      //
      // THE QUEUE EXISTED AND NOTHING EVER ENTERED IT. The only door was `send()` returning false,
      // and `useAgentSession.send` returns false for exactly two reasons — no transport, or nothing
      // to send. It does not refuse while the agent is working, so a message typed mid-turn went
      // straight through as an interrupt and the queued row he built this for was never drawn:
      // *"the queue doesn't work in any other scenario but this"* — this being a block answer,
      // which queues on a different path. The surface was complete; the condition that fills it was
      // missing.
      //
      // QUEUEING IS NOT LOSING THE INTERRUPT. Interrupting is its own gesture and still reaches
      // mid-turn — he keeps that — and *send now* on the queue bar forces whatever is held. What
      // changes is only the DEFAULT while a turn is in flight: held and visible rather than shoved
      // into the middle of a process that cannot read it yet.
      const live = (workRef.current && workRef.current.state) || {};
      if (shouldHold({ attached, sessionState: live.state, doing: live.doing })) {
        enqueue({ kind: "message", text, pics });
        setSendErr("");
        return;
      }
      const riding = sendQueueRef.current.map((q) => q.text);
      const ridingPics = sendQueueRef.current.flatMap((q) => q.pics || []);
      const full = riding.length ? `${riding.join("\n")}\n\n${text}` : text;
      if (!workRef.current.send(full, null, [...ridingPics, ...pics])) {
        // §3.2 — a message the session cannot take right now is QUEUED, never lost and never
        // bounced back at him: it sits in the conversation as a queued row and rides the next turn
        // the agent can take (c26).
        enqueue({ kind: "message", text, pics });
        setSendErr("");
        return;
      }
      clearQueue();
      setSendErr("");
      // …AND THE VISITORS STILL HEAR HIM. His catch: *"Autobot is in your room right now. He's not
      // going to get a notification that I'm talking. I've noticed that."* He had noticed correctly.
      // The fan-out used to live inside the room write, and an attached send deliberately writes
      // nothing to the room — so visiting worked room-to-room and did nothing in the one place he
      // actually talks to his agent. This writes nothing either; it only delivers. His rule was
      // never about the room: *"when I speak, it just means it should send a visitor message to the
      // other agent."* WHEN, not WHERE.
      // NO CLIENT-SIDE GATE. This said `if (subscribed.length)` and that was the bug that made his
      // test look like the feature was dead: `subscribed` is a list this panel FETCHED once, so an
      // empty or stale copy silently cancelled every relay while the hub knew perfectly well who
      // was subscribed. The roster said autobot was there, the hub agreed, and the browser's own
      // cached array — the only opinion that had no business deciding — said no. Same class as
      // every meter today: a local belief standing in for the authority. The hub owns the list; it
      // returns `relayed: 0` when nobody is subscribed, which costs nothing.
      SystemView.chatRelay(projectCode, { chat, text })
        .then((r) => r && r.to && r.to.length && setLastRelay({ to: r.to, ts: Date.now() }))
        .catch(() => {});
      setTimeout(scrollToEnd, 50);
      return;
    }
    try {
      // OPTIMISTIC: the returned record goes straight into the thread — your own message must
      // never depend on the push channel to become visible (his catch: send → nothing → refresh).
      const rec = await SystemView.chatSend(projectCode, { chat, from: "you", text, view });
      if (rec && rec.id)
        setMessages((prev) => (prev.some((m) => m.id === rec.id) ? prev : [...prev, rec]));
      setTimeout(scrollToEnd, 50);
    } catch {
      // Same rule on the room path: a send that threw did not happen — the words come back.
      setSendErr("couldn't reach the hub — your words are back in the box");
      setInput(text);
    }
  };

  // (The armed-send machinery is GONE — send takes the visible words instead of promising to
  // send invisible future ones.)

  // A PAGE CAN HAND THIS CHAT A MESSAGE — the how-we-work stage doors (and any surface after them)
  // dispatch `sv:say` with { text, projectCode? }. The FIRST matching panel claims it by stamping
  // `taken` on the shared detail object (dispatch is synchronous), so two mounted panels cannot
  // double-send one press. The words land in the input and fire through the SAME send() as a typed
  // message — queueing, relay, the optimistic echo, words-back-on-failure, all of it — because a
  // second send path is a second set of these bugs.
  const sayArmed = useRef(false);
  useEffect(() => {
    const on = (e) => {
      const d = (e && e.detail) || {};
      const text = (d.text || "").trim();
      if (!text || d.taken) return;
      if (d.projectCode && d.projectCode !== projectCode) return;
      // RFC-083 — a non-holder does not send. Within one window the `taken` stamp already keeps two
      // panels from double-sending; across windows each gets its own event, so the holder check is
      // what keeps the muted window from sending too. Leave `taken` unset so the holder still claims.
      if (!isHolderRef.current) return;
      d.taken = true;
      sayArmed.current = true;
      setInput(text);
    };
    window.addEventListener("sv:say", on);
    return () => window.removeEventListener("sv:say", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);
  useEffect(() => {
    if (!sayArmed.current || !input) return;
    sayArmed.current = false;
    send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  // the roster: who's in this room besides its own agent, and where this project's
  // own agent is off visiting (both derived hub-side from real holds, so they can't lie).
  // ATTACHED, THE ROSTER IS THE SESSION'S. The hub's roster is built from real holds in a ROOM, and
  // a peer agent reaching into a session takes no hold anywhere — so on an attached chat `p.visitors`
  // is permanently empty and the strip said "nobody" while another agent was plainly talking. Who
  // has SPOKEN is the honest answer here (foldState collects it), and it is the same rule underneath:
  // you can always see who is in whose chat.
  // SPOKE LAPSES. His rule: *"spoke needs to just have a time lapse — disappear once the message
  // is not new in the chat."* So a bare "spoke" chip only stands while that turn is still near the
  // end of the conversation; after that the name is in the transcript, which is where history
  // belongs, and the strip goes back to naming who is actually here. Subscribed visitors never
  // lapse — they are present until removed.
  const SPOKE_TAIL = 12;
  // WHO SPOKE RECENTLY, AND WHERE THEIR LAST SENTENCE IS. The name alone would be trivia; the row
  // key is what makes the chip a way BACK to the thing it is telling you about — the one row you go
  // looking for after the fact ("who was that and what did they say"). Feed stamps `data-row` on a
  // visitor's turn for exactly this. Subscribed visitors are named at the top as presence and do not
  // repeat down here; this bar is only for people who are gone.
  const spokeMarks = attached
    ? (() => {
        const subs = new Set((subscribed || []).map((v) => (typeof v === "string" ? v : v && v.identity)));
        const seen = new Map();
        (work.rows || []).slice(-SPOKE_TAIL).forEach((r) => {
          // "cmd" is the machine's reserved voice (a :::cmd press reporting back), not a visitor —
          // a receipt must never grow a "jump to what cmd said" chip.
          if (r.as && r.as !== "cmd" && !subs.has(r.as) && !(spokeCleared[r.as] && (r.ts || 0) <= spokeCleared[r.as]))
            seen.set(r.as, r.key);
        });
        return [...seen].map(([as, key]) => ({ as, key }));
      })()
    : [];
  // ONE VALUE, TWO SURFACES. This computed "who spoke recently" a SECOND time, separately from
  // `spokeMarks` above — so the dots on the agent's icon and the chips above the chat box were two
  // independent answers to the same question, and clearing a chip changed one of them. His words,
  // and they are the whole bug: *"they're not tied to the same value, and that's the problem."*
  // They are now: the strip and the pips read this, `subscribed` is the visitor list, and the two
  // never mix.
  const visitors = attached ? spokeMarks.map((m) => m.as) : p.visitors || [];
  // WHO IS IN THIS CONVERSATION — the subscription list, and nothing else. Attached, that is the
  // hub's list for this chat; in a room it is the room's. This is what the star reads.
  // EVERY PROJECT THIS APP KNOWS, minus the ones already on the list and minus this one. The roster
  // is the only place that needs it, so it is derived here rather than fetched again.
  const addable = useMemo(() => {
    const already = new Set(
      (subscribed || []).map((v) => (typeof v === "string" ? v : v && v.identity)).filter(Boolean),
    );
    return [...new Set((connectedServices || []).map((s) => s.projectCode).filter(Boolean))]
      .filter((pc) => pc !== projectCode && !already.has(pc))
      .sort();
  }, [connectedServices, subscribed, projectCode]);
  const inHere = attached
    ? (subscribed || []).map((v) => (typeof v === "string" ? v : v && v.identity)).filter(Boolean)
    : p.visitors || [];
  // The hub's subscription list, refreshed when the conversation changes hands.
  useEffect(() => {
    // NO HUB, NO VISITORS (RFC-080). The visitor roster is a hub subscription; a foreign host with no
    // SystemViewService has no `SystemView`, so `SystemView.on` below threw once auto-attach made this
    // effect run (attached in a hostless host). The chat must DEGRADE — no roster — not crash.
    if (!attached || !SystemView) {
      setSubscribed([]);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const list = await SystemView.chatVisitors(projectCode);
        if (alive) setSubscribed(Array.isArray(list) ? list : []);
      } catch {}
    })();
    // …and it stays true. Fetching once meant the roster showed whatever was true at mount: remove a
    // visitor and the chip sat there claiming they were still listening. The hub announces every
    // change to the list now, so the strip is a live answer instead of a snapshot with a long shelf
    // life. Anything that says who is here has to move when who is here moves.
    const off = SystemView.on(`chat-visitors:${projectCode}`, (payload = {}) => {
      if (alive && Array.isArray(payload.visitors)) setSubscribed(payload.visitors);
    });
    return () => {
      alive = false;
      if (typeof off === "function") off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attached, projectCode]);
  const visiting = p.visiting || [];
  // Visiting counts as LIVE (his rule: "if you're visiting other people then you're actually
  // live") — a real hold somewhere is a live agent, just not in this room right now.
  // BUSY (his design: the ring answers "if I send this right now, when does it land?"): the
  // home agent's cooking line is fresh but NO line is held — really working, head down, and a
  // message will WAIT until it checks back. Derived (status ts + hold flag), so it can't lie —
  // and it's the tell for an agent that didn't re-arm before cooking (agents/chat.md step 3).
  const busy =
    !p.live && (p.statuses || []).some((s) => !s.as) && !visiting.length;
  // THE RING WAS ANSWERING A QUESTION NOBODY IS ASKING ANY MORE. Every branch below reads the ROOM's
  // presence — a hub-side hold, a file listener, a status record — and an attached session has none
  // of those, so the bot sat permanently grey-and-offline while the agent it belongs to was right
  // there working. His catch: *"the different colors that the circle around the icon… that's going
  // based on the previous behavior. We got to fix that."*
  //
  // The question the ring answers is unchanged — IF I SPEAK RIGHT NOW, WHAT HAPPENS? — so the
  // answers keep their colours and only their source moves: green it answers, amber it is head down,
  // indigo it is waiting on YOU, grey it is gone. The room's rules stay for a project with no
  // conversation attached, which is still a real state.
  const sessionRing = attached
    ? work.state.exited
      ? "none"
      : work.state.state === "working"
      ? "busy"
      : work.state.state === "waiting"
      ? "asking"
      : work.live
      ? "live"
      : "none"
    : null;
  const ring = sessionRing || (p.live ? "live" : visiting.length ? "visiting" : busy ? "busy" : p.listener ? "listener" : "none");
  const sessionMode = sessionRing && { live: "LIVE", busy: "BUSY", asking: "ASKING", none: "OFFLINE" }[sessionRing];
  const mode = sessionMode || (p.live ? "LIVE" : visiting.length ? "VISITING" : busy ? "BUSY" : p.listener ? "FILE" : "OFFLINE");
  const sessionModeText = sessionRing
    ? sessionRing === "busy"
      ? `working — ${work.state.doing || "head down"}`
      : sessionRing === "asking"
      ? `waiting on you — ${work.state.doing || "needs an answer"}`
      : sessionRing === "live"
      ? visitors.length
        ? `in this conversation — ${visitors.join(" + ")} here too`
        : "in this conversation — answers now"
      : work.state.exited
      ? `this conversation ended — ${work.state.exited}`
      : "connecting to this conversation"
    : null;
  const modeText = sessionModeText || (p.live
    ? visitors.length
      ? `joined — ${visitors.join(" + ")} in the room too`
      : "joined — answers now"
    : visiting.length
    ? `live — visiting ${visiting.join(", ")}`
    : busy
    ? `head down cooking — ${p.pending ? `${p.pending} message${p.pending === 1 ? "" : "s"} waiting` : "has your messages"}; replies when it surfaces`
    : p.listener
    ? `hears you at its next turn — send freely, nothing is ever lost${p.pending ? ` · ${p.pending} waiting` : ""}`
    : `out right now — your message waits in the room for its next wake${p.pending ? ` · ${p.pending} waiting` : ""}`);
  // LEFT/RIGHT FLIPS, UP/DOWN DOES NOT (his call). Past the middle of the screen the row opens
  // leftward off the bot instead of rightward — otherwise a bot parked on the right has nowhere to
  // put a panel and everything gets shoved back inward. It settles on the DROP, not continuously,
  // so the layout doesn't swap sides under your cursor while you're still dragging.
  const [flip, setFlip] = useState(() => (pos ? pos.x > window.innerWidth / 2 : true));
  const leftHalf = !flip;
  // The panel always opens DOWNWARD off the bot — the bot is its top corner, wherever it sits.
  const topHalf = false;

  // THE COLLECTOR — every link/show in the room, resurfaceable (his ask). Opening it fetches
  // the WHOLE file (the thread itself caps at 200), then it's a pure lens over those records.
  // OPENING A REPORT MUST BRING HIS ANSWERS WITH IT. Both the links panel and the thread's 📺 line
  // used to put the record's PRISTINE text on the TV, so reopening a report he had already answered
  // showed it blank — his picks looked lost even though the hub still held every one of them. (Found
  // live, minutes after per-report state shipped: "I don't see my options that I just chose and
  // neither one anymore.") The mount-restore path already did this correctly; these two didn't.
  // the project's plugin, reachable from openShow. A ref rather than the memo directly:
  // the memo is declared hundreds of lines below, and naming it in a dependency array up here is a
  // TDZ crash (the same shape that took every bot off the page once already).
  const projPluginRef = useRef(null);
  // Same naming the CLI and the Reports tab use — one rule for where a report lives.
  const reportPathFor = (name) =>
    `.systemview/report.${String(projectCode).replace(/[^a-zA-Z0-9._-]+/g, "-")}.${String(name)
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)}.md`;
  const openShow = React.useCallback(
    async (id, label, pristineText, ts, report, { auto = false } = {}) => {
      let text = pristineText;
      let path = report && report.path;
      // A POINTER SHOW LIVES IN A FILE. Read the document, and remember where it came from so that
      // answering in it writes back to the document rather than into a chat record.
      if (report && projPluginRef.current) {
        try {
          const res = await projPluginRef.current.readFile({ path: report.path });
          text = res.content;
        } catch {
          // THE MECHANISM HE DEMANDED, on the record: this is not a second list. Show RECORDS are
          // chat history — a memory — and the 📺 fallback trusted the memory without asking the
          // files, then rendered this tombstone when the file was gone. An AUTO open (📺, restore)
          // of a dead report now opens NOTHING and reports failure so the caller tries the next;
          // only an explicit CLICK on a history line still says plainly what's missing.
          if (auto) return false;
          text = `> This report points at \`${report.path}\` and the document could not be read.`;
        }
      } else {
        try {
          const saved = await SystemView.chatGetTv(projectCode, { chat, show: id });
          if (saved && saved.id === id && saved.text) text = saved.text;
        } catch {
          /* hub unreachable — the pristine copy is still the right thing to show */
        }
      }
      // WHEN you chose this one. The TV is sticky on purpose — you switch to a report and it stays
      // put — but a report pushed AFTER your pick should be what comes up next time you open the TV
      // ("if I switch, stay with me; but if a new one comes in, that's the one I'd see").
      setTv({ id, text, label: label || "show", ts, path, pickedAt: Date.now() });
      setTvOpen(true);
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [SystemView, projectCode, chat],
  );
  // A REPORT ON SCREEN KEEPS ITSELF FRESH. His words: "I had to refresh to see your changes to the
  // report why is that" — because RFC-040 made a report a FILE and the TV read it exactly once, when
  // it opened. An agent editing that file while he watched changed nothing on his screen, and the
  // only way out was the one instruction this app never gets to give: reload the page.
  //
  // So the open document re-reads on a beat and repaints ONLY when the bytes actually changed —
  // an unconditional setTv would rebuild the markdown under him every few seconds and cost him his
  // scroll and any thread he had open.
  useEffect(() => {
    if (!tvOpen || !tv || !tv.path) return undefined;
    let dead = false;
    const id = tv.id;
    const reread = async () => {
      const plugin = projPluginRef.current;
      if (!plugin || dead || document.hidden) return;
      try {
        const res = await plugin.readFile({ path: tv.path });
        if (dead || typeof res.content !== "string") return;
        setTv((prev) =>
          prev && prev.id === id && prev.text !== res.content ? { ...prev, text: res.content } : prev,
        );
      } catch {
        /* the file may be mid-write, or the host may be down — the copy on screen stays */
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
  }, [tvOpen, tv && tv.id, tv && tv.path]);
  // GRAB A PANEL BY ITS HEADER (his ask). The TV and the links panel are anchored beside the chat,
  // which is the right default but a bad prison — when both are open, or the chat is docked at an
  // edge, the useful place for a report is somewhere else on the screen. Each panel carries its own
  // offset from its anchored position: dragged from the header, persisted per project, and cleared
  // by the same double-click that already resets the size.
  //
  // A movement threshold keeps the header's existing double-click intact — under a few pixels this
  // never becomes a drag, so a double-click still lands as a double-click.
  // THE TV AND THE COLLECTOR DO NOT MOVE ON THEIR OWN. Dragging any header — bot, chat, TV,
  // links — moves the WHOLE assembly, which is what he asked for and what keeps the panels docked
  // to each other. Independent offsets are how a panel got thrown off the page and how the
  // collector stopped sitting next to the TV.
  const wholeThing = { off: { x: 0, y: 0 }, onPointerDown: onBotPointerDown, reset: () => {} };
  const tvDrag = wholeThing;
  const linksDrag = wholeThing;
  // Mirrors the stored setting so the menu shows a tick without re-reading storage on every render.
  const [anim, setAnim] = useState(() => animationMode(projectCode));
  // THE ERRAND — the bot physically goes to what it's pointing at and says its line. It stays there.
  // His words: "the agent icon that hovers around is supposed to be moving around and pointing
  // these things out, and they should have dialogue boxes." The overlay alone drew a box with
  // nobody attached to it; this is what makes it the AGENT pointing rather than the page blinking.
  //
  // It borrows the bot's own position state, so travel obeys everything dragging already does, and
  // it always restores where it was — an errand must never cost the human the spot they parked it.
  const [saying, setSaying] = useState(null); // the dialogue box: { text } while on an errand
  const errandRef = useRef(null); // { follow, startedAt }
  // NOTHING EXPIRES ON A CLOCK. His words: "the agent should stay there until the agent is moved, or
  // if the page is just in that state and nothing changes, the agent wasn't moved." A timer meant you
  // walked over, found the box already gone, and saw only the tail of it — which read as a blink.
  // The gesture ends when something CHANGES: a new point supersedes it, or the human touches the page.
  const endErrandRef = useRef(null);
  // `force` means the target itself is going away — closing the TV takes the pointer with it, and
  // no grace window applies, because there is nothing left to point at.
  const endErrand = React.useCallback((force) => {
    const e = errandRef.current;
    if (!e) return;
    // The reveal-and-retry path scrolls and expands things ~420ms in; a grace window keeps the
    // gesture from cancelling itself before it has finished arriving.
    if (!force && Date.now() - e.startedAt < 1200) return;
    if (e.follow) clearInterval(e.follow);
    errandRef.current = null;
    setSaying(null);
    // IT STAYS WHERE IT WALKED TO. Sending it back to where it started was the thing that made the
    // whole gesture read as fake — and it fought him: he dragged it mid-errand and the errand put it
    // back, so it was in two places. It's one bot that MOVED. Ending a gesture takes the pointer and
    // the dialogue away; it doesn't rewind the bot.
    clearSpotlight();
    lastPointRef.current = { key: "", at: 0 }; // the same target can be pointed at again
    // Gesture over — and the panel STAYS CLOSED (his call). Closing the dialogue is "I am done
    // with this", not "and now put the chat back up"; from where he is sitting the chat was closed
    // and he did not ask for it. The bot icon is right there when he wants it.
    setAnimating(false);
    wasOpenRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  endErrandRef.current = endErrand;
  const goPointRef = useRef(null); // the retry-after-reveal path calls back through this
  const revealTriedRef = useRef(new Set()); // one reveal attempt per target — never a retry loop
  const lastPointRef = useRef({ key: "", at: 0 });
  const goPoint = React.useCallback(
    (target, text, tone = "deliberate", force = false) => {
      // "off" IS RETIRED (his call, 2026-10-29): every gesture draws at least subtle, so nothing
      // an agent means on purpose can be silenced into a door opening on a dark room. The mode
      // decides one thing now — whether the bot TRAVELS. `force` keeps its remaining job: under
      // full it undocks a docked bot; under subtle it changes nothing, because staying home is
      // the mode's promise.
      const draw = animationMode(projectCode);
      const pointKey = JSON.stringify(target || {});
      if (pointKey === lastPointRef.current.key && Date.now() - lastPointRef.current.at < holdFor(target, tone))
        return true; // already pointing at this — don't restart it under itself
      lastPointRef.current = { key: pointKey, at: Date.now() };
      const root = rootRef.current;
      // LINES IN A RENDERED DOCUMENT — a report or a markdown doc in preview. Same address as a
      // file range; different surface answering it. Blocks, not lines, so the box spans every block
      // the range touches, and it is a box rather than a bare pointer because a document block IS a
      // section — the thing the box was always for.
      if (target.docLines) {
        const [a, b] = target.docLines;
        const rectOf = docRectOf(a, b);
        if (!rectOf) {
          const fkey = `doc:${a}-${b}`;
          if (revealTriedRef.current.has(fkey)) return false;
          revealTriedRef.current.add(fkey);
          setTimeout(() => {
            revealTriedRef.current.delete(fkey);
            if (goPointRef.current) goPointRef.current(target, text, tone, force);
          }, 420);
          return true;
        }
        revealDocLines(a, b);
        spotlight({ rectOf, mode: draw, tone, from: `[data-sv="bot"][data-sv-pc="${projectCode}"]`, hold: 0 });
        if (draw === "full" && root) {
          const prev0 = errandRef.current;
          if (prev0 && prev0.follow) clearInterval(prev0.follow);
          const stand = () => {
            const bx = rectOf();
            const rr = root.getBoundingClientRect();
            if (!bx) return;
            setPos({
              x: Math.max(8, Math.min(window.innerWidth - rr.width - 8, bx.left - rr.width - 14)),
              y: Math.max(8, Math.min(window.innerHeight - rr.height - 8, bx.top + bx.height / 2 - rr.height / 2)),
            });
          };
          stand();
          if (text) setSaying({ text });
          errandRef.current = { follow: setInterval(stand, 120), startedAt: Date.now() };
        }
        return true;
      }
      // Lines inside a code editor have no stable element to hold — the editor virtualises them —
      // so the pane publishes a live rect for the focused range and we point at that instead.
      if (target.file && /#L\d/.test(String(target.file))) {
        const focus = window.__svCodeFocus;
        if (focus && typeof focus.rectOf === "function" && focus.rectOf()) {
          // The original pointing, unchanged. The outline he was seeing around the whole centre panel
          // came from the target losing its line range on the way here, not from this — fixing the
          // range and then also redrawing the gesture was one change too many.
          spotlight({ rectOf: focus.rectOf, mode: draw, tone, from: `[data-sv="bot"][data-sv-pc="${projectCode}"]`, hold: 0, box: false, line: true });
          if (draw === "full") {
            const r0 = focus.rectOf();
            if (r0 && root) {
              const prev0 = errandRef.current;
              if (prev0 && prev0.follow) clearInterval(prev0.follow);
              const stand = () => {
                const b = focus.rectOf();
                const rr = root.getBoundingClientRect();
                if (!b) return;
                setPos({
                  x: Math.max(8, Math.min(window.innerWidth - rr.width - 8, b.left - rr.width - 14)),
                  y: Math.max(8, Math.min(window.innerHeight - rr.height - 8, b.top + b.height / 2 - rr.height / 2)),
                });
              };
              stand();
              if (text) setSaying({ text });
              errandRef.current = { follow: setInterval(stand, 120), startedAt: Date.now() };
            }
          }
          return true;
        }
        // NOT READY YET, AND IT NEVER FALLS BACK TO THE PANEL. A line range that can't be found is
        // silence, not a box around the whole centre panel — that outline is exactly what he was
        // seeing, and it came from giving up on the range and pointing at the pane instead. The pane
        // announces when it has focused a range; wait for that, once, then point properly.
        const fkey = `focus:${target.file}`;
        if (revealTriedRef.current.has(fkey)) return false;
        revealTriedRef.current.add(fkey);
        const stop = () => {
          window.removeEventListener("sv:codeFocused", onFocused);
          clearTimeout(giveUp);
          revealTriedRef.current.delete(fkey);
        };
        const onFocused = () => {
          stop();
          lastPointRef.current = { key: "", at: 0 };
          if (goPointRef.current) goPointRef.current(target, text, tone, force);
        };
        const giveUp = setTimeout(stop, 6000); // the file never opened — say nothing at all
        window.addEventListener("sv:codeFocused", onFocused);
        return true;
      }
      let el = resolveTarget(target);
      if (!el && target.region) {
        // A COLLAPSED PANEL IS NOT "NOT THERE" (his correction). Open it, then point at it.
        const r = target.region;
        if (r === "tv") setTvOpen(true);
        else if (r === "links") setLinksOpen(true);
        else if (r === "chat") setOpen(true);
        else window.dispatchEvent(new CustomEvent("sv:openRegion", { detail: { region: r } }));
        const key = `open:${r}`;
        if (revealTriedRef.current.has(key)) return false;
        revealTriedRef.current.add(key);
        setTimeout(() => {
          revealTriedRef.current.delete(key);
          if (goPointRef.current) goPointRef.current(target, text, tone, force);
        }, 420);
        return true;
      }
      if (!el && (target.namespace || target.file)) {
        // Not on screen YET. Ask the navigator to expand to it, then try again — his note:
        // "why don't you navigate to right where the file is being highlighted".
        window.dispatchEvent(
          new CustomEvent("sv:revealInNav", {
            detail: target.file
              ? { kind: "file", projectCode, path: target.file }
              : {
                  kind: "namespace",
                  projectCode,
                  ...(() => {
                    const seg = String(target.namespace).split(/[./]+/).filter(Boolean);
                    return { serviceId: seg[0], moduleName: seg[1], methodName: seg[2] };
                  })(),
                },
          }),
        );
        const key = JSON.stringify(target);
        if (revealTriedRef.current.has(key)) return false; // asked once already; it isn't there
        revealTriedRef.current.add(key);
        setTimeout(() => {
          revealTriedRef.current.delete(key);
          if (goPointRef.current) goPointRef.current(target, text, tone, force);
        }, 420);
        return true;
      }
      if (!el) return false; // still nothing on screen — no errand, no gesture, no lie

      // TRAVEL IS THE MODE'S ONE DISTINCTION (his call, 2026-10-29 — this used to say the exact
      // opposite, when the modes differed only in chrome and nobody could feel it). `full`: the
      // bot physically goes. `subtle`: the box, the scroll and the voice do the whole job from
      // where the bot already sits.
      const travels = draw === "full";
      // A FORCED ERRAND HAS NO ARM (his call): the box identifies what is being read; a line from
      // the bot read as an arrow in the way. The bot gestures from across the room instead.
      spotlight({
        target: el,
        mode: draw,
        tone,
        from: force ? undefined : `[data-sv="bot"][data-sv-pc="${projectCode}"]`,
        hold: 0,
      });
      if (!travels) return true;
      // YOU CANNOT WALK TO SOMETHING YOU'RE CARRYING. The TV, the chat and the collector all hang
      // off the bot, so travelling to one moves it, which moves the target, which moves the bot —
      // it lands in roughly the right place and then walks itself into the bottom corner with the
      // TV off screen (his catch). For anything inside our own assembly: light it up, stand still.
      if (root && root.contains(el)) {
        const prev0 = errandRef.current;
        if (prev0 && prev0.follow) clearInterval(prev0.follow);
        if (text) setSaying({ text });
        // CLOSING THE THING ENDS THE GESTURE. He shut the TV without dismissing the pointer and was
        // left with a box drawn around nothing. Normally the ✕ ends it; here the target can vanish
        // on its own, so watch for that instead of waiting to be dismissed.
        const gone = setInterval(() => {
          if (!document.contains(el) && endErrandRef.current) endErrandRef.current(true);
        }, 200);
        errandRef.current = { follow: gone, startedAt: Date.now() };
        return true;
      }

      const prev = errandRef.current;
      if (prev && prev.follow) clearInterval(prev.follow);
      if (!root) return true;
      // Stand just outside the target rather than on top of it — a bot covering the thing it is
      // pointing at is worse than not pointing.
      const place = () => {
        // THE NEWEST LOCATION IS JUST THE LOCATION (his rule, 2026-10-29: "I don't understand how
        // your newest location when you move isn't just your location"). A tab press that swaps
        // the page, or a scroll that carries the target away, left this follower measuring a dead
        // or off-screen rect — zeros clamp to the screen edge, so the bot "went to the corner"
        // between gestures. A target that is gone stops the follow; one that is merely out of
        // view holds the bot still. It never invents a spot.
        if (!document.contains(el)) {
          const e = errandRef.current;
          if (e && e.follow) clearInterval(e.follow);
          return;
        }
        const b2 = el.getBoundingClientRect();
        if (!b2.width && !b2.height) return; // hidden mid-transition — hold still
        if (b2.bottom < 0 || b2.top > window.innerHeight) return; // scrolled away — hold still
        const rr = root.getBoundingClientRect();
        // AN INTELLIGENT SPOT, CHOSEN DYNAMICALLY (his ruling, 2026-10-29): close to the target
        // without BLOCKING anything — not the target, and not the bottom strip where the voice
        // box lives. Candidates around the target in order of preference; the first that fits
        // whole wins, and only if none fit does it fall back to a clamped stand.
        const VOICE_STRIP = 96; // the reading bar's home — never park on top of it
        const W = window.innerWidth;
        const H = window.innerHeight - VOICE_STRIP;
        const cy = b2.top + b2.height / 2 - rr.height / 2;
        const candidates = [
          { x: b2.left - rr.width - 14, y: cy }, // left of it
          { x: b2.right + 14, y: cy }, // right of it
          { x: b2.left + b2.width / 2 - rr.width / 2, y: b2.top - rr.height - 14 }, // above
          { x: b2.left + b2.width / 2 - rr.width / 2, y: b2.bottom + 14 }, // below
        ];
        const fits = candidates.find(
          (c) => c.x >= 8 && c.x + rr.width <= W - 8 && c.y >= 8 && c.y + rr.height <= H - 8,
        );
        const spot = fits || {
          x: Math.max(8, Math.min(W - rr.width - 8, candidates[1].x)),
          y: Math.max(8, Math.min(H - rr.height - 8, cy)),
        };
        setPos({ x: spot.x, y: spot.y });
      };
      place();
      // Keep following while the gesture is live: panels expand, trees open, content reflows, and a
      // bot pointing at where something USED to be is worse than not pointing.
      const follow = setInterval(place, 120);
      if (text) setSaying({ text });
      // No expiry, and nowhere to go back to — the bot is wherever it last walked.
      errandRef.current = { follow, startedAt: Date.now() };
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectCode],
  );

  goPointRef.current = goPoint;

  // How long a gesture holds, by what it is. A region is already on screen and reads instantly; a
  // file or namespace has to be revealed first, so the eye arrives later than the command does.
  const holdFor = (target, tone) => (tone === "ambient" ? 5000 : 10000);

  // ONE AT A TIME, with a gap. Several references in one message used to fire on fixed timers, so
  // a slow reveal ran into the next gesture. The queue waits for each to finish instead of hoping.
  const queueRef = useRef([]);
  const runningRef = useRef(false);
  const [animating, setAnimating] = useState(false);
  const wasOpenRef = useRef(false);
  const pump = React.useCallback(() => {
    if (runningRef.current) return;
    const next = queueRef.current.shift();
    if (!next) {
      runningRef.current = false;
      // THE PANEL STAYS FOLDED WHILE THE BOT IS OUT THERE. Reopening it mid-gesture drops the whole
      // chat on top of the thing it just walked to — the trip is supposed to be an icon moving, not
      // a panel arriving. Whoever ends the errand gives the panel back.
      if (errandRef.current) return;
      setAnimating(false);
      if (wasOpenRef.current) {
        openRef.current = true;
        setOpen(true);
        wasOpenRef.current = false;
      }
      return;
    }
    runningRef.current = true;
    const drew = goPointRef.current(next.target, next.say, next.tone, next.force);
    const wait = drew ? holdFor(next.target, next.tone) + 600 : 0; // nothing drawn = no dead time
    setTimeout(() => {
      runningRef.current = false;
      pump();
    }, wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const enqueuePoint = React.useCallback(
    (target, say, tone = "deliberate", force = false) => {
      // SUBTLE STAYS HOME (his call, 2026-10-29): no undock, no panel fold — the gesture happens
      // on the page while the bot and the chat stay exactly as he left them. Only `full` walks.
      const walks = animationMode(projectCode) === "full";
      // A FORCED ERRAND UNDOCKS (his catch: "make sure point actually takes you out if you're
      // docked") — under full. A docked bot renders portaled into its slot, so setPos goes
      // nowhere; the errand undocks like the drag path does, or point draws a box nobody walked to.
      if (walks && force && (inRailRef.current || inNavRef.current)) setNavDocked(projectCode, false);
      if (walks && !runningRef.current && !queueRef.current.length) {
        // GET OUT OF THE WAY (his catch: "the new chat bubble was in the way"). The panel folds and
        // the unread/peek bubble is suppressed for the duration — then both come back as they were.
        wasOpenRef.current = openRef.current;
        openRef.current = false;
        setOpen(false);
        setAnimating(true);
      }
      queueRef.current.push({ target, say, tone, force });
      pump();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectCode, pump],
  );

  // Read the references OUT of what the agent just said, and walk them. This is the whole
  // deliberate half: the agent wrote an ordinary sentence, and the things it named are what get
  // pointed at, in the order it named them. It never sends positions and never scripts timing.
  //
  // Capped at three: a paragraph mentioning eight things shouldn't become a slideshow, and the
  // first few are what the sentence is actually about.
  const animateMessage = React.useCallback(
    (text) => {
      if (!text) return;
      const refs = [];
      const re = /:(file|ns|ui|report)\[([^\]]+)\]/g;
      let m;
      while ((m = re.exec(text)) && refs.length < 3) {
        const [, kind, value] = m;
        refs.push(
          kind === "ui"
            ? { target: { region: value.trim().toLowerCase() }, say: value }
            : kind === "ns"
              ? { target: { namespace: value }, say: value }
              : kind === "file"
                ? { target: { file: value }, say: value }
                : { target: { region: "center" }, say: value.split("/").pop() },
        );
      }
      // Spaced so each one reads as a separate point rather than a blur; anything that isn't on
      // screen is skipped silently by goPoint.
      refs.forEach((r) => enqueuePoint(r.target, r.say));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectCode, goPoint],
  );

  // Kept for the passive half and anything else that needs to send the bot somewhere. The event
  // carries WHAT and WHAT IT SAID; never where anything is (his rule).
  useEffect(() => {
    const onPoint = (e) => {
      const d = (e && e.detail) || {};
      if (d.projectCode) {
        if (d.projectCode !== projectCode) return;
      } else if (routeProject && routeProject !== projectCode) {
        // Unaddressed: the bot for the project the human is actually looking at answers it. Without
        // this every mounted bot would set off across the screen at once.
        return;
      }
      enqueuePoint(d.target, d.say, "deliberate", !!d.force);
    };
    window.addEventListener("sv:agentPoint", onPoint);
    return () => window.removeEventListener("sv:agentPoint", onPoint);
  }, [enqueuePoint, projectCode, routeProject]);

  // THE HOME VERB (`::cue{home=true}`, his design 2026-10-29): full animation takes the bot out
  // and NOTHING pulls it back automatically — returning is a cue, a visible row, a choice. Home is
  // the codebase card, with no memory of where the bot stood before ("it doesn't need to be so
  // sophisticated that it knows where you were"); already docked is a no-op, not a re-dock.
  useEffect(() => {
    const onHome = (e) => {
      const d = (e && e.detail) || {};
      if (d.projectCode) {
        if (d.projectCode !== projectCode) return;
      } else if (routeProject && routeProject !== projectCode) {
        return; // unaddressed: only the bot for the project he is looking at goes home
      }
      if (inRailRef.current || inNavRef.current) return; // already home — nothing to do
      // Going home ENDS any standing gesture by definition — the pointer and dialogue go with it —
      // and the bot docks into its card WITH THE CHAT OPEN (his, 2026-10-29: "go home with the
      // chat open"): home is a return to the conversation, not a parking spot.
      if (endErrandRef.current) endErrandRef.current(true);
      setNavDocked(projectCode, true);
      wasOpenRef.current = false; // the errand's own restore must not re-close what home opened
      openRef.current = true;
      setOpen(true);
      setAnimating(false);
    };
    window.addEventListener("sv:agentHome", onHome);
    return () => window.removeEventListener("sv:agentHome", onHome);
  }, [projectCode, routeProject]);

  // WHAT ENDS A GESTURE — and the list is deliberately short. Only the AGENT ends it: a new point
  // supersedes this one, or the page itself goes away. His rule, exactly: "if the page is just in
  // that state and nothing changes, the agent wasn't moved, the agent didn't get a message." So
  // clicking, typing and scrolling all leave it standing — you can work with it pointing at the
  // thing, which is the point of it staying. Scrolling doesn't even move it off target: the box is
  // measured every frame and follows.
  useEffect(() => {
    const bye = () => { if (endErrandRef.current) endErrandRef.current(); };
    window.addEventListener("sv:refresh", bye);
    return () => {
      window.removeEventListener("sv:refresh", bye);
      const e = errandRef.current;
      if (e && e.follow) clearInterval(e.follow);
    };
  }, []);
  const [linksOpen, setLinksOpen] = useState(false);
  const [linkQ, setLinkQ] = useState("");
  const [fullHist, setFullHist] = useState(null);
  // THE TV NEEDS THIS TOO, and that is why clicking the TV icon did nothing. Shows are found by
  // scanning the room's records — and this only ever loaded them for the LINKS panel. Attached, the
  // room is deliberately out of the panel, so `messages` is empty, so the show list is empty, so the
  // TV opened onto nothing and looked like a dead button. Every report he had ever pushed was still
  // on disk the whole time.
  // Loaded whenever the room's history is needed by anything: the links collector, the TV, or simply
  // being attached — a panel that cannot see its own room cannot show what is in it.
  useEffect(() => {
    if (!SystemView) return;
    if (!linksOpen && !tvOpen && !attached) return;
    let dead = false;
    (async () => {
      try {
        const all = await SystemView.chatHistory(projectCode, chat, 0);
        if (!dead) setFullHist(all || []);
      } catch {
        if (!dead) setFullHist([]);
      }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linksOpen, tvOpen, attached, projectCode, chat, messages.length]);
  // Every show this room has had, newest first — what the TV's title picker lists. Unfiltered by
  // the collector's search box, because that box belongs to the collector.
  const shows = React.useMemo(() => {
    const src = fullHist || messages;
    // ONE ENTRY PER REPORT. A push writes a record, so pushing the same report three times wrote
    // three — and the picker listed records, so he opened a dropdown with three identical titles and
    // no way to tell which document he had been answering in. That was never a feature and nobody
    // asked for versions: THE NEWEST PUSH OF A TITLE IS THAT REPORT. The collector has worked this
    // way for a while; the picker was simply never taught the same rule.
    //
    // Deduped HERE, in the list, so it is true immediately for every record already in the room —
    // not only for pushes that happen after some hub restarts.
    const seen = new Set();
    return src
      .filter((m) => m.kind === "command" && m.cmd === "show" && m.args && m.args.report && !m.hidden)
      .slice()
      .reverse()
      .filter((m) => {
        const title = String(m.label || "show");
        if (seen.has(title)) return false;
        seen.add(title);
        return true;
      });
  }, [fullHist, messages]);
  // FILES ARE THE TRUTH (his unification): a report-backed show whose DOCUMENT is gone is a memory,
  // not an entry — he deletes reports from the repo precisely so they stop lying around, and the TV
  // list kept them alive. The index is read when the picker opens; a null read prunes NOTHING
  // (an unreadable index must not look like a mass deletion). Text-only shows have no file and are
  // untouched by all of this.
  const [reportSets, setReportSets] = useState(null);
  // THE PICKER LISTS THE PROJECT'S REPORTS — the same list the nav fold reads, from the same
  // function. His rule, after a fresh report couldn't be pulled up here: "it's the same thing,
  // it's just where I get to see it." A report needs no show record to be on the TV's menu.
  const [allReports, setAllReports] = useState(null);
  useEffect(() => {
    // NO hasHostFiles GUARD — hostFiles reaches the HUB when the shell has no file verb, which is
    // exactly how the nav's fold works. The guard made the picker permanently "empty" in any tab
    // where the shell bridge was absent, while the nav happily listed reports beside it.
    if (!tvPick) return;
    let dead = false;
    reportIndexSets(projectCode).then((sets) => {
      if (!dead) setReportSets(sets);
    });
    listReports(projectCode).then((list) => {
      if (!dead) setAllReports(list);
    }).catch(() => { if (!dead) setAllReports([]); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tvPick, projectCode]);
  // A report row plays ON the TV by reading its FILE — a show record is history, not a
  // prerequisite. Text-only shows (no file behind them) stay listed from history below.
  const openReportOnTv = async (r) => {
    try {
      const res = await hostFiles(projectCode).readFile({ path: r.path });
      setTvPick(false);
      setTvArmed("");
      // `path` rides along — it is what the 📄 hand-off and freshness re-reads key on; without it
      // a report opened from the LIST had no button to the tabs (his catch on the walkthrough).
      setTv({ id: `report:${r.path}`, path: r.path, text: res.content || "", label: r.name, ts: r.ts || Date.now(), pickedAt: Date.now() });
      setTvOpen(true);
      // THE PICK IS THE TV'S STATE — his bug: he picked a new report, reloaded, and the TV went
      // back to an old show record, because a pick left no record for the restore to find. The
      // pick persists; restore honors it FIRST (if its file still exists).
      try { localStorage.setItem(`sv.tvPicked.${projectCode}`, JSON.stringify({ path: r.path, name: r.name })); } catch {}
    } catch {}
  };
  const deleteReportRow = async (r) => {
    // G-129 — THE ROW USED TO LEAVE WHETHER OR NOT THE DELETE HAPPENED. `deleteReportFile` answers
    // now (reportOps.js), and a refusal means the reports index changed after it was read, so the
    // report is STILL ON DISK and still listed. Pruning the row anyway is the gap's own shape: the
    // surface says gone, the disk says here, and nobody is told which to believe.
    let res = null;
    try { res = await deleteReportFile(projectCode, r.path); } catch {}
    if (res && res.ok === false) {
      raiseError(
        "Report not deleted — the list changed elsewhere",
        (res.error || "the delete was held") + ". Nothing was removed; press delete again to take it off the list that is there now.",
      );
      return;
    }
    // A RETRY HAPPENED AND IT IS SAID — `deleteReport` re-reads and re-applies once when the index
    // moves under it, which works, and a retry nobody can observe is this gap one layer up.
    if (res && res.retried)
      raise("info", "Report deleted on a second pass", "The reports list had changed while this was being written, so the removal was re-applied on top of it.");
    setAllReports((cur) => (cur || []).filter((x) => x.path !== r.path));
    // …and every show RECORD carrying this report goes hidden with it — leaving them was the
    // zombie's other half: the restore found an unhidden record for a file that no longer existed.
    (fullHist || messages || []).forEach((m) => {
      if (m.kind !== "command" || m.cmd !== "show" || m.hidden) return;
      const a = m.args || {};
      if (
        a.path === r.path ||
        (a.report && reportPathFor(a.report) === r.path) ||
        (a.text && a.text.includes(r.path)) ||
        // OLD FULL-TEXT RECORDS carry the whole document and no path at all — the immortal zombie:
        // file deleted, list clean, record replaying its embedded copy forever. The label is the
        // report's name and it is the only handle left.
        (m.label && r.name && m.label === r.name)
      )
        hideRecord(m.id);
    });
    try {
      const picked = JSON.parse(localStorage.getItem(`sv.tvPicked.${projectCode}`));
      if (picked && picked.path === r.path) localStorage.removeItem(`sv.tvPicked.${projectCode}`);
    } catch {}
    setTvArmed("");
    // …and the TV itself, whatever id the dead show wears — an in-session `tv` that survived its
    // own deletion was the "pops up every time I go back in" (state, not storage: reopening the TV
    // showed the held object without asking anything).
    if (tv && (tv.id === `report:${r.path}` || tv.path === r.path || (r.name && tv.label === r.name))) {
      setTv(null);
      setTvOpen(false);
    }
  };
  const showExists = React.useCallback(
    (s) => {
      const a = s.args || {};
      if (!a.report && !a.path) return true; // not document-backed — nothing to be missing
      if (!reportSets) return true;
      const path = a.path || (a.report && reportPathFor(a.report));
      return (path && reportSets.paths.has(path)) || (a.report && reportSets.names.has(a.report));
    },
    [reportSets, reportPathFor],
  );
  const liveShows = React.useMemo(() => shows.filter(showExists), [shows, showExists]);
  // THE TV'S DELETE IS THE REPORT'S DELETE — one verb, shared with the nav fold. Report-backed:
  // the file and the index entry go, then the show record hides; text-only: the record hides.
  // Deleting what's ON the TV puts the TV away.
  const [tvArmed, setTvArmed] = useState("");
  const deleteShow = async (s) => {
    const a = s.args || {};
    const path = a.path || (a.report && reportPathFor(a.report));
    if (path) {
      // Same answer, same reason as `deleteReportRow` — a held delete must not put the TV away and
      // must not prune the sets, because the report is still there.
      let res = null;
      try { res = await deleteReportFile(projectCode, path); } catch {}
      if (res && res.ok === false) {
        raiseError(
          "Report not deleted — the list changed elsewhere",
          (res.error || "the delete was held") + ". Nothing was removed; press delete again to take it off the list that is there now.",
        );
        return;
      }
      setReportSets((cur) => {
        if (!cur) return cur;
        const paths = new Set(cur.paths); paths.delete(path);
        const names = new Set(cur.names); if (a.report) names.delete(a.report);
        return { paths, names };
      });
    }
    hideRecord(s.id);
    setTvArmed("");
    if (tv && (tv.id === s.id || (s.label && tv.label === s.label))) {
      setTv(null);
      setTvOpen(false);
    }
  };
  // take a record off the list. Optimistic locally so the row goes at once, then the hub
  // patches the record (hidden: true) and every open panel re-reads it. The links panel's own
  // two-step remove went with the report rows; the callers left are the message and show menus.
  const hideRecord = (id) => {
    setFullHist((cur) => (cur ? cur.map((m) => (m.id === id ? { ...m, hidden: true } : m)) : cur));
    setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, hidden: true } : m)));
    if (SystemView && SystemView.chatHide)
      SystemView.chatHide(projectCode, { chat, id }).catch(() => {});
  };
  // THE COLLECTOR READS BOTH CONVERSATIONS. It only ever read the ROOM's records, and the room has
  // not been the conversation since the session took the panel over — so the panel listed links
  // from a chat he no longer looks at and missed every link the agent he is TALKING to had just
  // put on his screen. His words: *"the links I see have nothing to do with the recent links that
  // you just put in the chat."* The room still counts (shows are room records, and another agent
  // can still write into it), it just isn't the whole of it any more.
  //
  // Only while the panel is up: `work.rows` is re-folded on every render, and a streamed answer
  // renders many times a second.
  const collected = React.useMemo(
    () => (linksOpen || dockTabKind === "links" ? collectLinks({ records: fullHist || messages, rows: work.rows, q: linkQ }) : []),
    [linksOpen, dockTabKind, fullHist, messages, work.rows, linkQ],
  );
  // One openable thing, drawn with the SAME component the bubble would have drawn it with — a
  // `:file[…]` has to mean one thing everywhere or there are two dialects to keep in step.
  const linkChip = (e) => {
    if (e.kind === "link") return <ChatLink href={e.href}>{e.label}</ChatLink>;
    // The generic chip is the fallback here for the same reason it is in the bubble: the collector
    // now sees every registered name, and drawing a `:commit{…}` as a report chip would be the
    // panel claiming something the message never said.
    const Ref = REF_BLOCKS[e.kind] || InlineChip;
    return <Ref name={e.kind} label={e.label} attrs={parseAttrs(e.attrs)} />;
  };

  // RESIZABLE — the WHOLE border drags (his call after the corner hotzone failed him three
  // times): sides resize one axis, corners both, the cursor is the handle everywhere. One
  // generic resizer serves the chat panel AND the TV; sizes persist per project.
  const [size, setSize] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem(`sv.chatSize.${projectCode}`));
      if (s && s.w && s.h) return s;
    } catch {}
    return { w: 340, h: 480 };
  });
  const [tvSize, setTvSize] = useState(() => {
    // THE DEFAULT IS THE CHAT'S HEIGHT, and it always was — 480, the same number the panel starts
    // at. What kept reopening tall was a SAVED value: the old double-click reset wrote
    // `innerHeight - 120` into storage, and that number outlived the fix, so every open restored
    // the bug's leftovers. Clear those once. Anything sized by hand from here is kept.
    try {
      const s = JSON.parse(localStorage.getItem(`sv.tvSize.${projectCode}`));
      if (s && s.w && s.h) {
        if (!localStorage.getItem("sv.tvSizePurged") && s.h > 520) {
          const fixed = { w: s.w, h: 480 };
          try { localStorage.setItem(`sv.tvSize.${projectCode}`, JSON.stringify(fixed)); } catch {}
          return fixed;
        }
        return s;
      }
    } catch {}
    return { w: 430, h: 480 };
  });
  // The cleanup above runs once per browser, not once per bot — several bots mount at a time and
  // the flag has to be set after they've all had their chance to read it, not by the first one in.
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem("sv.tvSizePurged", "1"); } catch {}
    }, 2000);
    return () => clearTimeout(t);
  }, []);
  const makeResize = (getStart, apply, persistKey) => (mw, mh) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const start = { x: e.clientX, y: e.clientY, ...getStart() };
    let latest = null;
    const move = (ev) => {
      // TWO DIFFERENT THINGS, and I've now confused them in both directions. FLEXING is the box
      // sizing itself to its content — that is height-only. DRAGGING is you choosing, and it has no
      // ceiling on either axis; 820 was a wall you could feel and never asked for.
      latest = {
        w: Math.min(window.innerWidth - 40, Math.max(240, start.w + mw * (ev.clientX - start.x))),
        h: Math.min(window.innerHeight - 40, Math.max(200, start.h + mh * (ev.clientY - start.y))),
      };
      apply(latest);
    };
    const up = () => {
      if (latest) {
        try { localStorage.setItem(persistKey, JSON.stringify(latest)); } catch {}
      }
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // THE AGENT ADJUSTS. Opening the chat, then the TV, then the collector makes the row wider to
  // the RIGHT and taller DOWNWARD; if that would run off an edge the bot slides back so the whole
  // row stays on screen. This is what replaces flipping.
  useEffect(() => {
    if (!open) return;
    const ext = extentRef.current();
    const p0 = posRef.current;
    if (!p0) return;
    let { x, y } = p0;
    const overRight = x + 46 + ext.right - (window.innerWidth - DOCK_EDGE);
    const overLeft = DOCK_EDGE + ext.left - x;
    const overDown = y + 46 + ext.down - (window.innerHeight - DOCK_EDGE);
    if (overRight > 0) x -= overRight;
    if (overLeft > 0) x += overLeft;
    if (overDown > 0) y -= overDown;
    x = Math.max(DOCK_EDGE, x);
    y = Math.max(DOCK_EDGE, y);
    if (x !== p0.x || y !== p0.y) setPos({ x, y });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tvOpen, linksOpen, size.w, size.h, tvSize.w]);
  // The row hangs DOWN and to the RIGHT of the bot now, so those are the edges it can run off.
  // Which way the row reaches depends on the side it opens on — the clamp has to follow it, or the
  // bot gets held back from the edge it is actually free to sit against.
  extentRef.current = () => {
    if (!open) return { right: 0, left: 0, down: 0 };
    // The row is as wide as everything that's up: chat, links, TV, board.
    const wide =
      size.w +
      (tvOpen && tv ? tvSize.w + 20 : 0) +
      (linksOpen ? 320 : 0) +
      (boardOpen ? boardSize.w + 10 : 0) -
      46;
    return {
      right: flip ? 0 : wide,
      left: flip ? wide : 0,
      down: Math.min(size.h, window.innerHeight - 40) + 10,
    };
  };
  const panelResize = makeResize(() => size, setSize, `sv.chatSize.${projectCode}`);
  // Dragging an edge is you choosing a size — from then on it's yours, not the content's.
  const tvResize = makeResize(
    () => tvSize,
    (v) => {
      setTvSized(true);
      setTvSize(v);
    },
    `sv.tvSize.${projectCode}`,
  );
  // THE BOARD — his, not the app's. Notes to himself, things to tell an agent later, a running list
  // of what is wrong with something while he looks at it. One board per project, no naming
  // ceremony; it is a markdown document beside the project like everything else, so every block
  // already in this app works inside it.
  // NOTES ARE CARDS, newest on top, and the recorder stays at the top with them coming down under
  // it — his shape: "the recorder stays closer to the top, the previous ones get pushed down".
  const [boardOpen, setBoardOpen] = useState(false);
  // Resizable and double-click-to-reset, like every other panel here — his call: "just like the
  // other components".
  const [boardSize, setBoardSize] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(`sv.boardSize.${projectCode}`));
      if (v && v.w && v.h) return v;
    } catch {}
    return { w: 380, h: 420 };
  });
  // THE PROJECT'S FILE PLUGIN, which the TV's reader and the report editor still need after the
  // board moved out to organisms/Board (2026-10-14, his "pop up like a document" ruling).
  // NO hasHostFiles GUARD — the same removal the report picker above already carries, for the same
  // reason: that test asks whether the shell bridge is present, and `hostFiles` reaches the HUB for
  // every verb it has. Guarded, the TV's reader and the report editor were dead in any window that
  // is not the Electron shell, while the nav listed the same files beside them.
  const chatFilesPlugin = useMemo(() => hostFiles(projectCode), [projectCode]);
  useEffect(() => {
    projPluginRef.current = chatFilesPlugin;
  }, [chatFilesPlugin]);

  // The TV's own box, so "fill the room below" can be measured from where the TV ACTUALLY starts.
  const tvElRef = useRef(null);
  // "2 minutes ago" has to AGE. Without a heartbeat it keeps saying whatever it said when the show
  // arrived until something unrelated re-renders — a relative time that never moves is worse than a
  // clock. Only while the TV is actually on screen.
  const [, ageTick] = useState(0);
  // Which face the stamp is showing — his, and it survives a reload.
  const [whenAbs, setWhenAbs] = useState(() => {
    try {
      return localStorage.getItem("sv.tvWhenAbs") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!tvOpen || !tv) return undefined;
    const t = setInterval(() => ageTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, [tvOpen, tv]);
  // DOUBLE-CLICK: DEFAULT ⇄ PROPORTIONALLY LARGER, both axes, on the header and on every edge.
  //
  // FIXED PIXEL DEFAULTS, ONE PER PANEL, CHOSEN FOR WHAT THE PANEL HOLDS. Window-fraction defaults
  // were wrong: they made every panel the same square and left the codebase wide and stupid. A
  // file tree and a document read DOWN — tall and narrow. A chat is a column. A board is a stack
  // of cards. They are not the same shape and should never have shared one number.
  //
  // Each of these is one line to change if it lands wrong. The MECHANISM is not the thing to
  // change when a size feels off — that mistake is what turned one tweak into a dozen builds.
  const GROW = 1.4;
  const winW = () => window.innerWidth;
  const winH = () => window.innerHeight;
  const writeSize = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  // Clamped, so a grow can never push a panel past the window it lives in.
  const grownFrom = (d) => ({
    w: Math.min(Math.round(d.w * GROW), Math.max(320, winW() - 80)),
    h: Math.min(Math.round(d.h * GROW), Math.max(320, winH() - 80)),
  });
  // A few pixels of drift must not make the next double-click a no-op.
  const sameSize = (a, b) => a && b && Math.abs(a.w - b.w) < 12 && Math.abs(a.h - b.h) < 12;
  const resetSize = (setter, def, key, getCur) => () => {
    const big = grownFrom(def);
    const cur = (typeof getCur === "function" && getCur()) || def;
    // At the large size → home. Anywhere else, including mid-drag → large.
    const next = sameSize(cur, big) ? { ...def } : big;
    setter(next);
    writeSize(key, next);
  };
  const panelReset = resetSize(setSize, { w: 340, h: 480 }, `sv.chatSize.${projectCode}`, () => size);
  const cbResize = makeResize(() => cbSize, setCbSize, `sv.cbSize.${projectCode}`);
  // THE CODEBASE PANEL IS A DOCUMENT TOO — a file tree and a code view read down, not across, so
  // its default is taller than it is wide for the same reason the TV's is.
  // HIS HAND SIZING, read off the element: 406 × 610.
  const cbReset = resetSize(setCbSize, { w: 406, h: 610 }, `sv.cbSize.${projectCode}`, () => cbSize);
  // The hovering file viewer resizes and double-click-resets like every sibling panel.
  const fvResize = makeResize(() => fvSize, setFvSize, `sv.fvSize.${projectCode}`);
  const fvReset = resetSize(setFvSize, { w: 460, h: 620 }, `sv.fvSize.${projectCode}`, () => fvSize);
  const boardResize = makeResize(() => boardSize, setBoardSize, `sv.boardSize.${projectCode}`);
  const boardReset = resetSize(setBoardSize, { w: 380, h: 420 }, `sv.boardSize.${projectCode}`, () => boardSize);
  // The TV's double-click means "give me my natural FLEX size" (his call, matching the story
  // panes) — PER AXIS: the edge you double-click hands back its own dimension (side = width,
  // top/bottom = height, corner = both), and the TV header flexes the whole thing at once.
  // THE TV SWINGS THE SAME WAY AS EVERY OTHER PANEL — both axes, whichever edge you grab. It used
  // to be its own thing: the fit/fill flip was gated on `mh`, so grabbing a SIDE ran a different
  // branch that swapped width only, and which way the next double-click went depended on a stored
  // flag you could not see. Same gesture, three outcomes, depending on where your cursor landed.
  //
  // WHAT STAYS DIFFERENT IS ITS SMALL END, and that is a real difference rather than an accident:
  // the TV's natural size is AUTO — the box is as tall as the show, so a two-line show is a
  // two-line box. `tvSized` is what switches that off, which is why it is cleared on the way down
  // and set on the way up rather than deleted outright.
  // THE TV USES THE SAME RULE AS EVERY OTHER PANEL — grow proportionally from whatever size it is
  // now, and go back to exactly that. Its one genuine difference stays: until you have sized it by
  // hand the height flexes to the show, so a two-line show is a two-line box. The first
  // double-click is what ends that, which is why `tvSized` is set here and never cleared — you
  // asked for a size, so it keeps a size.
  // His hand sizing, read off the element: 448 × 638.
  const TV_DEFAULT = { w: 448, h: 638 };
  const tvReset = () => {
    const big = grownFrom(TV_DEFAULT);
    const r = tvElRef.current ? tvElRef.current.getBoundingClientRect() : null;
    const cur = { w: Math.round(r ? r.width : tvSize.w), h: Math.round(r ? r.height : tvSize.h) };
    const next = sameSize(cur, big) ? { ...TV_DEFAULT } : big;
    setTvSized(true); // a chosen size, so the height stops flexing to the show
    setTvSize(next);
    writeSize(`sv.tvSize.${projectCode}`, next);
  };
  // `position: fixed` is set INLINE, not left to the stylesheet. The floating layout depends on it,
  // and the .agent-chat{position:fixed} rule reliably applies in SystemView's own document but LOSES
  // in a foreign-host shadow root (measured: it computes `static` there even though the rule is
  // injected), which collapses the bot into in-flow full width and kills the drag. Inline wins the
  // cascade everywhere, so the component floats and drags in any host — the first componentization
  // fix for RFC-080's "runs anywhere". A no-op in the window (it was already fixed via CSS).
  const style = pos
    ? { position: "fixed", left: pos.x, top: pos.y, right: "auto", bottom: "auto", zIndex: z }
    : { position: "fixed", bottom: EDGE + index * STACK, zIndex: z };
  // In the dock line, the bot switches to compact mode: peeks hang BELOW in a slot-width pill
  // instead of sticking out sideways over the neighbor. MEMBERSHIP decides, not altitude — a
  // bot merely dragged near the top keeps its full-size peek (his catch: "close to the top, it
  // shrinks — it probably was good before").
  const docked = false; // the old top-of-window lane is gone — docking means the codebase card now
  // IN THE NAV. `navDocked` is the intent; `inNav` is the fact, because the slot only
  // exists while that codebase card is on screen. If the panel is closed or the card unmounts, the
  // bot has nowhere to be and floats again rather than disappearing.
  // IN THE RAIL: the navigator is collapsed, the card is gone, and the bot is drawn small
  // in the strip that remains. Not `inNav` (no tabs, no card row): a small face whose panels open
  // beside the rail.
  const inRail = navDocked && !!slotEl && slotEl.id === spotId(projectCode);
  const inNav = navDocked && !!slotEl && !inRail;
  // WHETHER THIS CHAT HAS ANYWHERE TO PUT A FILE. Only the hovering card renders its own CodePane
  // (RFC-080); docked, railed or embedded it has no such place, so it must not address files to
  // itself — the window opens them in the centre exactly as it always did.
  const takesFiles = !inNav && !inRail && !embedded;
  // THE DOCK SCROLLS NOW, and a scroll container clips both axes — so a rail bot with anything
  // open, whose panel and icon row are deliberately drawn outside the 40px column, has to leave
  // the scroller. It is pinned to the WINDOW at the place its own spot occupies, and it keeps
  // following that spot: the spot is still in the scroller, so a pinned bot that stopped tracking
  // it would float away from its own slot the first time he scrolled the dock.
  const railOpen = inRail && (open || tvOpen || linksOpen || boardOpen || cbOpen || cmdsOpen);
  const [railSeat, setRailSeat] = useState(null);
  useEffect(() => {
    if (!railOpen || !slotEl) {
      setRailSeat(null);
      return undefined;
    }
    const sit = () => {
      const r = slotEl.getBoundingClientRect();
      setRailSeat({ top: Math.round(r.top), left: Math.round(r.left) });
    };
    sit();
    const scroller = slotEl.parentElement;
    if (scroller) scroller.addEventListener("scroll", sit, { passive: true });
    window.addEventListener("resize", sit);
    return () => {
      if (scroller) scroller.removeEventListener("scroll", sit);
      window.removeEventListener("resize", sit);
    };
  }, [railOpen, slotEl, open, tvOpen, linksOpen, boardOpen, cbOpen, cmdsOpen]);
  // ON SCREEN = floating (bubble visible, open or not), docked in the tab that is up — OR IN THE
  // RAIL. The rail counted as "elsewhere" until his live test overruled it (2026-10-26: "you're on
  // the dock… you can already see the preview and you're talking — there was no reason for you to
  // pop out. You weren't hidden"): a rail bot speaking draws its peek with the speech line and its
  // stop, which is everything the pop-out exists to guarantee. Only docked-in-a-tab-that-is-not-up
  // is hidden now — a reading he cannot see or stop is a surprise; one he can is just a reading.
  onScreenRef.current = !navDocked || inNav || inRail;
  pullOutRef.current = pullOut;
  // THE RAIL ALWAYS STARTS CLOSED (his rule). The mount-time default already knew this — a docked
  // bot opens closed when the navigator is collapsed — but collapsing the navigator LIVE moved every
  // docked bot into the rail carrying whatever it had open, so the strip he had just minimised
  // turned into a stack of open chats (*"you close into the edge tab and other tabs happen to have
  // the chat open — it all opens"*). Entering the rail shuts everything; coming back to the card
  // restores the card's own default, which is open.
  const wasRail = useRef(inRail);
  useEffect(() => {
    if (inRail && !wasRail.current) {
      openRef.current = false;
      setOpen(false);
      setTvOpen(false);
      setBoardOpen(false);
      setLinksOpen(false);
      setCbOpen(false);
      setCmdsOpen(false);
      setFileView(null); // the hovering file viewer belongs to the floating state; the rail sheds it
    } else if (!inRail && wasRail.current && inNav) {
      openRef.current = true;
      setOpen(true);
    }
    wasRail.current = inRail;
  }, [inRail, inNav]);
  // the SAME dock, with ROOM. In tabs view the nav shows one card spanning the panel,
  // so the docked chat's 420px cap stops making sense there: the panel keeps its own resize
  // handle and may be dragged as tall as the panel goes. Everywhere else the cap stands.
  const inTabsNav = inNav && !!(slotEl && typeof slotEl.closest === "function" && slotEl.closest(".system-nav--tabs"));
  // PINNED — the top of the docked chat (avatar row, head, meter, roster) rendered above the column's
  // scroller instead of in the card, so it holds still while the column scrolls (his ask: *"everything
  // from this conversation and up shouldn't move"*). Only in the tab's own card: a floating bot has
  // no column to pin to. The rows are the same elements with the same handlers — they are portaled,
  // not copied — and CSS makes the two halves read as the one card they were.
  const pinned = inTabsNav && pinEls ? pinEls : null;
  const inRailRef = useRef(inRail);
  inRailRef.current = inRail;
  // …and its twin for the CARD dock, so a drag can pull the agent out of the codebase slot exactly
  // like it pulls one out of the rail (his call, and it was always the obvious symmetry: "you're
  // supposed to just be able to drag that agent out, just like the other dock").
  const inNavRef = useRef(inNav);
  inNavRef.current = inNav;
  // OVER THE DOCK WHILE DRAGGING: the bot shrinks to dock size in your hand and the spot
  // under the pointer shows a ring, so where it lands is clear before you let go (his ask).
  const [overDock, setOverDock] = useState(false);
  const dockTargetOf = (x, y) => {
    const railEl = document.getElementById(railId);
    const box = railEl && railEl.getBoundingClientRect();
    if (!box || x > box.right + 12 || y < box.top || y > box.bottom) return null;
    const spots = [...railEl.querySelectorAll("[data-spot]")];
    let target = spots.length - 1;
    for (let i = 0; i < spots.length; i += 1) {
      if (y <= spots[i].getBoundingClientRect().bottom) { target = i; break; }
    }
    return { railEl, spots, target };
  };
  const markDockTarget = (hit) => {
    document.querySelectorAll("[data-spot].nav-panel__spot--target").forEach((el) => el.classList.remove("nav-panel__spot--target"));
    if (hit && hit.spots[hit.target]) hit.spots[hit.target].classList.add("nav-panel__spot--target");
  };
  // THE AGENT-PANEL CARD IS A DOCK TARGET (his ask: dragging out works, dragging back
  // in has to work too). This bot's OWN card only — the one whose slot carries its projectCode.
  const openNavAt = (x, y) => {
    const el = document.querySelector('[data-sv="nav"]');
    if (!el || !el.className.includes("nav-panel--open")) return null;
    // HIS RULE (2026-10-28): the whole open panel used to be the drop zone, and the popped-out
    // bot HOVERS over that panel — so dragging it out dropped it straight back in. Only the TAB
    // STRIP re-docks now: on the tabs you fall back in; the rest of the panel is a place to stand.
    const head = el.querySelector(".system-nav__header");
    const b = (head || el).getBoundingClientRect();
    return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom ? el : null;
  };
  const panelCardAt = (x, y) => {
    for (const s of document.querySelectorAll(".agent-panel__slot[data-spot]")) {
      if (s.dataset.spot !== projectCode) continue;
      const card = s.closest(".agent-panel__card");
      const b = card && card.getBoundingClientRect();
      if (b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return card;
    }
    return null;
  };
  const markPanelCard = (card) => {
    document.querySelectorAll(".agent-panel__card--dockover").forEach((el) => el.classList.remove("agent-panel__card--dockover"));
    if (card) card.classList.add("agent-panel__card--dockover");
  };
  // Docked, the four icons are TABS over one surface — a 280px column cannot hold four boxes side
  // by side, and switching is a tab bar's whole job (his call, and better than what I proposed).
  // OPENING HAS TO SCROLL THE PANEL TO IT (his catch): several projects are stacked in that column,
  // so an agent expanding below the fold reads as nothing having happened. It lives HERE, not up by
  // the slot lookup, because it reads the four open-flags — declared further down, and reading one
  // above its declaration is a TDZ crash that takes the whole surface with it.
  const navShowing = navDocked && (open || boardOpen || linksOpen || tvOpen);
  // DOCKED IN A HOME THAT SCROLLS — and there are two of those now.
  //
  // The agent-panel CARD always was one: everything measured off the bot (the panel row, the peek,
  // the say bubble) has to re-measure as he scrolls or it stays behind while the face moves (his
  // catch). THE DOCK IS THE SECOND, since it started scrolling at thirteen agents — and the
  // symptom was the one already solved here: *"when the agents are in the dock I can still see
  // their previews, and those are being cut off, as if overflow hidden or z-index."* Exactly that:
  // a scroller clips, so a peek positioned inside it is cut at the dock's edge.
  //
  // ONE FLAG, NOT A SECOND MECHANISM. `inRail` covers both homes, so the fix that was written for
  // the card is the fix the dock gets, rather than a parallel one that would drift from it.
  const inScroller = inRail;
  const [, bumpReflow] = useState(0);
  useEffect(() => {
    if (!inScroller) return undefined;
    const on = () => bumpReflow((n) => n + 1);
    window.addEventListener("scroll", on, true); // capture reaches the panel's inner scroll
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
    };
  }, [inScroller]);
  // …and the bubbles ESCAPE their home: it clips (it scrolls) and sits under the page, so anything
  // positioned inside it is cut at its edge. Fixed, measured off the face, over everything (his
  // rule: "that z-index should be above all this stuff on the page").
  //
  // AND IT KEEPS EACH BOX WHERE IT ALREADY SAT. A single placement would have been simpler and
  // wrong: the peek and the say bubble hang BESIDE the face, the voice box hangs UNDER it ("docked
  // it sits at the foot of the peek; hovering it is its own box underneath the bubble"). Escaping a
  // clip must not become a redesign — the box that was below stays below.
  const bubbleFix = (dy = 0, where = "beside") => {
    if (!inScroller || !rootRef.current) return undefined;
    const b = rootRef.current.getBoundingClientRect();
    const base = { position: "fixed", right: "auto", transform: "none", zIndex: 9000 };
    return where === "under"
      ? { ...base, left: b.left, top: b.bottom + 6 }
      : { ...base, left: b.right + 8, top: b.top + dy };
  };
  useEffect(() => {
    if (!navShowing || !slotEl) return undefined;
    const t = setTimeout(() => {
      try { slotEl.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch {}
    }, 60);
    return () => clearTimeout(t);
  }, [navShowing, slotEl]);
  // THE NAVIGATOR COMING BACK PUTS THIS AWAY. It is the nav's stand-in, not a second copy of the
  // card — with both on screen he would be looking at the same tree twice.
  useEffect(() => {
    const onNav = (e) => {
      if (e && e.detail && e.detail.open) setCbOpen(false);
    };
    window.addEventListener("sv:navOpen", onNav);
    return () => window.removeEventListener("sv:navOpen", onNav);
  }, []);
  // "BRING OVER AS CHANGES" WANTS A CHANGES LIST ON SCREEN (his: "it might as well side panel").
  // The block announces it made uncommitted changes; a floating chat answers by opening the
  // codebase panel, where the git bar shows them. Docked in the nav, the nav's own git area is
  // already visible — nothing to open.
  useEffect(() => {
    // scoped to the project the block belongs to — the bare event opened every bot's panel
    const onChanges = (e) => {
      if (!inNav && e && e.detail && e.detail.projectCode === projectCode) setCbOpen(true);
    };
    window.addEventListener("sv:openChanges", onChanges);
    return () => window.removeEventListener("sv:openChanges", onChanges);
  }, [inNav, projectCode]);
  // HANDING OFF PUTS THE TV AWAY. Opening the file from inside a report is switching location, not
  // opening a second copy of the same thing — his call: "you're switching from one place to the
  // next". So a file chip pressed on the TV closes the TV behind it, and the report stays one press
  // away in the picker. Only when the TV is what you pressed it from.
  useEffect(() => {
    if (!tvOpen) return undefined;
    const handOff = () => setTvOpen(false);
    window.addEventListener("sv:openFileInNav", handOff);
    return () => window.removeEventListener("sv:openFileInNav", handOff);
  }, [tvOpen]);
  // RFC-080 — A HOVERING CHAT SHOWS A CLICKED FILE ITSELF. When the chat is floating (not docked,
  // not railed, not embedded), it TAKES a file-open and renders it in its own card, so the surface
  // does not depend on a window centre pane that only SystemView's own window has — this is what
  // lets a file open in the gallery, an OS panel, an injected page. It mirrors the TV: floating, a
  // report opens in a hovering card, and now so does a file ("just like TV", his ask).
  //
  // CAPTURE PHASE, so this runs BEFORE the window page's own bubble-phase listener on the same
  // `window` target; it marks the detail `handled` and the page's sinks (SystemView.openFile,
  // useOpenedFile) yield to it — the documented "a listener that TAKES a reference marks it handled"
  // convention (openRef.js). Docked (inNav) the chat leaves `handled` alone and the window opens the
  // file in the centre exactly as before. A namespace is not a file (it has its own reveal path).
  useEffect(() => {
    const onOpenFile = (e) => {
      const d = (e && e.detail) || {};
      if (!d.path || d.kind === "namespace") return;
      // ADDRESSED SOMEWHERE ELSE — another chat's panel, or the window's own navigator. Leaving
      // this out is how a file clicked in one project's tree surfaced in another project's chat.
      if (!addressedTo(d, instanceId)) return;
      // ADDRESSED TO ME is already the answer: this chat's own panel dispatched it, so none of
      // the guesswork below applies and no phase ordering decides it.
      const mine = isAddressed(d);
      if (!mine) {
        if (inNav || inRail || embedded) return; // only the HOVERING chat takes a broadcast
        if (!onScreenRef.current) return;
        // This card belongs to one project; take a broadcast only when it is this project's (or a
        // machine/project-less file, which belongs to nobody and the hovering chat can still show).
        if (d.projectCode && !d.machine && d.projectCode !== projectCode) return;
      }
      d.handled = true;
      setFileView({
        projectCode: d.machine ? "" : d.projectCode || projectCode,
        machine: d.machine || undefined,
        serviceId: d.serviceId || null,
        path: d.path,
        language: d.language || null,
        lines: d.lines || null,
        side: d.side || undefined,
        sha: d.sha || undefined,
      });
    };
    window.addEventListener("sv:openFileInNav", onOpenFile, true);
    return () => window.removeEventListener("sv:openFileInNav", onOpenFile, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inNav, inRail, embedded, projectCode]);
  // A NAMESPACE REFERENCE, OFF THE CODE PAGE, OPENS THE CODEBASE HERE. His ruling: *"reports and
  // namespaces… should be using the side panel, they shouldn't be navigating me back to the code
  // tab."* On /specs the real navigator owns the reveal and this must stay out of the way. Marking
  // the detail `handled` is what tells the chip a tree answered — unanswered, it falls back to the
  // navigation it always did, so the click is never dead (the mistake reveal-only made).
  useEffect(() => {
    const onReveal = (e) => {
      const d = (e && e.detail) || {};
      if (inNav || d.kind !== "namespace") return;
      if (d.projectCode !== projectCode) return; // this panel draws one project's tree
      if (window.location.pathname.startsWith("/specs/")) return;
      d.handled = true;
      setCbOpen(true);
      setCbReveal(d);
    };
    window.addEventListener("sv:revealInNav", onReveal);
    return () => window.removeEventListener("sv:revealInNav", onReveal);
  }, [inNav, projectCode]);
  // The card's minimize/expand reaches the agent too — his catch: "it doesn't affect the new agent
  // section, everything was just showing each section minimized". Collapsing closes whatever tab is
  // up; expanding puts the chat back, which is what a section opening should look like.
  useEffect(() => {
    const onFold = (e) => {
      const d = (e && e.detail) || {};
      if (d.projectCode !== projectCode || !navDocked) return;
      if (d.collapse) {
        setOpen(false);
        openRef.current = false;
        setBoardOpen(false);
        setLinksOpen(false);
        setTvOpen(false);
      } else {
        setOpen(true);
        openRef.current = true;
      }
    };
    window.addEventListener("sv:navFold", onFold);
    return () => window.removeEventListener("sv:navFold", onFold);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode, navDocked]);
  // Which report the 📺 should put up: the newest one if it landed after your last pick, otherwise
  // whatever you were on. `shows` is already newest-first and deduped by title.
  // AUTO-OPEN WALKS UNTIL SOMETHING REAL OPENS — files first, memory second. If every candidate
  // is dead, the TV opens onto its PICKER (the live list), never onto a corpse.
  const openFreshShow = async (cands) => {
    for (const c of cands) {
      // eslint-disable-next-line no-await-in-loop
      if (await openShow(c.id, c.label, c.args.text, c.ts, c.args.report || c.args.path ? c.args : null, { auto: true })) return true;
    }
    setTvOpen(true);
    setTvPick(true);
    return false;
  };
  const showToOpen = () => {
    if (!shows.length) return null;
    if (!tv) return shows[0];
    return (shows[0].ts || 0) > (tv.pickedAt || 0) ? shows[0] : null;
  };
  // Where the report on the TV lives on disk. Looked up rather than only remembered, the same rule
  // the save path follows — a TV opened by an older route carries no path of its own.
  const tvDocPath = (() => {
    if (!tv) return null;
    if (tv.path) return tv.path;
    const rec = shows.find((m) => m.id === tv.id);
    const a = rec && rec.args;
    return (a && (a.path || (a.report && reportPathFor(a.report)))) || null;
  })();
  const navPick = (which) => {
    // DOCKED, EVERY ICON IS A DOOR TO THE CENTRE. His ruling, 2026-10-14: *"everything here that
    // can pop up shouldn't pop up — it should be a document… I don't even want the chat here. And
    // that goes for everything that might pop in my way at the chat side."* Nothing stacks in the
    // column any more: each press routes to a centre tab — the board and reports as the documents
    // they are, the chat, the collector and the commands panel as PORTALS into their tab's slot
    // (see dockTabKind above). The stale params are cleared the way routeTo clears them, because a
    // leftover `file=` makes Documentation open the file tab and return before ours exists — the
    // bug that shipped the board as a tabless stack on day one.
    const params = new URLSearchParams(window.location.search);
    ["file", "fproj", "fsvc", "flang", "flines", "fside", "fnav", "ftab", "help", "rdoc", "fmachine"].forEach((k) => params.delete(k));
    const route = () => go({ pathname: `/specs/${projectCode}`, search: `?${params.toString()}` });
    if (which === "how") {
      // Same offer-first contract as the board: off the Code page, let whatever document display
      // is here host it rather than navigating him away from the page he is on.
      if (!onCodePage()) {
        const d = { kind: "how", projectCode };
        window.dispatchEvent(new CustomEvent("sv:openCenterKind", { detail: d }));
        if (d.handled) return;
      }
      params.set("tab", "how");
      return route();
    }
    if (which === "board") {
      // OFF THE CODE PAGE, OFFER FIRST (his report, 2026-10-17: these icons navigated away from
      // the Agents page even though its document display can host the board). Same offer/handled
      // contract as files; only silence navigates.
      if (!onCodePage()) {
        const d = { kind: "board", projectCode };
        window.dispatchEvent(new CustomEvent("sv:openCenterKind", { detail: d }));
        if (d.handled) return;
      }
      params.set("tab", "board");
      return route();
    }
    if (which === "tv") {
      // Freshest unseen show first, then whatever the TV was holding, then the newest show this
      // room has had: the same priority the floating TV applies, ending in a report tab.
      const fresh = showToOpen();
      const rec = fresh || [...shows].reverse().find((m) => m.args && m.args.path);
      const path = (fresh && fresh.args && fresh.args.path) || (tv && tv.path) || (rec && rec.args.path);
      // A report is a file — off the Code page it lands in whatever document display this page
      // owns, and only silence navigates.
      if (!onCodePage() && path && openReportInPanel({ projectCode, path, language: "markdown" })) return;
      params.set("tab", "reports");
      if (path) params.set("rdoc", path);
      return route();
    }
    if (which === "links") {
      setLinksOpen(true); // the collector's list is computed behind this flag
      params.set("tab", "links");
      return route();
    }
    // chat — HIS, AND IT STAYS WITH HIM IN THE COLUMN (his correction, 2026-10-14, after one
    // build where it opened as a tab: the conversation is not a document he visits, it is the
    // thing he talks through). A plain toggle, exactly as it always was.
    const next = !open;
    setOpen(next);
    openRef.current = next;
    if (next) {
      setUnread(0);
      try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
    }
  };
  // A NOTE HANDED OVER FROM THE BOARD TAB. The 💬 on a card used to reach the chat's input
  // directly (one component); with the board also living as a centre tab, the hand-over arrives as
  // an event — same text, same marker, and the chat opens so he can see where it landed.
  useEffect(() => {
    const onHand = (e) => {
      const d = (e && e.detail) || {};
      if (!d.text || (d.projectCode && d.projectCode !== projectCode)) return;
      setInput((cur) => (cur ? `${cur}\n${d.text}` : d.text));
      setOpen(true);
      openRef.current = true;
    };
    window.addEventListener("sv:boardHand", onHand);
    return () => window.removeEventListener("sv:boardHand", onHand);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);
  // ONE PICKER, TWO SEATS — the full TV's dropdown and the EMPTY TV's body are the same list.
  const tvPickerEl = tvPick ? (
    <div className={`${CLASSNAME}__tv-picker`} onClick={(e) => e.stopPropagation()}>
                    {/* THE PROJECT'S REPORTS — the nav's exact list. Every report is playable here the
                        moment it exists; no show record required. */}
                    {(allReports || []).map((r) => (
                      <div key={r.path} className={`${CLASSNAME}__tv-pick-row${tvArmed === r.path ? " is-armed" : ""}`}>
                        <button
                          type="button"
                          className={`${CLASSNAME}__tv-pick-item${tv && tv.id === `report:${r.path}` ? " is-on" : ""}`}
                          title={r.path}
                          onClick={() => openReportOnTv(r)}
                        >
                          <span className={`${CLASSNAME}__tv-pick-name`}>{r.name}</span>
                          {r.ts ? <span className={`${CLASSNAME}__tv-pick-time`}>{rowWhen(r.ts)}</span> : null}
                        </button>
                        <button
                          type="button"
                          className={`${CLASSNAME}__tv-pick-del`}
                          title={tvArmed === r.path ? "Click again — deletes the report (kept in git history)" : "Delete this report"}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (tvArmed === r.path) deleteReportRow(r);
                            else setTvArmed(r.path);
                          }}
                        >
                          {tvArmed === r.path ? "sure?" : "×"}
                        </button>
                      </div>
                    ))}
                    {allReports === null ? (
                      <div className={`${CLASSNAME}__tv-pick-empty`}>reading the reports…</div>
                    ) : allReports.length === 0 && liveShows.filter((s) => !(s.args && (s.args.report || s.args.path))).length === 0 ? (
                      <div className={`${CLASSNAME}__tv-pick-empty`}>no reports or shows in this room yet</div>
                    ) : (
                      liveShows.filter((s) => !(s.args && (s.args.report || s.args.path))).map((s) => (
                        <div key={s.id} className={`${CLASSNAME}__tv-pick-row${tvArmed === s.id ? " is-armed" : ""}`}>
                          <button
                            type="button"
                            className={`${CLASSNAME}__tv-pick-item${tv && tv.id === s.id ? " is-on" : ""}`}
                            onClick={() => {
                              setTvArmed("");
                              setTvPick(false);
                              openShow(s.id, s.label, s.args.text, s.ts, s.args.report ? s.args : null);
                            }}
                          >
                            <span className={`${CLASSNAME}__tv-pick-name`}>{s.label || "show"}</span>
                            <span className={`${CLASSNAME}__tv-pick-time`}>{rowWhen(s.ts)}</span>
                          </button>
                          {/* The row's quick delete — the SAME two-step every deletable row in this app
                              has, and the SAME delete the nav's reports fold runs: file + index + this
                              list, one press pair. */}
                          <button
                            type="button"
                            className={`${CLASSNAME}__tv-pick-del`}
                            title={tvArmed === s.id ? "Click again — deletes the report file too (kept in git history)" : "Delete this report"}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (tvArmed === s.id) deleteShow(s);
                              else setTvArmed(s.id);
                            }}
                          >
                            {tvArmed === s.id ? "sure?" : "×"}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
  ) : null;
  // THE WHOLE ROW TOGGLES, docked — his catch: "you got to click on the agent icon to expand, and
  // obviously you're supposed to be able to just click on the row just like the other rows."
  // `services` and `code` are one big button each; the agent row is a strip of controls, so instead
  // of making the strip a button it ignores clicks that landed ON a control and takes the rest.
  const navToggle = () => {
    if (navShowing) {
      setOpen(false);
      openRef.current = false;
      setBoardOpen(false);
      setLinksOpen(false);
      setTvOpen(false);
    } else navPick("chat");
  };
  const onNavRowClick = (e) => {
    if (!inNav) return;
    if (e.target.closest("button, [role='button'], input, textarea")) return; // a control did its job
    navToggle();
  };
  // THE ICONS LIVE ON THE RIGHT. They move out of the way only when something is actually in the
  // way — the message display or the live transcript, hanging on that same side. Flipping them by
  // screen half would move them for no reason half the time.
  // The session counts as a reason to show the peek, exactly like the room's status and unread did.
  const sessionCooking = attached && (work.state.state === "working" || work.state.state === "waiting");
  const peekCookWord = useCookWord(work.state.doing, work.state.state);
  // THE COUNT SHOWS MINIMISED TOO — the peek is where he watches a turn build. Same rule as the
  // panel's cooking line: chars over four, marked ≈, only while the session is actually working.
  const peekCounted = useCountUp(Math.round(work.state.liveChars / 4));
  const peekTok = work.state.state === "working" && work.state.liveChars > 40 ? `${peekCounted.toLocaleString()} tok` : "";
  // CLEARED IS A VIEW STATE, HIS — per LIST now: the fingerprint of each list he dismissed,
  // keyed by session/run. Same list → stays hidden; that list's next WRITE is a different
  // fingerprint and it returns on its own. Completion clears NOTHING — a finished run sits on
  // screen until he presses its ×, which is the only way multiple lists can be seen together.
  // AND IT HAS TO PERSIST NOW (2026-10-14). It was `useState({})`, which was survivable while a
  // job row lived only in this session's events — a restart took the row and the dismissal
  // together. Rows are read off run FILES now, so an in-memory dismissal means every card he
  // cleared comes back on the next restart and he clears it forever. Exactly the bug `deletedLanes`
  // below was added for, one row-kind later.
  const clearedListsKey = `sv.chat.clearedLists.${projectCode}`;
  const readClearedLists = (k) => {
    try {
      const v = JSON.parse(window.localStorage.getItem(k) || "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  };
  const [clearedLists, setClearedListsRaw] = useState(() => readClearedLists(clearedListsKey));
  const setClearedLists = (next) =>
    setClearedListsRaw((prev) => {
      const v = typeof next === "function" ? next(prev) : next;
      try { window.localStorage.setItem(clearedListsKey, JSON.stringify(v)); } catch {}
      return v;
    });
  useEffect(() => {
    setClearedListsRaw(readClearedLists(clearedListsKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearedListsKey]);
  // JUST THE CONVERSATION. His ask, 2026-10-14: *"I need the ability to hide all the runs and the
  // whiteboard and everything, just like everything, that's not the chat."* The panel accumulates
  // furniture that has nothing to do with talking — a run row per lane, a card per job and skill, a
  // whiteboard — and on a long day that is most of its height while he is trying to have a
  // conversation.
  //
  // IT IS A VIEW, NOT A DISMISSAL, and that is the whole distinction from `clearedLists`. Clearing
  // a card says *this is finished with* and is per-card and permanent. This says *not right now*,
  // takes everything at once, and is meant to be pressed back — so it is one flag rather than a
  // sweep over ids, and nothing it hides is forgotten or deleted.
  //
  // PERSISTED PER PROJECT, like the dismissals: a view preference that resets on refresh is one he
  // has to set again every time, which is the same complaint one layer up.
  // THE WORK BAND RESIZES, NOT TOGGLES (his design, ordered for right after 8d1ee73): drag the
  // seam above it; dragged to nothing it collapses to a LABEL — "like it's closed", the mailbox
  // face — and the label pulls back out. The ONE engine (organisms/WallPanel), vertical side;
  // height is a % of the chat column, persisted per project like the old toggle was. hideWork
  // stays as a derived alias so the ⊟/⊞ control and every condition read exactly as before.
  const stripRef = useRef(null);
  // THE BAND DOES NOT TOUCH THE COLUMN'S BOTTOM — the composer sits below it, so measuring the
  // pointer against the column's bottom carried a composer-sized offset ("your mouse is way
  // down", his catch). The engine gets a composed rect: the band's OWN bottom (fixed in space
  // while dragging) as the anchor, the column's height as the scale — the seam tracks 1:1.
  const stripRow = {
    get current() {
      const el = stripRef.current;
      const col = el && el.parentElement;
      if (!col) return null;
      return {
        getBoundingClientRect: () => {
          const c = col.getBoundingClientRect();
          const b = el.getBoundingClientRect();
          return { top: c.top, left: c.left, right: c.right, width: c.width, height: c.height, bottom: b.bottom };
        },
      };
    },
  };
  const { open: stripOpen, setOpen: setStripOpen, w: stripH, setW: setStripH, startDrag: stripDrag, startPull: stripPull } =
    useWallPanel({ name: `chatStrip-${projectCode}`, side: "bottom", rowRef: stripRow, defaultW: 24, min: 8, max: 60, collapseAt: 4 });
  const hideWork = !stripOpen;
  const setHideWork = (v) => setStripOpen(!v);
  // OPEN TO FIT — his catch, 2026-10-17: a room with one report and no jobs opened to the default
  // height and showed a band of empty space. After an open, measure what the band actually holds —
  // the strip's rows (the strip itself stretches, so its CHILDREN carry the natural height), and
  // the non-stretching siblings (head, whiteboard, mailbox) — and shrink the height to fit when the
  // default overshoots. Never grows past the default and never under the engine's own floor, and a
  // height HE dragged is left alone (this runs only on the open transition).
  const stripWasOpen = useRef(stripOpen);
  useEffect(() => {
    const was = stripWasOpen.current;
    stripWasOpen.current = stripOpen;
    if (!stripOpen || was) return; // only the closed → open edge
    requestAnimationFrame(() => {
      try {
        const el = stripRef.current;
        const col = el && el.parentElement;
        if (!el || !col) return;
        let need = 14; // seam + paddings
        for (const child of el.children) {
          if (child.className && String(child.className).includes("__strip")) {
            for (const row of child.children) need += row.offsetHeight;
          } else {
            need += child.offsetHeight;
          }
        }
        const colH = col.getBoundingClientRect().height || 0;
        if (!colH) return;
        const needPct = Math.min(24, Math.max(8, Math.ceil((need / colH) * 100)));
        if (needPct < stripH) setStripH(needPct);
      } catch {}
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripOpen]);

  // A DELETED LANE IS DELETED, AND IT HAS TO SURVIVE A REFRESH — which `clearedLists` could not,
  // being useState({}). His cleanup removed the worktree, the branch and the run file, and then a
  // reload replayed the session's own events and drew the row again from the transcript, which is
  // permanent history nobody can delete. He deleted the same dead lane four times (2026-09-19).
  // Two differences from the fingerprint above, both deliberate: this persists, and it keys on the
  // LANE alone — a lane that writes its list again after he killed it must not return under a new
  // fingerprint. Per project, because a lane belongs to one repo.
  const deletedLanesKey = `sv.chat.deletedLanes.${projectCode}`;
  const readDeletedLanes = (k) => {
    try {
      return new Set(JSON.parse(window.localStorage.getItem(k) || "[]"));
    } catch {
      return new Set();
    }
  };
  const [deletedLanes, setDeletedLanes] = useState(() => readDeletedLanes(deletedLanesKey));
  // DELETING A RUN'S RECORD, FOR EVERY KIND OF ROW — lanes, job runs and lists all reach the same
  // door (`worklist.deleteRun`; the transport's name says lane and its body never did). One
  // definition because the three rows must not drift about what a delete means, and because the
  // remembering half is the subtle part: the session's own event echo replays on every refresh, so
  // a deleted key has to OUTLIVE the page or the row comes back. `listsShown` already filters on
  // this set, which is why job runs and lists need nothing else to stay gone.
  // WHY A REFUSAL IS NOT SILENT ANY MORE. `deleteRun` answers three ways — `true` deleted, `false`
  // no such record, and an `{error}` OBJECT when it refuses. This awaited it and threw the answer
  // away, so a refusal and a success were the same press: the row was remembered as deleted either
  // way, and the record it claimed to have removed was still on disk for the next session to read.
  // His rule is that a confirmed delete deletes, so the only honest readings left are "it went" and
  // "here is why it did not".
  const [deleteRefused, setDeleteRefused] = useState("");
  const deleteRunRecord = useCallback(
    async (key) => {
      const answer = await work.deleteLaneRun(key);
      if (answer && typeof answer === "object" && answer.error) {
        setDeleteRefused(String(answer.error));
        return;
      }
      setDeleteRefused("");
      setDeletedLanes((prev) => {
        const next = new Set(prev);
        next.add(key);
        try {
          window.localStorage.setItem(deletedLanesKey, JSON.stringify([...next]));
        } catch {
          /* private mode — the row stays gone for this page life, as before */
        }
        return next;
      });
    },
    [work, deletedLanesKey],
  );
  useEffect(() => {
    setDeletedLanes(readDeletedLanes(deletedLanesKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deletedLanesKey]);
  // which lane's panel is open — one at a time; the panel is the deep look, the rows are the glance
  // THE BAND IS TABS, FULL STOP (his call once he saw the toggle: *"just make it tabs"*). `bandTab`
  // is only a PREFERENCE: which tab actually shows is decided in bandTabs.js from what has rows, so
  // the band never shows an empty pane while work sits on another tab.
  const [bandTab, setBandTab] = useState(() => readBandTab());
  const pickBandTab = (k) => {
    setBandTab(k);
    writeBand(TAB_KEY, k);
    // SETTINGS IS ONE OF THE TABS, so picking a kind of work leaves it — his rule: "settings is
    // just like another tab… [a work tab] shouldn't be selected if the settings are selected."
    // One selection across the whole row, or two things read selected at once and the pane shows
    // neither of them convincingly.
    setBandSettings(false);
    // pressing a count in the head is also how you OPEN the band — his flow: the head says
    // "3 lanes", you press it, you are looking at the lanes
    setStripOpen(true);
  };
  // THE LANE'S RAW LOG, joined once for both render sites. The split stamps a subagent's events
  // with the spawning Agent call's id, while a row is keyed by its RUN id — so the join is on the
  // sourced `set` call, which is the only thing both halves carry. A lane an agent registered for
  // its OWN work has no subagent and therefore no events, which is not an error: the panel's log
  // is empty and its header still reads the run.
  // Every ROUND of the lane, merged in arrival order — the first-match version showed a dead
  // round's stream while the live agent worked unseen. The merge lives in feedRows (testable).
  const laneLogFor = (source) => laneLog(work.lanes, source);
  // JOB AND SKILL ROWS, FROM THE SAME RUN FILES THE LANES COME FROM. His report, 2026-10-14: *"the
  // job rows disappeared, I didn't delete them."* They had — this read only `todoLists`, which is
  // folded from the session's in-memory events, so a shell restart erased every job card while the
  // lane rows beside them stood. The records were on disk the whole time, which made the strip say
  // a job never ran while the disk said it did.
  //
  // Same merge as `lanesShown`, and the live entry wins for the same reason: while the session is
  // running its events are fresher than the file. The host bounds what comes back and the row
  // count is not this surface's decision — but it no longer bounds it BY AGE. `stripRuns` carried a
  // 24-hour window on closed job and skill runs until 2026-10-14, which quietly reversed the strip's
  // own ruling one scroll below (*"a row that vanishes because its run finished is a row he cannot
  // find again"*); it was hiding fifteen closed runs here when it came out. What bounds it now is
  // `pruneRuns` deleting the record at fourteen days, and `clearedLists` remembering the ✕ he
  // pressed.
  const listsShown = (() => {
    const rows = new Map();
    for (const r of work.standingRuns || []) {
      const src = String(r.source || "");
      // A SOURCELESS ROW IS THE SESSION'S PLAN, AND AN EMPTY ONE IS STILL A ROW (his ruling,
      // 2026-11-07: *"default list always"*). Every other row needs items, because a run with none
      // has nothing to show and the emptiness rule governs the band everywhere else.
      if (src.startsWith("lane:")) continue;
      if (src && !(r.items && r.items.length)) continue;
      // status + attachments ride along so the row can wear the run's declared ending — a run
      // marked abandoned with its account attached is the third face (done · abandoned · nudging).
      const key = listKey(src, String(r.owner || "").slice(4));
      rows.set(key, {
        key,
        source: src,
        items: r.items,
        status: r.status || null,
        attachments: r.attachments || null,
        // The brief rides the RECORD, so it comes from the disk row and only from there — a live
        // todo event carries items and nothing else, which is the same reason status and
        // attachments are preserved rather than overwritten below.
        brief: r.brief || "",
        // MUTED RIDES THE RECORD TOO, and it has to be NAMED here: this is an explicit projection,
        // so a field nobody lists is a field the row does not have. Shipped without it once — the
        // toggle drew un-muted whatever the disk said, which is a control reporting its own state
        // wrongly. Same class as `save()`'s hand-carried passengers, one layer up.
        muted: r.muted || null,
        // HOW MANY TIMES THE CHASER RAISED THIS RUN WITH NOBODY ANSWERING — named here for the
        // reason the comment above gives (explicit projection: a field nobody lists is a field the
        // row does not have). It is what lets the row say a chase STOPPED rather than simply going
        // quiet, which is the whole condition on his 2026-12-28 ruling that it may stop at all.
        nudges: r.nudges || null,
        // WHEN THIS RUN LAST MOVED — the timestamp the drawer's fold shows. Named here because this
        // is an explicit projection; the disk row carries it (save() stamps it), a live todo event
        // does not, so it is preserved from the record below exactly as status and muted are.
        updatedAt: r.updatedAt || 0,
        // WHEN IT STARTED — the hub's field when present, else decoded here from the run id in
        // `r.owner` (`run:<id>`), so even an old run has a start and the feature does not wait on a
        // shell restart to carry the new projection field.
        startedAt: r.startedAt || startFromOwner(r.owner),
      });
    }
    for (const l of work.state.todoLists || [])
      if (l.items.length && !l.source.startsWith("lane:")) {
        // THE LIVE ROW KNOWS THE ITEMS; THE DISK ROW KNOWS THE RECORD. A session's todo events
        // carry no status or attachments, so a bare overwrite here stripped both off any run this
        // session had touched — which is exactly when a status is freshest (his catch, 2026-10-26:
        // he watched a run get declared abandoned and the row showed nothing). Items from the live
        // event, record from the disk row it replaces.
        const key = listKey(l.source, l.key);
        const prior = rows.get(key);
        rows.set(key, {
          key,
          source: l.source,
          items: l.items,
          status: prior ? prior.status : null,
          attachments: prior ? prior.attachments : null,
          brief: prior ? prior.brief : "",
          // A LIVE `todo` EVENT CARRIES ITEMS AND NOTHING ELSE, so the mute is preserved from the
          // disk row exactly as the status and the attachments are. Overwriting it here would
          // un-mute a row the instant the agent ticked an item — the same moment the record itself
          // was built to survive.
          muted: prior ? prior.muted : null,
          // THE COUNT RIDES THE RECORD, like the mute — and preserving it here is not cosmetic:
          // a live `todo` event is exactly what fires while an agent is answering the chase, and
          // dropping the count there would draw a chased run as never-chased at the one moment
          // somebody is looking at it.
          nudges: prior ? prior.nudges : null,
          // A live todo event carries items only — the last-moved stamp lives on the disk record,
          // preserved here like status/attachments/muted. (It will be a beat behind the live tick,
          // which is correct: "last moved" means the record moved, not that the view repainted.)
          updatedAt: prior ? prior.updatedAt : 0,
          startedAt: prior ? prior.startedAt : 0,
        });
      }
    // THE DEFAULT LIST IS NEVER FILTERED AWAY — his ruling, 2026-11-07: *"default list always."*
    // The cleared fingerprint still governs every sourced run (that is how a confirmed delete stops
    // the session's own event echo from resurrecting a row), and the plan is added back after it,
    // because clearing the plan is how he empties it rather than how he deletes it.
    // THE SAME TEST THE LANES USE. This read the cleared fingerprint ALONE while the delete press
    // wrote to `deletedLanes`, so a confirmed delete of a list row removed the record and left the
    // row on screen — his "nothing happens". `withDefaultList` still adds the plan back afterwards,
    // so "default list always" is unaffected by it being deletable or not.
    return withDefaultList(
      [...rows.values()].filter((l) => stillShown(l, { deleted: deletedLanes, cleared: clearedLists })),
    );
  })();
  // STANDING LANES: a lane row is born from a spawn and DIES AT CLEANUP —
  // nothing in between kills it. Rows come from the host's run files, so they outlive refreshes;
  // this session's live lane events overlay them (freshest items win) but never own the row's
  // existence. clearedLists still applies — after his confirmed delete the run file is gone, and
  // the fingerprint is what keeps the session's own event echo from resurrecting the row.
  const lanesShown = (() => {
    const rows = new Map();
    for (const r of work.standingRuns || []) {
      // FILTER FOR LANES, which this loop never had to do and now must. It read `standingLanes`,
      // a list that only ever held `lane:` runs, so widening that list to carry job and skill runs
      // (2026-10-14) silently handed all of them to the LANE renderer: fourteen rows wearing the
      // leaf and a trash can, with labels chopped by the `slice(5)` that strips "lane:" — his
      // paste read `roactive-work` and `:job-authoring`. One rename, two symptoms, and the row he
      // was most likely to press was a delete.
      if (!String(r.source || "").startsWith("lane:")) continue;
      const id = String(r.owner || "").slice(4); // "run:<id>"
      // THE REPO RIDES THE ROW, and it can only come from the FILE: the record is stamped at
      // registration, while the live `todo.updated` event carries items and nothing else. Dropping
      // it here is what made the chip never appear however correct both halves were (his catch:
      // *"the lanes as they are displayed below the chat do not"*) — the field existed on disk, on
      // the row's props, and in the CSS, with nothing joining them.
      if (r.items && r.items.length) rows.set(id, { key: id, source: r.source, items: r.items, repo: r.repo || "" });
    }
    for (const l of work.state.todoLists || []) {
      // the live overlay wins on ITEMS and must not erase what only the file knows — a lane
      // registered in this very session is exactly the case where the event is fresher and emptier
      if (l.items.length && l.source.startsWith("lane:"))
        rows.set(l.key, { key: l.key, source: l.source, items: l.items, repo: (rows.get(l.key) || {}).repo || "" });
    }
    return [...rows.values()].filter((l) => stillShown(l, { deleted: deletedLanes, cleared: clearedLists }));
  })();

  // NO SUBAGENT RUNS UNSEEN (his rule: *"you shouldn't be able to spawn subagents without me
  // seeing it"*). `laneLogFor` joins a row to its log through `lane.source`, which exists only if
  // the subagent registered a lane. One that never did has no source, no run record and therefore
  // NO ROW AT ALL: it runs, spends tokens and writes files with the strip silent.
  //
  // THE KNOWN SET IS SOURCES, NOT BRANCHES. `lane.source` is `lane:lane/x`; the render's own
  // `laneOf` strips that prefix, so passing it here would match nothing and report every registered
  // subagent as unseen — louder than the bug it was meant to find.
  //
  // AFTER `lanesShown` AND `listsShown` ON PURPOSE: both are `const` IIFEs, so reading them above
  // their own definition is a temporal-dead-zone throw at render, not a lint warning.
  const unseenShown = unseenSubagents(work.lanes, [
    ...lanesShown.map((l) => String(l.source || "")),
    ...listsShown.map((l) => String(l.source || "")),
  ]);
  // WHICH TABS THE BAND HAS, and which one is showing — decided from what has rows (see
  // bandTabs.js), so the head's highlight and the pane below can never disagree.
  // THE SETTINGS PANE'S OWN STATE (RFC-078 §2.5) — here rather than in the cog, because the pane is
  // a SIBLING of the tab row and a child of that flex row could only have drawn over the band.
  // Deliberately not persisted: a tab choice is where he left off and worth remembering, while a
  // settings panel left open across every reopen is a panel in the way.
  const [bandSettings, setBandSettings] = useState(false);
  // RFC-097 slice 4 — THE STANDING-CONTEXT DRAWER IS SUMMONED. The state lives up here beside the
  // settings pane's for the identical reason: the pane is a SIBLING of the tab row rather than a
  // child of the button, so a child of that flex row could only ever have drawn over the band.

  // EVERY KIND GETS ITS OWN PANE, DERIVED FROM ONE MAPPING — his design, 2026-11-09: *"spread out
  // all the lists into the separate tabs, meaning that skills separately. And assignment"*, plus
  // *"one of the tabs should have all the lists."* There is no everything-else bucket any more, and
  // that is the point: a bucket is where a new kind goes to be invisible, which is what happened to
  // corrections and would have happened to assignment. `tabOfSource` is the single mapping (see
  // bandTabs.js); forgetting to add a kind here is no longer possible, because nothing here names
  // a kind.
  //
  // THE SESSION'S OWN PLAN IS NOT IN ANY OF THEM. It has no source, so `tabOfSource` answers null
  // and it falls out of every count — which is correct and deliberate: it is pinned below the panes
  // (see the default row further down) because it is the one list that is always relevant and must
  // never be a tab he has to go and find.
  const byTab = (tab) => listsShown.filter((l) => l.source && tabOfSource(l.source) === tab);
  const bandJobs = byTab("jobs");
  const bandSkills = byTab("skills");
  const bandAssignment = byTab("assignment");
  const bandCorrections = byTab("corrections");
  // AND `all` IS EVERY SOURCED ROW, whatever its prefix — including one whose kind nothing reads.
  // Every other pane is a filter, so a run with an unknown prefix would be invisible in all of
  // them; this is the pane that cannot lie about what exists.
  const bandAll = listsShown.filter((l) => l.source);
  const bandShown = bandTabs(
    {
      all: bandAll.length,
      jobs: bandJobs.length,
      skills: bandSkills.length,
      assignment: bandAssignment.length,
      // TWO SECTIONS, ONE TAB (his ask, 2026-11-01: *"they should show up the same way but without
      // a branch… two sections just logically make sense"*). The lane tab holds work with a branch
      // and work without one, so its count arrives in two parts: the sum buys the tab — a running
      // subagent must be reachable even with no lane registered at all, which is the case that was
      // broken — and the parts write the label, so the tab never counts a subagent as a lane.
      lanes: { lanes: lanesShown.length, subagents: unseenShown.length },
      corrections: bandCorrections.length,
    },
    bandTab,
  );
  // THE HEAD'S ONE LINE — what is IN FLIGHT, derived from the same rows the tabs count (his
  // ruling, 2026-11-06: the drawer is work in flight; what is owed lives on the dashboard). A run
  // or a job is in flight while its list still has an undone step and it has not been declared
  // abandoned; a lane is OUT while its branch stands, finished or not, because the branch standing
  // is the fact; a subagent counts while it is running. Rows that exist but are not moving still
  // have their tabs — the head just does not call them work.
  const inFlight = (rows) =>
    rows.filter(
      (l) =>
        (l.items || []).some((x) => x.state !== "done") &&
        !(l.status && /abandon/i.test(String(l.status.text || ""))),
    ).length;
  const headSegs = bandHead({
    jobs: inFlight(bandJobs),
    lanes: lanesShown.length,
    subagents: unseenShown.filter((u) => u.state === "running").length,
    // EVERY SOURCED RUN, not the everything-else bucket it used to count. The bucket is gone, and
    // counting one pane here would have made the head quietly stop seeing whole kinds — a stalled
    // assignment would not have been "in flight" at all.
    runs: inFlight(bandAll),
    // THE HEAD SAYS WHEN IT DOES NOT KNOW. Every count above is derived from rows that may never
    // have arrived, and a zero derived from a failed read is a lie the surface tells confidently.
    read: work.runsRead || "ok",
  });
  const todoShown = listsShown.length ? listsShown[listsShown.length - 1].items : null;
  // THE PLAN'S HEADER RIDES THE MINIMISED VIEW ONLY — his correction after I put it on the open
  // panel's cooking line too: *"the worklist is already showing inside the chat."* Open, the list
  // itself sits right under the cooking line, and a summary of a thing beside the thing is noise.
  // Minimised there IS no list — that is what the brief is for.
  const peekTodo = (() => {
    const t = todoShown;
    if (!t || !t.length) return "";
    const done = t.filter((x) => x.state === "done").length;
    const act = t.find((x) => x.state === "active");
    return `${done}/${t.length}${act ? ` ${act.text.length > 44 ? `${act.text.slice(0, 42)}…` : act.text}` : ""}`;
  })();
  // THE MINIMISED BRIEF — his ask, and it replaces the cooking word outright while attached:
  // *"when it's in minimization mode, can we have one block that just shows text and commands, one
  // line text and one line commands, right under the agent — that could replace the whole cooking
  // shit."* And he is right that it is better. A cycling cooking word is theatre: it proves the
  // clock is ticking and says nothing about the work. Two real lines — the last thing it SAID and
  // the last thing it DID — say both, and they are the same two facts the browser panel shows.
  // The cooking word survives only as the fallback for a turn that has produced neither yet.
  const brief = attached
    ? (() => {
        const firstLine = (t) => {
          const s = String(t || "")
            .split("\n")
            .map((x) => x.trim())
            .find((x) => x);
          return s || "";
        };
        let cmd = null;
        for (let i = work.rows.length - 1; i >= 0; i -= 1) {
          // NOT A REPLAYED ONE. Attaching replays the transcript, so the "last command" was
          // whatever this conversation did yesterday — and with the dots on it, a dead bot sat
          // there narrating old work as though it were happening now.
          if (work.rows[i].kind === "tool" && !work.rows[i].replay) {
            cmd = work.rows[i];
            break;
          }
        }
        // THE LAST THING SAID, UP TO THREE LINES — his ask: "it can show more than one line."
        const firstLines = (t, n = 3) =>
          String(t || "")
            .split("\n")
            .map((x) => x.trim())
            .filter((x) => x)
            .slice(0, n)
            .join("\n");
        // STALE IS NOT CURRENT. The brief showed the last sentence of the PREVIOUS turn as if it
        // were this one — he sends a message, the agent starts, and the display keeps quoting an
        // answer to something else with nothing saying so. His words: "it will say something
        // that's stale — your last thing." A sentence from before his latest message is dropped
        // while a new turn is cooking; the cooking line stands in for it until this turn speaks.
        let turnStart = 0;
        for (let i = work.rows.length - 1; i >= 0; i -= 1) {
          if (work.rows[i].kind === "mine" && !work.rows[i].replay) { turnStart = work.rows[i].ts || 0; break; }
        }
        const lastSaid = saidRows.length ? saidRows[saidRows.length - 1] : null;
        const sayStale = !!(lastSaid && sessionCooking && (lastSaid.ts || 0) < turnStart);
        const say = lastSaid && !sayStale ? firstLines(lastSaid.text) : "";
        const cmdStale = !!(cmd && sessionCooking && cmd.state !== "running" && (cmd.ts || 0) < turnStart);
        return {
          say,
          cmd: cmd && !cmdStale ? cmd.summary || cmd.tool : "",
          // A finished command is history; one still running is what it is doing NOW, and the
          // difference is the whole reason to show it.
          running: !!(cmd && cmd.state === "running"),
          kind: cmd && cmd.sv ? "sv" : "sh",
        };
      })()
    : null;
  // A BRIEF IS A LIVE THING OR IT IS NOTHING. His catch, about autobot's bot: *"I know he's not
  // cooking. There's no message. So why the fuck are they showing a message for him?"* — and he was
  // right: a bot with an attached-but-idle conversation drew the last thing that conversation ever
  // said, with dancing dots on it, forever. That is the stale-status bug wearing a new hat, and this
  // app has now shipped it five times. The brief exists ONLY while the session is actually working;
  // idle with replies waiting is the message display's job, and idle with nothing is NOTHING.
  const hasBrief = !!(sessionCooking && brief && (brief.say || brief.cmd));
  // UNATTACHED, THERE IS NOTHING TO PREVIEW. The room is no longer in the panel, so previewing its
  // messages offered him a door into a conversation that would not be there when he opened it.
  const peekUnread = attached ? sessionUnread : 0;
  // THE NOW-LINE: the closed chat's controls (his ask — *"I should still be able to see what's
  // speaking, and stop it, and that goes for the hovering chat too"*). Speaking → the queue line
  // with its transport; cooking → the cooking row with its stop. Null when neither is live, so the
  // box that holds it is never drawn empty. Clicks inside must not open the chat — the peek it may
  // sit in opens on click, and a press on stop is not a request to open anything.
  // ONLY THIS PROJECT'S READINGS COUNT — the queue is shared by every chat in the window, and the
  // match is EXACT: an unlabelled reading is nobody's, not everybody's (his catch — it was drawing
  // on autobot's bubble while systemview-test was the one talking).
  const mine = (it) => !!it && it.scope === projectCode;
  const speechLive = !!(mine(speechQ.playing) || (speechQ.waiting && speechQ.waiting.some(mine)));
  // SPEAKING, RIGHT NOW — the hovering bot wears a ring while this is true (his design: *"if you're
  // speaking you should pop out… borders that make it eye-catching"*). Paused is not speaking.
  const speakingNow = mine(speechQ.playing) && !speechQ.playing.paused;
  // THE VOICE ONLY. The stop for cooking rides the peek's own cooking line (StatusLine's `onStop`) —
  // a second cooking line here just to carry a stop was the "two cooking lines" he kept seeing.
  const nowLine = !open && speechLive ? (
    <div className={`${CLASSNAME}__now`} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {/* the one-row form in both homes — in the peek docked, under the bubble hovering */}
      <SpeechLine scope={projectCode} compact />
    </div>
  ) : null;
  // THE PEEK SHOWS ONLY WHEN IT HAS SOMETHING TO SAY. It was gated on `p.status` being truthy while
  // the lines inside were filtered for being blank — so a status that was present but EMPTY opened
  // an empty bubble and parked it at the top of his screen while nothing was happening. One list,
  // computed once, decides both whether to show and what to draw; there is no way for those two to
  // disagree now.
  const roomLines = (p.statuses && p.statuses.length ? p.statuses : [{ as: p.statusAs, text: p.status }])
    .filter((s) => s && String(s.text || "").trim());
  // ONE ANSWER TO "IS THERE ANYTHING TO SHOW". Every branch inside the bubble reads from this list,
  // and so does the gate that decides whether to draw it at all.
  // A READING IS A REASON FOR THE PEEK TO EXIST — the voice row lives inside it, and an idle chat
  // being read aloud had no peek, so minimised it had nowhere to show the queue (his test).
  const peekHas = hasBrief || sessionCooking || peekUnread > 0 || roomLines.length > 0 || speechLive;
  // A LIVE READING IS NEVER HIDDEN (his rule, 2026-10-29: "the voice box shows normally — when
  // the chat is closed, where's the voice box?"). `animating` folds everything else out of the
  // way during an errand, but the voice box answers to its own rule: voice playing + chat closed
  // → the box is there, with its stop and its skip — ESPECIALLY while the bot is out touring.
  const peekShowing = !open && (listening || speechLive || (!animating && peekHas));
  const iconsLeft = peekShowing && leftHalf;
  // The docked pill is 150px centred under a 46px bubble, so near either edge half of it lands off
  // screen — which is what you saw as the cooking line "going under the agent" in the corner.
  // Nudge it back inside. It still hangs under the bot, just not dead centre.
  const peekShift = (() => {
    if (!docked || !pos) return 0;
    // The reading thread is wider than the status pill — measure the one that's actually showing.
    const half = (!p.status && unread > 0 ? 300 : 150) / 2;
    const left = pos.x + 23 - half;
    const right = pos.x + 23 + half;
    if (left < DOCK_EDGE) return DOCK_EDGE - left;
    if (right > window.innerWidth - DOCK_EDGE) return window.innerWidth - DOCK_EDGE - right;
    return 0;
  })();
  // ONE ROW, IN HIS ORDER: chat, links, TV, board. Each side panel starts after whatever is ahead of
  // it, so opening all four reads left to right instead of piling on the same spot — which is why
  // the board looked like it couldn't be up at the same time as the TV: it was, directly on top of it.
  const LINKS_W = 300;
  // THE ROW IS A FLEX ROW NOW (his ask: "can they all be in an invisible horizontal scroll?").
  // `after()` used to place every panel by hand — an absolute `left` summed from the widths of
  // whatever was open ahead of it — which is a flex row done with arithmetic, and one that hung
  // off the screen edge. The anchor lays them out (CSS `order` keeps his sequence: chat, links,
  // TV, board, commands, codebase), caps itself at the viewport, and scrolls sideways with the
  // bar hidden. Kept as a no-op so the call sites read the same; the offsets are the row's now.
  const after = () => ({});
  // How wide the row may be before it scrolls: from the bot to the screen edge on the side it
  // opens toward. Measured off the bot itself; a bot that has not been placed yet gets the width.
  // THE ROW IS THE FULL SCREEN, WHEREVER THE BOT IS (his rule: "the agent is not the edge — it
  // should disappear in the corners regardless"). Floating, the row is pinned to the viewport,
  // corner to corner, at the bot's height; the first panel starts at the bot's x (padding), and
  // everything scrolls edge to edge. Past the middle the row runs leftward from the bot instead.
  // ONE RULE, FLOATING OR DOCKED (his catch: the dock's row was on its own rule and did not
  // scroll). Docked, the row starts beside the strip, a little lower so the name's icon row has
  // room; otherwise identical.
  // NO LAG (his catch: the bot "bouncing" above its panel while dragged). A row pinned by a
  // MEASURED rectangle is always one frame behind the bot; anchored inside the bot with the bot's
  // own `pos` — the same number, the same render — they move as one. The row is still a full
  // screen wide: it starts at the screen's left edge (`-pos.x` from the bot) and its padding puts
  // the first panel at the bot.
  const rowStyle = (() => {
    // Embedded fills its host via the stylesheet (.agent-chat--embedded …); emit NO inline
    // positioning, because an inline style outranks every class rule and would re-float the panel
    // (RFC-080 slice 3/4 — measured: an inline top:calc(100%+10px)/width:100vw here put the
    // composer offscreen at y=1320 no matter how the embedded class rules were written).
    if (embedded) return undefined;
    if (inNav) return undefined;
    const r = rootRef.current && rootRef.current.getBoundingClientRect();
    if (inRail) {
      if (!r) return undefined;
      return { position: "fixed", left: 0, right: 0, top: r.top + 44 - 30, margin: 0, paddingLeft: Math.max(0, r.right + 14), paddingRight: 0 };
    }
    const x = pos ? pos.x : r ? r.left : 0;
    const w = r ? r.width : 60;
    return {
      position: "absolute",
      top: "calc(100% + 10px)",
      left: -x,
      right: "auto",
      width: "100vw",
      // The box has 30px of padding above for the panels' shadow; pull it back so the panels sit
      // 10px under the bot, not 40 (his catch: "so much further down").
      margin: "-30px 0 0 0",
      paddingLeft: flip ? 0 : Math.max(0, x),
      paddingRight: flip ? Math.max(0, window.innerWidth - x - w) : 0,
    };
  })();
  const linksAhead = linksOpen ? LINKS_W + 10 : 0;
  const boardAhead = linksAhead + (tvOpen && tv ? tvSize.w + 10 : 0);
  const cbAhead = boardAhead + (boardOpen ? boardSize.w + 10 : 0);
  const fvAhead = cbAhead + (cbOpen ? cbSize.w + 10 : 0);
  // THE HOVERING FILE VIEWER FITS ANY HOST (RFC-080 step 5): cap its height to the room below the
  // bot so it never runs past the viewport bottom, however short the host window is. Measured off
  // the bot's own rect — the same source rowStyle uses — not by shrinking the component's layout.
  const fvCap = (() => {
    if (typeof window === "undefined") return fvSize.h;
    const r = rootRef.current && rootRef.current.getBoundingClientRect();
    const top = r ? r.bottom + 10 : 150;
    return Math.max(260, window.innerHeight - top - 16);
  })();
  // The project's own services, which is all a single card needs.
  const myServices = (connectedServices || []).filter((s) => s.projectCode === projectCode);
  const body = (
    <div
      ref={rootRef}
      className={`${CLASSNAME} ${topHalf ? `${CLASSNAME}--top` : ""} ${leftHalf ? `${CLASSNAME}--left` : ""} ${flip && !inRail ? `${CLASSNAME}--flipx` : ""} ${docked ? `${CLASSNAME}--docked` : ""}${saying ? ` ${CLASSNAME}--errand` : ""}${speakingNow ? ` ${CLASSNAME}--speaking` : ""}${iconsLeft ? ` ${CLASSNAME}--iconsleft` : ""}${inNav ? ` ${CLASSNAME}--innav` : ""}${inRail ? ` ${CLASSNAME}--rail` : ""}${railOpen ? ` ${CLASSNAME}--rail-open` : ""}${railSeat ? ` ${CLASSNAME}--rail-fixed` : ""}${overDock ? ` ${CLASSNAME}--overdock` : ""}${embedded ? ` ${CLASSNAME}--embedded` : ""}${hostedMode ? ` ${CLASSNAME}--hosted` : ""}${!isHolder ? ` ${CLASSNAME}--muted` : ""}`}
      style={
        embedded
          ? undefined
          : inNav
            ? undefined
            : inRail
              ? railSeat
                ? { zIndex: z, position: "fixed", top: railSeat.top, left: railSeat.left }
                : { zIndex: z }
              : style
      }
      // Touch any part of a bot — its bubble, panel, or TV — and it comes to the FRONT (his
      // ask: "if I click on it, I'm trying to be in that chat").
      onPointerDownCapture={bringToFront}
      data-lease-muted={!isHolder ? "1" : undefined}
    >
      {/* RFC-083 — "muted here": this agent holds its voice in another window. The conversation is
          live and readable; only speaking and presence are the holder's. Minimal on purpose — the
          exact look is Odion's aesthetic call. "promoted" means the previous holder's window died. */}
      {!isHolder ? (
        <div className={`${CLASSNAME}__muted-note`} title="This agent is speaking in another window; here it is listening." aria-live="polite">
          🔇 muted here{leaseReason === "promoted" ? " · took over here" : ""}
        </div>
      ) : null}
      {/* The anchor also stands up for the COLLECTOR alone — the links table opens from the closed
          bot now, so it can't live behind the panel being open. */}
      {(open || linksOpen || boardOpen || cbOpen || cmdsOpen || fileView || (tvOpen && tv)) && (
        <div className={`${CLASSNAME}__panel-anchor`} style={rowStyle}>
        {/* THE CODEBASE PANEL — the real card, not a copy of it: same tree, same git, same terminal
            section, rendered here when the navigator is put away. Opening a file from it goes
            through the same event a `:file` chip uses, so the centre behaves identically. */}
        {cbOpen && (
          <div
            data-sv="codebase"
            className={`${CLASSNAME}__tv ${CLASSNAME}__cbpanel`}
            style={{ width: cbSize.w, height: cbSize.h, ...after(cbAhead) }}
          >
            <ResizeBorder start={cbResize} onReset={cbReset} />
            <div
              className={`${CLASSNAME}__tv-head ${CLASSNAME}__tv-head--grab`}
              title="Drag to move · double-click to toggle size"
              onPointerDown={onBotPointerDown}
              // THE HEADER IS THE OBVIOUS TARGET. The size toggle lived only on the 6px resize
              // borders, so double-clicking the bar you actually grab did nothing at all — the
              // feature was there and unreachable.
              onDoubleClick={cbReset}
            >
              <span className={`${CLASSNAME}__tv-badge ${CLASSNAME}__cbpanel-badge`}>{"</>"}</span>
              <span className={`${CLASSNAME}__tv-title`}>{projectCode}</span>
              <button
                type="button"
                className={`${CLASSNAME}__close`}
                title="Put the codebase away"
                onClick={() => setCbOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className={`${CLASSNAME}__cbpanel-body`}>
              <CodebaseNav
                connectedServices={myServices}
                projectCode={projectCode}
                openFile={null}
                // ADDRESSED TO THIS CHAT. Clicking a file in the panel a chat is carrying is not
                // a request to the window — it opened the tree, it has a card to put the file in,
                // and the centre adding a tab for it is the "it also affects the real document"
                // he reported. The address is what stops that; `handled` could not, because this
                // event is dispatched ON `window` and listeners there run in registration order
                // (atoms/openTarget.js carries the measurement).
                onOpenFile={(detail) =>
                  detail &&
                  window.dispatchEvent(
                    new CustomEvent("sv:openFileInNav", {
                      detail: takesFiles ? { ...detail, to: instanceId } : detail,
                    }),
                  )
                }
                theme={appDark ? "dark" : "light"}
                showHelp={false}
                reveal={cbReveal}
                // THIS PANEL IS DRAWN BY THE AGENT, so the agent must not dock into it. The card
                // renders a slot for a docked agent and the agent portals itself in — fine in the
                // side nav, circular here, and the rest of the card does not survive the move. It
                // is why the two projects with a live agent were the two missing the git bar.
                allowDock={false}
              />
            </div>
          </div>
        )}
        {/* THE HOVERING FILE VIEWER (RFC-080) — a file clicked in a floating chat opens HERE, in the
            chat's own card, through the same CodePane the window's centre uses. This is what frees the
            surface from the window: the file no longer needs a page pane to land in, so it travels to
            any host. Mirrors the TV — floating, a report hovers; now so does a file. */}
        {fileView && (
          <div
            data-sv="fileview"
            className={`${CLASSNAME}__tv ${CLASSNAME}__cbpanel`}
            style={{ width: fvSize.w, height: Math.min(fvSize.h, fvCap), maxHeight: fvCap, ...after(fvAhead) }}
          >
            <ResizeBorder start={fvResize} onReset={fvReset} />
            <div
              className={`${CLASSNAME}__tv-head ${CLASSNAME}__tv-head--grab`}
              title="Drag to move · double-click to toggle size"
              onPointerDown={onBotPointerDown}
              onDoubleClick={fvReset}
            >
              <span className={`${CLASSNAME}__tv-badge ${CLASSNAME}__cbpanel-badge`}>{"</>"}</span>
              <span className={`${CLASSNAME}__tv-title`}>{String(fileView.path || "").split("/").pop() || fileView.path}</span>
              <button
                type="button"
                className={`${CLASSNAME}__close`}
                title="Close this file"
                onClick={() => setFileView(null)}
              >
                ✕
              </button>
            </div>
            <div className={`${CLASSNAME}__cbpanel-body`}>
              <CodePane file={fileView} onClose={() => setFileView(null)} />
            </div>
          </div>
        )}
        {/* THE BOARD. Plain and his: type, it saves itself, it is still there tomorrow. Markdown,
            so anything he pastes or writes can be a real block later — but nothing here renders it,
            because a notepad that reformats what you typed while you type is not a notepad. */}
        {((cmdsOpen && !inNav) || inDockTab("cmds")) && attached && (() => {
          const SLASH = SLASH_COMMANDS;
          // The receipt that arrived for THIS press — newest command row stamped after the send.
          const fresh = cmdRun
            ? [...work.rows].reverse().find((r) => r.kind === "cmdret" && (r.ts || 0) >= cmdRun.at - 1000)
            : null;
          const run = (cmd) => {
            setCmdRun({ cmd, at: Date.now() });
            work.send(cmd);
          };
          const tab = inDockTab("cmds");
          const el = (
            <div
              className={`${CLASSNAME}__board ${CLASSNAME}__cmds`}
              // AS TALL AS THE CHAT, ITS OWN WIDTH — height follows the chat (his ask: "match the
              // LENGTH of the input"); the width is the panel's own. Pulled, it carries its offset.
              style={tab ? { width: "100%", height: "100%" } : inNav ? { width: "auto", height: Math.max(380, size.h) } : { width: 360, height: size.h, ...after(boardAhead) }}
            >
              <ResizeBorder start={cmdsPull} onReset={panelReset} zones={CMDS_ZONES} />
              <div
                className={`${CLASSNAME}__board-head ${CLASSNAME}__tv-head--grab`}
                title="Drag to move"
                onPointerDown={onBotPointerDown}
              >
                <span className={`${CLASSNAME}__tv-badge`}>/</span>
                <span className={`${CLASSNAME}__board-title`}>commands</span>
                <button type="button" className={`${CLASSNAME}__board-x`} title="Put it away" onClick={() => setCmdsOpen(false)}>
                  ✕
                </button>
              </div>
              <div className={`${CLASSNAME}__cmds-list`}>
                {SLASH.map((c) => (
                  <button
                    key={c.cmd}
                    type="button"
                    className={`${CLASSNAME}__cmds-item${cmdRun && cmdRun.cmd === c.cmd ? ` ${CLASSNAME}__cmds-item--on` : ""}`}
                    title={c.what}
                    onClick={() => run(c.cmd)}
                  >
                    <code>{c.cmd}</code>
                    <span>{c.what}</span>
                  </button>
                ))}
              </div>
              <div className={`${CLASSNAME}__cmds-out`}>
                {!cmdRun ? (
                  <div className={`${CLASSNAME}__cmds-empty`}>pick one — it runs now and shows here</div>
                ) : cmdRun.local && !usage ? (
                  <div className={`${CLASSNAME}__cmds-empty`}><span className={`${CLASSNAME}__interim-dot`} /> asking the CLI…</div>
                ) : cmdRun.local && usage ? (
                  // USAGE, DRAWN AS METERS — his ask from the start: *"a nice display for commands
                  // like that… it should be showing nice bars."* Each limit is its own meter with
                  // the reset time under it, in the context ruler's colour language (calm, amber
                  // past 75, red past 90). The "what's contributing" lines follow as plain text.
                  <div className={`${CLASSNAME}__usage`}>
                    <div className={`${CLASSNAME}__usage-asof`}>as of {new Date(usage.ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div>
                    {/* STAT TILES WITH METERS. The fill carries severity — accent, then warning past
                        75, critical past 90 — and severity never rides color alone: past the
                        thresholds the tile says so in words beside the number. The unfilled track
                        is a lighter step of the same ramp so the whole bar reads as one state.
                        Values are proportional figures (a display-size number in tabular digits
                        looks loose); the reset time sits under each bar in secondary ink. */}
                    {/* THE BAR'S SETTINGS — toggles in the app's own chip style rather than the
                        browser's checkboxes (his: "the default checkbox is a little clunky"), and a
                        second row picking which meter the bar's fill follows. */}
                    <div className={`${CLASSNAME}__usage-prefs`}>
                      <span className={`${CLASSNAME}__usage-prefs-label`}>on the bar</span>
                      {[["session", "session"], ["week", "week"], ["fable", "Fable"], ["ctx", "context"], ["tokens", "tokens"], ["cost", "cost"]].map(([k, name]) => (
                        <button
                          key={k}
                          type="button"
                          className={`${CLASSNAME}__usage-pref${barPrefs[k] ? ` ${CLASSNAME}__usage-pref--on` : ""}`}
                          onClick={() => setBarPref(k, !barPrefs[k])}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    <div className={`${CLASSNAME}__usage-prefs`}>
                      <span className={`${CLASSNAME}__usage-prefs-label`}>fill follows</span>
                      {[["auto", "highest"], ["session", "session"], ["week", "week"], ["fable", "Fable"]].map(([k, name]) => (
                        <button
                          key={k}
                          type="button"
                          className={`${CLASSNAME}__usage-pref${barPrefs.fill === k ? ` ${CLASSNAME}__usage-pref--on` : ""}`}
                          onClick={() => setBarPref("fill", k)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    <div className={`${CLASSNAME}__usage-prefs`}>
                      <span className={`${CLASSNAME}__usage-prefs-label`}>resets as</span>
                      {[["date", "date"], ["countdown", "countdown"]].map(([k, name]) => (
                        <button
                          key={k}
                          type="button"
                          className={`${CLASSNAME}__usage-pref${barPrefs.resets === k ? ` ${CLASSNAME}__usage-pref--on` : ""}`}
                          onClick={() => setBarPref("resets", k)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    {usage.bars.map((bar) => {
                      const tone = bar.pct >= 90 ? "due" : bar.pct >= 75 ? "warn" : "";
                      const word = tone === "due" ? "at the limit" : tone === "warn" ? "high" : "";
                      return (
                        <div key={bar.label} className={`${CLASSNAME}__usage-row${tone ? ` ${CLASSNAME}__usage-row--${tone}` : ""}`}>
                          <div className={`${CLASSNAME}__usage-head`}>
                            <span className={`${CLASSNAME}__usage-label`}>{bar.label.replace(/^week · /, "week — ")}</span>
                            <span className={`${CLASSNAME}__usage-value`}>
                              {word && <span className={`${CLASSNAME}__usage-word`}>{tone === "due" ? "⚠" : "▲"} {word}</span>}
                              <span className={`${CLASSNAME}__usage-pct`}>{bar.pct}<span className={`${CLASSNAME}__usage-unit`}>%</span></span>
                            </span>
                          </div>
                          <div className={`${CLASSNAME}__usage-meter`} role="meter" aria-valuenow={bar.pct} aria-valuemin={0} aria-valuemax={100} aria-label={bar.label}>
                            <div className={`${CLASSNAME}__usage-fill`} style={pctStyle(bar.pct)} />
                          </div>
                          {bar.resets && <div className={`${CLASSNAME}__usage-resets`} title={`resets ${bar.resets}`}>resets {resetFace(bar.resets, /^session/i.test(bar.label) ? "session" : "week")}</div>}
                        </div>
                      );
                    })}
                    <div className={`${CLASSNAME}__usage-notes`}>
                      {String(usage.text).split("\n").filter((l) => l.trim() && !/^\s*Current /.test(l) && !/^You are currently/.test(l)).map((l, i) => (
                        <div key={i} className={/^\S/.test(l) ? `${CLASSNAME}__usage-note-head` : `${CLASSNAME}__usage-note`}>{l.trim()}</div>
                      ))}
                    </div>
                  </div>
                ) : fresh ? (
                  <Feed rows={[fresh]} />
                ) : (
                  <div className={`${CLASSNAME}__cmds-empty`}>
                    <span className={`${CLASSNAME}__interim-dot`} /> running {cmdRun.cmd}…
                  </div>
                )}
              </div>
            </div>
          );
          return tab ? createPortal(el, dockTabSlot) : el;
        })()}
        {boardOpen && !inNav && (
          <div
            className={`${CLASSNAME}__board`}
            style={{ width: boardSize.w, height: boardSize.h, ...after(boardAhead) }}
          >
            <ResizeBorder start={boardResize} onReset={boardReset} />
            {/* THE HEADER IS STILL THE HANDLE — dragging it moves the bot and everything hanging
                off it, so the board travels with the rest instead of being the one panel you
                cannot move. The content itself lives in organisms/Board now; docked, there is no
                panel at all — navPick routes 📋 to the centre's board tab. */}
            {/* THE PANEL THAT ACTUALLY CRASHED (twice, 2026-10-19: a status tooltip read `.by` on
                a card with no account). It renders his own raw text in a dozen shapes, so it is the
                likeliest thing in the chat to throw — and a throw here must cost him the board, not
                the conversation beside it. */}
            <ErrorBoundary label="The board">
              <Board
                projectCode={projectCode}
                headerDrag={{ onPointerDown: onBotPointerDown, onDoubleClick: boardReset }}
                onClose={() => setBoardOpen(false)}
                onHandToChat={(handed) => {
                  setInput((cur) => (cur ? `${cur}\n${handed}` : handed));
                  setOpen(true);
                  openRef.current = true;
                }}
              />
            </ErrorBoundary>
          </div>
        )}
        {/* THE TV — the show-and-tell surface beside the panel: one show at a time (the Canvas
            model), interactive markdown through the one renderer, full-border resizable.
            It stands on its own too: picking a show out of the links table with the chat closed
            has to actually put it ON, not shuffle the table sideways to make room for nothing. */}
        {/* A CONTROL MUST NEVER HAVE A STATE THAT DRAWS NOTHING. Open with nothing to show used to
            render literally nothing — no frame, no message — while the button flipped to "Close the
            TV". So it looked broken, twice: once when it did nothing, again when the second click
            silently closed the thing that was never on screen. An empty TV is a fine thing to be;
            an invisible one is not. It says it is empty and how to fill it. */}
        {tvOpen && !tv && !inNav && (
          <div
            className={`${CLASSNAME}__tv ${CLASSNAME}__tv--empty`}
            style={{ width: tvSize.w, height: 120 }}
          >
            <div className={`${CLASSNAME}__tv-empty-line`}>nothing on the TV yet — pick a report</div>
            {/* THE LIST, NOT A CLI LESSON — his call ("so we don't have to go through this
                ceremony"): an empty TV in a room with reports on the nav was teaching him a show
                command instead of offering the reports. Same picker, same rows, same delete. */}
            {tvPickerEl}
            <button
              type="button"
              className={`${CLASSNAME}__tv-empty-close`}
              onClick={() => setTvOpen(false)}
            >
              close
            </button>
          </div>
        )}
        {tvOpen && tv && !inNav && (
          <div
            data-sv="tv"
            ref={tvElRef}
            className={`${CLASSNAME}__tv`}
            style={{
              width: inNav ? "auto" : tvSize.w,
              ...after(linksAhead), // after the links list when that is up
              // FLEX BY DEFAULT, WITH A MAX — NOT A FIXED BOX. Until you size it yourself the height
              // is whatever the show needs: a two-line show is a two-line box. It grows with the
              // content up to the chat's height and scrolls inside past that. The cap governs the
              // AUTOMATIC size only; drag it and your number wins, over the cap included.
              ...(tvSized
                ? { height: tvSize.h }
                : { height: "auto", maxHeight: Math.min(size.h, window.innerHeight - 40) }),
              ...(tvDrag.off.x || tvDrag.off.y
                ? { transform: `translate(${tvDrag.off.x}px, ${tvDrag.off.y}px)` }
                : {}),
            }}
          >
            <ResizeBorder start={tvResize} onReset={tvReset} />
            {/* Drag the header to move the TV; double-click it for natural size AND back to its
                anchored spot beside the chat (one gesture undoes both kinds of fiddling). */}
            <div
              className={`${CLASSNAME}__tv-head ${CLASSNAME}__tv-head--grab`}
              title="Drag to move · double-click to toggle size and reset position"
              onPointerDown={tvDrag.onPointerDown}
              onDoubleClick={() => {
                tvReset();
                tvDrag.reset();
              }}
            >
              <span className={`${CLASSNAME}__tv-badge`}>📺</span>
              {/* THE TITLE IS THE PICKER, same as the reports tab: every show this room has ever
                  had is one click away, so a show that scrolled out of the thread isn't lost. */}
              <button
                type="button"
                className={`${CLASSNAME}__tv-title ${CLASSNAME}__tv-title--pick`}
                title="Pick a show"
                onPointerDown={(e) => e.stopPropagation()} // the header drags; the picker doesn't
                onClick={(e) => {
                  e.stopPropagation();
                  setTvPick((v) => !v);
                }}
              >
                {tv.label || "show"}
                <span className={`${CLASSNAME}__tv-caret`}>▾</span>
              </button>
              {showWhen(tv.ts) && (
                <button
                  type="button"
                  className={`${CLASSNAME}__tv-when`}
                  title={`${new Date(tv.ts).toLocaleString()} — click to switch`}
                  onPointerDown={(e) => e.stopPropagation()} // the header drags; this doesn't
                  // ...and two quick flips must not reach the header's double-click, which resets
                  // the TV's size and position. Switching a stamp back and forth is exactly the
                  // gesture that would trigger it.
                  onDoubleClick={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWhenAbs((v) => {
                      try {
                        localStorage.setItem("sv.tvWhenAbs", String(!v));
                      } catch {}
                      return !v;
                    });
                  }}
                >
                  {whenAbs ? showWhenAbs(tv.ts) : showWhen(tv.ts)}
                </button>
              )}
              {/* TAKE IT WITH YOU (his ask). A report is a document now, and the documents section
                  reads documents by path — so "put this on the big screen" is one press: point the
                  centre at the same file and close the TV behind it, the same hand-off a file chip
                  already does. Nothing is staged and nothing is copied; rdoc reads the file. */}
              {tvDocPath && (
                <button
                  type="button"
                  className={`${CLASSNAME}__tv-doc`}
                  title="Open this report in the documents section"
                  onPointerDown={(e) => e.stopPropagation()} // the header drags; this doesn't
                  onDoubleClick={(e) => e.stopPropagation()} // …and never resets the TV
                  onClick={(e) => {
                    e.stopPropagation();
                    // NOT ON THE CODE PAGE? The side panel is the landing (his rule: the panel
                    // shows up on every page -- reading one doc never costs the page you're on).
                    // The event opens the panel even when it's closed; `handled` says a panel
                    // answered, and only silence falls through to the navigate below.
                    if (!window.location.pathname.startsWith("/specs/")) {
                      const detail = { projectCode, path: tvDocPath, language: "markdown" };
                      window.dispatchEvent(new CustomEvent("sv:openFileInNav", { detail }));
                      if (detail.handled) {
                        setTvOpen(false);
                        if (endErrandRef.current) endErrandRef.current(true);
                        return;
                      }
                    }
                    const p = new URLSearchParams(window.location.search);
                    p.set("tab", "reports");
                    p.set("rdoc", tvDocPath);
                    p.delete("help");
                    // A REPORT BELONGS TO A PROJECT, and so do the file params sitting in the URL.
                    // Landing on this project's page while `file`/`fproj`/`fsvc` still point at
                    // another one leaves the nav showing a foreign file beside the report — which is
                    // what "my reports are not being transferred properly" looks like from outside.
                    if (p.get("fproj") && p.get("fproj") !== projectCode)
                      ["file", "fproj", "fsvc", "flang", "flines", "fside", "fmachine"].forEach((k) => p.delete(k));
                    const pathname = window.location.pathname.startsWith(`/specs/${projectCode}`)
                      ? window.location.pathname
                      : `/specs/${projectCode}`;
                    go({ pathname, search: `?${p.toString()}` });
                    setTvOpen(false);
                    if (endErrandRef.current) endErrandRef.current(true);
                  }}
                >
                  📄
                </button>
              )}
              <button
                type="button"
                className={`${CLASSNAME}__close`}
                title="Close the TV — any show line in the chat brings it back"
                // Closing the TV closes the gesture pointing at it, right here rather than a beat
                // later off a watcher — otherwise the connector line is left anchored to something
                // that no longer exists and shoots off across the screen.
                onClick={() => {
                  setTvOpen(false);
                  if (endErrandRef.current) endErrandRef.current(true);
                }}
              >
                ✕
              </button>
            </div>
            {tvPickerEl}
            <div className={`${CLASSNAME}__tv-body`}>
              {/* The TV is INTERACTIVE-COMPLETE — and clicks are SILENT (his flow: "when I'm
                  done I'll jump back in the chat and say I responded"). Every interaction
                  writes the clicked-up show to the hub's TV-state file quietly — no chat echo
                  per click — and the agent reads the answers from there when he announces.
                  A writable surface also means right-click works here. */}
              <Markdown
                dark={appDark}
                scope={{ projectCode }}
                commentKey={`tv-${projectCode}`}
                onSourceChange={(next) => {
                  setTv((cur) => (cur ? { ...cur, text: next } : cur));
                  // a document-backed report saves to the DOCUMENT. His answers then
                  // outlive the room: compaction, a hidden record, a re-push, none of them can
                  // reach them. Records that predate this still write through the hub.
                  //
                  // THE PATH IS LOOKED UP, NOT ONLY REMEMBERED. Relying on what openShow stored
                  // meant a TV opened before this shipped (or restored by any other route) had no
                  // path, so his answers went to the record and the DOCUMENT stayed behind — he
                  // opened the file and found four of his replies missing. Ask the show record.
                  const rec = shows.find((m) => m.id === tv.id);
                  const docPath = tv.path || (rec && rec.args && (rec.args.path || (rec.args.report && reportPathFor(rec.args.report))));
                  if (docPath && projPluginRef.current) {
                    // G-129 — THIS WAS THE ONE WRITE IN THE WINDOW WHERE A REFUSAL WOULD HAVE BEEN
                    // LITERALLY INVISIBLE: a whole-document write with `.catch(() => {})` on it, from
                    // a surface he presses in, so a save that lost somebody's paragraph and a save
                    // that landed were the same silence. There is nothing to MERGE here — the
                    // content is arbitrary markdown rather than a card list or a reply thread — so
                    // the honest repair is the refusal, and the refusal has to be SAID. A conflict
                    // is a failure, not a click: his "clicks are SILENT" is about not echoing every
                    // press into the chat, and it was never about swallowing a lost write.
                    const base =
                      tvBaseRef.current.path === docPath ? tvBaseRef.current.text : tv.text;
                    projPluginRef.current
                      .writeFile({ path: docPath, content: next, base })
                      .then((res) => {
                        if (res && res.conflict) {
                          raiseError(
                            "Your answer was held — that document changed",
                            "Someone else (or an agent) wrote this document after the TV read it, so your edit was held instead of overwriting theirs. Reopen the show to pick up their version, then answer again.",
                          );
                          return;
                        }
                        tvBaseRef.current = { path: docPath, text: next };
                        // The record's fallback copy tracks the document while it still exists, so
                        // the two can never show different versions of the same report again — AND
                        // IT IS ONLY WRITTEN ON A WRITE THAT SURVIVED. Stamping it after a refused
                        // document write is what would put the record and the document back into
                        // disagreement, which is the thing this fallback exists to prevent.
                        SystemView.chatSetTv(projectCode, {
                          chat,
                          state: { id: tv.id, label: tv.label || "show", text: next },
                        }).catch(() => {});
                      })
                      .catch(() => {});
                    return;
                  }
                  SystemView.chatSetTv(projectCode, {
                    chat,
                    state: { id: tv.id, label: tv.label || "show", text: next },
                  }).catch(() => {});
                }}
              >
                {tv.text}
              </Markdown>
            </div>
          </div>
        )}
        {/* THE COLLECTOR (his ask: "I want that link again") — ONE list, newest first, of every
            openable thing dropped in this conversation: reference chips, plain links, pushed
            reports. His rule for it: *"if you send me something, I don't have to go back up the
            chat to find it. On the top is the latest link or anything you dropped."* A lens over
            the session and the room — no new storage. Slides beside the TV when both are open. */}
        {(() => {
          // THE COLLECTOR IS A DOCUMENT WHEN DOCKED — same portal, same ruling as the chat.
          const tab = inDockTab("links");
          if (!(tab || (linksOpen && !inNav))) return null;
          const el = (
          <div
            data-sv="links"
            className={`${CLASSNAME}__tv ${CLASSNAME}__links`}
            style={inDockTab("links") ? { width: "100%", height: "100%" } : {
              width: inNav ? "auto" : LINKS_W,
              height: Math.min(inNav ? 420 : 480, window.innerHeight - 120),
              // First out of the chat — the TV and the board start after it.
              ...after(0),
              ...(linksDrag.off.x || linksDrag.off.y
                ? { transform: `translate(${linksDrag.off.x}px, ${linksDrag.off.y}px)` }
                : {}),
            }}
          >
            <div
              className={`${CLASSNAME}__tv-head ${CLASSNAME}__tv-head--grab`}
              title="Drag to move · double-click to put it back"
              onPointerDown={linksDrag.onPointerDown}
              onDoubleClick={linksDrag.reset}
            >
              <span className={`${CLASSNAME}__tv-badge`}>🔗</span>
              <span className={`${CLASSNAME}__tv-title`}>links</span>
              <button
                type="button"
                className={`${CLASSNAME}__close`}
                title="Close"
                onClick={() => {
                  setLinksOpen(false);
                  if (endErrandRef.current) endErrandRef.current(true);
                }}
              >
                ✕
              </button>
            </div>
            <input
              className={`${CLASSNAME}__links-filter`}
              placeholder="filter…"
              value={linkQ}
              onChange={(e) => setLinkQ(e.target.value)}
            />
            <div className={`${CLASSNAME}__links-body`}>
              {collected.length === 0 ? (
                <div className={`${CLASSNAME}__links-empty`}>
                  {linkQ ? "nothing matches" : "nothing has been dropped in this conversation yet"}
                </div>
              ) : (
                // EVERY ROW IS ONE OPENABLE THING. Report rows are gone — the TV's own header
                // lists every report and picking one there is fewer steps than hunting it here.
                // And the chips are wrapped in the SAME scope the chat bubbles get: FileLink reads
                // `useMarkdownScope()` for its project, so rendered outside a provider every chip
                // in this panel resolved to no project and clicking one did nothing at all.
                <MarkdownScopeProvider value={{ projectCode, chat }}>
                  {collected.map((e) => (
                    <div key={e.id} className={`${CLASSNAME}__links-item`}>
                      <span className={`${CLASSNAME}__links-chips`}>{linkChip(e)}</span>
                      <span className={`${CLASSNAME}__links-time`}>{rowWhen(e.ts)}</span>
                    </div>
                  ))}
                </MarkdownScopeProvider>
              )}
            </div>
          </div>
          );
          return tab ? createPortal(el, dockTabSlot) : el;
        })()}
        {(() => {
          if (!open) return null;
          const el = (
        <div
          data-sv="chat"
          // RECORDING IS A STATE OF THE WHOLE BOX, not of the button. His reason IS the
          // requirement: he forgets to stop the recorder, so this has to still be telling him five
          // minutes later, when he has stopped thinking about it and is looking at something else.
          // Ambient, never a flash — and static, because a cue that lives on screen for minutes is
          // the last thing that should animate (that lesson cost this page a day).
          className={`${CLASSNAME}__panel${listening ? ` ${CLASSNAME}__panel--recording` : ""}${
            dropping ? ` ${CLASSNAME}__panel--dropping` : ""
          }`}
          onDragEnter={onDragEnter}
          onDragOver={(e) => hasImages(e.dataTransfer) && e.preventDefault()}
          onDragLeave={onDragLeave}
          onDrop={onDropShots}
          // A free-parked bubble may not have the panel's height of room on its open side — cap
          // to the space that actually exists so it never runs off the top or bottom.
          // Docked, the COLUMN decides the width — a stored 340 would hang out over the nav's edge.
          style={
            embedded
              ? undefined // fill via .agent-chat--embedded .agent-chat__panel; no inline size to outrank it
              : inNav
                ? { width: "auto", height: inTabsNav ? size.h : Math.min(size.h, 420) }
                : {
                    width: size.w,
                    height: size.h,
                    // It keeps the height you gave it. Tying the cap to how close the bot was to an
                    // edge is what squeezed the panel as you moved down and cut its bottom off.
                    maxHeight: window.innerHeight - 40,
                  }
          }
        >
          {/* EMBEDDED HAS NO EDGES OF ITS OWN — the host sizes it (the panel fits the chat, the
              chat fills the host), so the eight zones are dead controls there; worse, the west
              zone sat exactly on autobot's panel-width handle and ate the grab (his "can't drag
              it closed"). The zones are the floating chat's. */}
          {!embedded && <ResizeBorder start={panelResize} onReset={panelReset} />}
          {/* THE PANEL'S TOP — head, meter, usage, roster — is one chunk, and when the chat is pinned
              (tabs view) the chunk is portaled above the scroller inside a panel-shaped shell. Same
              elements either way; only where they land differs. The IIFE is so the 450 lines below
              are written once and placed twice. */}
          {(() => {
          const panelTop = (<>
          {/* The open chat drags by its HEADER (his ask) — same move/dock behavior as dragging
              the bot; buttons in the header stay clickable. */}
          <div
            className={`${CLASSNAME}__head`}
            onPointerDown={(e) => {
              if (e.target.closest("button")) return;
              onBotPointerDown(e);
            }}
          >
            {/* the state chip explains itself on hover (his ask: help text next to it) */}
            <span className={`${CLASSNAME}__mode ${CLASSNAME}__mode--${ring}`} title={modeText}>{mode}</span>
            <span className={`${CLASSNAME}__title`}>{projectCode}</span>
            <span className={`${CLASSNAME}__presence`}>{modeText}</span>
            {/* The collector's button used to live here as well as on the bot. One door, one
                handle — it's beside the name tag now, where it's reachable whether or not the chat
                is open, which is the only place that works for a panel you may want without one. */}
            {/* The one door the strip used to hold: switch conversation, or start another. It lives
                in the header now, where a control you use rarely belongs. */}
            {/* COMPACT, the way Claude compacts — not the way the room does. The room's compaction
                is SystemView folding its own message file; a conversation's compaction is the model
                summarising itself, and only the session can do it. The browser's panel proved the
                transport passes the command through, so this is the same act from here. */}
            {work.hosted && attached && (
              <button
                type="button"
                className={`${CLASSNAME}__swap`}
                title={
                  work.state.ctx
                    ? `Compact this conversation — ${tokensShort(work.state.ctx)} in context`
                    : "Compact this conversation"
                }
                onClick={() => work.compact()}
              >
                ⤵
              </button>
            )}
            {work.hosted && attached && (
              <button
                type="button"
                className={`${CLASSNAME}__swap`}
                title="Switch conversation"
                onClick={() => setPicker(true)}
              >
                ⇅
              </button>
            )}
            {/* STOP, in the header with the other window controls. The transport has always had
                `interrupt`; nothing was calling it, so anything you started — a compaction you did
                not mean, a long tool run — had no way out from here. It sits beside the close
                button because that is where the controls for THIS WINDOW live; hanging it off the
                cooking line put a text button in the middle of a sentence. */}
            {/* The stop used to be here, beside the close button. It lives on the cooking line now
                (see CookLine) — the row that says "working" is the row you stop from. */}
            {/* WHICH MODEL IS ANSWERING — always, not only when the bar goes red. His catch:
                *"I have no other way of seeing which agent is being used."* It was buried in a
                tooltip and in the red label, so at every healthy moment the one fact he most wanted
                was invisible. Short form on purpose — `opus-5`, not `claude-opus-5-20260101` — the
                full string is a build identifier, not a name you read at a glance.
                SWITCHING is not wired yet and this deliberately does not pretend to offer it: the
                shell has no primitive for it and I asked autobot rather than guessing. A control
                that looks live and does nothing is the class of lie this panel has already told
                twice tonight. */}
            {attached && work.state.model && (
              work.models && work.models.length ? (
                <span className={`${CLASSNAME}__model-wrap`}>
                  <button
                    type="button"
                    className={`${CLASSNAME}__model ${CLASSNAME}__model--pick${
                      work.switching ? ` ${CLASSNAME}__model--switching` : ""
                    }`}
                    title={`${work.state.model} — click to switch`}
                    onClick={() => setModelMenu((v) => !v)}
                  >
                    {work.switching ? `${shortModel(work.switching)}…` : shortModel(work.state.model)}
                  </button>
                  {modelMenu && (
                    <>
                      <div className={`${CLASSNAME}__ctx-overlay`} onClick={() => setModelMenu(false)} />
                      <div className={`${CLASSNAME}__model-menu`}>
                        {work.models.map((m) => {
                          const val = m.value || m.resolvedModel;
                          const shown = shortModel(m.resolvedModel || m.value);
                          // A BEST GUESS AT WHICH ONE IS RUNNING, and treated as exactly that. The
                          // panel only learns the model from a `session.started`, which arrives at
                          // the START OF THE NEXT TURN — so between a switch and the next answer
                          // this belief is knowingly stale. Match on either name the row carries,
                          // because `value` ("opus[1m]") and `resolvedModel`
                          // ("claude-opus-5[1m]") are both legitimate spellings of the same thing.
                          const mine = shortModel(work.state.model);
                          const current = !!mine && (mine === shown || mine === shortModel(val));
                          return (
                            <button
                              key={val}
                              type="button"
                              className={`${CLASSNAME}__model-item${
                                current ? ` ${CLASSNAME}__model-item--current` : ""
                              }`}
                              title={m.description || m.resolvedModel || val}
                              onClick={() => {
                                setModelMenu(false);
                                // ALWAYS SWITCH — never refuse because we believe it is already
                                // selected. His catch, and it is the sharpest kind of bug: the
                                // belief was stale (he had switched from the terminal, so no
                                // confirming event had arrived), the wrong row was marked current,
                                // and marking it current was what made it UNCLICKABLE. So the one
                                // row he needed became the one row that would not respond. A
                                // control disabled by a guess is worse than a control that does
                                // nothing, because it refuses in silence. Re-selecting the model
                                // you are already on is harmless — the host no-ops it — so there
                                // is nothing to protect against here. The tick stays as
                                // information; it stops being a gate.
                                work.switchModel(val);
                              }}
                            >
                              <span className={`${CLASSNAME}__model-item-name`}>
                                {m.displayName || shown}
                              </span>
                              <span className={`${CLASSNAME}__model-item-id`}>{shown}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </span>
              ) : (
                <span className={`${CLASSNAME}__model`} title={`${work.state.model} — this shell cannot switch models yet`}>
                  {shortModel(work.state.model)}
                </span>
              )
            )}
            {/* HOW MUCH OF MY THINKING YOU SEE — his knob, beside the model because it is the same kind
                of fact: what this session is running on right now. His reason, exactly: *"if I could
                see what you were thinking… we wouldn't have the touch bases all the time."* Four
                settings, which are the host's thinkingDisplay modes: full (the raw stream), highlights,
                summary, off. Same shape as the model switch — a request, and the chip flips on the
                host's `session.thinking` event, never on the send. Absent on a shell without the door,
                and absence draws nothing rather than a control that looks live. The agent's DEFAULT is
                `thinking` on its definition (the Agents page's record); this overrides it per session. */}
            {attached && work.thinkingSwitchable && (
              <span className={`${CLASSNAME}__model-wrap`}>
                <button
                  type="button"
                  className={`${CLASSNAME}__model ${CLASSNAME}__model--pick${work.thinkingPending ? ` ${CLASSNAME}__model--switching` : ""}`}
                  title="How much of the thinking you see — click to change"
                  onClick={() => setThinkMenu((v) => !v)}
                >
                  {thinkLabel(work.thinkingPending || work.state.thinking)}{work.thinkingPending ? "…" : ""}
                </button>
                {thinkMenu && (
                  <>
                    <div className={`${CLASSNAME}__ctx-overlay`} onClick={() => setThinkMenu(false)} />
                    <div className={`${CLASSNAME}__model-menu`}>
                      {THINKING_MODES.map((mode) => {
                        const cur = ((work.state.thinking || {}).display || null) === mode.display;
                        return (
                          <button
                            key={String(mode.display)}
                            type="button"
                            className={`${CLASSNAME}__model-item${cur ? ` ${CLASSNAME}__model-item--current` : ""}`}
                            title={mode.why}
                            onClick={() => {
                              setThinkMenu(false);
                              // ALWAYS SEND — same rule as the model menu: a control gated by what we
                              // believe is current refuses in silence when the belief is stale.
                              work.switchThinking({ display: mode.display, budget: (work.state.thinking || {}).budget ?? null });
                            }}
                          >
                            <span className={`${CLASSNAME}__model-item-name`}>{mode.label}</span>
                            <span className={`${CLASSNAME}__model-item-id`}>{mode.why}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </span>
            )}
            <button
              type="button"
              className={`${CLASSNAME}__close`}
              onClick={() => {
                // HOSTED (RFC-083 §2.2): the bot is hidden, so collapsing the panel would leave a
                // blank frame — the exact bug Odion reported. In a frame a close means REMOVE, so the
                // chat's ✕ emits sv:dismiss and the shell tears the whole frame down. Free to emit
                // without checking the frame still exists — the shell owns teardown and a dismiss for
                // a gone frame is a no-op. Not hosted → the ordinary collapse-to-bot.
                if (hostedMode) {
                  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("sv:dismiss", { detail: {} }));
                  return;
                }
                openRef.current = false;
                setOpen(false);
              }}
            >
              ✕
            </button>
          </div>
          {/* The fullness meter — a hairline under the header: how close this room is to the
              ~300-record compaction mark. Agents are supposed to self-compact; this is how the
              human SEES when one hasn't. */}
          {/* THE BAR HAS TO MEAN WHAT IT SHOWS. Attached, this is the CONVERSATION's fullness —
              the last turn's input tokens against the model's window — not SystemView's 300-record
              room rule, which describes a different thing entirely. His words: *"I don't know how
              to trust the bar."* Two bars measuring two different things wearing one look is
              exactly how a bar stops being trustworthy, so only one of them is ever drawn. */}
          {attached && work.state.ctx > 0 && work.state.ctxWindow > 0 && (
            <div
              className={`${CLASSNAME}__meter`}
              title={`context ${tokensShort(work.state.ctx)} of ~${tokensShort(work.state.ctxWindow)} — ${
                work.state.ctx >= work.state.ctxWindow * CTX_DUE
                  ? "compact now"
                  : work.state.ctx >= work.state.ctxWindow * CTX_WARN
                  ? "compact soon"
                  : work.state.ctx >= work.state.ctxWindow * CTX_MARK
                  ? "past our mark — this is where we compact"
                  : "healthy"
              }${work.state.model ? ` · ${work.state.model}` : ""}`}
            >
              <div
                className={`${CLASSNAME}__meter-fill${
                  work.state.ctx >= work.state.ctxWindow * CTX_DUE
                    ? ` ${CLASSNAME}__meter-fill--due`
                    : work.state.ctx >= work.state.ctxWindow * CTX_WARN
                    ? ` ${CLASSNAME}__meter-fill--warn`
                    : work.state.ctx >= work.state.ctxWindow * CTX_MARK
                    ? ` ${CLASSNAME}__meter-fill--mark`
                    : ""
                }`}
                style={fillStyle(work.state.ctx, work.state.ctxWindow)}
              />
              {/* A CLAIM THIS LOUD SHOWS ITS WORKING. He has told me three times the bar goes red
                  when he presses stop, and three times I could not reproduce it — so the honest fix
                  is not another guess about the trigger, it is making the bar unable to say
                  "compact now" without showing the two numbers it divided to get there. Hidden
                  behind a hover, the evidence may as well not exist: *"I don't know how to trust
                  it."* Only when it is due — a healthy bar is a hairline and should stay one. */}
              {work.state.ctx >= work.state.ctxWindow * CTX_DUE && (
                <span className={`${CLASSNAME}__meter-why`}>
                  {tokensShort(work.state.ctx)} / {tokensShort(work.state.ctxWindow)}
                  {work.state.model ? ` · ${shortModel(work.state.model)}` : ""}
                </span>
              )}
            </div>
          )}
          {!attached && p.records > 0 && (
            // THE OTHER BAR, AND IT HAS TO SAY SO. This one counts the ROOM's records, and it
            // solved the red-bar mystery he reported four times: the moment attachment drops (a
            // restart, a stop), the token ruler above disappears and THIS bar takes its exact
            // place — same hairline, same colours — sitting at 90%+ forever, because a session
            // compaction cannot lower a room's record count. He read it as "you need a compaction
            // right after we just did one." Ground truth at the time: 77k of 1M. So the same rule
            // the token meter already obeys applies here — a loud claim shows its working. Once
            // it is warm the bar says "272 / ~300 records · room" on its face, and the two bars
            // can never be mistaken for each other again.
            <div
              className={`${CLASSNAME}__meter`}
              title={`${p.records} records in this room — agents compact around ${COMPACT_MARK}. Not the session's context.`}
            >
              <div
                className={`${CLASSNAME}__meter-fill${
                  p.records >= COMPACT_MARK
                    ? ` ${CLASSNAME}__meter-fill--due`
                    : p.records >= COMPACT_MARK * 0.8
                    ? ` ${CLASSNAME}__meter-fill--warn`
                    : ""
                }`}
                style={fillStyle(p.records, COMPACT_MARK)}
              />
              {p.records >= COMPACT_MARK * 0.8 && (
                <span className={`${CLASSNAME}__meter-why`}>
                  {p.records} / ~{COMPACT_MARK} records · room
                </span>
              )}
            </div>
          )}
          {/* HIS PLAN LIMITS, beside the context bar — his ask, with its own condition attached:
              *"I need to be updated on my usage… like there's a bar at the top that shows
              compaction. But only if it's not extra work — if it's extra work I'll just wait until
              I ask for it."* It is not extra work: `/usage` already prints these numbers and that
              printout already arrives in this feed, so this is the last one that went past, read
              rather than fetched. Nothing polls and nothing costs a turn.
              AND IT SAYS WHEN IT WAS TRUE. A free reading is a stale reading — it only moves when
              /usage runs — so the stamp is on its face, not in a tooltip. Four meter lies died
              today and every one of them was a number that could not answer "as of when"; this one
              answers before being asked. */}
          {attached && work.state.usage && work.state.usage.bars.length > 0 && (
            <div className={`${CLASSNAME}__usage`}>
              {work.state.usage.bars.map((b) => (
                <div
                  key={b.label}
                  className={`${CLASSNAME}__usage-row`}
                  title={`${b.label} — ${b.pct}% used${b.resets ? ` · resets ${b.resets}` : ""}`}
                >
                  <span className={`${CLASSNAME}__usage-label`}>{b.label}</span>
                  <span className={`${CLASSNAME}__usage-bar`}>
                    <span
                      className={`${CLASSNAME}__usage-fill${
                        b.pct >= 90
                          ? ` ${CLASSNAME}__usage-fill--due`
                          : b.pct >= 75
                          ? ` ${CLASSNAME}__usage-fill--warn`
                          : ""
                      }`}
                      style={pctStyle(b.pct)}
                    />
                  </span>
                  <span className={`${CLASSNAME}__usage-pct`}>{b.pct}%</span>
                </div>
              ))}
              <div className={`${CLASSNAME}__usage-as-of`}>
                {work.state.usage.ts ? `as of ${timeOf(work.state.usage.ts)}` : "as of the last /usage"}
                {work.state.usage.bars[0] && work.state.usage.bars[0].resets
                  ? ` · session resets ${work.state.usage.bars[0].resets}`
                  : ""}
              </div>
            </div>
          )}
          {/* RFC-031 — the roster: every identity currently holding a line in THIS room. ALWAYS
              visible (his catch: with the strip hidden, "nobody else here" was indistinguishable
              from "did they come back?" — old name-tagged bubbles read as presence). Right-click
              a visitor = the kick menu; the × on the chip is the same bounce. */}
          {(
            <div className={`${CLASSNAME}__roster`}>
              {/* ATTACHED, THIS IS NOT A ROOM AND NOBODY CAN BE KICKED OUT OF IT. A peer agent that
                  messaged a session holds no line anywhere, so `chatKick` would report success and
                  change nothing — a control that looks live and does nothing, the same class of lie
                  as an unanswerable permission prompt. The strip still names everyone, because
                  who is in whose chat is always on screen; it just stops offering a door that isn't
                  there. */}
              {attached ? "in this conversation: " : "in the room: "}
              {attached ? (
                <span className={`${CLASSNAME}__roster-name ${CLASSNAME}__roster-name--home`}>{projectCode}</span>
              ) : (p.live || p.listener) ? (
                <span className={`${CLASSNAME}__roster-name ${CLASSNAME}__roster-name--home`}>{projectCode}</span>
              ) : (
                <span className={`${CLASSNAME}__roster-empty`}>nobody — the agent is out</span>
              )}
              {/* VISITING IS A SUBSCRIPTION, SPOKE IS HISTORY — his distinction, and the two look
                  different because they ARE different. A visitor on the list receives what is said
                  here (the hub sends it; they hold nothing), and the ✕ finally means something
                  real: unsubscribe. Someone who merely spoke fades and lapses on its own. */}
              {attached &&
                subscribed.map((v) => (
                  <span
                    key={`sub-${v.identity}`}
                    className={`${CLASSNAME}__roster-name ${CLASSNAME}__roster-name--visiting`}
                    style={visStyle(v.identity)}
                    title={`${v.identity} is visiting — receives what is said here${v.by === "human" ? " (you added them)" : ""}`}
                  >
                    {v.identity}
                    <button
                      type="button"
                      className={`${CLASSNAME}__roster-x`}
                      title={`Stop sending ${v.identity} this conversation`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          await SystemView.chatRemoveVisitor(projectCode, { identity: v.identity });
                          setSubscribed((cur) => cur.filter((x) => x.identity !== v.identity));
                        } catch {}
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              {/* ＋ ADD SOMEONE — his ask: pull an agent into a conversation it never entered. */}
              {attached && (
                <span className={`${CLASSNAME}__roster-add`}>
                  {addingVisitor ? (
                    /* THE SAME MENU THE MODEL PICKER USES — not a native <select>, which opens the
                       OS widget and looks like a form on a surface that has none. A text box was
                       worse still: it asked you to spell a project code the app already knows, and
                       a typo reported success while subscribing nobody. Pick a name, it subscribes. */
                    <>
                      <div className={`${CLASSNAME}__ctx-overlay`} onClick={() => setAddingVisitor(false)} />
                      <div className={`${CLASSNAME}__model-menu ${CLASSNAME}__visitor-menu`}>
                        {addable.length === 0 && (
                          <span className={`${CLASSNAME}__model-item ${CLASSNAME}__model-item--none`}>
                            everyone is already here
                          </span>
                        )}
                        {addable.map((pc) => (
                          <button
                            key={pc}
                            type="button"
                            className={`${CLASSNAME}__model-item`}
                            style={visStyle(pc)}
                            title={`Send ${pc} this conversation`}
                            onClick={async () => {
                              setAddingVisitor(false);
                              try {
                                const res = await SystemView.chatAddVisitor(projectCode, { identity: pc });
                                if (res && res.added)
                                  setSubscribed((cur) =>
                                    cur.some((x) => x.identity === pc)
                                      ? cur
                                      : [{ identity: pc, by: "human", ts: Date.now() }, ...cur],
                                  );
                              } catch {}
                            }}
                          >
                            {pc}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <button type="button" className={`${CLASSNAME}__roster-add-btn`} title="Add an agent as a visitor" onClick={() => setAddingVisitor(true)}>
                      +
                    </button>
                  )}
                </span>
              )}
              {/* SPOKE IS NOT PRESENCE AND IT DOES NOT BELONG UP HERE — his call, and he is right
                  that a faded name beside the live ones was spooky: *"as far as visits, that's all
                  I should show at the top."* Someone speaking once is a thing that HAPPENED, so it
                  lives at the bottom of the conversation as a passing note you can click, not in
                  the strip that answers "who is here". See __spokebar below. */}
              {visitors.map((v) =>
                attached ? null : (
                  <span
                    key={v}
                    className={`${CLASSNAME}__roster-name`}
                    style={visStyle(v)}
                    title="Right-click to kick out"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setKickTarget(v);
                    }}
                  >
                    {v}
                    {/* the ✕ right on the chip — visitors are listed at the top, so the bounce is too */}
                    <button
                      type="button"
                      className={`${CLASSNAME}__roster-x`}
                      title={`Kick ${v} out`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          await SystemView.chatKick(projectCode, { identity: v });
                        } catch {}
                      }}
                    >
                      ×
                    </button>
                  </span>
                ),
              )}
              {kickTarget && (
                <>
                  <div className={`${CLASSNAME}__ctx-overlay`} onClick={() => setKickTarget(null)} />
                  <button
                    type="button"
                    className={`${CLASSNAME}__roster-kick`}
                    onClick={async () => {
                      try {
                        await SystemView.chatKick(projectCode, { identity: kickTarget });
                      } catch {}
                      setKickTarget(null);
                    }}
                  >
                    Kick {kickTarget} out
                  </button>
                </>
              )}
            </div>
          )}
          </>);
          return pinned
            ? createPortal(
                <div className={`${CLASSNAME} ${CLASSNAME}--innav ${CLASSNAME}--pintop`}>
                  <div className={`${CLASSNAME}__panel ${CLASSNAME}__panel--pintop${listening ? ` ${CLASSNAME}__panel--recording` : ""}`}>
                    {panelTop}
                  </div>
                </div>,
                pinned.top,
              )
            : panelTop;
          })()}
          <div
            className={`${CLASSNAME}__list`}
            ref={listRef}
            style={{ position: "relative" }}
            onScroll={(e) => {
              // The keeper owns both refusals: our own pin gets no vote, and neither does a scroll
              // event whose geometry changed — that is layout moving, not him.
              sticking.current.scrolled(geoOf(e.currentTarget));
              // HIS HAND TAKES THE WHEEL FROM THE READING — only a scroll that was genuinely his
              // (unpinned, scrollTop moved) stops the karaoke follow; layout and our own nearest-
              // scrolls say nothing. The next reading starts following again.
              if (sticking.current.lastScrollWasHis) {
                readingFollow.current = false;
                readingHolds.current = false; // his hand takes the wheel back from the reading too
              }
            }}
          >
            {/* THE ROOM IS GONE FROM THE PANEL. Not hidden behind a session — gone. His call once
                visiting worked: *"I don't need to see that old chat between me and you anymore, I
                don't need to see this whole back-to-the-room and resume shit at the bottom. If none
                of the chats are set up, what I need to see is a prompt to attach an agent."* The
                hub subscription stays — commands still move his window, and other agents still
                reach this project — but the CONVERSATION is the session now, and a panel with no
                session says so instead of offering a second inbox. */}
            {!attached && (
              <div className={`${CLASSNAME}__nobody`}>
                <div className={`${CLASSNAME}__nobody-line`}>No agent here yet.</div>
                <div className={`${CLASSNAME}__nobody-sub`}>
                  {work.hosted
                    ? "Pick up a conversation from this folder, or start a new one."
                    : "This window isn't running inside the browser, so there's nothing to attach to."}
                </div>
                {/* NOTHING GOES MISSING IN THE HANDOVER. With the room out of the panel, a message
                    another agent sent to a project that has no session yet would have had nowhere
                    to appear at all. It is not shown here — this is a door, not an inbox — but it
                    is COUNTED, so the handover never silently swallows anything. */}
                {/* AND THEY ARE READABLE. Counting them was not enough — a message you are told
                    about but cannot read is worse than one you never heard of. The room shows here
                    and ONLY here: under the prompt, on a project that has no conversation yet. The
                    moment one is attached this is gone and the session is the chat. */}
                {roomTail.length > 0 && (
                  <div className={`${CLASSNAME}__waiting`}>
                    <div className={`${CLASSNAME}__nobody-waiting`}>
                      {`${roomTail.length} message${roomTail.length === 1 ? "" : "s"} arrived before there was a conversation to put them in`}
                    </div>
                    {roomTail.map((m) => (
                      <div key={m.id} className={`${CLASSNAME}__waiting-msg`}>
                        {m.as && m.as !== projectCode && (
                          <span className={`${CLASSNAME}__waiting-who`} style={visStyle(m.as)}>{m.as}</span>
                        )}
                        {/* SCOPED, so the blocks inside have a project to read from — every
                            ::file / ::diff / ::image resolves its folder from `scope.projectCode`,
                            and three of the four chat-markdown surfaces had no provider above them.
                            (autobot found that; the duplicate nesting here was my own script
                            matching its own output, which is its own small lesson about edits that
                            rewrite what they just wrote.) */}
                        <MarkdownScopeProvider value={{ projectCode, chat }}>
                          {renderChatMessage(String(m.text || ""))}
                        </MarkdownScopeProvider>
                      </div>
                    ))}
                  </div>
                )}
                {work.hosted && (
                  <button type="button" className={`${CLASSNAME}__nobody-btn`} onClick={() => setPicker(true)}>
                    Choose a conversation
                  </button>
                )}
              </div>
            )}
            {/* ATTACHED MEANS ATTACHED. The room's history is not shown behind the session — his
                catch, and he is right: *"why are you keeping that conversation behind it? … wouldn't
                the whole window transfer over?"* Two conversations stacked in one panel is exactly
                the double-tracking this is meant to end. Detach and the room comes back untouched. */}
            {/* THE WORK, under the words. A tool call is one line you can open; a file it wrote
                carries a door into the diff; a permission it needs is a control right here. */}
            {attached && (
              <div className={`${CLASSNAME}__work ${CLASSNAME}__work--only`}>
                {/* PROVE IT IS THE SAME CONVERSATION, without making him ask. A resume continues the
                    transcript but does NOT replay it as events, so a resumed session starts with an
                    empty feed — which reads exactly like a broken one. Until the host can hand back
                    the transcript's own messages, say that instead of showing nothing. */}
                {!work.rows.length && (
                  <div className={`${CLASSNAME}__work-note`}>
                    {attached === "fresh"
                      ? "new conversation — say something"
                      : `${work.state.state}…`}
                  </div>
                )}
                {/* RFC-050 — THE WRITE CHANNEL, and why it is a message rather than a file edit.
                    On the TV an input block writes its answer into the source document; a session's
                    transcript is not ours to rewrite. So answering SAYS the answer — the agent
                    reads it through the same path as everything else he types, which is exactly the
                    burden he asked me to avoid: *"make sure it's something that doesn't burden you
                    guys on how you read the response."* The block keeps its own optimistic state,
                    so it still looks answered the moment he clicks. */}
                {/* A BLOCK IN AN AGENT'S CHAT BELONGS TO THAT AGENT'S PROJECT. Without this the
                    scope falls back to the URL — `/specs` with nothing selected has no project at
                    all — so every ::commit I offered him drew the empty-handed message *"no live
                    service with file access — connect one, or name it with {project=…}"*. The chat
                    has always known whose chat it is; it simply never said so to the blocks inside
                    it. Same for ::file, ::diff and anything else that reads a repo. */}
                <MarkdownScopeProvider value={{ projectCode, chat }}>
                  <MarkdownWriteProvider value={sessionWrite}>
                    <Feed rows={work.rows} answered={work.answered} onAnswer={work.answer} renderText={renderChatMessage} />
                  </MarkdownWriteProvider>
                </MarkdownScopeProvider>
              </div>
            )}
            {!attached && work.rows.length > 0 && (
              <div className={`${CLASSNAME}__work`}>
                <Feed rows={work.rows} answered={work.answered} onAnswer={work.answer} />
              </div>
            )}
            {/* The ROOM's cooking lines, and only while there is no session. Attached, the session
                owns that line and it lives outside the scroll — two of them stacked would be the
                same status said twice by two different authorities. */}
            {!attached &&
              roomLines.map((s) => (
                <StatusLine
                  key={s.as || "home"}
                  status={s.text}
                  visitor={s.as && s.as !== projectCode ? s.as : null}
                />
              ))}
            {/* RFC-073 §3.2 — THE QUEUE, drawn as chat entries with a queued look (his call: the
                list already draws rows with different looks, and a queued one is one more look —
                no chip strip). Each row is removable before it goes (c24); the bar under them is
                the queue's own send (c25). On send they fold into the message and become an
                ordinary sent row. */}
            {queue.map((q) => (
              <div key={q.k} className={`${CLASSNAME}__msg ${CLASSNAME}__msg--you ${CLASSNAME}__msg--queued`}>
                <span className={`${CLASSNAME}__queued-tag`}>{q.kind === "answer" ? "queued answer" : "held while compacting — not delivered yet"}</span>
                <span className={`${CLASSNAME}__queued-text`}>{q.text}</span>
                <button
                  type="button"
                  className={`${CLASSNAME}__queued-x`}
                  title={q.kind === "answer" ? "Don't send this answer" : "Don't send this message"}
                  onClick={() => removeQueued(q.k)}
                >
                  ×
                </button>
              </div>
            ))}
            {queue.length > 0 && (
              <div className={`${CLASSNAME}__queue-bar`}>
                <button type="button" className={`${CLASSNAME}__queue-send`} onClick={sendQueueNow}>
                  send now
                </button>
                <button type="button" className={`${CLASSNAME}__queue-clear`} onClick={clearQueue} title="Remove everything queued">
                  remove all
                </button>
              </div>
            )}
          </div>
          {/* COOKING, in the direct chat — OUTSIDE the scroll, on purpose. His call: *"cooking should
              be sticky, she shouldn't scroll away from it."* It was the last row inside the feed, so
              it scrolled off the moment he read back through anything. Sticky positioning cannot
              save it there — a sticky element can never travel past the bottom of its containing
              block, and it WAS the bottom of it — so the line lives between the feed and the input
              instead. The one line that says whether anything is happening is the one line he must
              never have to go looking for. It names the tool in flight and falls back to the room's
              cycling words when there is nothing specific to name. */}
          {/* WHAT THE AGENT READS BACK — AT THE FOOT OF THE CONVERSATION, HOVERING OVER IT.
              It belongs to the CONVERSATION rather than to a reply (*"now I want it on
              everything… we're not having a conversation, I just probably want callout"*), so
              there is one of these instead of one per message.
              IT IS NOT A ROW. Placed here as an ordinary block it stretched the full width of the
              chat and became a band in the stack — his: *"it was a row… it should just be a pill."*
              So this wrapper has NO HEIGHT and the pill inside it is lifted out, overlaying the
              bottom of the conversation. Nothing below it moves, and it adds nothing to the
              column. (It belongs in the chat, not in the bottom drawer area — that was the other
              thing I got wrong.) */}
          <div className={`${CLASSNAME}__voicebar`}>
            {/* The line only draws when something is waiting behind what is being read. */}
            <SpeechLine
              scope={projectCode}
              onGo={(key) => {
                const el = listRef.current;
                if (!el) return;
                const row = el.querySelector(`[data-row="${key}"]`);
                if (!row) return;
                row.scrollIntoView({ block: "center" });
                // PINNED, NOT AIMED. Our own scroll must not get a vote — without the pin, moving
                // the view to an older row reads as him having scrolled away and following latches
                // off. But the press must not DECIDE following either: an earlier version set it
                // false here, on the reasoning that going somewhere is a choice. He never asked for
                // that, and the effect was that one press of the line stopped the chat following
                // for the rest of the session. Going to a row is a scroll, not a policy.
                sticking.current.pin(geoOf(el));
                // A BRIEF MARK, because a jump with no confirmation leaves him working out whether
                // anything happened — the row he asked for says so, then stops saying it.
                row.classList.add("agent-wb__row--went");
                setTimeout(() => row.classList.remove("agent-wb__row--went"), 1400);
              }}
            />
            <VoiceMode className={`${CLASSNAME}__voice`} scope={projectCode} />
          </div>
          {attached && (work.state.state === "working" || work.state.state === "waiting") && (
            <CookLine doing={work.state.doing} state={work.state.state} liveChars={work.state.liveChars} onStop={() => work.interrupt()} />
          )}
          {/* THE PLAN OUTLIVES THE TURN THAT WROTE IT. Deliberately not gated on `working`: the
              moment a turn ends is exactly when "what's left" matters, and a list that vanishes
              when the agent stops is a list he can only read while he cannot act on it. */}
          {/* THE RUN STRIP IS BOUNDED, AND NOTHING LEAVES IT. His report, 2026-10-13: *"when a job
              is showing, for some reason, it covers up everything under it, including the chat."*
              Every sourced run of a session draws a row here — twenty of them that day — and the
              rows were bare siblings of the feed and the input, so there was no element to hang a
              bound on and the stack grew until the conversation had no room left.
              `__worklist-items` had already solved this ONE LEVEL DOWN (*"a long plan scrolls
              itself rather than pushing the conversation off screen"*); the STACK of cards never
              got the same treatment.
              NOT by dropping closed runs out, which was the other half of the ask: a row that
              vanishes because its run finished is a row he cannot find again, and watching them is
              what the strip is FOR. It scrolls instead — every row still there, the height fixed.
              Both cards already collapse to one header line when closed (`open: false` is their
              initial state), so the common case is short and the bound only bites on a long day. */}
          {/* JUST THE CONVERSATION — ON THE SECTION IT HIDES, NOT IN THE HEADER. His correction,
              2026-10-14: *"right above, on the right of that section, not at the top."* A control
              in the title bar is a window control and reads as one; this one acts on the band of
              runs and whiteboard directly beneath it, so it belongs against that band's top right
              where the thing it affects is the next thing your eye lands on.
              IT MUST OUTLIVE WHAT IT HIDES — it is the only way back, so the row renders while
              there is something to hide OR while something is hidden, never gated on the section
              it controls. And the count rides the title while it is on: a surface that silently
              omits is a surface that lies, so "no runs" and "runs, hidden by me" must never look
              the same. */}
          {/* THE BAND IS ALWAYS THERE WHEN THE CHAT IS. The three work tabs are a fixed row now
              (bandTabs.js), so the old gate — render only if some kind has rows — could only ever
              be true, and keeping it would leave a condition that reads as if the band could still
              vanish. It cannot: that is the ruling. */}
          {attached && !hideWork && (
            <div className={`${CLASSNAME}__workband`} ref={stripRef} style={{ flex: `0 1 ${stripH}%` }}>
              <div
                className="panel-divider panel-divider--h"
                title="Drag to resize · drag to the bottom to close · double-click resets"
                onMouseDown={stripDrag}
                onDoubleClick={() => setStripH(24)}
              />
              <WorkbandHead
                open
                segs={headSegs}
                projectCode={projectCode}
                onPick={pickBandTab}
                onToggle={() => setStripOpen(false)}
              />
              {/* THE TAB ROW — one tab per TYPE of work that has rows. No toggle and no stacked
                  view: the band is tabs (his call). A single type still gets its tab, because the
                  tab is the type's name, not a choice between kinds. */}
              {bandShown.tabs.length > 0 && (
                <div className={`${CLASSNAME}__bandrow`}>
                <div className={`${CLASSNAME}__bandtabs`}>
                  {bandShown.tabs.map((tb) => (
                    <button
                      key={tb.key}
                      type="button"
                      className={`${CLASSNAME}__bandtab ${CLASSNAME}__bandtab--${tb.family || "work"}${!bandSettings && bandShown.active === tb.key ? ` ${CLASSNAME}__bandtab--on` : ""}`}
                      onClick={() => pickBandTab(tb.key)}
                    >
                      {bandLabel(tb.key, tb.n, tb.parts)}
                    </button>
                  ))}
                </div>
                  {/* THE COG, AT THE RIGHT END OF THE ROW — his placement — AND OUTSIDE THE
                      SCROLLER. It sat as the row's last child, which was fine until the tabs grew
                      past the width: reports fan out by subtype and the row's length is unbounded
                      by design, so the overflow scrolled the cog out of reach and the nudge
                      settings became unclickable. The row is the part that scrolls; the cog is
                      pinned beside it and never moves. Everything in the drawer is a list of steps
                      with an owner and a completion state, so the thing that configures the nudge
                      belongs where the lists are. */}
                  <NudgeCog open={bandSettings} onToggle={setBandSettings} />
                </div>
              )}

              {/* THE SETTINGS AS A PANE IN THE BAND (RFC-078 §2.5, c15) — "treat it like a tab
                  below", never a popup over the band. It sits BESIDE the tab row rather than inside
                  it, which is the whole reason the open state lives here and not in the cog: a
                  child of that flex row could only ever have drawn over the band it belongs to.
                  What marks settings as the visible pane is the COG'S own underline, not anything
                  happening to the row: it is one tab among the others and it is marked like one
                  (c18, and his correction — "we have a border on the bottom and that's enough"). */}
              {bandSettings && <BandSettings projectCode={projectCode} />}

              {/* ONE PANE AT A TIME IN THE BAND — the strip stands down for the settings pane,
                  which is the only pane left here. His report, 2026-12-25, was about a pane that
                  did not own its area: *"the section doesn't use up its space. And you can see
                  behind it at the bottom."* What he could see behind it was the worklist, still
                  rendering under something that was supposed to have replaced it. */}
              <div className={`${CLASSNAME}__strip${bandSettings ? ` ${CLASSNAME}__strip--off` : ""}`}>
          {/* ONE RENDERER FOR A LANE ROW, flat or nested — the row, its in-place panel, its
              delete. Defined here (not a component) so it closes over every handler the flat strip
              already wired. */}
          {(() => {
            const renderLaneRow = (l) => (
              <LaneRow
                key={l.key}
                source={l.source}
                items={l.items}
                projectCode={projectCode}
                repo={l.repo || ""}
                delegated={!!laneLogFor(l.source).events}
                brief={laneLogFor(l.source).brief || ""}
                events={laneLogFor(l.source).events || null}
                onDelete={() => deleteRunRecord(l.key)}
              />
            );
            // EVERY LANE IS ITS OWN ROW NOW. A job card used to CLAIM the branches its record
            // named and nest them under itself, so a claimed lane was filtered out of this pane —
            // and that was the last thing in this drawer where one kind of run contained another.
            // His instruction, 2026-11-09: a lane is a worklist like everything else here. The
            // relation is not lost, it just is not drawn as containment: the job record still names
            // the branches it cut, and the lane rows stand in the pane that is about lanes.
            const laneOf = (l) => String(l.source || "").slice(5);
            return (
              <>
                {/* IN TABS VIEW a kind shows alone; in LIST view everything stacks, which is
                    exactly what the band always did — the toggle picks between them and nothing
                    else changes. A job card still nests the lanes it cut on the jobs tab: that
                    relation is the job's, not the lane tab's. */}
                {/* THE LANE TAB IS TWO SECTIONS — his ask, 2026-11-01: *"they should show up the
                    same way but without a branch… two sections just logically make sense."* Work
                    with a branch, then work without one. Both halves are subagents and both get
                    the same row, the same chevron and the same chat; the only difference is the
                    branch, so the branch is what the sections are NAMED for.

                    THE CAPTION IS THE HOUSE'S HAIRLINE, NOT A NEW DIVIDER. When two kinds share
                    one band the ruling is *"a different colour of the type… you're overthinking
                    it"* — no glyph, no separator. A SECTION is the case he asked for by name, so
                    it gets the one mark the strip already uses to say where a group begins: the
                    1px rule the stacked worklists wear, and a small faint word above it.

                    AND IT ONLY DRAWS WHEN THERE ARE TWO. With one kind in the pane there is no
                    division to name, and the tab's own label already says which kind it is ("1
                    lane", or "2 subagents") — so a caption there would name a distinction that
                    does not exist, which is the same fault as a tab that can only say "nothing
                    here". */}
                {attached && bandShown.active === "lanes" && (() => {
                  const branchRows = lanesShown;
                  const both = branchRows.length > 0 && unseenShown.length > 0;
                  const cap = (text) => <div className={`${CLASSNAME}__bandsec`}>{text}</div>;
                  return (
                    <>
                      {!branchRows.length && !unseenShown.length && (
                        <div className={`${CLASSNAME}__bandnone`}>no lane out, no subagent running</div>
                      )}
                      {both && cap("on a branch")}
                      {branchRows.map(renderLaneRow)}
                      {/* RUNNING, AND ACCOUNTED FOR BY NOTHING ELSE ON SCREEN. Dim, because it is
                          not a lane — it is a subagent that never became one. THE SAME `LanePanel`
                          A LANE GETS: his ruling, *"the lane doesn't have a connection, why is it
                          being different?"* It is handed no `source`, so there is no branch — and
                          the panel drops the branch fold, the git reads and the bar on its own.
                          What it is handed instead is a NAME (the brief that scoped it, because an
                          id and an event count is visible without being legible) and `ended`,
                          since there is no item list to count finishing from. */}
                      {both && cap("no branch")}
                      {unseenShown.map((u) => (
                        <LanePanel
                          key={`unseen-${u.parent}`}
                          projectCode={projectCode}
                          laneEvents={u.events}
                          brief={u.fullBrief}
                          name={u.brief || u.parent}
                          iconTitle="a subagent with no lane — no branch, no run record, but its log is right here"
                          ended={u.state !== "running"}
                          resetKey={u.parent}
                          state={u.state}
                          chatEmpty={`${u.why} — and no log was held for it either`}
                          headExtra={({ live }) => (
                            <>
                              {live.text && (
                                <span
                                  className={`${CLASSNAME}__lane-live ${CLASSNAME}__lane-live--${live.tone || "none"}`}
                                  title="how long since it last did anything — silence is not death, a subagent mid-thought is quiet and alive"
                                >
                                  {live.text}
                                </span>
                              )}
                              {/* AND THE COUNTDOWN, ON THE ROW THAT NEEDS IT MOST. These are the
                                  lane-LESS subagents — no branch, no run record, nothing on disk
                                  that the chaser could ever have read — which is exactly the kind
                                  he was describing: *"the lanes is where the subagents go. You
                                  could see when they're quiet or when they're idle and there's a
                                  countdown right there."* Same `live` object the pill reads, so
                                  the two cannot disagree. */}
                              {live.eta != null && (
                                <span
                                  className={`${CLASSNAME}__lane-eta`}
                                  title={`how long it may stay quiet before you are told — set by "subagent quiet" in the worklist settings`}
                                >
                                  {etaWords(live.eta)}
                                </span>
                              )}
                              {/* WHY IT HAS NO ROW OF ITS OWN stays on the row, because it is the
                                  answer to the question the row provokes. `unseenSubagents` writes
                                  it: never registered a lane, or registered one whose run record
                                  is missing — two causes needing different answers from him. */}
                              <span className={`${CLASSNAME}__unseen-why`}>{u.why}</span>
                            </>
                          )}
                        />
                      ))}
                    </>
                  );
                })()}
                {/* EMPTY WHILE IT IS STILL SHOWING (his ruling, 2026-11-07). The tabs are a
                    fixed row now, so a pane with no rows is reachable — and a reachable pane that
                    renders nothing is the same lie as a tab that vanished: it leaves him looking
                    at blank space with no way to tell "none" from "broken". So each pane says
                    what it has none of. */}
                {attached &&
                  bandShown.active === "jobs" &&
                  !listsShown.some((l) => l.source.startsWith("job:")) && (
                    <div className={`${CLASSNAME}__bandnone`}>no job running</div>
                  )}
                {/* THE SESSION'S OWN PLAN LEADS THE `runs` TAB, AND APPEARS NOWHERE ELSE — his
                    correction, 2026-11-09: *"make the default list show at the top of runs only.
                    And that shows every list, runs, should have a default at the top. That's it.
                    And then it can go away from the other tabs."*

                    It was pinned below every pane, which came from his earlier *"have it always
                    show, like at the bottom or something"* — and seeing it, the "always" was the
                    part that was wrong. `runs` is the tab that already shows every list, so the
                    plan belongs at the head of that one: a list with no source has no kind, so on
                    `jobs` or `corrections` it was an answer to a question the tab was not asking,
                    repeated five times over. TOP rather than bottom because it is what this agent
                    is doing right now — the thing you look down here to find.

                    IT IS NOT A RUN AND IS NOT BECOMING ONE — no source, no nudge, no record of a
                    procedure followed, no 🗑 (there is no record to delete; withDefaultList
                    synthesises the row when the session has written no plan). It wears "default",
                    filled, for exactly that reason. */}
                {attached && showsPlan(bandShown.active) && (() => {
                  const plan = listsShown.find((l) => !l.source);
                  if (!plan) return null;
                  return (
                    <div className={`${CLASSNAME}__bandplan`}>
                      <WorkList
                        key={plan.key}
                        runKey={plan.key}
                        items={plan.items}
                        source={plan.source}
                        projectCode={projectCode}
                        status={plan.status || null}
                        attachments={plan.attachments || null}
                        nudges={plan.nudges || null}
                        brief={plan.brief || ""}
                        onClear={() => setClearedLists((c) => ({ ...c, [plan.key]: JSON.stringify(plan.items) }))}
                        updatedAt={plan.updatedAt || 0}
                        startedAt={plan.startedAt || 0}
                        onDelete={null}
                        // THE PLAN GETS THE TOGGLE TOO, and it is the row that most needs it.
                        //
                        // It has no run record to DELETE, which is why `onDelete` is null here —
                        // and that absence is what made it look like a row with nothing to control.
                        // But it IS chased: `pickStaleList` wakes the agent when the plan sits
                        // still for `planStaleMin` (90 minutes, on in his settings), which is a
                        // different clock from the run chaser and answers to the same mute.
                        //
                        // Missed on the first pass because the plan renders from its OWN block
                        // rather than the map below — two call sites for one component, and a
                        // capability added to one of them is a capability half the rows do not have.
                        muted={!!(plan.muted && plan.muted.ts)}
                        onMute={(on) => work.muteRun(plan.key, on)}
                        mutes="plan"
                      />
                    </div>
                  );
                })()}
                {/* A REFUSED DELETE SAYS SO, where the press happened. A control that asks
                    yes-or-no and then does nothing is the thing this drawer is not allowed to be,
                    and it was doing exactly that. */}
                {deleteRefused ? (
                  <div className={`${CLASSNAME}__delete-refused`} role="status">
                    {deleteRefused}
                  </div>
                ) : null}
                {attached &&
                  listsShown
                    // THE PANE IS THE TAB'S OWN ROWS — one mapping decides, and `all` is not a
                    // filter at all: it is every sourced row, so a run whose prefix nothing reads
                    // is still visible somewhere. The session's plan is excluded here and pinned
                    // below instead, which is why the test is on `l.source` first.
                    .filter((l) =>
                      l.source
                        ? bandShown.active === "all" || bandShown.active === tabOfSource(l.source)
                        : false
                    )
                    .map((l) => (
                      /* ONE ROW COMPONENT FOR EVERY KIND OF RUN — his instruction, 2026-11-09, and
                         he had to give it twice because my first pass only made the job card LOOK
                         like a row: *"you could literally just take the other list and use it
                         instead of this shit… it's a regular list like the rest, that first says
                         job."* The principle he put under it is the part worth keeping: **anything
                         you could do on any worklist should be visible on any worklist.** A second
                         component for one kind of run is how a capability ends up belonging to a
                         kind — attachments were job-only once, the brief would have been
                         correction-only, and each one had to be discovered missing. */
                      <WorkList
                        key={l.key}
                        runKey={l.key}
                        items={l.items}
                        source={l.source}
                        projectCode={projectCode}
                        status={l.status || null}
                        attachments={l.attachments || null}
                        nudges={l.nudges || null}
                        brief={l.brief || ""}
                        updatedAt={l.updatedAt || 0}
                        startedAt={l.startedAt || 0}
                        onClear={() => setClearedLists((c) => ({ ...c, [l.key]: JSON.stringify(l.items) }))}
                        // THE SESSION'S OWN PLAN HAS NO RECORD TO DELETE — it is the session
                        // file's, not a run's, and withDefaultList synthesises its row when there
                        // is none. A 🗑 there would be a control that deletes nothing.
                        onDelete={l.key === DEFAULT_LIST_KEY ? null : () => deleteRunRecord(l.key)}
                        // MUTING REACHES EVERY ROW, the plan included — his words were "on and off
                        // for each list", and the plan has its own chaser (`pickStaleList`). That
                        // is why the mute is not gated on a run record the way the delete is.
                        muted={!!(l.muted && l.muted.ts)}
                        onMute={(on) => work.muteRun(l.key, on)}
                      />
                    ))}
              </>
            );
          })()}
            </div>
              {/* The whiteboard sits UNDER the list — tried on top, he wants to feel this order
                  again. Same area, different job: the list tracks the work, the board holds the
                  conversation. The wipe is the host's, so an erase clears it for both of us.

                  AND IT STANDS DOWN WHILE THE SETTINGS ARE OPEN (his fix, 2026-11-09: *"when the
                  settings is open, the whiteboard doesn't need to be down there"*). The settings
                  pane is a tab in this same area — it is what he is looking at — and the board
                  underneath it is competing for the height he opened the panel to use. It is not
                  hidden state: closing the settings brings it straight back, unchanged, because
                  the board lives on the host and this is only whether it draws.

                  THE DRAWER THAT USED TO JOIN IT NO LONGER EXISTS, and the reflow it caused went
                  with it: his report 2026-12-25 was *"moving the whiteboard up, instead of… having
                  the whiteboard stay wherever the fuck it was"* — the drawer set `__strip--off`,
                  which is `display: none`, so opening it COLLAPSED the strip and slid the worklist
                  and this board upward. Nothing had repositioned the board; it was reflowed by a
                  sibling disappearing. The ◎ now opens a document tab instead of a pane in here, so
                  nothing in this area vanishes and the board does not move at all. */}
              {!bandSettings && (
                <Whiteboard text={work.state.whiteboard} onWipe={() => work.wipeWhiteboard()} projectCode={projectCode} chat={chat} />
              )}
            </div>
          )}
          {/* Closed, the band IS a label (his words) — the count rides it so "hidden" never looks
              like "nothing", and the label is the grab bar: pull up and it is already resizing. */}
          {/* THE WHOLE LABEL IS THE GRAB BAR — a 5px edge sliver was the only pull surface and it
              sat inside the chat guard's shadow; now any press on the row starts the pull, and a
              press that never moves is the click that opens. */}
          {attached && hideWork && (
            <div className={`${CLASSNAME}__workband-label`} ref={stripRef} onMouseDown={stripPull}>
              <WorkbandHead
                open={false}
                segs={headSegs}
                projectCode={projectCode}
                onPick={pickBandTab}
                onToggle={() => setStripOpen(true)}
              />
            </div>
          )}
          {/* While the mic listens: the words appear HERE as you speak (interim), then commit
              into the input as they finalize. The line itself is the recording indicator. */}
          {listening && (
            <div className={`${CLASSNAME}__interim`}>
              <span className={`${CLASSNAME}__interim-dot`} />
              <InterimLine store={interimStore} />
              <EngineTag store={engineStore} className={`${CLASSNAME}__interim-engine`} />
            </div>
          )}
          {/* THE BUTTON HE ASKED FOR — one press to stop talking through the room and start talking
              to the agent itself. Closed, it is a single line; open, it is the conversations already
              on disk for this project's folder. */}
          {/* THE STRIP ONLY EXISTS WHEN THERE IS A CHOICE TO MAKE. Attached, it said "resumed ·
              ready · back to the room" under every conversation, forever — three facts he does not
              need and one door to a place that no longer exists. It shows while choosing, and while
              something is genuinely wrong; otherwise the bottom of the panel is the input box. */}
          {work.hosted && (!attached || picker || work.err || sendErr) && (
            <div className={`${CLASSNAME}__attach`}>
              {attached && !picker ? (
                <>
                  {work.err && <span className={`${CLASSNAME}__attach-note`}>{work.err}</span>}
                  {sendErr && <span className={`${CLASSNAME}__attach-note`}>{sendErr}</span>}
                </>
              ) : picker ? (
                <div className={`${CLASSNAME}__attach-list`}>
                  {/* WHOSE CONVERSATIONS THESE ARE, said out loud. His catch: *"it's kind of hard to
                      tell which conversation belongs to who."* They belong to a FOLDER, not to an
                      agent — every session in this list ran in this project's directory — and saying
                      so is the whole answer, because the ambiguity was never between two agents in
                      one folder, it was not knowing which folder he was looking at. */}
                  {/* RUNNING NOW, FIRST. These are the browser's own sessions — the agent he is
                      already talking to in the browser panel is in here, and picking it makes this
                      panel a second view of that one conversation rather than a second conversation. */}
                  {live.length > 0 && (
                    <>
                      <span className={`${CLASSNAME}__attach-note`}>running now in the browser</span>
                      {live.map((l) => {
                        const named = (transcripts || []).find(
                          (t) => t.sessionId === l.sessionId || t.sessionId === l.sdkSessionId,
                        );
                        return (
                          <button
                            key={l.key || l.sessionId}
                            type="button"
                            className={`${CLASSNAME}__attach-row`}
                            title={`${l.sessionId}${l.cwd ? ` · ${l.cwd}` : ""}`}
                            onClick={() => {
                              setAttached(`live:${l.sessionId}`);
                              setPicker(false);
                            }}
                          >
                            {(named && named.about) || l.sessionId}
                            <span className={`${CLASSNAME}__attach-live`}> · live</span>
                          </button>
                        );
                      })}
                    </>
                  )}
                  <span className={`${CLASSNAME}__attach-note`}>{`conversations in ${projectCode}`}</span>
                  {transcripts === null && <span className={`${CLASSNAME}__attach-note`}>reading…</span>}
                  {transcripts && !transcripts.length && (
                    <span className={`${CLASSNAME}__attach-note`}>no conversations on disk for this folder yet</span>
                  )}
                  {(transcripts || []).map((t) => (
                    <button
                      key={t.sessionId}
                      type="button"
                      className={`${CLASSNAME}__attach-row`}
                      title={t.sessionId}
                      onClick={() => {
                        setAttached(t.sessionId);
                        setPicker(false);
                      }}
                    >
                      <span className={`${CLASSNAME}__attach-title`}>{t.about || t.sessionId}</span>
                      {/* WHEN, and WHAT WAS LAST SAID. Two facts that turn a list of names into a
                          list he can choose from without opening each one to find out. */}
                      <span className={`${CLASSNAME}__attach-when`}>
                        {t.lastActive ? moment(t.lastActive).fromNow() : ""}
                      </span>
                      {tails[t.sessionId] && (
                        <span className={`${CLASSNAME}__attach-tail`}>{tails[t.sessionId]}</span>
                      )}
                      {/* Touched in the last few minutes = something is probably still using it,
                          which for this room is almost certainly the agent he is talking to right
                          now. A hint, never a lock — nothing here can prove a process is alive. */}
                      {t.lastActive && Date.now() - t.lastActive < 5 * 60 * 1000 && (
                        <span className={`${CLASSNAME}__attach-live`}> · live now</span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`${CLASSNAME}__attach-btn`}
                    onClick={() => {
                      setAttached("fresh");
                      setPicker(false);
                    }}
                  >
                    start fresh
                  </button>
                </div>
              ) : (
                <button type="button" className={`${CLASSNAME}__attach-btn`} onClick={() => setPicker(true)}>
                  talk to the agent directly
                </button>
              )}
            </div>
          )}
          {/* SPOKE, AT THE BOTTOM, WHERE HE PUT IT. His call, twice: *"let's get rid of that spoke
              shit, that shit is spooky — you shouldn't put that at the top. You should put it like
              a bar at the bottom above the chat box… and it could say it, and you could click it and
              navigate to it in the chat."* Someone speaking once is a thing that HAPPENED, not
              presence — so it sits at the edge of the conversation as a passing note with a way back
              to the sentence, and it lapses on its own once that turn is no longer near the end.
              The comment upstairs promised this bar for a while before it existed; a promise a file
              makes and does not keep is worse than no comment, so it exists now. */}
          {/* SENT → WHO. One line, under the conversation, naming the visitors his last message
              actually reached. It is the hub's own answer to the relay, not a guess by this panel. */}
          {attached && lastRelay && lastRelay.to.length > 0 && (
            <div className={`${CLASSNAME}__relayed`}>
              <span className={`${CLASSNAME}__relayed-mark`}>→</span>
              {lastRelay.to.map((v) => (
                <span key={v} className={`${CLASSNAME}__relayed-name`} style={visStyle(v)}>
                  {v}
                </span>
              ))}
              <span className={`${CLASSNAME}__relayed-when`}>{timeOf(lastRelay.ts)}</span>
            </div>
          )}
          {attached && spokeMarks.length > 0 && (
            <div className={`${CLASSNAME}__spokebar`}>
              <span className={`${CLASSNAME}__spokebar-label`}>spoke</span>
              {spokeMarks.map((m) => (
                <span key={m.as} className={`${CLASSNAME}__spokebar-chip`}>
                  <button
                    type="button"
                    className={`${CLASSNAME}__spokebar-name`}
                    style={visStyle(m.as)}
                    title={`Jump to what ${m.as} said`}
                    onClick={() => {
                      const el = document.querySelector(`[data-row="${m.key}"]`);
                      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
                      // Travelling to it is seeing it — the chip has done its whole job.
                      clearSpoke(m.as);
                    }}
                  >
                    {m.as}
                  </button>
                  {/* CLEARABLE, so the two strips can be told apart by USING them — his ask, and the
                      right test: this ✕ only forgets that someone spoke. If a name vanishes from
                      here and the top strip is unchanged, the top strip is the subscription list,
                      which is the claim. A distinction you cannot check is a distinction nobody
                      believes, and he has had reason not to believe this one all day. */}
                  <button
                    type="button"
                    className={`${CLASSNAME}__spokebar-x`}
                    title={`Clear — forget that ${m.as} spoke (does not change who is visiting)`}
                    onClick={() => clearSpoke(m.as)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {/* THE USAGE LINE — his ask: "a slick bar just like the compaction bar at the top that can
              show constantly, a thin line right above the input." The fill is the HIGHEST of the
              plan meters (that is the one that bites), in the ruler's colours; hover names all
              three; click opens the full report. The right end is the live ticker: tokens as the
              answer streams (chars/4 until the receipt lands), context, and this session's cost. */}
          {attached && (usage || work.state.ctx > 0) && (() => {
            // WHICH METER THE FILL TRACKS is his pick — session, week, Fable, or (default) whichever
            // is highest, because that is the one about to bite.
            //
            // EXCEPT AT 100 — `usageFill.js` holds the rule and what it costs to get wrong.
            const top = usage ? fillBar(usage.bars, barPrefs.fill) : null;
            const pct = top ? top.pct : 0;
            const tone = pct >= 90 ? "due" : pct >= 75 ? "warn" : "";
            // Only what is about the WHOLE picture lives here: the plan meter and the context.
            // A per-turn token count belongs with the turn — it rides the cooking line — and
            // cost is an API-equivalent figure that means nothing on a subscription (his call:
            // "it's not like I'm paying that much, what's the point").
            const ctxPct = work.state.ctxWindow ? Math.round((work.state.ctx / work.state.ctxWindow) * 100) : null;
            return (
              <button
                type="button"
                className={`${CLASSNAME}__usageline${tone ? ` ${CLASSNAME}__usageline--${tone}` : ""}`}
                title={usage ? usage.bars.map((b) => `${b.label}: ${b.pct}%${b.resets ? ` — resets ${b.resets}` : ""}`).join("\n") : "usage not read yet"}
                // A TOGGLE (his ask: "click it open, click it close"). Open: fetch and show; open
                // already: put the panel away.
                onClick={() => (cmdsOpen ? setCmdsOpen(false) : runSlash("/usage"))}
              >
                <span className={`${CLASSNAME}__usageline-track`}>
                  {/* THE BAR SHADES AS IT CLIMBS — its own thing, not the meters' amber/red steps
                      (his: "it has a separate color already… I want it to do its own thing").
                      It stays its blue through 60% (his: "shouldn't it still be blue at 39%?"),
                      then warms — violet, magenta, red at full — never crossing green or yellow. */}
                  <span className={`${CLASSNAME}__usageline-fill`} style={{ ...pctStyle(pct), background: `hsl(${Math.round(232 + (128 * Math.max(0, Math.min(100, pct) - 60)) / 40)} 58% 60%)` }} />
                </span>
                <span className={`${CLASSNAME}__usageline-text`}>
                  {(() => {
                    if (!usage) return "usage";
                    const find = (re) => usage.bars.find((b) => re.test(b.label));
                    const session = find(/^session/i), week = find(/all models/i), fable = find(/fable/i);
                    // A SESSION RESETS IN HOURS, so its time is enough; week and Fable reset days
                    // out, and a bare "11:59pm" says nothing without the day (his catch). The date
                    // stays for those; only the filler word goes.
                    const short = resetFace;
                    // THE BAR AND THE TEXT BESIDE IT ARE ONE THING. Whatever meter the fill
                    // tracks is named FIRST, right against the bar — his: "the bar belongs to the
                    // text next to it." The rest follow in a fixed order. THE RESET RIDES WITH THE
                    // FILL, not with "session": the bar shows the meter that matters most (highest,
                    // by default), so its reset is the one he wants to see — his: "whenever
                    // something's the highest I would also be able to see when it resets."
                    // EACH METER COLOURS ITSELF, and the one tied to the bar is ONE UNIT with its
                    // reset (his rule). The whole line used to turn red when the top meter was due —
                    // so a session at 92% painted "week 22%" red too, which says something untrue
                    // about the week. Every string carries its own tone, computed from its own
                    // percentage; the fill keeps its own continuous shading, unrelated to these.
                    const toneOf = (n) => (n >= 90 ? "due" : n >= 75 ? "warn" : "");
                    // CONTEXT HAS ONE MORE MARK THAN A PLAN METER DOES, and it is ours rather than
                    // the model's: we compact around 60%. A plan at 60% is fine and says nothing;
                    // a conversation at 60% is exactly where we act, so the number stops reading
                    // as plain text there (his card: *"at 60 it's still gray… it shouldn't be"*).
                    // AND THE MARK IS THE AGENT'S OWN LINE, not our practice. `CTX_MARK` is the
                    // fallback for a host that has not reported yet; `work.state.softPct` is what
                    // this session will ACTUALLY compact at — 50 for work-manager, whatever an
                    // override says for anyone else. A meter drawn at 60 for every agent is a meter
                    // that lies on exactly the sessions somebody bothered to tune.
                    const softLine = work.state.softPct || CTX_MARK * 100;
                    const ctxToneOf = (n) => toneOf(n) || (n >= softLine ? "mark" : "");
                    const unit = (key, text, n, tone = null) => {
                      const t = tone || toneOf(n);
                      return (
                        <span
                          key={key}
                          className={`${CLASSNAME}__usageline-unit${t ? ` ${CLASSNAME}__usageline-unit--${t}` : ""}`}
                        >
                          {text}
                        </span>
                      );
                    };
                    const meter = (b, name) =>
                      unit(
                        name,
                        `${name} ${b.pct}%${b.pct >= 75 ? " high" : ""}${b === top && b.resets ? ` – resets ${short(b.resets, name)}` : ""}`,
                        b.pct,
                      );
                    const listed = [
                      barPrefs.session && session && ["session", session],
                      barPrefs.week && week && ["week", week],
                      barPrefs.fable && fable && ["fable", fable],
                    ].filter(Boolean);
                    const first = top ? listed.find(([, b]) => b === top) : null;
                    const parts = [];
                    if (first) parts.push(meter(first[1], first[0]));
                    else if (top) parts.push(meter(top, /fable/i.test(top.label) ? "fable" : /all models/i.test(top.label) ? "week" : "session"));
                    listed.filter((x) => x !== first).forEach(([name, b]) => parts.push(meter(b, name)));
                    if (barPrefs.ctx && ctxPct !== null)
                      parts.push(unit("ctx", `ctx ${ctxPct}%`, ctxPct, ctxToneOf(ctxPct)));
                    // WHAT COMPACTION IS ACTUALLY DOING — his ask: "I need to see the context
                    // information in the UI… so I know what's happening in real life." The top bar
                    // stays exactly what it is: a countdown with a stop, drawn only while one is
                    // ticking, which is his "the bar at the top should only do something simple."
                    // This line carries the STEADY state, because it is already the thing that is
                    // always there, right above the input.
                    //
                    // NEVER AN INFERENCE, ON ANY OF IT. The distance is the host's
                    // (`pctToAutoCompact`), the hold is the host's (`compaction.hold`), and the line
                    // this session will actually compact at is the host's too. The window used to
                    // draw every agent's mark at our 60% PRACTICE while work-manager compacts at 50.
                    //
                    // A HOLD IS SHOWN INSTEAD OF A DISTANCE, not beside it: a session that is holding
                    // is not counting down to anything, and "7 to compaction" while the gate is shut
                    // is the sort of true-ish sentence that sends a reader to the wrong place.
                    // COMPACTION IS NOT IN THIS LINE — it is the BAR above the input. It was here
                    // for one build and that was the wrong read of what he asked for: the usage line
                    // is a row of small steady numbers, and "compaction due" is a notice that has to
                    // be seen. It lives in `__compaction` below, which now arms the moment compaction
                    // is needed and stays until it happens.
                    // WHAT COMPACTION IS ACTUALLY DOING — his ask 2026-12-14: "I need to see the
                    // context information in the UI… so I know what's happening in real life." The
                    // top bar stays what it is (a countdown with a stop, and only while one is
                    // ticking, which is his "the bar at the top should only do something simple").
                    // This line carries the STEADY state, because it is already the thing that is
                    // always there.
                    //
                    // THREE THINGS, AND NEVER AN INFERENCE. The distance comes from the host
                    // (`pctToAutoCompact`), the hold reason comes from the host (`compaction.hold`),
                    // and a hold is shown INSTEAD of a distance because a session that is holding is
                    // not counting down to anything — saying "7 to compact" while the gate is shut
                    // is the kind of true-ish sentence that sends a reader to the wrong place.
                    // (compaction is the bar above the input, not a unit in this line.)
                    if (barPrefs.tokens) {
                      const live = work.state.state === "working" && work.state.liveChars ? Math.round(work.state.liveChars / 4) : work.state.turnOut || 0;
                      if (live) parts.push(unit("tok", `${work.state.state === "working" ? "≈" : ""}${live.toLocaleString()} tok`, 0));
                    }
                    if (barPrefs.cost && work.state.cost) parts.push(unit("cost", `$${work.state.cost.toFixed(2)}`, 0));
                    if (!parts.length) return "usage";
                    // The separator belongs BETWEEN units and to neither of them, so it never
                    // inherits a colour from the meter beside it.
                    return parts.flatMap((el, i) =>
                      i === 0 ? [el] : [<span key={`sep${i}`} className={`${CLASSNAME}__usageline-sep`}> · </span>, el],
                    );
                  })()}
                </span>
              </button>
            );
          })()}
          {/* WHAT IS GOING WITH THE NEXT MESSAGE. Above the box, because it belongs to the message
              you are still writing — and removable, because attaching the wrong screenshot should
              cost one click, not a send. */}
          {shots.length > 0 && (
            <div className={`${CLASSNAME}__shots`}>
              {shots.map((im) => (
                <div className={`${CLASSNAME}__shot`} key={im.id}>
                  <img src={im.thumb} alt={im.name} title={im.name} />
                  <button
                    type="button"
                    className={`${CLASSNAME}__shot-x`}
                    title="Remove"
                    onClick={() => setShots((cur) => cur.filter((x) => x.id !== im.id))}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          {dropping && <div className={`${CLASSNAME}__drophint`}>drop the image to attach it</div>}
          {/* AUTO-COMPACTION — the release valve, sliding up from the bottom. Horizontal text that
              counts down and a stop button in the right corner (his design). Stop is the human's
              press; the agent can stop its own through the same host door. At the hard ceiling there
              is no stop — the chip reads "forced", because the valve is the valve. */}
          {(() => {
            // IT ARMS WHEN COMPACTION IS NEEDED AND STAYS UNTIL IT HAPPENS — his design, said twice,
            // and I built the wrong thing in between: *"you already have a compact countdown. The
            // problem is it takes too long to show. Once you need a compaction, that should be
            // showing… it will stay there until you get the compaction."*
            //
            // WHAT WAS WRONG WITH IT. This block rendered on `work.compactionPending` alone — the
            // host's countdown — which exists for the ten seconds of the count and not one moment
            // before. So the surface built to tell him compaction was coming only appeared once it
            // was already here, in a colour (`--sv-hover`) he described as blending into the
            // background. Everything that happens BEFORE the count — past the line, waiting on the
            // maintenance pass, queued behind a turn, or switched off entirely — had no bar at all,
            // and I put those words in the usage line instead, which is not what either of us said.
            //
            // Two sources, one bar: the host's live countdown when there is one, and otherwise the
            // steady state off the same host fields (`compactionLine`). The countdown keeps its stop
            // button; a steady notice has nothing to press, because there is nothing counting yet.
            const pend = work.compactionPending;
            const notice = pend ? null : compactionLine(work.state);
            if (!pend && !notice) return null;
            const mode = pend ? (pend.hard ? "hard" : "soft") : notice.tone === "due" ? "due" : "mark";
            return (
              <div className={`${CLASSNAME}__compaction ${CLASSNAME}__compaction--${mode}`} role="status">
                <span className={`${CLASSNAME}__compaction-text`}>
                  {pend
                    ? `${pend.hard ? "context full — compacting" : "compacting"} in ${pend.secondsLeft}s…`
                    : notice.text}
                </span>
                {pend && pend.cancellable ? (
                  <button
                    type="button"
                    className={`${CLASSNAME}__compaction-stop`}
                    onClick={() => work.stopCompaction()}
                    title="stop — hold this compaction and defer it"
                  >
                    stop
                  </button>
                ) : pend ? (
                  <span className={`${CLASSNAME}__compaction-forced`} title="the hard ceiling — this cannot be stopped">
                    forced
                  </span>
                ) : null}
              </div>
            );
          })()}
          <div className={`${CLASSNAME}__inputrow`}>
            {/* A textarea that WRAPS and GROWS (to ~6 lines, then scrolls). Enter sends,
                Shift+Enter breaks a line — chat conventions. */}
            {/* TYPING `/` OPENS THE LIST. A message that starts with a slash and has no space yet is
                a command being typed — the popup shows what matches, filters as you type, and a
                pick fills the input (so arguments can follow); Enter then sends it. It suggests,
                never gates: an unlisted command still goes to the host as typed. */}
            {(() => {
              const typing = attached && /^\/[^\s]*$/.test(input);
              const matches = typing ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(input.toLowerCase())) : [];
              if (!matches.length) return null;
              const sel = Math.min(slashSel, matches.length - 1);
              return (
                <div className={`${CLASSNAME}__model-menu ${CLASSNAME}__slash-menu`}>
                  {matches.map((c, i) => (
                    <button
                      key={c.cmd}
                      type="button"
                      className={`${CLASSNAME}__model-item${i === sel ? ` ${CLASSNAME}__model-item--current` : ""}`}
                      onMouseEnter={() => setSlashSel(i)}
                      onMouseDown={(e) => e.preventDefault()} // keep the caret in the box
                      onClick={() => runSlash(c.cmd)}
                    >
                      <span className={`${CLASSNAME}__model-item-name`}>{c.cmd}</span>
                      <span className={`${CLASSNAME}__model-item-id`}>{c.what}</span>
                    </button>
                  ))}
                </div>
              );
            })()}
            {/* THE THIRD DOORWAY. Paste and drop are how you will actually do it; the clip is for
                the picture already sitting in a folder. */}
            <label className={`${CLASSNAME}__clip`} title="Attach an image">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={async (e) => {
                  const files = [...(e.target.files || [])];
                  e.target.value = "";
                  const read = [];
                  for (const f of files) {
                    try {
                      const im = await readImageFile(f);
                      if (im) read.push(im);
                    } catch {}
                  }
                  if (read.length) setShots((cur) => [...cur, ...read]);
                }}
              />
              📎
            </label>
            <textarea
              ref={inputRef}
              className={`${CLASSNAME}__input`}
              rows={1}
              value={input}
              onPaste={onPasteShots}
              // READING A CHAT IS BEING IN IT. He docks every agent and minimises the panel —
              // "everyone is out" — so openness cannot pick one and attention has to.
              onFocus={() => markLastChat(projectCode)}
              placeholder={p.live ? "the agent is in — talk" : "message (delivered at the agent's next turn)"}
              onChange={(e) => {
                setInput(e.target.value);
                setSlashSel(0);
                autogrow(e.target);
              }}
              onKeyDown={(e) => {
                // The popup owns the arrow keys, Tab, Escape, and Enter while it is showing.
                const typing = attached && /^\/[^\s]*$/.test(input);
                const matches = typing ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(input.toLowerCase())) : [];
                if (matches.length) {
                  const sel = Math.min(slashSel, matches.length - 1);
                  if (e.key === "ArrowDown") { e.preventDefault(); return setSlashSel((sel + 1) % matches.length); }
                  if (e.key === "ArrowUp") { e.preventDefault(); return setSlashSel((sel - 1 + matches.length) % matches.length); }
                  if (e.key === "Escape") { e.preventDefault(); return setInput(input + " "); }
                  if (e.key === "Tab") {
                    e.preventDefault();
                    setSlashSel(0);
                    return setInput(`${matches[sel].cmd} `); // fill, for arguments
                  }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    return runSlash(matches[sel].cmd); // a pick is the send
                  }
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            {micSupported && (
              <button
                type="button"
                className={`${CLASSNAME}__mic ${listening ? `${CLASSNAME}__mic--on` : ""}`}
                title={listening ? "Stop listening" : "Dictate — speech goes into the input"}
                onClick={toggleMic}
              >
                🎙
              </button>
            )}
            <button
              type="button"
              className={`${CLASSNAME}__send`}
              onClick={send}
              disabled={!input.trim() && !listening && !shots.length}
              title="Send"
            >
              <img src={SEND_ICON} alt="send" />
            </button>
          </div>
        </div>
          );
          return el;
        })()}
        </div>
      )}
      {/* PEEK — the closed bubble still talks: while cooking, the status sticks out beside it;
          when a reply lands unseen, a green preview of the message does. Click = open. */}
      {/* WHAT YOU'RE SAYING, AS YOU SAY IT — committed words solid, the ones still being heard
          faded behind them. It exists only while the mic is live: the second you send, it's gone,
          because a panel hanging around after you've spoken is just something in your way. */}
      {!open && listening && (
        <div
          className={`${CLASSNAME}__peek ${CLASSNAME}__peek--mic ${leftHalf ? `${CLASSNAME}__peek--right` : ""}`}
          style={bubbleFix(4) || (peekShift ? { marginLeft: peekShift } : undefined)}
        >
          {/* PINNED TO WHAT YOU'RE SAYING NOW. Once the transcript passes the box height the newest
              words fall below the fold, and nobody scrolls a box while they're mid-sentence — the
              whole point is watching your own message. It rides the bottom as you talk. */}
          <MicText store={interimStore} input={input} className={`${CLASSNAME}__mic-text`} />
          <div className={`${CLASSNAME}__mic-actions`}>
            <button
              type="button"
              className={`${CLASSNAME}__mic-btn`}
              title="Stop and throw it away"
              onClick={() => {
                try { if (recRef.current) recRef.current.stop(); } catch {}
                // …and a HOST recording, which is a different object entirely: without this the ✕
                // cleared the words on screen and left the microphone running.
                if (hostMicRef.current) {
                  const rec = hostMicRef.current;
                  hostMicRef.current = null;
                  rec.cancel();
                  setListening(false);
                }
                setInput("");
                setInterim("");
              }}
            >
              ✕
            </button>
            <button
              type="button"
              className={`${CLASSNAME}__mic-btn ${CLASSNAME}__mic-btn--send`}
              title="Send it — the chat stays closed"
              // LIVE MIC COUNTS AS SOMETHING TO SEND. The words you are saying right now have not
              // committed yet, so an input-only check greys the button out mid-sentence — which is
              // exactly what "I can't even use the recorder when the chat is closed" was.
              disabled={!input.trim() && !listening}
              onClick={send}
            >
              send
            </button>
          </div>
        </div>
      )}
      {/* THE THIRD TIME THIS EXACT BUG: gated on one thing, drawn from another. The gate asked the
          ROOM (`p.status`, `unread`) and the body drew from the SESSION (`peekUnread`), so every
          project with old room messages and no attached conversation opened a bubble under its bot
          with NOTHING IN IT — six of them on his screen at once, which is the "extra row when it's
          minimised" he asked me to get rid of. `peekHas` is now the single answer to both questions,
          so there is no way for them to disagree again. */}
      {!open && !animating && !listening && peekHas && (
        <div
          className={`${CLASSNAME}__peek ${peekUnread > 0 && !(hasBrief && sessionCooking) ? `${CLASSNAME}__peek--thread` : ""} ${leftHalf ? `${CLASSNAME}__peek--right` : ""}`}
          style={bubbleFix(4) || (peekShift ? { marginLeft: peekShift } : undefined)}
          onClick={() => {
            openRef.current = true;
            setOpen(true);
            setUnread(0);
            try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
          }}
        >
          {/* WHILE IT IS WORKING, THE BRIEF WINS. These are two different jobs wearing one slot: the
              message display is for coming BACK to a pile of replies, the brief is for watching work
              happen. Ranking unread first meant the brief almost never appeared — every sentence the
              agent finishes is itself an unread, so a working agent went straight back to the pile
              view. Working ⇒ show what it is doing; quiet with replies waiting ⇒ show the replies. */}
          {!peekUnread || (hasBrief && sessionCooking) ? (
            // Closed ≠ blind (his ask: the peek shows MORE): a closed chat still tells you what is
            // being worked on. ATTACHED, that sentence comes from the session — the same words the
            // open panel shows — instead of the room's hub status, so there is one answer to "is
            // anything happening" whether the panel is open, closed or docked.
            hasBrief ? (
              // TWO LINES, NOT A CYCLING WORD. Text on top because that is the thing he is waiting
              // for; the command under it in the same plum the panel uses, so a SystemView action
              // and a shell line read as themselves here too. Each is ONE line and clipped — this
              // is a brief, and a brief that wraps to four lines is a panel he did not open.
              <div className={`${CLASSNAME}__brief`}>
                {/* THE PREVIEW RENDERS ITS MARKDOWN (his ask): the last thing said often carries
                    bold, code, a list — as raw asterisks it read wrong. Same renderer as the
                    bubble, same three-line clamp and size as before; blocks are dropped here, a
                    preview is not the place for a file card. */}
                {brief.say && (
                  <div className={`${CLASSNAME}__brief-say`}>
                    <MarkdownScopeProvider value={{ projectCode, chat }}>{renderChatMessage(brief.say)}</MarkdownScopeProvider>
                  </div>
                )}
                {/* THE DOTS BELONG TO THE SECOND ROW, and to ALL of them — his correction, twice
                    over. First I put them on both rows: *"I didn't say the ellipsis is on both rows.
                    I said the second row."* Then, on the row itself: *"it's only on the green ones…
                    they can all have dancing dots matching their color at the end."* So the gate on
                    `running` comes off, and the colour is `currentColor` — inherited from the line
                    they end, so a green command's dots are green and a neutral one's are neutral,
                    with no second colour rule to keep in sync. The words clip and the dots do NOT:
                    inside the clipping box a long command pushes them off the end. */}
                {brief.cmd && (
                  <div
                    className={`${CLASSNAME}__brief-cmd${
                      brief.running ? ` ${CLASSNAME}__brief-cmd--running` : ""
                    }${brief.kind === "sv" ? ` ${CLASSNAME}__brief-cmd--sv` : ""}`}
                    title={brief.running ? "running right now" : brief.kind === "sv" ? "a SystemView action" : "finished"}
                  >
                    <span className={`${CLASSNAME}__brief-text`}>{brief.cmd}</span>
                    <span className={`${CLASSNAME}__dots`}>
                      <i />
                      <i />
                      <i />
                    </span>
                    {peekTok && <span className={`${CLASSNAME}__cooking-tok`}>{peekTok}</span>}
                    {/* the stop rides this line when it is the cooking line on show */}
                    {sessionCooking && (
                      <button
                        type="button"
                        className={`${CLASSNAME}__stop`}
                        title="Stop"
                        onClick={(e) => { e.stopPropagation(); work.interrupt(); }}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <span className={`${CLASSNAME}__stop-sq`} />
                      </button>
                    )}
                  </div>
                )}
                {/* Only when there is nothing real yet — a turn that has started and produced
                    neither a sentence nor a command still has to prove it is alive. */}
                {!brief.cmd && sessionCooking && <StatusLine status={peekCookWord} tok={peekTok} onStop={() => work.interrupt()} />}
                {peekTodo && (
                  <div className={`${CLASSNAME}__cooking-todo`}>
                    <span className={`${CLASSNAME}__worklist-badge`}>📋</span> {peekTodo}
                  </div>
                )}
              </div>
            ) : sessionCooking ? (
              // THE PEEK'S OWN COMPONENT, unchanged — only where the sentence comes from changed.
              <>
                <StatusLine status={peekCookWord} tok={peekTok} onStop={() => work.interrupt()} />
                {peekTodo && (
                  <div className={`${CLASSNAME}__cooking-todo`}>
                    <span className={`${CLASSNAME}__worklist-badge`}>📋</span> {peekTodo}
                  </div>
                )}
              </>
            ) : (
              roomLines.map((s) => (
                <StatusLine
                  key={s.as || "home"}
                  status={s.text}
                  visitor={s.as && s.as !== projectCode ? s.as : null}
                />
              ))
            )
          ) : (
            // NEW MESSAGES, SHOWN PROPERLY. This is a DISPLAY upgrade, not a chat (his words: "it's
            // for displaying the new messages, it's not for chatting"). What was wrong was never the
            // click — clicking into the chat is the point — it was that the display itself stayed
            // preview-shaped: one clamped line of the newest reply. Now it's the actual messages
            // that came in, in the chat's own colours, scrollable, at a size you can read.
            <>
              {/* CLOSE IT WITHOUT OPENING ANYTHING (his ask). The display sits there until you deal
                  with it one way or the other — read it and dismiss, or click through into the chat.
                  This ✕ is the first of those, so it must not bubble into the open-the-chat click. */}
              <button
                type="button"
                className={`${CLASSNAME}__peek-x`}
                title="Read it — close without opening the chat"
                onClick={(e) => {
                  e.stopPropagation();
                  setUnread(0);
                  try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
                }}
              >
                ✕
              </button>
            <div
              className={`${CLASSNAME}__peek-thread`}
              // STARTS AT THE TOP. A chat pane rides the bottom because you're following a
              // conversation; this is something you READ, and you read from the beginning — landing
              // at the end meant scrolling up before you could start (his catch).
              ref={(el) => {
                if (el && peekCountRef.current !== messages.length) {
                  peekCountRef.current = messages.length;
                  el.scrollTop = 0;
                }
              }}
            >
              {/* THE NEW REPLIES, NOTHING ELSE. Not the thread and not your own messages — this is
                  what just came in while the chat was shut. Several if several landed, scrolls if
                  one is long. Everything before it is what opening the chat is for. */}
              {(() => {
                // What landed since you last looked — replies AND the commands that moved your
                // screen, in the order they happened. Commands don't count toward the unread badge
                // (moving the screen is its own notification), but leaving them out of the display
                // left holes in the story: "pulled up X" then a reply about X, with the X missing.
                let seenTs = 0;
                try { seenTs = Number(localStorage.getItem(`sv.chatSeen.${projectCode}`)) || 0; } catch {}
                // ATTACHED, the new replies are the SESSION's — the room is not the conversation he
                // is in, so previewing it would show him someone else's chat.
                if (attached) {
                  const shownSaid = freshSaid.length ? freshSaid : saidRows.slice(-1);
                  if (!shownSaid.length) return <div className={`${CLASSNAME}__peek-row`}>new reply</div>;
                  return shownSaid.map((r, i) => (
                    <div key={r.key || i} className={`${CLASSNAME}__peek-row`}>
                      {/* SCOPED, so the blocks inside actually have a project to read from. Every
                          ::file / ::diff / ::image resolves its folder from `scope.projectCode`, and
                          three of the four places that render chat markdown had no provider above
                          them — so the same block that worked in the session panel drew its
                          empty-handed state in the room, which reads as "interactive markdown is
                          broken". It was not broken; it was unaddressed. (autobot found this.) */}
                      <MarkdownScopeProvider value={{ projectCode, chat }}>
                        {renderChatMessage(String(r.text || ""))}
                      </MarkdownScopeProvider>
                    </div>
                  ));
                }
                const mine = messages.filter((m) => m.from === "agent");
                const fresh = mine.filter((m) => (m.ts || 0) > seenTs);
                const shown = fresh.length ? fresh : mine.slice(-1);
                if (!shown.length) return <div className={`${CLASSNAME}__peek-row`}>new reply</div>;
                return shown.map((m, i) =>
                  m.kind === "command" ? (
                    // The same receipt you get in the panel — a command is a thing that happened,
                    // not a message, so it reads as a line rather than a bubble.
                    <div
                      key={m.id || i}
                      className={`${CLASSNAME}__peek-cmd${
                        m.cmd === "show" ? ` ${CLASSNAME}__peek-cmd--show` : ""
                      }`}
                    >
                      <span className={`${CLASSNAME}__cmd-arrow`}>{m.cmd === "show" ? "📺" : "→"}</span>{" "}
                      {m.label || m.cmd}
                    </div>
                  ) : (
                    <div key={m.id || i} className={`${CLASSNAME}__peek-row`}>
                      {/* Same renderer the panel uses — a reply that came through as bold, a table,
                          a code block or a :file chip must read the same here as it does in the
                          chat. Plain text made the display a downgrade of the message it showed.
                          SCOPED, like the other three: without a project above it every ::file and
                          ::diff here falls through to the URL, and on /specs with nothing selected
                          that is no project at all — so the block draws its empty-handed state and
                          reads as "interactive markdown is broken". It was unaddressed, not broken.
                          This was the FOURTH surface; the comment on the other three said three of
                          four were fixed and this is the one that was left. */}
                      <MarkdownScopeProvider value={{ projectCode, chat }}>
                        {renderChatMessage(String(m.text || ""))}
                      </MarkdownScopeProvider>
                    </div>
                  )
                );
              })()}
            </div>
            </>
          )}
          {inNav && nowLine}
        </div>
      )}
      {/* THE NOW-LINE — the closed chat's controls. The closed chat kept showing that something was
          happening (the peek, the cooking words) and kept none of the controls — stop, and the
          voice transport — so a minimised chat had to be opened to be stopped (his ask). TWO HOMES,
          HIS CALL: DOCKED it sits at the foot of the peek, one box (above); HOVERING it is its own
          box UNDERNEATH the bubble. The first cut put the box under both and the docked peek drew
          two cooking lines. */}
      {/* NO `!animating` HERE (his rule, 2026-10-29): a live reading keeps its controls even —
          especially — while the bot is out on an errand. The fold moves everything else out of
          the way; the voice box answers only to "voice playing, chat closed". */}
      {/* THE VOICE BOX WAS THE ONE THAT NEVER ESCAPED. It is absolute, `top: calc(100% + 6px)`
          under the face, and it only draws when the chat is CLOSED and not in a card — which is
          precisely the rail. So once the dock started scrolling it was cut at the column's edge
          and a reading in progress read as "▶ re". Same escape as the peek, under rather than
          beside, so the box he knows stays the box he knows. */}
      {!open && !inNav && nowLine && (
        <div className={`${CLASSNAME}__nowbox`} style={bubbleFix(0, "under")}>
          {nowLine}
        </div>
      )}
      {/* THE DIALOGUE BOX — the bot's speech while it's on an errand. Deliberately its own thing
          rather than the peek: the peek is status and unread replies, this is "I am pointing at
          that and here is what I'm saying about it". It never persists — the errand clears it. */}
      {saying && (
        <div className={`${CLASSNAME}__say ${leftHalf ? `${CLASSNAME}__say--right` : ""}`} style={bubbleFix(-4)}>
          {saying.text}
          {/* THE X IS HOW IT ENDS. Nothing else does — not a click on the page, not a keystroke, not
              scrolling. You dismiss it when you are done with it, the same way you would close
              anything else that is deliberately in your way. */}
          <button
            type="button"
            className={`${CLASSNAME}__say-x`}
            title="Done with this"
            onClick={() => endErrandRef.current && endErrandRef.current()}
          >
            ✕
          </button>
        </div>
      )}
      {/* Right-click the bot → the little menu; "turn off" parks it in the header hub. */}
      {ctxMenu && (
        <>
          <div className={`${CLASSNAME}__ctx-overlay`} onClick={() => setCtxMenu(false)} onContextMenu={(e) => { e.preventDefault(); setCtxMenu(false); }} />
          <div className={`${CLASSNAME}__ctx ${topHalf ? `${CLASSNAME}__ctx--below` : ""}`}>
            <button
              type="button"
              className={`${CLASSNAME}__ctx-item`}
              onClick={() => {
                setCtxMenu(false);
                openRef.current = false;
                setOpen(false);
                setParked(projectCode, true);
              }}
            >
              Turn off — park in the hub
            </button>
          </div>
        </>
      )}
      {/* WHICH bot. Several projects are open at once, each with its own icon in the DOM, and a bare
          [data-sv="bot"] lookup finds whichever mounted first — so the line came out of buAPI's icon
          while systemview-test was the one talking. */}
      {(() => {
      const botRow = (
      <div
        data-sv="bot"
        data-sv-pc={projectCode}
        className={`${CLASSNAME}__bot${inNav ? ` ${CLASSNAME}__bot--row` : ""}`}
        onPointerDown={onBotPointerDown}
        onClick={onNavRowClick}
        onContextMenu={(e) => {
          e.preventDefault();
          setCtxMenu(true);
        }}
      >
        {/* THE SECTION'S OWN CHEVRON, docked — `services` and `code` each have one and the agent
            did not, so its row read as a different kind of thing than the sections around it. Same
            open/closed meaning: it shows whether a surface is up. */}
        {inNav && (
          <span
            className={`${CLASSNAME}__navchev`}
            role="button"
            title={navShowing ? "Collapse the agent" : "Expand the agent"}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              navToggle();
            }}
          >
            {navShowing ? "▾" : "▸"}
          </span>
        )}
        <button
          type="button"
          // …and the bubble, so a MINIMISED bot carries it as well. It rides the ring rather than
          // replacing it: whatever the agent's state is, recording is additional information about
          // HIM, and losing the agent's status to show it would be a bad trade.
          className={`${CLASSNAME}__fab ${CLASSNAME}__fab--${ring}${listening ? ` ${CLASSNAME}__fab--recording` : ""}`}
          title={`${projectCode} — ${modeText}${unread ? ` — ${unread} waiting` : ""} — drag to move, release near an edge to dock`}
          // DOCKING BELONGS TO THE FACE, not to the whole bot. It used to sit on the container, so
          // a double-click that landed on the name tag or on one of the icons beside it docked the
          // agent as if you'd hit the icon itself.
          // DOUBLE-CLICK GOES BOTH WAYS (his rule): floating, it docks; docked, it comes out.
          onDoubleClick={inNav || inRail ? pullOut : dockHere}
          onClick={() => {
            if (suppressClickRef.current) return; // a drag is not a click
            // THE BOT IS THE MASTER SWITCH. Anything open — chat, TV, collector — and one click on
            // the bot puts all of it away. Closing three panels with three clicks isn't closing,
            // it's tidying. The icons beside the name tag are how you toggle one on its own.
            // …and the commands panel is one of those panels. It was added without joining this
            // list, so it outlived the click that put everything else away — his: "why is this
            // sticky? how disorganized are things that are supposed to be unified." One switch,
            // every panel, or it is not a switch.
            //
            // THEN THE HOVERING FILE CARD MADE THE SAME MISTAKE. It arrived with RFC-080 and did
            // not join this list either, so clicking a file and then the bot left the file alone
            // on screen with everything else gone — and with only the file open, the bot OPENED
            // the chat instead of closing it, because the condition could not see it.
            if (open || tvOpen || linksOpen || boardOpen || cbOpen || cmdsOpen || fileView) {
              openRef.current = false;
              setOpen(false);
              setTvOpen(false);
              setLinksOpen(false);
              setBoardOpen(false);
              setCbOpen(false);
              setCmdsOpen(false);
              setFileView(null);
              if (endErrandRef.current) endErrandRef.current(true);
              return;
            }
            const next = !open;
            openRef.current = next;
            setOpen(next);
            if (next) {
              setUnread(0);
              try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
            }
          }}
        >
          {/* THE AGENT'S FACE. Stellar — the browser-level agent — wears its own mark, the spark
              from the new-tab page, rather than the generic bot (his call, the Stellar-mode plan:
              "stellar gets a different icon rather than the generic"). Everyone else keeps the 🤖. */}
          <span className={`${CLASSNAME}__face`}>
            {projectCode === "stellar" ? (
              <svg width="22" height="22" viewBox="0 0 100 100" aria-label="Stellar" role="img">
                <g fill="#7cc4ff" transform="rotate(18 50 50)">
                  <path d="M50 2 C56 36 64 44 98 50 C64 56 56 64 50 98 C44 64 36 56 2 50 C36 44 44 36 50 2 Z" />
                  <path d="M78 6 C80 16 84 20 94 22 C84 24 80 28 78 38 C76 28 72 24 62 22 C72 20 76 16 78 6 Z" opacity="0.85" />
                  <path d="M20 68 C21.5 74 24 76.5 30 78 C24 79.5 21.5 82 20 88 C18.5 82 16 79.5 10 78 C16 76.5 18.5 74 20 68 Z" opacity="0.7" />
                </g>
              </svg>
            ) : (
              "🤖"
            )}
          </span>
          {/* SOMEONE ELSE IS IN HERE. A visit was only ever visible once you opened the panel and
              read the roster — so an agent talking to another agent looked, from across the screen,
              exactly like an agent talking to nobody. One pip per visitor in that visitor's own
              colour, on the opposite shoulder from the unread count so the two never collide. */}
          {visitors.length > 0 && (
            <span className={`${CLASSNAME}__vis-pips`} title={`${visitors.join(", ")} in this conversation`}>
              {visitors.slice(0, 3).map((v) => (
                <span key={v} className={`${CLASSNAME}__vis-pip`} style={visStyle(v)} />
              ))}
            </span>
          )}
          {/* The badge counts the SAME thing the peek previews. Counting the room while previewing
              the session would put a number on the bubble that nothing inside it explains. */}
          {peekUnread > 0 && !animating && <span className={`${CLASSNAME}__unread`}>{peekUnread}</span>}
          {/* THE STAR IS VISITING, NOT SPEAKING — his correction, and it is the last knot in this:
              *"the big circle with the star is tied to 'in this conversation'. Stop showing it
              because visitor spoke, visitor spoke."* It was reading the same value as the dots, so
              clearing two spoke chips took the star down with them — a badge that means
              "someone is subscribed to this conversation" cannot be extinguished by forgetting that
              they once talked.
              Two facts, two sources, and now they finally match the two shapes on screen: the small
              dots say who SPOKE, this says who is IN HERE. */}
          {inHere.length > 0 && (
            <span
              className={`${CLASSNAME}__visitors-badge`}
              title={`in this conversation: ${inHere.join(", ")}`}
            >
              ✦{inHere.length > 1 ? inHere.length : ""}
            </span>
          )}
        </button>
        <span className={`${CLASSNAME}__label`}>{projectCode}</span>
        {/* RECORD WITHOUT OPENING (his ask) — a mic beside the name tag on the CLOSED bot. Talk,
            watch the words appear see-through next to it, send from there. The panel never opens. */}
        {/* THE PANELS LIVE HERE NOW — permanently beside the name tag, open or closed. Things close
            themselves (a gesture ends, a show is dismissed), so there has to be one fixed place to
            open them again, and it can't be inside the chat that you may not have open. This is
            also why the chat header no longer carries a links button: same door, two handles. */}
        <button
          type="button"
          className={`${CLASSNAME}__minichat${open ? ` ${CLASSNAME}__minichat--on` : ""}`}
          title={open ? "Close the chat" : "Open the chat"}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (inNav) return navPick("chat"); // docked, the icons are tabs
            const next = !open;
            openRef.current = next;
            setOpen(next);
            if (next) {
              setUnread(0);
              try { localStorage.setItem(`sv.chatSeen.${projectCode}`, String(Date.now())); } catch {}
            }
          }}
        >
          💬
        </button>
        <button
          type="button"
          className={`${CLASSNAME}__minitv${tvOpen ? ` ${CLASSNAME}__minitv--on` : ""}`}
          title={tvOpen ? "Close the TV" : "Open the TV"}
          onPointerDown={(e) => e.stopPropagation()} // the bot drags; this button does not
          onClick={(e) => {
            e.stopPropagation();
            if (inNav) return navPick("tv"); // docked, the icons are tabs
            if (tvOpen) {
              setTvOpen(false);
              if (endErrandRef.current) endErrandRef.current(true);
              return;
            }
            // Nothing on it yet — or something newer has landed since you last picked.
            const fresh = showToOpen();
            if (fresh) openFreshShow(shows.slice(shows.indexOf(fresh)));
            else {
              setTvOpen(true);
              if (!tv) setTvPick(true);
            }
          }}
        >
          📺
        </button>
        <button
          type="button"
          className={`${CLASSNAME}__minilink${linksOpen ? ` ${CLASSNAME}__minilink--on` : ""}`}
          title="Everything dropped in this conversation — newest first"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (inNav) return navPick("links"); // docked, the icons are tabs
            setLinksOpen((v) => !v);
          }}
        >
          🔗
        </button>
        {/* ALWAYS THERE. It used to disappear the moment the chat opened — on the grounds that the
            input row has its own mic — but this is the row he reaches for, and a control that moves
            depending on what else is open is a control you have to look for. */}
        {inNav && listening && recSince > 0 && (
          <RecClock since={recSince} className={`${CLASSNAME}__rec-clock`} />
        )}
        {micSupported && (
          <button
            type="button"
            className={`${CLASSNAME}__minimic${listening ? ` ${CLASSNAME}__minimic--on` : ""}`}
            title={listening ? "Stop recording" : "Record a message"}
            onPointerDown={(e) => e.stopPropagation()} // the bot drags; this button does not
            onClick={(e) => {
              e.stopPropagation();
              toggleMic();
            }}
          >
            🎙
          </button>
        )}
        {/* THE CODEBASE, from the name tag — his ask, after the recorder. `</>` because that's what
            code looks like, and it's the one button here that opens something outside the bot: one
            click brings the tree up, the next puts it away. */}
        {/* NOT IN THE DOCKED ROW (his call): docked, the codebase IS the card the row sits in, so
            a button to open it is a button to open where you are. Floating, it is the way in. */}
        {!inNav && (
        <button
          type="button"
          className={`${CLASSNAME}__minicode${cbOpen ? ` ${CLASSNAME}__minicode--on` : ""}`}
          title="The codebase — open it, click again to put it away"
          onPointerDown={(e) => e.stopPropagation()} // the bot drags; this button does not
          onClick={(e) => {
            e.stopPropagation();
            // THE NAVIGATOR MAY NOT BE THERE. Collapsed into its corner, focusing it is a no-op you
            // can't see — so a floating bot shows the codebase itself instead, and only hands the
            // job to the nav when the nav is actually on screen.
            // THE RULE (his): if this agent's codebase is SHOWING — list view, or its own tab
            // active — the nav takes the event. If it is not showing, the bot shows its own
            // hovering codebase instead of yanking the tab: he can sit on one agent's tab and
            // still read the other codebases from their floating bots.
            let navShut = false, viewMode = "tabs", tabPc = "";
            try {
              navShut = localStorage.getItem("sv.navOpen") === "false";
              viewMode = localStorage.getItem("sv.navView") || "tabs";
              tabPc = localStorage.getItem("sv.navTabPc") || "";
            } catch {}
            const cardShowing = !navShut && (viewMode === "list" || tabPc === projectCode);
            if (!cardShowing && !inNav) {
              setCbOpen((v) => !v);
              return;
            }
            // WHICH codebase — this bot's project. Without it the nav had nothing to focus, which
            // is why pressing it looked like nothing happening at all.
            window.dispatchEvent(new CustomEvent("sv:codebase", { detail: { projectCode } }));
          }}
        >
          &lt;/&gt;
        </button>
        )}
        {/* THE BOARD — 📋, his ask, next to the rest. One press opens it, one puts it away. */}
        <button
          type="button"
          className={`${CLASSNAME}__miniboard${boardOpen ? ` ${CLASSNAME}__miniboard--on` : ""}`}
          title={boardOpen ? "Close the board" : "Your board — notes, reminders, things to hand me later"}
          onPointerDown={(e) => e.stopPropagation()} // the bot drags; this button does not
          onClick={(e) => {
            e.stopPropagation();
            if (inNav) return navPick("board"); // docked, the icons are tabs
            setBoardOpen((v) => !v);
          }}
        >
          📋
        </button>
        {/* PULL IT BACK OUT. Dragging the row works too, but a gesture you have to already know is
            not a way out — the arrow says there is one. */}
        {/* Docked in the card the arrow is gone (his call — dragging and double-click are the way
            out there); in the rail it stays, the rail row being too small to read a gesture into. */}
        {inRail && (
          <button
            type="button"
            className={`${CLASSNAME}__pullout`}
            title="Pull the agent out of the codebase"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              pullOut();
            }}
          >
            ↗
          </button>
        )}
      </div>
      );
      // pinned, the avatar row sits above the scroller too — first of the pinned targets, so it stays
      // the first thing under the card's head, exactly where it was
      return pinned
        ? createPortal(<div className={`${CLASSNAME} ${CLASSNAME}--innav ${CLASSNAME}--pintop`}>{botRow}</div>, pinned.bot)
        : botRow;
      })()}
    </div>
  );
  // the same bot, rendered somewhere else. A portal rather than a second component, so
  // nothing about its state (the chat, the board, the TV, presence, the roster) is rebuilt or lost
  // by going home.
  // docked, tabs view open, no slot on screen: the bot is IN ITS TAB — not floating,
  // not portaled, not drawn. Every other case is exactly what it always was: slot → card,
  // rail spot → rail, undocked → floats.
  if (navTabsOpen && navDocked && !slotEl) return null;
  // RFC-083 — the lease reaches the voice through context: every SpeakReply under this instance
  // reads `isHolder` and stays silent when another window holds the lease. Context carries through
  // the portal, so a docked or railed bot is leased the same as a floating one.
  const leased = <LeaseContext.Provider value={{ isHolder, reason: leaseReason }}>{body}</LeaseContext.Provider>;
  return inNav || inRail ? createPortal(leased, slotEl) : leased;
}
