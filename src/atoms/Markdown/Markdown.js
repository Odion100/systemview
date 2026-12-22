import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { linkProps } from "../../shared/linkTarget";
import ErrorBoundary from "../ErrorBoundary/ErrorBoundary";
import ReactMarkdown from "react-markdown";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { dracula } from "react-syntax-highlighter/dist/cjs/styles/prism";
// PrismLight ships NO grammars; the full `Prism` build bundles ~200 language grammars into the boot
// chunk whether or not a code block ever renders. Register the handful we actually fence — anything
// unregistered renders unhighlighted, which is a fine, cheap fallback for a rare language and far
// better than parsing every grammar on every boot. Same component API, so the color-swatch renderer
// below is untouched.
import rshJavascript from "react-syntax-highlighter/dist/cjs/languages/prism/javascript";
import rshJsx from "react-syntax-highlighter/dist/cjs/languages/prism/jsx";
import rshTypescript from "react-syntax-highlighter/dist/cjs/languages/prism/typescript";
import rshTsx from "react-syntax-highlighter/dist/cjs/languages/prism/tsx";
import rshJson from "react-syntax-highlighter/dist/cjs/languages/prism/json";
import rshBash from "react-syntax-highlighter/dist/cjs/languages/prism/bash";
import rshCss from "react-syntax-highlighter/dist/cjs/languages/prism/css";
import rshScss from "react-syntax-highlighter/dist/cjs/languages/prism/scss";
import rshMarkup from "react-syntax-highlighter/dist/cjs/languages/prism/markup";
import rshPython from "react-syntax-highlighter/dist/cjs/languages/prism/python";
import rshYaml from "react-syntax-highlighter/dist/cjs/languages/prism/yaml";
import rshDiff from "react-syntax-highlighter/dist/cjs/languages/prism/diff";
import rshSql from "react-syntax-highlighter/dist/cjs/languages/prism/sql";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkSvBlocks from "./directives";
import { splitWho } from "./docMembers";
import MembersPin from "./blocks/MembersPin";
import { addMemberPlan, addThreadMemberPlan, membersBlockOf, threadBlocksOf, clearAllThreads, fenceHealth } from "./docMembers";
import { LEAF_KINDS, leafLineNo, addLeafPlan } from "./registrationLeaf";
import { growProof } from "./claims";
import {
  MarkdownScopeProvider,
  MarkdownWriteProvider,
  MarkdownCommentsProvider,
  MarkdownMembersProvider,
  useMarkdownWrite,
  useInThread,
} from "./context";
import { useComments } from "./comments";
import { expectThread } from "./threadFocus";
import { namespaceOptions, testOptions, fileOptions, searchOptions, menuOffers, TEMPLATES } from "./menuOptions";
import { spokenForm } from "../../utils/spokenForm";
import { listeningScope, openChats } from "../../utils/listeningScope";
import { readLastChat } from "../../utils/lastChat";
import { subscribe as subscribeSpeech, view as speechView } from "../../molecules/SpeakReply/speechQueue";
import ServiceContext from "../../ServiceContext";
import BLOCKS from "./registry";
import InlineChip from "./blocks/InlineChip";
import { asChip, canOpen, renderAs } from "./inlineBlock";
import TaskItem from "./blocks/TaskItem";
import { findTaskBox, stripTaskBox } from "./taskBox";
import { colorParts, recolorAt, rehypeColorLens } from "./colorLens";
import { parseColor, formatColor } from "../CodeView/colorTokens";
import { openColorPicker } from "../CodeView/colorPicker";

import "./styles.scss";
import { normalizeFences, wrapLines, wrapLinesInThread } from "./docEdit";
import tagGrammar from "../../shared/tagGrammar";

// this atom is the ONE renderer behind every markdown surface in the app: the
// Documentation tab, help topics, story markdown panes, story .md file panes, agent notes on test
// panes, and the codebase md preview. A block registered here appears in all of them at once.
//
// `scope`          — where the document is being read from (a story pane knows its target service);
//                    without it, blocks fall back to the /specs/… URL. See context.js.
// `onSourceChange` — the WRITE path. §4.6: the document is the source of truth, so an interactive
//                    block edits the markdown it came from. A surface that can save (the doc tab via
//                    saveDoc, a file pane via writeFile) passes this; one that can't (help topics
//                    are a code registry) passes nothing, and its checkboxes stay read-only.

import { setDirectiveAttr } from "./attrBag";
import { clearAllReviews, reviewedCountOf } from "./objectives";

// default-interop off the CJS module (webpack misreads its named exports), destructured AFTER the
// import block (import/first).
const { tagsToFences, fencesToTags } = tagGrammar;

// Register the grammars PrismLight needs, AFTER all imports (import/first). Unlisted languages render
// unhighlighted — a cheap, fine fallback, and far better than bundling ~200 grammars into boot.
[
  ["javascript", rshJavascript], ["js", rshJavascript], ["jsx", rshJsx],
  ["typescript", rshTypescript], ["ts", rshTypescript], ["tsx", rshTsx],
  ["json", rshJson], ["bash", rshBash], ["sh", rshBash], ["shell", rshBash],
  ["css", rshCss], ["scss", rshScss], ["markup", rshMarkup], ["html", rshMarkup], ["xml", rshMarkup],
  ["python", rshPython], ["py", rshPython], ["yaml", rshYaml], ["yml", rshYaml],
  ["diff", rshDiff], ["sql", rshSql],
].forEach(([name, grammar]) => SyntaxHighlighter.registerLanguage(name, grammar));

// Every directive lands here as one element; the registry decides what it becomes.
const SvBlock = ({ dname, dtype, dattrs, dlabel, dlabelraw, dline, dend, dsrc, children }) => {
  const attrs = useMemo(() => {
    try {
      return JSON.parse(dattrs || "{}") || {};
    } catch {
      return {};
    }
  }, [dattrs]);
  const entry = BLOCKS[dname];
  if (!entry) {
    // Unknown block: SAY so, and say WHAT. A document written against a newer vocabulary must never
    // silently lose a paragraph in an older UI.
    return (
      <span
        className="md-chip md-chip--unknown"
        title={`"${dname}" isn't a block this version of SystemView knows — it may need an upgrade, or the name may be a typo.`}
      >
        <span className="md-chip__kind">unknown block</span>
        {dname}
      </span>
    );
  }
  // EVERY REGISTERED BLOCK HAS AN INLINE RENDERING, AND `render=` IS WHAT MAKES POSITION STOP BEING
  // THE ONLY READING. `inlineBlock.js` carries both facts; here is where they are spent.
  //   · `render="embed"` on an inline directive promotes it to block weight (and to its own range,
  //     so the document menu can still target it)
  //   · `render="link"` demotes a leaf to the chip
  //   · otherwise position decides, exactly as it always did
  const forced = renderAs(attrs);
  const kind =
    forced === "embed" && dtype === "inline" ? "leaf" : forced === "link" && dtype === "leaf" ? "inline" : dtype;
  // A block with no chip of its own, written inside a sentence, draws the GENERIC chip rather than
  // its block-weight component. Measured 2026-12-18: fifty-four of fifty-eight registered names had
  // no inline reading at all, so writing one mid-sentence put raw source on the page — and the four
  // that did translate reached components that render a diff, a commit record or a claim row inside
  // a `<p>`, which is invalid markup before it is bad layout. That is the whole of "a lot of them
  // just break too".
  // A BARE `:name` IN PROSE IS PROSE. remark-directive reads `:commit` with no bracket and no bag as
  // a textDirective — so a sentence quoting a directive by name (*"the record is:commit{sha=…"*,
  // with the closing brace lost to a line wrap) arrived here as a block and drew a chip with no
  // subject. The grammar already refuses the same shape on the way in (`inlineDirective` returns
  // null without a label or a bag); this is the renderer keeping the same rule, because the two
  // spellings must not disagree about what counts as a block.
  const bare = kind === "inline" && !dlabel && !Object.keys(attrs).length;
  if (bare) return `:${dname}`;
  const Component = entry.Component;
  // THE CHIP OPENS THE REAL BLOCK. `Component` is handed down rather than looked up inside the chip,
  // because the registry imports the blocks and a block importing the registry back is a cycle — and
  // because the resolution rule belongs in one place. His ask: *"the ones that are in line should
  // still have all the same functionality as the ones that don't."*
  if (asChip({ name: dname, kind, attrs }))
    return (
      <InlineChip name={dname} label={dlabel} attrs={attrs} Block={canOpen(dname) ? Component : null}>
        {children}
      </InlineChip>
    );
  // ONE BAD BLOCK IS NOT A BAD DOCUMENT. Every directive renders arbitrary component code against
  // attributes a human typed, so a missing field in a `{…}` is one `undefined.foo` away from
  // unmounting the whole window — which is exactly how it went twice on 2026-10-19. Contained
  // here, the block becomes one line saying it could not be drawn and the prose around it keeps
  // reading. `quiet` because a document is not the place for a panel-sized notice.
  const block = (
    <ErrorBoundary label={`The ${dname} block`} quiet>
      <Component name={dname} kind={kind} attrs={attrs} label={dlabel} rawLabel={dlabelraw} line={dline} src={dsrc}>
        {children}
      </Component>
    </ErrorBoundary>
  );
  // An inline directive (`:ns[…]`) sits INSIDE a paragraph — its paragraph already carries the range,
  // and wrapping it in a div would break the line. A leaf or container block gets its own range, so
  // the document menu can target the block itself: "remove this thread", "insert after this chart".
  if (kind === "inline" || !dline) return block;
  return (
    // `data-md-id` is the block's OWN id (`::question{id=pick}`) — the only stable address for one
    // block among several of the same kind, and the one thing a namespace or a file line-range
    // genuinely cannot express. It's what lets an agent point INSIDE an open document.
    <div
      className="md-block"
      data-md-start={dline}
      data-md-end={dend || dline}
      data-md-name={dname}
      data-md-kind={dtype}
      data-md-id={attrs.id || undefined}
    >
      {block}
    </div>
  );
};

// GFM already has checklist syntax, so a checklist needs NO new storage: toggling one rewrites the
// `- [ ]` on that source line and hands the whole document back to the surface to save. The line
// number comes from the mdast node's position, which is why this lives here and not in a block.
function toggleTaskLine(source, line) {
  const lines = String(source).split("\n");
  const i = line - 1;
  if (i < 0 || i >= lines.length) return null;
  const next = lines[i].replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/, (m, lead, mark) =>
    `${lead}[${mark === " " ? "x" : " "}]`
  );
  if (next === lines[i]) return null;
  lines[i] = next;
  return lines.join("\n");
}

// The margin affordance: hover any block in a document that can be saved and a 💬+ appears beside it;
// click and that block is wrapped in a thread, ready for your reply. This is what makes commenting
// something you do WHILE READING instead of a thing you have to plan — you don't have to decide in
// advance which paragraphs deserve a wrapper.
//
// It wraps by SOURCE LINE RANGE, which every rendered element carries (`node.position` survives the
// mdast→hast conversion). Only top-level blocks get the affordance: `position.start.column === 1`
// means "not nested inside a list item or another container", which keeps the margin quiet.
const Commentable = ({ node, tag: Tag, children, ...props }) => {
  const { threadable } = useMarkdownWrite();
  const inThread = useInThread();
  const pos = node && node.position;
  const canWrap =
    threadable && !inThread && pos && pos.start && pos.end && pos.start.column === 1 && pos.start.line;
  // THE LINE RANGE IS AN ADDRESS, NOT AN AFFORDANCE. The wrapper below is what makes a block
  // threadable; the range is what lets anything POINT at it — pointing at lines in a document has
  // to work on one you are only reading, which is most of them. So an unwrapped block carries the
  // range on the element itself.
  const addressable = pos && pos.start && pos.end && pos.start.column === 1 && pos.start.line;
  const lineAttrs =
    addressable && !canWrap ? { "data-md-start": pos.start.line, "data-md-end": pos.end.line } : {};
  // Void elements (hr) must not receive children — React hard-errors on it.
  const el =
    Tag === "hr" ? <Tag {...props} {...lineAttrs} /> : <Tag {...props} {...lineAttrs}>{children}</Tag>;
  if (!canWrap) return el;
  return (
    // The line range rides the DOM as data — that's how the right-click menu knows which block you
    // aimed at without React having to track the pointer. No hover 💬 in the margin anymore (his
    // call: an invisible corner button pushing left space, when right-click already starts threads).
    <div className="md-commentable" data-md-start={pos.start.line} data-md-end={pos.end.line}>
      {el}
    </div>
  );
};

// The right-click menu over a document. Everything it offers is an EDIT TO THE MARKDOWN — start a
// thread here, drop a block in below — because the document is the state; there is no side channel a
// menu could write to instead. It only appears where the surface can save, and it names the block you
// aimed at so you know what "here" means.
// Items that need no target write themselves; the rest open a DRAWER that asks the one question the
// block needs. `drawer` names the option list, `template` the block it writes.
// WRAPPERS go AROUND the block you right-clicked — that's what a container directive is for, and
// "insert an empty callout below" was never the thing you wanted from one.
const WRAPS = [
  { label: "Approval", open: ':::approval{ask="Approve this?"}' },
  { label: "Callout", open: ":::callout{type=info}" },
  { label: "Fold", open: ':::details{summary="Click to open"}' },
];

const INSERTS = [
  { label: "Question", text: "::question[Ask something]{options=yes|no}" },
  { label: "Checklist", text: "- [ ] first thing\n- [ ] second thing" },
  { label: "Runnable steps", drawer: "run" },
  { label: "Saved test", drawer: "test" },
  { label: "Logs", drawer: "logs" },
  { label: "Chart", drawer: "chart" },
  { label: "File", drawer: "file" },
  { label: "Diff", drawer: "diff" },
  // HIS ASK — the code search we just shipped, reachable from here: *"I want it on the right click
  // menu… a file search option to click… similar in size to the right click menu. I can interact
  // with it and choose a file."* It is the last offer because it is the widest: every other drawer
  // asks about the project you are in, and this one asks the whole machine.
  { label: "Search the codebase", drawer: "search" },
];

const DRAWER_TITLE = {
  run: "Which method should the steps call?",
  test: "Which saved test?",
  logs: "Logs for which namespace?",
  chart: "Which report?",
  file: "Which file?",
  diff: "Which changed file?",
  // RFC-071 — adding a member is PICKING one, not typing a line. His: *"where's my ability to add
  // members to the document?"*
  members: "Who should hear about this document?",
  "thread-members": "Who is in this thread?",
  register: "What is this document?",
  search: "Search every project for…",
};

// One drawer: the options for a block that needs a target, filtered as you type. It lives inside the
// menu rather than replacing it, so picking is one gesture and Back is always there.
// A LIVE DRAWER ASKS THE WORLD; EVERY OTHER ONE FILTERS A LIST IT ALREADY HAS. The difference is
// one prop (`onQuery`) because the rest of the drawer — its size, its Back, the way a row is picked
// — is the same gesture either way, which is exactly what he asked for: the search arrives AS the
// menu, not as a second window with its own chrome.
//
// DEBOUNCED, BECAUSE EACH KEYSTROKE IS A `git grep` IN EVERY REPO. Unbounded typing against that
// door is the shape that took his machine down in December; the search layer bounds the fan-out to
// four lanes and this bounds how often the fan-out starts.
//
// AND `seed` IS A STARTING QUERY, NOT A REQUIREMENT. He said the selection half twice and said it
// was optional both times — *"it doesn't matter if I click on something at all. Or highlight
// something."* So a seed runs one search on open and is otherwise indistinguishable from typing it.
const Drawer = ({ name, options, loading, onPick, onBack, onQuery, seed = "", note }) => {
  const [q, setQ] = useState(seed);
  const live = !!onQuery;
  const fired = useRef(null);
  useEffect(() => {
    if (!live) return;
    if (fired.current === q) return;
    const t = setTimeout(() => {
      fired.current = q;
      onQuery(q);
    }, q === seed ? 0 : 220);
    return () => clearTimeout(t);
  }, [q, live, onQuery, seed]);
  // A live drawer shows what came back; a list drawer narrows what it was handed.
  const shown = live ? options.slice(0, 60) : options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  return (
    <>
      <button type="button" className="md-menu__back" onClick={onBack}>
        ‹ Back
      </button>
      <div className="md-menu__head">{DRAWER_TITLE[name] || "Pick one"}</div>
      <input
        className="md-menu__filter"
        autoFocus
        placeholder={live ? "search…" : "filter…"}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onClick={(e) => e.stopPropagation()}
      />
      <div className="md-menu__list">
        {loading ? (
          <div className="md-menu__note">loading…</div>
        ) : !shown.length ? (
          <div className="md-menu__note">
            {live
              ? q.trim()
                ? "nothing contains that"
                : "type to search every project"
              : options.length
              ? "nothing matches"
              : "nothing to pick — is a service connected?"}
          </div>
        ) : (
          shown.map((o) => (
            <button key={o.value} type="button" className="md-menu__item" onClick={() => onPick(o.value)} title={o.label}>
              {o.kind ? <span className={`md-menu__tag${o.base ? " md-menu__tag--name" : ""}`}>{o.kind}</span> : null}
              {o.base ? (
                <span className="md-menu__path">
                  <span className="md-menu__dir">{o.dir}</span>
                  {o.base}
                </span>
              ) : (
                o.label
              )}
            </button>
          ))
        )}
      </div>
      {/* WHAT COULD NOT BE SEARCHED, SAID HERE. A project whose folder is gone has not been
          searched, and letting it fall into "nothing contains that" is the drawer telling the one
          lie a search must never tell. */}
      {note ? <div className="md-menu__note md-menu__note--warn">{note}</div> : null}
    </>
  );
};

const DocMenu = ({ at, onPick, onClose, canThread, canAddMember, canRegister, threadCount = 0, reviewedCount = 0, openDrawer, drawer }) => {
  // WHAT IS OFFERED IS `menuOffers`' ANSWER, not this render's. The conditions used to be the JSX's
  // own and so nothing could assert them — this component cannot be mounted in a test, which made
  // every verb it gates unspec'able (found proving RFC-075 c4: a proof is offered on a leaf claim
  // and withheld on a container one, and neither half was assertable). The rendering is still here;
  // the deciding is not.
  const offers = menuOffers(at, { canThread, canAddMember, canRegister, threadCount, reviewedCount });
  const [armed, setArmed] = useState(false);
  const [armedClear, setArmedClear] = useState(false); // two-step confirm on removal
  const [armedRev, setArmedRev] = useState(false); // same, for taking a whole review pass back
  const rootRef = useRef(null);
  useEffect(() => {
    const inside = (e) => rootRef.current && e.target instanceof Node && rootRef.current.contains(e.target);
    const bye = (e) => {
      // Scrolling the LIST is how you reach the option you want — only a scroll of the page behind
      // the menu should dismiss it. (Capture-phase scroll fired for the drawer's own list too, so
      // the menu closed the instant you tried to scroll it.)
      if (inside(e)) return;
      // AND ONLY A SCROLL OF THE GROUND UNDER THE MENU (his catch, carded then ordered,
      // 2026-10-26: "every log row the chat adds closes my right-click menu"). The capture-phase
      // listener heard EVERY scroll in the window — and the chat auto-scrolls on each new row, so
      // the menu died whenever an agent so much as logged a line. A scroll dismisses only when the
      // scrolled element actually contains the menu — the surface it is sitting on moving under it.
      if (e.type === "scroll") {
        const t = e.target === document ? document.documentElement : e.target;
        if (!(t instanceof Node && rootRef.current && t.contains(rootRef.current))) return;
      }
      onClose();
    };
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("click", bye);
    window.addEventListener("scroll", bye, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("click", bye);
      window.removeEventListener("scroll", bye, true);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  // Keep it on screen when you right-click near an edge.
  const style = {
    left: Math.min(at.x, window.innerWidth - 210),
    top: Math.min(at.y, window.innerHeight - 330),
  };
  // A drawer takes over the menu body: you're answering its question now, and Back returns.
  if (drawer)
    return (
      <div ref={rootRef} className="md-menu md-menu--drawer" style={style} onClick={(e) => e.stopPropagation()}>
        <Drawer
          name={drawer.name}
          options={drawer.options}
          loading={drawer.loading}
          onQuery={drawer.onQuery}
          seed={drawer.seed}
          note={drawer.note}
          onBack={() => openDrawer(null)}
          onPick={(value) => onPick({ kind: "insert-from", drawer: drawer.name, value })}
        />
      </div>
    );

  return (
    <div ref={rootRef} className="md-menu" style={style} onClick={(e) => e.stopPropagation()}>
      <div className="md-menu__head">{at.label}</div>
      {/* LISTEN — the only verb in this menu that writes nothing, so it sits first and is offered
          wherever there is something to read: a read-only document, another project's repo, a
          block whose host cannot save. His ask: *"I want to be able to just listen."* */}
      {offers.listen && (
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => onPick({ kind: "listen" })}>
          🎧 Listen to this <span className="md-menu__hint">in the agent's voice</span>
        </button>
      )}
      {/* THE WHOLE DOCUMENT, offered everywhere — including off every block, which is the gap the
          per-block item leaves and the one place there is nothing else to pick. */}
      <button
        type="button"
        className="md-menu__item md-menu__item--lead"
        onClick={() => onPick({ kind: "listen", whole: true })}
      >
        🎧 Listen to the whole document
      </button>
      {/* What you can do depends on WHAT YOU HIT. Inside a thread, the useful verb is removing it;
          on a plain block, starting one; on empty space, there's nothing to wrap — you can still
          insert, which lands at the end of the document. */}
      {offers.unwrapBlock ? (
        // A WRAPPER comes off without taking anything with it — the content was surrounded, not
        // absorbed — so this needs no confirmation step.
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => onPick({ kind: "unwrap-block" })}>
          🗑 Remove this {at.block.name} <span className="md-menu__hint">keeps the content</span>
        </button>
      ) : offers.removeBlock ? (
        <button
          type="button"
          className={`md-menu__item md-menu__item--lead${armed ? " md-menu__item--armed" : ""}`}
          onClick={() => (armed ? onPick({ kind: "remove" }) : setArmed(true))}
        >
          {armed ? `Really remove this ${at.block.name}?` : `🗑 Remove this ${at.block.name}`}
        </button>
      ) : null}
      {/* RFC-071 — MEMBERSHIP IS THE DOCUMENT'S, so this sits above the per-block verbs and lands at
          the top of the file wherever you right-clicked. Offered once: a second members line would
          be a second answer to one question. */}
      {offers.addMember ? (
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => openDrawer("members")}>
          👥 Add a member to this document <span className="md-menu__hint">who hears when it changes</span>
          <span className="md-menu__more">›</span>
        </button>
      ) : null}
      {/* RFC-075 round two — CLEAR ALL THREADS, double-confirmed (his). The first press arms it,
          the second does it; everything the threads wrapped stays, the conversations go. */}
      {offers.clearThreads ? (
        <button
          type="button"
          className={`md-menu__item md-menu__item--lead${armedClear ? " md-menu__item--armed" : ""}`}
          onClick={() => (armedClear ? onPick({ kind: "clear-threads" }) : setArmedClear(true))}
        >
          {armedClear
            ? `Really clear ${threadCount} thread${threadCount === 1 ? "" : "s"} and their replies?`
            : `🧹 Clear all threads (${threadCount})`}
          {!armedClear ? <span className="md-menu__hint">keeps what they wrapped</span> : null}
        </button>
      ) : null}
      {/* TAKE THE WHOLE REVIEW PASS BACK (his ask) — `reviewed=` is HIS reading mark, so re-reading
          an arc starts by clearing it. The card's own check takes one back; 23 objectives need one
          gesture. Armed like the others: a stray right-click must not erase a pass he has done. */}
      {offers.clearReviews ? (
        <button
          type="button"
          className={`md-menu__item md-menu__item--lead${armedRev ? " md-menu__item--armed" : ""}`}
          onClick={() => (armedRev ? onPick({ kind: "clear-reviews" }) : setArmedRev(true))}
        >
          {armedRev
            ? `Really unmark ${reviewedCount} review${reviewedCount === 1 ? "" : "s"}?`
            : `☑️ Unmark all reviews (${reviewedCount})`}
          {!armedRev ? <span className="md-menu__hint">so you can review them again</span> : null}
        </button>
      ) : null}
      {/* RFC-075 — a leaf claim grows a proof. Offered only on a claim that has none: a container
          claim already holds its fold, and this gesture is the one way a statement gains one
          without being retyped. */}
      {offers.addProof ? (
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => onPick({ kind: "add-proof" })}>
          🧾 Add a proof to this claim <span className="md-menu__hint">the check, pressable</span>
        </button>
      ) : null}
      {/* RFC-073 c10 — registering is a PICK. Offered only while the document says nothing: a leaf
          is identity, a document is one thing, and the door closes the moment one exists. */}
      {offers.register ? (
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => openDrawer("register")}>
          📇 Register this document <span className="md-menu__hint">rfc · arc · report · gap</span>
          <span className="md-menu__more">›</span>
        </button>
      ) : null}
      {offers.threadVerbs ? (
        <>
          <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => onPick({ kind: "unthread" })}>
            💬 Remove this thread <span className="md-menu__hint">keeps the content</span>
          </button>
          {/* THREAD MEMBERS — who this conversation is for, as opposed to who watches the file. A
              thread with none inherits the document's, which is why this says "just this thread".
              REMOVING is on the chips, not here: *"you can't remove one person from the thread"* —
              this menu's clear-all wiped the list in one press and the × on each chip replaces it. */}
          <button type="button" className="md-menu__item" onClick={() => openDrawer("thread-members")}>
            👥 Add a member to this thread <span className="md-menu__hint">just this conversation</span>
            <span className="md-menu__more">›</span>
          </button>
        </>
      ) : offers.startThread ? (
        <button type="button" className="md-menu__item md-menu__item--lead" onClick={() => onPick({ kind: "thread" })}>
          💬 Start a thread here
        </button>
      ) : (
        <div className="md-menu__note">
          {offers.note === "no-save" ? "Replies need a place to save — none here." : "Nothing to wrap here."}
        </div>
      )}
      {offers.wraps ? (
        <>
          <div className="md-menu__sep">Wrap this in</div>
          {WRAPS.map((w) => (
            <button
              key={w.label}
              type="button"
              className="md-menu__item"
              onClick={() => onPick({ kind: "wrap", open: w.open })}
            >
              {w.label}
            </button>
          ))}
        </>
      ) : null}
      <div className="md-menu__sep">{offers.insertAt === "below" ? "Insert below" : "Insert at the end"}</div>
      {INSERTS.map((b) => (
        <button
          key={b.label}
          type="button"
          className="md-menu__item"
          onClick={() => (b.drawer ? openDrawer(b.drawer) : onPick({ kind: "insert", text: b.text }))}
        >
          {b.label}
          {b.drawer ? <span className="md-menu__more">›</span> : null}
        </button>
      ))}
    </div>
  );
};

// Remove a CONTAINER wrapper — thread, approval, callout, fold, tabs — keeping everything it
// wrapped. Deleting the two fence lines is the whole operation: the content was never moved INTO the
// block, it was surrounded by it, so removing the block must not remove the writing. (A thread's
// replies also stay in the sidecar under its id — unwrapping is not "delete the conversation".)
export function unwrapContainer(source, startLine, endLine, name) {
  const lines = String(source).split("\n");
  const a = startLine - 1;
  const b = endLine - 1;
  if (a < 0 || b >= lines.length || b <= a) return null;
  const open = name ? new RegExp(`^\\s*:{3,}\\s*${name}\\b`) : /^\s*:{3,}\s*[a-zA-Z]/;
  if (!open.test(lines[a])) return null;
  if (!/^\s*:{3,}\s*$/.test(lines[b])) return null;
  return [...lines.slice(0, a), ...lines.slice(a + 1, b), ...lines.slice(b + 1)].join("\n");
}

export const unwrapThread = (source, startLine, endLine) =>
  unwrapContainer(source, startLine, endLine, "thread");

// Delete a block's own source lines — how you remove one of OUR blocks (a chart, a logs view, a run)
// from a document. Only offered for directive blocks, never for prose: deleting a paragraph by
// right-clicking near it is the kind of easy mistake a document should not make possible.
export function removeLines(source, startLine, endLine) {
  const lines = String(source).split("\n");
  const a = startLine - 1;
  const b = endLine - 1;
  if (a < 0 || b >= lines.length || b < a) return null;
  const rest = [...lines.slice(0, a), ...lines.slice(b + 1)];
  // Don't leave the blank-line pair the block used to sit between.
  if (a > 0 && rest[a - 1] === "" && rest[a] === "") rest.splice(a, 1);
  return rest.join("\n");
}

// Append text INSIDE a container directive, just before its closing fence — how a reply is written
// into the thread it belongs to. Finds the matching close by counting nested opens, so a thread
// holding tabs or a callout still gets its reply in the right place.
export function appendInsideContainer(source, openLine, text) {
  const lines = String(source).split("\n");
  const i = openLine - 1;
  if (i < 0 || i >= lines.length) return null;
  const open = lines[i].match(/^(\s*)(:{3,})(\s*[a-zA-Z].*)$/);
  if (!open) return null;
  // Find the matching close.
  let depth = 0;
  let closeAt = -1;
  for (let n = i; n < lines.length; n++) {
    if (/^\s*:{3,}\s*[a-zA-Z]/.test(lines[n])) depth++;
    else if (/^\s*:{3,}\s*$/.test(lines[n])) {
      depth--;
      if (depth === 0) {
        closeAt = n;
        break;
      }
    }
  }
  if (closeAt < 0) return null;

  const body = [...lines.slice(0, closeAt), ...String(text).split("\n"), ...lines.slice(closeAt)];
  // normalizeFences settles every width in one pass: the thread widens over its new reply, AND any
  // container enclosing the thread (a col, a callout) widens over the thread. The old local widening
  // fixed only the first hop and broke inside columns.
  return normalizeFences(body.join("\n"));
}

// Remove a container that STARTS on this line, fence and contents — used to delete one reply.
export function removeContainerAt(source, openLine) {
  const lines = String(source).split("\n");
  const i = openLine - 1;
  if (i < 0 || i >= lines.length) return null;
  if (!/^\s*:{3,}\s*[a-zA-Z]/.test(lines[i])) return null;
  let depth = 0;
  for (let n = i; n < lines.length; n++) {
    if (/^\s*:{3,}\s*[a-zA-Z]/.test(lines[n])) depth++;
    else if (/^\s*:{3,}\s*$/.test(lines[n])) {
      depth--;
      if (depth === 0) return [...lines.slice(0, i), ...lines.slice(n + 1)].join("\n");
    }
  }
  return null;
}

// Drop a block into the source after a given line, with the blank lines a directive needs to parse.
export function insertAfterLine(source, line, text) {
  const lines = String(source).split("\n");
  const i = Math.min(Math.max(line, 0), lines.length);
  return normalizeFences(
    [...lines.slice(0, i), "", ...String(text).split("\n"), ...lines.slice(i)].join("\n"),
  );
}

// FENCE NORMALIZER — the one rule of container directives is that an outer fence must be LONGER
// than every fence inside it. Writers used to enforce this locally (widen a thread when a reply
// lands) and missed the enclosing containers entirely: starting a thread INSIDE a `:::col` wrote a
// same-length fence, the parser closed the col early, and raw colons leaked into the render. This
// pass rebuilds every container's fence bottom-up (children + 1, min 3) over the whole document, so
// any structurally-sound write comes out consistent no matter how deep it landed. Fences inside
// code blocks are examples, not structure — untouched. An unbalanced document is returned as-is:
// guessing at repair could eat someone's writing.

export { normalizeFences, wrapLines, wrapLinesInThread };

// THE COLOUR SWATCH — the code editor's lens, in markdown (his ask, 2026-11-24: "you know how in
// the code blocks, you can show the colors and make them selectable — I need a similar ability in
// the markdown files"). A chip wearing the colour sits with the literal; clicking it opens the
// SAME picker the code editor uses, and the pick writes back in the notation the author wrote
// (`#fff` stays three digits — colorTokens' write-back rule). Where the surface cannot save, or
// the literal carries no source address (line 0), the chip is a lens only and does not invite.
// the colour painted as a layer OVER the chip's checkerboard (a flat gradient), so an alpha
// colour reads as alpha — a plain `background:` shorthand would wipe the checkerboard under it
const chipPaint = (c) =>
  `linear-gradient(${c}, ${c}), conic-gradient(rgba(128,128,128,.25) 0 25%, transparent 0 50%, rgba(128,128,128,.25) 0 75%, transparent 0)`;

export const ColorSwatch = ({ raw, line, col, editable, onRecolor }) => {
  const ref = useRef(null);
  const chipRef = useRef(null);
  // The picker opens EVERYWHERE — his call: in the chat it is a way to point at a colour while
  // talking ("it might be a way for me to talk to you and pick a color"). Only the WRITE needs
  // a saveable source and an address; without one the chip repaints locally and a refresh takes
  // it back, which is the honest version of "not saved".
  const canWrite = editable && line > 0 && typeof onRecolor === "function";
  return (
    <span ref={ref} className="md-color" title={canWrite ? `${raw} — click the chip to change it` : `${raw} — click to try a colour (not saved here)`}>
      <i
        ref={chipRef}
        className="md-color__chip"
        style={{ backgroundImage: chipPaint(raw), backgroundSize: "auto, 8px 8px" }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const parsed = parseColor(raw) || { kind: "hex6", alpha: 1 };
          openColorPicker({
            anchor: ref.current,
            raw,
            // live and free — repainting the chip touches no document
            onPreview: (hex, alpha) => {
              if (chipRef.current) chipRef.current.style.backgroundImage = chipPaint(formatColor(hex, { ...parsed, alpha }));
            },
            // once, when the gesture ends — the write where there is one, the repaint where not
            onPick: (hex, alpha) => {
              const next = formatColor(hex, { ...parsed, alpha });
              if (chipRef.current) chipRef.current.style.backgroundImage = chipPaint(next);
              if (canWrite) onRecolor(line, col, raw, next);
            },
          });
        }}
      />
      {raw}
    </span>
  );
};

// FENCED CODE GETS THE SAME LENS, through the highlighter's own token walk — no second tokenizer.
// Prism keeps a hex literal in one token so those swatch cleanly; an `rgb(…)` Prism split across
// tokens stays plain, a stated limit rather than a reason to re-parse. `pos` runs cumulatively
// over the emitted text, which IS the fence body, so line/col stay true for the write-back.
const fenceText = (value, pos, keyBase, swatch) => {
  const out = [];
  colorParts(String(value == null ? "" : value), { named: true }).forEach((p, j) => {
    if (p.text != null) {
      out.push(p.text);
      for (const ch of p.text) {
        if (ch === "\n") {
          pos.line += 1;
          pos.col = 1;
        } else pos.col += 1;
      }
    } else {
      out.push(swatch(p.color, pos.line, pos.col, `${keyBase}-c${j}`));
      pos.col += p.color.length;
    }
  });
  return out;
};
const fenceNodes = (nodes, stylesheet, pos, keyBase, swatch) =>
  (nodes || []).map((n, i) => {
    const key = `${keyBase}-${i}`;
    if (n.type === "text") return <React.Fragment key={key}>{fenceText(n.value, pos, key, swatch)}</React.Fragment>;
    const cls = (n.properties && n.properties.className) || [];
    const style = cls.reduce((s, c) => ({ ...s, ...((stylesheet && stylesheet[c]) || {}) }), {});
    return (
      <span key={key} className={cls.join(" ")} style={style}>
        {fenceNodes(n.children, stylesheet, pos, key, swatch)}
      </span>
    );
  });

// One counter per window, so two documents listening cannot name the same item.
let listenSeq = 0;

const Markdown = ({ children, dark = false, scope = null, onSourceChange = null, commentKey = null }) => {
  // EVERY BLOCK ANSWERS TO A TAG — the window's parse seam. Tag-form blocks translate to the one
  // directive grammar BEFORE remark ever sees them; a source with no tags comes back identical
  // (===), so nothing changes for any existing document. The transform is line-preserving, which is
  // what lets every write below (toggles, presses, setAttr) keep addressing document lines — and
  // since the writes run on the translated source, the first edit to a tag-form document saves the
  // canonical form back: the write path never learns tags.
  const source = typeof children === "string" ? tagsToFences(children) : "";
  const editable = typeof onSourceChange === "function";
  const [menu, setMenu] = useState(null); // the right-click menu: {x, y, start, end, label}
  const [drawer, setDrawer] = useState(null); // an open drawer: {name, options, loading}
  const { connectedServices = [] } = useContext(ServiceContext);

  // The handler reads the CURRENT source/callback through a ref, so its identity never changes.
  // Without this the `components` map is rebuilt on every edit, and since React treats a new
  // function as a NEW COMPONENT TYPE, every <li>/<code> subtree unmounts and remounts mid-edit.
  const live = useRef({ source, onSourceChange, editable });
  live.current = { source, onSourceChange, editable };
  const onToggle = useCallback((line) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can) return;
    const next = toggleTaskLine(src, line);
    if (next != null) save(next);
  }, []);

  // The colour lens's write — same shape as onToggle: address in, whole document back out.
  // recolorAt refuses (null) when the literal is not on that line anymore; a refused write
  // changes nothing, which beats guessing at somebody's document.
  const onRecolor = useCallback((line, col, raw, next) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can) return;
    const out = recolorAt(src, line, col, raw, next);
    if (out != null) save(out);
  }, []);

  // ONE ATTRIBUTE, OR SEVERAL IN ONE WRITE. `setAttr(line, key, value)` is the original door; a
  // block that has to land `state= by= at= note=` together (`::claim`) passes an object instead —
  // four sequential calls would each start from the source as it was BEFORE the save and clobber
  // each other, because the surface hands the new source back only after it saved.
  const setAttr = useCallback((line, key, value) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !line) return;
    const pairs = key && typeof key === "object" ? Object.entries(key) : [[key, value]];
    let next = src;
    for (const [k, v] of pairs) {
      const n = setDirectiveAttr(next, line, k, v);
      if (n != null) next = n;
    }
    if (next !== src) save(next);
  }, []);
  // SEVERAL LINES, ONE SAVE — the door a facilitation step needs (RFC-076 §3: "mark the 23 claims
  // that are yours" is one press writing onto 23 lines). Sequential setAttr calls each start from
  // the source as it was before the save and clobber each other — the exact failure the object
  // form above exists to prevent, one level up. Takes [{line, pairs}], applies in one pass.
  const setAttrs = useCallback((writes) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !Array.isArray(writes) || !writes.length) return;
    let next = src;
    for (const w of writes) {
      if (!w || !w.line || !w.pairs) continue;
      for (const [k, v] of Object.entries(w.pairs)) {
        const n = setDirectiveAttr(next, w.line, k, v);
        if (n != null) next = n;
      }
    }
    if (next !== src) save(next);
  }, []);
  const startThread = useCallback((from, to) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !from) return;
    const next = wrapLinesInThread(src, from, to || from);
    if (next == null) return;
    // Whatever id the wrapper just claimed is the one that should open itself.
    const m = next.slice(0).match(/:{3,}thread\{id=(t\d+)\}/g);
    const id = m && m.length ? m[m.length - 1].match(/id=(t\d+)/)[1] : null;
    if (id) expectThread(id);
    save(next);
  }, []);
  // One sidecar read per document, shared by every `:::thread` in it.
  const comments = useComments(commentKey, scope && scope.projectCode);
  // Starting a thread needs BOTH a document to write the wrapper into and a store to keep replies in.
  const threadable = editable && !!commentKey && comments.writable;
  // Writing a reply INTO the thread it belongs to, and deleting one — the document is the store.
  const appendInside = useCallback((openLine, text) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !openLine) return;
    const next = appendInsideContainer(src, openLine, text);
    if (next != null) save(next);
  }, []);
  const removeBlock = useCallback((openLine) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !openLine) return;
    const next = removeContainerAt(src, openLine);
    if (next != null) save(next);
  }, []);
  // RFC-075 round two — append at the DOCUMENT'S END: the door the `::claims` bar uses to write the
  // dated STATUS heading when every claim is met. One blank line of separation, one trailing newline.
  const appendEnd = useCallback((text) => {
    const { source: src, onSourceChange: save, editable: can } = live.current;
    if (!can || !text) return;
    save(`${String(src).replace(/\s*$/, "")}\n\n${text}\n`);
  }, []);
  // INSERTING A BLOCK THE DOCUMENT DOES NOT HAVE YET. Everything else here edits something already
  // on the page; this is the one door for a control that has to CREATE its block before it can
  // write into it — the corner verdict chips, whose whole point is that nothing lives in the draft
  // until he decides. Same shape as the others: the live source, the real save, refused when the
  // surface is read-only.
  const writeApi = useMemo(
    () => ({ editable, setAttr, setAttrs, startThread, threadable, appendInside, removeBlock, appendEnd }),
    [editable, setAttr, setAttrs, startThread, threadable, appendInside, removeBlock, appendEnd]
  );

  const components = useMemo(
    () => ({
      svblock: SvBlock,
      // A PLAIN LINK TO A PLAIN WEBSITE OPENS AWAY, AND UNTIL NOW IT DID NOT.
      //
      // There was no `a` override here at all, so a markdown link in a report rendered as a bare
      // `<a href>` — and clicking an external one navigated THE WHOLE WINDOW off SystemView. His
      // tabs, his open panes, his running conversation: gone, and landed on somebody else's page.
      // That is the reload catastrophe arriving through a different door, and the chat has guarded
      // against it for as long as `ChatLink` has existed. The documents never did.
      //
      // His question, 2026-12-22: *"all links are supposed to pop up in another window by default,
      // right?"* — *"there's a regular link in my document, or a regular website. So what about
      // that?"* That link is this line.
      //
      // OURS ARE LEFT ALONE, deliberately: a relative href is handled by whatever is rendering the
      // document, and `rel="noopener"` on an external one also stops the page it opens from
      // reaching back through `window.opener`.
      a: ({ node, href, children, ...rest }) => (
        <a href={href} {...linkProps(href)} {...rest}>
          {children}
        </a>
      ),
      // Every top-level block gets the start-a-thread affordance in its margin.
      p: (p) => <Commentable tag="p" {...p} />,
      h1: (p) => <Commentable tag="h1" {...p} />,
      h2: (p) => <Commentable tag="h2" {...p} />,
      h3: (p) => <Commentable tag="h3" {...p} />,
      h4: (p) => <Commentable tag="h4" {...p} />,
      h5: (p) => <Commentable tag="h5" {...p} />,
      h6: (p) => <Commentable tag="h6" {...p} />,
      table: (p) => <Commentable tag="table" {...p} />,
      blockquote: (p) => <Commentable tag="blockquote" {...p} />,
      ul: (p) => <Commentable tag="ul" {...p} />,
      ol: (p) => <Commentable tag="ol" {...p} />,
      // CODE FENCES and dividers are blocks too (his catch: "I can't wrap code blocks — it
      // says document") — the fence's pre carries the full source range like any paragraph.
      pre: (p) => <Commentable tag="pre" {...p} />,
      hr: (p) => <Commentable tag="hr" {...p} />,
      // A task-list item. GOTCHA: the `node` here is the HAST node, not mdast — remark-gfm has
      // already turned `- [ ]` into `<li class="task-list-item"><input type=checkbox disabled>`, so
      // `node.checked` does NOT exist. Read the state off that input child, and drop react-markdown's
      // rendered (disabled) input in favour of a live one. `node.position` survives the mdast→hast
      // conversion, which is what gives us the source line to write back to.
      //
      // WHERE the input sits depends on whether the list is tight or loose, and both halves used to
      // assume tight — `taskBox.js` carries the shapes and what it cost.
      li({ node, children, className, ...props }) {
        const classes = ((node && node.properties && node.properties.className) || []).join(" ");
        const box = findTaskBox(node);
        if (classes.includes("task-list-item") || box) {
          const checked = !!(box && box.properties && box.properties.checked);
          const line = node.position && node.position.start && node.position.start.line;
          const rest = stripTaskBox(children);
          // TaskItem rather than the markup inline, because ticking a task is a DECISION and has
          // to tell the document's members — and this file cannot do that itself: it is the
          // component that provides the member context, so it cannot consume it.
          return (
            <TaskItem line={line} checked={checked} editable={editable} onToggle={onToggle}>
              {rest}
            </TaskItem>
          );
        }
        return (
          <li className={className} {...props}>
            {children}
          </li>
        );
      },
      // THE COLOUR LENS's prose half — rehypeColorLens wraps literals in spans carrying their
      // source address; every other span passes through untouched.
      span({ node, children, ...props }) {
        const pr = (node && node.properties) || {};
        if (pr.dataSvColor != null) {
          return (
            <ColorSwatch
              raw={String(pr.dataSvColor)}
              line={Number(pr.dataSvLine) || 0}
              col={Number(pr.dataSvCol) || 1}
              editable={editable}
              onRecolor={onRecolor}
            />
          );
        }
        return <span {...props}>{children}</span>;
      },
      code({ node, inline, className, children, ...props }) {
        const match = /language-(\w+)/.exec(className || "");
        // A ```markdown fence is almost always us SHOWING the source of a block, and Prism's markdown
        // grammar breaks exactly that: it splits a list bullet onto its own line, so a nested-list
        // example (how assertions are written) rendered as stray dashes. Show it verbatim instead —
        // there is nothing worth colouring in a two-line snippet of our own syntax.
        if (!inline && match && /^(markdown|md)$/i.test(match[1]))
          return <pre className="md-code-plain">{String(children).replace(/\n$/, "")}</pre>;
        if (!inline && match) {
          const codeText = String(children).replace(/\n$/, "");
          // fence content starts the line AFTER the opening ``` — that offset is the write address
          const startLine = node && node.position && node.position.start ? node.position.start.line + 1 : 0;
          return (
            <SyntaxHighlighter
              children={codeText}
              style={dracula}
              language={match[1]}
              PreTag="div"
              renderer={({ rows, stylesheet }) => {
                const pos = { line: startLine, col: 1 };
                return fenceNodes(rows, stylesheet, pos, "fr", (raw, ln, cl, key) => (
                  <ColorSwatch key={key} raw={raw} line={startLine ? ln : 0} col={cl} editable={editable} onRecolor={onRecolor} />
                ));
              }}
              {...props}
            />
          );
        }
        // INLINE CODE — named colours light up here too (`plum` in a code span is a colour, in a
        // sentence it is a word). Coordinates are a best guess past the backtick; recolorAt's
        // closest-occurrence rule absorbs the off-by-a-backtick, and a multi-line span gets line 0.
        const flat = React.Children.toArray(children);
        const txt = flat.length && flat.every((c) => typeof c === "string") ? flat.join("") : null;
        const parts = txt != null ? colorParts(txt, { named: true }) : null;
        if (parts && parts.some((p) => p.color)) {
          const st = node && node.position && node.position.start;
          const oneLine = txt.indexOf("\n") === -1;
          return (
            <code className={className} {...props}>
              {parts.map((p, j) =>
                p.text != null ? (
                  p.text
                ) : (
                  <ColorSwatch
                    key={j}
                    raw={p.color}
                    line={st && oneLine ? st.line : 0}
                    col={st && oneLine ? st.column + 1 + p.at : 1}
                    editable={editable}
                    onRecolor={onRecolor}
                  />
                )
              )}
            </code>
          );
        }
        return (
          <code className={className} {...props}>
            {children}
          </code>
        );
      },
    }),
    [editable, onToggle, onRecolor]
  );

  // RIGHT-CLICK anywhere in a document you can save. The block you aimed at comes off the DOM
  // (`data-md-start/end`, written by Commentable), so the menu acts on that block rather than on a
  // vague "current position". Where the surface can't save, the browser's own menu is left alone.
  const openMenu = (e) => {
    // The menu owns the WHOLE document, not just the blocks it can act on — landing on the browser's
    // menu in the gaps made the feature feel broken. Off a block, it still offers to insert.
    if (!editable) return;
    e.preventDefault();
    const el = e.target.closest ? e.target : e.target.parentElement;
    const host = el && el.closest("[data-md-start]");
    const threadEl = el && el.closest('[data-md-name="thread"]');
    const thread = threadEl
      ? { start: Number(threadEl.getAttribute("data-md-start")), end: Number(threadEl.getAttribute("data-md-end")) }
      : null;
    // The innermost OUR-BLOCK under the pointer (a chart, a run, a logs view) — removable, unlike
    // prose. A thread is handled separately: it unwraps rather than deletes.
    const blockEl = el && el.closest("[data-md-name]");
    const block =
      blockEl && blockEl.getAttribute("data-md-name") !== "thread"
        ? {
            name: blockEl.getAttribute("data-md-name"),
            kind: blockEl.getAttribute("data-md-kind"),
            start: Number(blockEl.getAttribute("data-md-start")),
            end: Number(blockEl.getAttribute("data-md-end")),
          }
        : null;
    const start = host ? Number(host.getAttribute("data-md-start")) : 0;
    const end = host ? Number(host.getAttribute("data-md-end")) : 0;
    const label = host
      ? (host.innerText || "").trim().split("\n")[0].slice(0, 34) || `line ${start}`
      : "document";
    // WHAT HE HAD SELECTED, CARRIED ALONG AS A STARTING QUERY — his *"it would be nice to click on
    // something and search it"*, with the condition he put on it himself in the same breath: *"it
    // doesn't matter if I click on something at all. Or highlight something. It doesn't really
    // matter."* So it is a SEED and never a requirement — captured here because a right-click
    // inside the document can collapse the selection by the time a drawer opens, and read as one
    // line because a query is one line.
    // AND A SEED IS A QUERY, NOT A PARAGRAPH. Measured 2026-12-22 the first time I looked at this:
    // right-clicking inside prose selects the sentence, and 120 characters of it went into the box
    // and fired a `git grep` for a whole paragraph across every repo — a search that cannot match
    // anything, started without being asked. A selection longer than a query is therefore no seed at
    // all, which is the state he already said was fine: *"it doesn't matter if I highlight
    // something."*
    const sel = typeof window !== "undefined" && window.getSelection ? String(window.getSelection()) : "";
    const one = sel.trim().split("\n")[0].trim();
    const selection = one.length <= 60 ? one : "";
    setMenu({ x: e.clientX, y: e.clientY, start, end, label, thread, block, selection });
  };

  // WHAT IS BEING READ WEARS A MARK, AND THE MARK CLEARS ITSELF.
  //
  // His ask, 2026-11-11: *"It needs to select what's being read. Maybe with an icon… you kinda
  // gotta see what you selected."* And in the same breath the other half, from watching it:
  // *"these two highlights was being read — that means it has to clear properly as well too."*
  //
  // IT IS A CLASS ON THE DOM, not state — the same decision the chat's karaoke made and for the
  // same reason: re-rendering a long document to move a highlight costs more than the voice. It
  // marks the BLOCK he chose rather than following the sentence, which is what he asked for: the
  // question this answers is "what did I select", and that does not move while it is read.
  const docRef = useRef(null);
  const listeningEls = useRef([]);
  const clearListening = useCallback(() => {
    for (const el of listeningEls.current) el.classList.remove("md-listening");
    listeningEls.current = [];
    // AND ANY STRAY ONE IN THIS DOCUMENT, which is the half he caught. A mark belongs to a reading;
    // if one outlived its reading — a re-render between the mark and the stop, a second listen
    // before the first ended — the only honest state is none, so the sweep is of the DOM and not
    // of what this component happens to remember marking.
    const root = docRef.current;
    if (root) root.querySelectorAll(".md-listening").forEach((el) => el.classList.remove("md-listening"));
  }, []);
  const markListening = useCallback(
    (from, to) => {
      clearListening();
      const root = docRef.current;
      if (!root) return;
      const all = [...root.querySelectorAll("[data-md-start]")].map((b) => ({
        b,
        s: Number(b.getAttribute("data-md-start")),
        e: Number(b.getAttribute("data-md-end") || b.getAttribute("data-md-start")),
      }));
      const hit = all.filter((x) => x.s <= to && x.e >= from).map((x) => x.b);
      // The innermost ones only — lighting a container AND the paragraph inside it draws the box
      // twice, which is the doubled highlight read as a bug rather than as nesting.
      const inner = hit.filter((b) => !hit.some((o) => o !== b && b.contains(o)));
      for (const el of inner) el.classList.add("md-listening");
      listeningEls.current = inner;
    },
    [clearListening],
  );
  // THE MARK BELONGS TO ONE ITEM IN THE QUEUE, NOT TO "SOMETHING IS PLAYING".
  //
  // His correction, 2026-11-11: *"it should clear as soon as it moves on to the next item in the
  // queue, not just when the recorder stops."* Watching for silence was wrong in both directions
  // and the first one is the lie: a reply that begins the moment his selection ends leaves the old
  // block lit while something else is read, so the document points at the wrong paragraph. And a
  // selection queued BEHIND something else was marked before it was being read at all.
  //
  // So the condition is identity: this is up exactly while the queue is playing MY item. It
  // arrives when his selection's turn comes and leaves when the queue moves on, which is the same
  // sentence read forwards and backwards.
  const listenItem = useRef(null);
  const markedKey = useRef(null);
  useEffect(() => {
    const read = () => {
      const want = listenItem.current;
      const p = speechView().playing;
      const mine = want && p && String(p.key).startsWith(`${want.key}:`);
      if (mine) {
        if (markedKey.current !== p.key) {
          markListening(want.from, want.to);
          markedKey.current = p.key;
        }
        return;
      }
      if (markedKey.current) {
        // It HAD the floor and lost it — finished, skipped forward, or cleared from outside the
        // window. All three are "not mine any more", and the item is dropped so a later unrelated
        // reading cannot raise this mark again.
        clearListening();
        markedKey.current = null;
        listenItem.current = null;
      }
    };
    read();
    return subscribeSpeech(read);
  }, [markListening, clearListening]);
  useEffect(() => clearListening, [clearListening]);

  const pickMenu = (choice) => {
    const { source: src, onSourceChange: save } = live.current;
    if (!menu) return;
    const docScope = (scope && scope.projectCode) || "";
    // Off a block, "below" means the end of the document.
    const at = menu.end || src.split("\n").length;
    if (choice.kind === "listen") {
      // READ THE SOURCE, NOT THE RENDERED NODE. `sv:read` can take a selector and read a live
      // element's innerText, which is right for a tour pointing at UI — but a document's rendered
      // text carries chrome a reader never said: a claim's state pills, a fold's summary, the
      // word "unproved". `spokenForm` is the same converter the chat already reads replies with,
      // so a document sounds like the agent reading it rather than like a screen being described.
      // THE WHOLE DOCUMENT IS ITS OWN ITEM — his ask: *"you also need an option to read the entire
      // document."* It marks nothing, deliberately: "what did I select" has the answer "all of it",
      // and lighting every block says that less clearly than the menu item he just pressed did.
      const whole = choice.whole;
      const from = whole ? 1 : Math.max(1, menu.start || 1);
      const to = whole ? src.split("\n").length : menu.end || menu.start || 1;
      const lines = src.split("\n").slice(from - 1, to);
      const text = spokenForm(lines.join("\n"));
      // NAMED, so the effect above can tell this item apart from everything else in the queue. The
      // mark is NOT raised here — it goes up when the queue reaches this item, which is the only
      // moment at which "this is what is being read" is a true sentence.
      const listenKey = `listen:${(listenSeq += 1)}`;
      listenItem.current = whole || !text ? null : { key: listenKey, from, to };
      if (text)
        window.dispatchEvent(
          new CustomEvent("sv:read", {
            detail: {
              // WHOSE VOICE — the agent whose chat is open, never the document's project.
              projectCode: listeningScope(openChats(), { last: readLastChat(), route: docScope, doc: docScope }),
              items: [{ text, key: listenKey }],
              // NEITHER FOLLOWER. readLine's own words for exactly this case: *"a quiet 'read me
              // this while I work' wants neither yanking the scroll nor a bot photobombing the
              // pane."* He is looking at the thing already — he asked to hear it, not to be taken
              // to it.
              follow: { scroll: false, avatar: false },
            },
          }),
        );
    } else if (choice.kind === "thread") startThread(menu.start, menu.end);
    else if (choice.kind === "unthread") {
      const next = menu.thread && unwrapThread(src, menu.thread.start, menu.thread.end);
      if (next != null) save(next);
    } else if (choice.kind === "unwrap-block") {
      const next = menu.block && unwrapContainer(src, menu.block.start, menu.block.end, menu.block.name);
      if (next != null) save(next);
    } else if (choice.kind === "remove") {
      const next = menu.block && removeLines(src, menu.block.start, menu.block.end);
      if (next != null) save(next);
    } else if (choice.kind === "clear-threads") {
      const next = clearAllThreads(src);
      if (next != null) save(next);
    } else if (choice.kind === "clear-reviews") {
      // ONE WRITE for every objective — sequential setAttr calls each start from the source as it
      // was before the save and clobber each other, which is why the whole pass is composed here
      // and saved once.
      const next = clearAllReviews(src, setDirectiveAttr);
      if (next != null) save(next);
    } else if (choice.kind === "add-proof") {
      // RFC-075 — the leaf line rewrites in place as its container form; the statement and any
      // existing mark survive verbatim because only the colons change.
      const next = menu.block && growProof(src, menu.block.start);
      if (next != null) save(next);
    } else if (choice.kind === "wrap") {
      const next = wrapLines(src, menu.start, menu.end, choice.open);
      if (next != null) save(next);
    } else if (choice.kind === "insert") save(insertAfterLine(src, at, choice.text));
    else if (choice.kind === "insert-from" && choice.drawer === "members") {
      // THE PLAN IS CLAIMED (docMembers.addMemberPlan) — it decides WHERE and WHAT, this only
      // writes. That split exists because the first version of this lived here untested and put
      // the member on the thread below the members line.
      const plan = addMemberPlan(src, choice.value);
      if (plan && plan.already) {
        /* already on it — a press that would change nothing writes nothing */
      } else if (plan && plan.line) {
        const next = setDirectiveAttr(src, plan.line, "who", plan.who);
        if (next != null) save(next);
      } else if (plan) save(insertAfterLine(src, plan.insertAfter, plan.text));
    } else if (choice.kind === "insert-from" && choice.drawer === "thread-members") {
      // And the thread's write REFUSES any line that is not a thread's opening line, so "add to
      // the document" and "add to this thread" cannot ever land on each other.
      //
      // THE DOCUMENT'S LIST RIDES ALONG because a bare thread inherits it (RFC-071, 2026-10-20):
      // adding one member to a thread that names nobody must write the inherited people plus the
      // new one, or this door would narrow the thread to a single person and drop the rest. Read
      // off the fresh source — the same text being written.
      const docWho = splitWho((membersBlockOf(src) || {}).who);
      const plan = menu.thread && addThreadMemberPlan(src, menu.thread.start, choice.value, docWho);
      if (plan && !plan.already) {
        // RFC-073 §2.1 — the write lands in `subscribe=`, and a legacy `members=` leaves in the
        // same save so the line never says two audiences.
        let next = setDirectiveAttr(src, plan.line, "subscribe", plan.members);
        if (next != null) next = setDirectiveAttr(next, plan.line, "members", null) || next;
        if (next != null) save(next);
      }
    } else if (choice.kind === "insert-from" && choice.drawer === "register") {
      // The plan decides where and what (registrationLeaf.js) — the leaf lands at the TOP of the
      // document, filled from where it lives, never wherever the right-click happened. A document
      // that already carries a leaf writes nothing: one identity.
      const plan = addLeafPlan(src, choice.value, commentKey);
      if (plan && !plan.already) save(insertAfterLine(src, plan.insertAfter, plan.text));
    } else if (choice.kind === "insert-from") {
      const make = TEMPLATES[choice.drawer];
      if (make) save(insertAfterLine(src, at, make(choice.value)));
    }
    setMenu(null);
    setDrawer(null);
  };

  // THE LIVE SEARCH'S ANSWER, written back into the open drawer. Guarded on the drawer still being
  // the search one: a slow query must not land in a drawer he has already gone Back out of and
  // replaced — the stale answer would look like a working search for the wrong question.
  // WHICH PROJECT'S HITS LEAD. The search spans every repo on the machine, and `searchEverywhere`
  // returns them project by project — so the document's own repo could sit below the fold while
  // another one's matches fill the drawer. Measured: right-clicking a systemview document and
  // searching `closeTab` put four autobot files above the first systemview one. The document's
  // project is the likeliest answer, so it leads; nothing is hidden, the order just stops being an
  // accident of which repo got lane 1.
  const preferProject = (scope && scope.projectCode) || "";
  const runSearch = useCallback((q) => {
    if (!String(q || "").trim()) {
      setDrawer((d) => (d && d.name === "search" ? { ...d, options: [], loading: false, note: "" } : d));
      return;
    }
    setDrawer((d) => (d && d.name === "search" ? { ...d, loading: true } : d));
    searchOptions(q, { prefer: preferProject }).then(({ options, failed }) =>
      setDrawer((d) =>
        d && d.name === "search"
          ? {
              ...d,
              options,
              loading: false,
              note: failed.length ? `could not search: ${failed.map((f) => f.code).join(", ")}` : "",
            }
          : d
      )
    );
  }, [preferProject]);

  // A drawer's options are read live when it opens — namespaces off the connection tree, files from
  // the project's plugin. Opening the menu shouldn't cost a round trip; opening a drawer can.
  const openDrawer = (name) => {
    if (!name) return setDrawer(null);
    // RFC-073 c10 — the four kinds, each row naming its fields. No round trip: the list is the grammar's.
    if (name === "register") {
      setDrawer({
        name,
        options: LEAF_KINDS.map((k) => ({ label: `::${k.kind} — ${k.fields}`, value: k.kind })),
        loading: false,
      });
      return;
    }
    // RFC-071 — the members drawer offers the CONNECTED PROJECTS, because a member names a room and
    // a chip pointing at nobody is worse than no chip. Already-on members are filtered out of the
    // document's list: offering to add somebody who is already there is a press that does nothing.
    if (name === "members" || name === "thread-members") {
      const src = String(children || "");
      const onDoc = (src.match(/^\s*::members\{[^}]*\bwho=([^}\s]*)/m) || [])[1] || "";
      const already = name === "members" ? splitWho(onDoc.replace(/^["']|["']$/g, "")) : [];
      const codes = [...new Set(connectedServices.map((x) => x.projectCode).filter(Boolean))]
        .filter((c) => !already.includes(c))
        .sort();
      setDrawer({
        name,
        options: codes.map((c) => ({ label: c, value: c })),
      });
      return;
    }
    if (name === "chart") {
      setDrawer({
        name,
        options: ["throughput", "errors", "latency"].map((v) => ({ label: v, value: v })),
      });
      return;
    }
    // THE SEARCH DRAWER NEEDS NO PROJECT AND NEEDS NO CONNECTED SERVICE — it asks the hub for every
    // project folder on the machine, which is a wider list than the connection tree and the reason
    // this branch sits above the one below. A document in a project with nothing running can still
    // search. The seed is whatever he had selected when he right-clicked, or nothing.
    if (name === "search") {
      setDrawer({ name, options: [], loading: false, seed: (menu && menu.selection) || "", onQuery: runSearch, note: "" });
      return;
    }
    // Options come from the document's own project when it has one; a document that doesn't (the hub,
    // a help topic) falls back to the first connected project, the same rule the embeds use.
    const project = (scope && scope.projectCode) || (connectedServices[0] || {}).projectCode;
    const mine = connectedServices.filter((s) => !project || s.projectCode === project);
    if (name === "logs") setDrawer({ name, options: namespaceOptions(mine) });
    else if (name === "run") setDrawer({ name, options: namespaceOptions(mine).filter((o) => o.kind === "method") });
    else if (name === "test") setDrawer({ name, options: testOptions(mine) });
    else if (name === "file" || name === "diff") {
      setDrawer({ name, options: [], loading: true });
      fileOptions(mine, { changed: name === "diff" }).then((options) =>
        setDrawer((d) => (d && d.name === name ? { ...d, options, loading: false } : d))
      );
    }
  };

  // RFC-071 — the document's members, read once off its own `::members` line and put in scope, so
  // a thread can inherit them without every thread re-scanning the source.
  const docMembers = useMemo(() => {
    // THE TRANSLATED SOURCE, NEVER RAW CHILDREN (found live 2026-12-12, the second seam with the
    // same disease as the render: the decisions/claims roll-ups and the members machinery all
    // read THIS context's source with colon matchers, so a tag-form document counted zero
    // decisions while four stood on screen — "None recorded in this document yet" beside four
    // cards). Everything in this memo speaks colon; `source` is the colon space.
    // ONE PARSE of the members line — where it is and what it says — so the block, every thread and
    // the pinned update row all act on the same three attributes and the same line number.
    const block = membersBlockOf(source);
    // EVERY THREAD'S OWN SUBSCRIPTION, parsed once beside the document's — the pinned row draws
    // both levels and a thread cannot see its siblings from inside its own slice.
    const threads = threadBlocksOf(source);
    return {
      threads,
      members: block ? splitWho(block.who) : [],
      // WHETHER THE DOCUMENT HAS A `::members` BLOCK AT ALL — separate from who is on it, because
      // an empty block is still membership in play. A thread offers its own member row only on a
      // document where membership exists (*"if there's already a member's block in the document"*).
      hasMembers: !!block,
      block,
      // The whole document, so `::members` can hash what it is a member OF. A block cannot see
      // past its own slice, and "has this document changed since you were told" is a question
      // about the document.
      source,
      // WHICH document, and whose. Carried here rather than read from the markdown scope, so the
      // block needs no router to mount — the one surface in this app that cannot be tested is the
      // markdown renderer, and a block that drags a router in joins it.
      docPath: (scope && scope.docPath) || "",
      projectCode: (scope && scope.projectCode) || "",
    };
  }, [source, scope]);

  return (
    <MarkdownScopeProvider value={scope}>
      <MarkdownWriteProvider value={writeApi}>
      <MarkdownMembersProvider value={docMembers}>
      <MarkdownCommentsProvider value={comments}>
      <div ref={docRef} className={`markdown${dark ? " markdown--dark" : ""}`} onContextMenu={openMenu}>
        {/* THE JAM, SAID OUT LOUD (RFC-075 round two). One orphan fence disables fence self-healing
            for every later write — by design, and silently was the defect: his thread wraps came out
            as raw colons with nothing saying why. Shown only where the document can be written. */}
        {(() => {
          if (!editable) return null;
          const fh = fenceHealth(source);
          return fh.ok ? null : (
            <div className="markdown__fencewarn">
              ⚠ container fences are unbalanced — {fh.why} near line {fh.line}. Threads and wraps
              cannot self-nest until it is repaired.
            </div>
          );
        })()}
        {/* ONE CORNER, TWO CONTROLS. The members pin's sticky offsets were tuned against five of his
            corrections ("the same shoulder padding that it does when it's floating sticky") and are
            NOT re-derived here — they move to this wrapper verbatim, and the pin keeps its own
            column, gap and pointer-events rules untouched. Two separately-sticky elements in one
            corner would simply overlap.
            RFC-071 — who has not heard about this version. RFC-070 t1+t5 — a verdict without
            scrolling to the block. Both are "work waiting on him", which is why they share a corner
            rather than each inventing one. */}
        <div className="md-corner">
          <MembersPin />
        </div>
        {menu ? (
          <DocMenu
            at={menu}
            canThread={threadable}
            // Offered only where it can be WRITTEN, and only once per document.
            // Adding a member needs somewhere to write it; the drawer itself refuses when no
            // project is connected, so this only asks whether the surface can save at all.
            canAddMember={writeApi.editable}
            canRegister={writeApi.editable && !leafLineNo(String(children || ""))}
            threadCount={docMembers.threads.length}
            // Only where it can be written — the verb edits the markdown, unlike listening.
            reviewedCount={writeApi.editable ? reviewedCountOf(String(children || "")) : 0}
            drawer={drawer}
            openDrawer={openDrawer}
            onPick={pickMenu}
            onClose={() => {
              setMenu(null);
              setDrawer(null);
            }}
          />
        ) : null}
        <ReactMarkdown
          // NOTE: no rehype-raw — raw HTML stays off. Directives are the only extension point, which
          // is what keeps agent- and disk-authored markdown from being an injection surface.
          remarkPlugins={[remarkGfm, remarkDirective, remarkSvBlocks]}
          // the colour lens — wraps colour literals in prose with addressed spans (code spans
          // and fences are handled by the `code` component itself, with the named-colour policy)
          rehypePlugins={[rehypeColorLens]}
          components={components}
        >
          {/* the TRANSLATED source, not raw children — the tag seam feeds the PARSE or it feeds
              nothing (found live 2026-12-12: node translated every document while the window
              rendered raw tags, because this line was still handing remark the untranslated
              children; `source` fed only the write paths beside it). Non-string children keep
              their old path untouched. */}
          {typeof children === "string" ? source : children}
        </ReactMarkdown>
      </div>
      </MarkdownCommentsProvider>
      </MarkdownMembersProvider>
      </MarkdownWriteProvider>
    </MarkdownScopeProvider>
  );
};

export default Markdown;
