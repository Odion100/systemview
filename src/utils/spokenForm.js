// TURNING A REPLY INTO SOMETHING WORTH HEARING. His ask: *"I read a lot of long replies and I want
// the option to listen."* So this is not accessibility bolted on — it is a second way to take the
// same message, and the thing that decides whether it is usable is not the voice engine. It is this
// file. A reply read as its own source code ("colon colon ask bracket should the corpus point at")
// is worse than silence, because he has to listen to the whole thing to find that out.
//
// THE RULE: SPEAK THE INTENT, NEVER THE SYNTAX. Every block in `src/atoms/Markdown/registry.js`
// exists because it MEANS something — `::ask` is the one thing needed from him, `::commit` is a
// button, `:::cmd` is a process. Each one has a sentence a person would say in its place, and that
// sentence is what goes out. A block whose meaning is "look at this on screen" (a chart, a diff, a
// table) is ANNOUNCED and not read: hearing "a table, four columns and twelve rows" tells him
// whether to look, and that is the whole job. Reading the twelve rows aloud does not.
//
// WHY IT IS A PLAIN MODULE. No React, no engine, no DOM — because the question "does this reply
// sound right" is answerable in Jest, and the question "does this machine have a voice" is not.
// The platform-dependent half is `voice.js` and it is deliberately tiny. This file is the half that
// has to be right, and it is the half that is the same on every machine he ships this to —
// his standing constraint: *"I'm not trying to use Mac OS exclusively… this is eventually gonna be
// used by other people."* Nothing here knows what OS it is on, and nothing here ever should.
//
// THE GRAMMAR IS READ BY THE SHARED WALKS, NOT BY A LOCAL COPY OF THEM. `src/shared/docHash.js` is
// a plain module — no React, no stylesheet, nothing that would drag a component into a unit test —
// so this file reads a directive the same way the document renderer and the chat do. The prose
// voices below are this file's own; finding a directive and its attribute bag is not.

import { matchDirectiveLine, scanBag } from "../shared/docHash";
import { identOf } from "../atoms/Markdown/inlineBlock";

// ── what is unspeakable ────────────────────────────────────────────────────────────────────────

// A path read aloud is a letter-by-letter recital of punctuation — "s r c slash atoms slash
// markdown slash registry dot j s". The BASENAME is the part a person would actually say, and the
// line range is an address, not a word, so it goes.
const basename = (p) =>
  String(p || "")
    .trim()
    .replace(/#L\d+(-L?\d+)?$/i, "")
    .split(/[\\/]/)
    .filter(Boolean)
    .pop() || "";

// A TOKEN IS ONLY A PATH WHEN IT CANNOT BE ANYTHING ELSE. The loose version of this test ate a
// commit message — `fix(api/reports): …` became "reports): …" — and would read "and/or" as a folder
// called "or". So: an anchored path (`/x`, `~/x`, `./x`), or a multi-segment one ending in a file
// extension, or three segments or more. Two bare words around a slash stay two words.
const PATHY = new RegExp(
  "^(?:" +
    "(?:[~.]{1,2}\\/|\\/)[\\w.@+-]+(?:\\/[\\w.@+-]+)*" + // /Users/x, ~/.autobot/presence.md, ./cli
    "|[\\w.@+-]+(?:\\/[\\w.@+-]+)+\\.[a-z0-9]{1,6}" + // src/utils/voice.js
    "|[\\w.@+-]+(?:\\/[\\w.@+-]+){2,}" + // src/atoms/Markdown
  ")(?:#L\\d+(?:-L?\\d+)?)?$",
  "i",
);
const looksLikePath = (s) => PATHY.test(String(s || "").trim());

// Glyphs the UI speaks with — marks, chevrons, status dots, box drawing, emoji. They carry meaning
// on screen and nothing at all in the ear; some engines spell them out, which is worse than
// dropping them. Letters, digits, ordinary punctuation and accented script survive.
const SYMBOLS =
  /[\u2000-\u206f\u2190-\u2bff\u2e00-\u2e7f\u3000-\u303f\u2600-\u27bf\u00b7\ufe00-\ufe0f\u{1f000}-\u{1faff}]/gu;

// INLINE CODE IS INLINE, AND THAT IS THE WHOLE DISTINCTION. His correction, 2026-10-21: *"you say
// some code, some code, some code — an inline code block is inline, that's not the same thing as
// code blocks."* A fenced block is an object on screen and announcing it is right. A backtick span
// is a WORD IN THE SENTENCE the author chose to mark, so replacing it with "some code" deletes the
// subject of the clause — and the rule it replaced required `^[\w.$-]+$`, which every term in this
// system's own vocabulary fails: `::objective`, `{kind, ref, project}`, `state=open`,
// `attachments[]` all came out as "some code" in one breath.
//
// So the default FLIPS: an inline span is READ. Only a genuine shell invocation is still announced,
// because `BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096` is a minute of noise.
const sayCode = (code) => {
  const s = String(code || "").trim();
  if (!s) return "";
  if (looksLikePath(s)) return basename(s);
  // The punctuation that is how a term is TYPED rather than how it is said. A block is written
  // `::objective` and spoken "objective"; `{kind, ref}` is its field names, not its braces; an
  // attribute is said the way a person says it, with the word "equals".
  const said = s
    .replace(/^:{1,4}/, "")
    .replace(/\[\]/g, "")
    .replace(/[{}`]/g, "")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s+/g, " ")
    .trim();
  if (!said) return "";
  // Past a phrase's length, or carrying shell plumbing, it is an invocation and the old rule holds.
  if (said.length > 60 || /--|\|\||&&|\$\(/.test(said)) return "some code";
  return said;
};

// ── the grammar ────────────────────────────────────────────────────────────────────────────────

const FENCE_RE = /^\s*(`{3,}|~{3,})\s*([\w+-]*)/;
// A DIRECTIVE'S ATTRIBUTE BAG IS FOUND, NOT PATTERN-MATCHED. The three matchers here each carried
// `(?:\{([^}]*)\})?`, and that class cannot cross a `}` inside a quoted value — so the bag was read
// TRUNCATED at the first brace and the rest of the line leaked into the spoken sentence. Measured
// 2026-12-18, what he actually heard for `::ask[Should the corpus point at agents/?]{why="the bag
// closes with a } and that is the point"}`:
//
//   A question. Should the corpus point at agents/? Because "the. and that is the point"}.
//
// Not syntax read aloud — worse, because it sounds like a sentence: half the reason, reordered,
// with a stray quote and brace in it. A `:::cmd` lost its label entirely. This is G-53, and the
// speech path was the third copy. `matchDirectiveLine` and `scanBag` are the shared walks.
//
// AND THE BRACKET IS OPTIONAL NOW, which is the fourth copy of the same family. With every
// registered block carrying an inline form (2026-12-18), `:commit{sha=…}` is a legal chip and this
// head required `[…]` — so it matched nothing and the raw source was read out: *"The record
// is:commit{sha=93b970e0 project=systemview} and it landed."* The lookahead is what keeps a bare
// `:word` safe: a name with neither a bracket nor a bag is prose, exactly as `1:2` and `10:30` are.
const INLINE_HEAD = /:{1,4}([a-z][\w-]*)(?:\[([^\]]*)\]|(?=\{))/g;
const H_RE = /^(#{1,6})\s+(.*)$/;
const TASK_RE = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;
const UL_RE = /^\s*[-*+]\s+(.*)$/;
const OL_RE = /^\s*(\d+)[.)]\s+(.*)$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const HR_RE = /^\s*([-*_])\s*(\1\s*){2,}$/;

const parseAttrs = (src) => {
  const out = {};
  const re = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s}]+)))?/g;
  let m;
  while ((m = re.exec(String(src || "")))) {
    const [, k, dq, sq, bare] = m;
    out[k] = dq !== undefined ? dq : sq !== undefined ? sq : bare !== undefined ? bare : "true";
  }
  return out;
};

const splitRow = (line) => {
  let s = String(line).trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
};
const isTableSep = (line) =>
  !!line && line.indexOf("|") !== -1 && splitRow(line).every((c) => /^:?-+:?$/.test(c));

// WHICH TABLES GET READ, AND WHICH STAY ANNOUNCED. A table was announced and skipped until
// 2026-10-21 — *"there's no reason we should be skipping over a table instead of reading the
// table."* He is right about the tables he actually writes: two or three columns of label and
// meaning, which read aloud the way a person would say them. The original reasoning was right about
// the OTHER kind — four hundred lines of cells read aloud is the failure this whole file exists to
// prevent — so the SHAPE decides rather than a blanket rule, and the size is said first either way
// so he knows what he is getting before he gets it.
const TABLE_MAX_COLS = 4;
const TABLE_MAX_ROWS = 12;
const readableTable = (head, body) =>
  body.length > 0 && body.length <= TABLE_MAX_ROWS && head.length <= TABLE_MAX_COLS;

// ONE ROW, SAID THE WAY A PERSON READS A TABLE OUT LOUD: every cell under its own column heading —
// the FIRST one included. It used to skip the first heading on the theory that the first cell names
// the row, and that was a bug he heard: a table headed `you said | where it landed` read the first
// cell bare and the second under its word, as if only one column had a name. The heading is read
// whenever there is one. Dropping headings leaves a row as unlabelled fragments.
//
// An empty heading is common and deliberate — his label columns are written `| | what it is |` — so
// a cell whose heading is blank is read bare rather than under the word "blank". An empty CELL is
// said by saying nothing, because "blank" is not what the gap means.
const sayRow = (head, cells) => {
  const parts = [];
  cells.forEach((cell, k) => {
    if (!cell) return;
    const label = head[k] || "";
    parts.push(label ? `${label}: ${cell}` : cell);
  });
  return parts.join(". ");
};

// "js" read aloud is "jay ess". A fence's language is a word he says out loud, so it is spoken as
// one; anything unlisted is said as written, which is right for `go`, `rust`, `ruby`, `swift`.
const LANGS = {
  js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript",
  ts: "TypeScript", tsx: "TypeScript", py: "Python", rb: "Ruby", sh: "shell", bash: "shell",
  zsh: "shell", console: "shell", json: "JSON", yml: "YAML", yaml: "YAML", md: "markdown",
  scss: "CSS", css: "CSS", html: "HTML", sql: "SQL", diff: "diff", text: "", txt: "",
};
const sayLang = (l) => {
  const k = String(l || "").toLowerCase();
  return LANGS[k] !== undefined ? LANGS[k] : l;
};

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// A `who=a|b|c` list, said the way a person says a list.
const andList = (items) => {
  const xs = items.filter(Boolean);
  if (xs.length <= 1) return xs[0] || "";
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
};

// ── what each block SAYS ───────────────────────────────────────────────────────────────────────
//
// One entry per name in the registry. `body` is the already-spoken contents of a container; `kind`
// is "inline" | "leaf" | "container". Returning "" means the block is silent — correct for anything
// whose entire content is a thing on screen with nothing to announce. An entry that is MISSING is
// not silent: the fallback below speaks the label, so a block added to the registry tomorrow reads
// as its own words rather than as its punctuation.
const SPOKEN = {
  // THE ONE THAT MATTERS MOST. `::ask` exists so a thing cannot be scrolled past; spoken as syntax
  // it would be the thing that cannot be HEARD past. The mark is inferred the way the block infers
  // it — ending in "?" is a question, anything else is a thing to do.
  ask: ({ label, attrs }) => {
    const t = String(label || "").trim();
    if (!t) return "";
    const head = t.endsWith("?") ? `A question. ${t}` : `One thing you need to do. ${t}`;
    return attrs.why ? `${head} Because ${attrs.why}.` : head;
  },
  // A callout is what he needs to KNOW, one weight down from ask. Same shape of announcement.
  callout: ({ body }) => (body ? `Worth knowing. ${body}` : ""),
  // A claim is read as the statement it is, with its mark — unchecked is said out loud, because a
  // claim nobody looked at must never sound like one that passed.
  claim: ({ label, attrs }) => {
    const t = String(label || "").trim();
    if (!t) return "";
    const st = String(attrs.state || "").toLowerCase();
    const word = st === "met" ? "met" : st === "unmet" || st === "not-met" ? "not met" : "unchecked";
    return `A claim, ${word}. ${t}${attrs.note ? ` ${attrs.note}` : ""}`;
  },
  // The recount is on screen; by ear it is only an announcement.
  claims: () => "The claims count.",
  // A CUE IS SILENT HERE because the recital performs it as its own SEGMENT (readAloud.findCues) —
  // voice and motion together, in document order. Spoken as prose it would say every line twice.
  cue: () => "",
  // THE LABEL AND THE ATTRIBUTE ARE THE SAME FIELD, and reading only one of them is how a block
  // goes silent. `::commit[the message]` and `::commit{message="the message"}` both render — the
  // component reads `label || attrs.message` — and this read only the attribute, so every commit
  // written in the label form spoke NOTHING. He found it by listening: *"nothing was said."*
  // Measured across the registry: branch, run, file, image, test and report have the same pair,
  // and every one of them is handled the same way below.
  commit: ({ label, attrs }) => {
    // A RECORD (`sha=`, no message) was SILENT — the handler only knew the press form and returned
    // the empty string, so the reader skipped a whole class of block he had chosen to hear. The
    // subject lives in git, not in the block, and this is a pure function with no hub — but the
    // block is still announceable from the document alone: it is a commit that already happened,
    // named by its sha. Say that, and read a subject only when the document carries one (a
    // hand-written label, or a `subject=` were one ever stamped at press time).
    if (attrs.sha) {
      const subj = (label && label !== attrs.sha ? label : "") || attrs.subject || "";
      const short = String(attrs.sha).slice(0, 7);
      return subj ? `A commit that was made: ${subj}.` : `A commit that was made, ${short}.`;
    }
    const message = label || attrs.message;
    return message ? `A commit you can press, with the message: ${message}.` : "";
  },
  // THE BODY OF A `:::cmd` IS NEVER SPOKEN. It is verbatim shell, which is the single least
  // speakable thing in the vocabulary — and he is the one who presses it, so what he needs in his
  // ear is that it is there and what it is for.
  cmd: ({ attrs }) =>
    attrs.title ? `A command you can run, for ${attrs.title}.` : "A command you can run.",
  run: ({ label, attrs, body }) => {
    const what = attrs.title || label || attrs.use;
    const head = what ? `A set of steps to run, ${what}.` : "A set of steps to run.";
    return body ? `${head} ${body}` : head;
  },
  branch: ({ label, attrs }) => {
    const name = label || attrs.name;
    return name ? `A branch offered for review, ${name}.` : "A branch offered for review.";
  },
  approval: ({ body }) => (body ? `Asking you to decide on this. ${body}` : "Asking you to decide."),
  question: ({ label, attrs }) => {
    const q = String(label || attrs.q || attrs.prompt || "").trim();
    const opts = attrs.options ? andList(String(attrs.options).split("|").map((s) => s.trim())) : "";
    const head = q ? `A decision to record. ${q}` : "A decision to record.";
    return opts ? `${head} The options are ${opts}.` : head;
  },
  members: ({ attrs }) => {
    const who = andList(String(attrs.who || "").split("|").map((s) => s.trim()));
    return who ? `On this document: ${who}.` : "";
  },
  // A thread is a conversation; its contents are the thing, the wrapper is just where they live.
  thread: ({ body }) => (body ? `In a thread. ${body}` : ""),
  reply: ({ attrs, body }) =>
    body ? `${attrs.author === "agent" ? "The agent" : attrs.author || "Someone"} replied. ${body}` : "",
  // A file is its name. Inline it is mid-sentence, so it stays a bare noun; as a block the whole
  // file is on screen and the name is the announcement.
  file: ({ label, attrs, kind }) => {
    const b = basename(label || attrs.path);
    if (!b) return "";
    return kind === "inline" ? b : `The file ${b}, shown here.`;
  },
  diff: ({ label, attrs }) => {
    const b = basename(label || attrs.path);
    return b ? `The changes to ${b}.` : "A diff.";
  },
  image: ({ label, attrs }) => {
    const b = basename(label || attrs.of);
    return attrs.caption ? `An image: ${attrs.caption}.` : `An image${b ? `, ${b}` : ""}.`;
  },
  chart: ({ attrs }) => (attrs.title ? `A chart: ${attrs.title}.` : "A chart."),
  test: ({ label, attrs }) => {
    const what = label || attrs.of;
    return what ? `A saved test, ${what}.` : "A saved test.";
  },
  logs: () => "The log viewer.",
  load: () => "A chart of the service load.",
  topology: () => "A map of the services.",
  report: ({ label, attrs, kind }) => {
    const what = label || attrs.path;
    return what ? (kind === "inline" ? what : `The report, ${what}.`) : "";
  },
  help: ({ label }) => (label ? `the help topic ${label}` : ""),
  // A namespace and a region of the window are both already words. They read mid-sentence as
  // themselves, which is how he says them out loud too.
  ns: ({ label }) => String(label || ""),
  ui: ({ label }) => String(label || ""),
  // Structure with nothing of its own to say — the contents ARE the content. A fold is the one
  // exception: its summary is the only thing visible until it is opened, so it is worth a word.
  details: ({ attrs, body }) => {
    const s = attrs.summary ? `A fold, ${attrs.summary}.` : "A fold.";
    return body ? `${s} ${body}` : s;
  },
  columns: ({ body }) => body,
  col: ({ body }) => body,
  tabs: ({ body }) => body,
  tab: ({ attrs, body }) => (attrs.label && body ? `${attrs.label}. ${body}` : body),
  carousel: ({ body }) => body,
  slide: ({ attrs, body }) => (attrs.label && body ? `${attrs.label}. ${body}` : body),
};

// ── WHAT A PERSON CAN CHOOSE TO HEAR ───────────────────────────────────────────────────────────
//
// The settings surface needs to offer blocks by NAME, and the names are not the words he uses:
// nobody ticks a box labelled `approval`. So each one carries the sentence it becomes — which is
// also the honest way to pick, because what you are choosing is the spoken form, not the block.
//
// IT LIVES HERE, BESIDE `SPOKEN`, FOR ONE REASON: a block that is offered and has no spoken form
// is a tick box that does nothing, and a block with a spoken form that is never offered is unheard
// work. One file, one list, and `spokenForm.test.js` asserts every offered name has an entry.
//
// `visual` is not a second-class group — it is the honest label. A chart, a diff and an image are
// ANNOUNCED ("a chart: landing order") rather than read, because the content is on screen and the
// only useful thing in the ear is whether to look. Offering them is right; pretending they read
// aloud would not be.
export const BLOCK_VOICES = [
  { name: "ask", label: "Ask", says: "the one thing I need from you", group: "says" },
  { name: "callout", label: "Callout", says: "a caveat that changes what you would do", group: "says" },
  { name: "question", label: "Question", says: "a decision, with its options", group: "says" },
  { name: "approval", label: "Approval", says: "something waiting on your decision", group: "says" },
  { name: "claim", label: "Claim", says: "a statement to check, and whether it was met", group: "says" },
  { name: "commit", label: "Commit", says: "a commit you can press, and its message", group: "says" },
  { name: "branch", label: "Branch", says: "a branch offered for review", group: "says" },
  { name: "cmd", label: "Command", says: "that there is a command to run, and what for", group: "says" },
  { name: "run", label: "Run", says: "a set of steps to run", group: "says" },
  { name: "thread", label: "Thread", says: "a conversation, and what is in it", group: "says" },
  { name: "reply", label: "Reply", says: "who replied, and what they said", group: "says" },
  { name: "details", label: "Fold", says: "the summary, and what is folded under it", group: "says" },
  { name: "members", label: "Members", says: "who is on the document", group: "says" },
  { name: "file", label: "File", says: "that a file is shown, by name", group: "visual" },
  { name: "diff", label: "Diff", says: "which file changed", group: "visual" },
  { name: "image", label: "Image", says: "its caption, or that there is one", group: "visual" },
  { name: "chart", label: "Chart", says: "its title", group: "visual" },
  { name: "test", label: "Test", says: "which saved test", group: "visual" },
  { name: "report", label: "Report", says: "which report", group: "visual" },
  { name: "logs", label: "Logs", says: "that the log viewer is here", group: "visual" },
  { name: "load", label: "Load", says: "that a service-load chart is here", group: "visual" },
  { name: "topology", label: "Topology", says: "that a service map is here", group: "visual" },
];

/** PROSE is a choice like any block — it is the text outside every block, and it is the lever
 *  between "read me the decisions" and "read me everything". Named rather than implied so the
 *  settings surface can list it in the same column as the rest. */
export const PROSE = "prose";

/** The set that reads a whole reply: every block plus the prose between them. */
export const EVERYTHING = [PROSE, ...BLOCK_VOICES.map((b) => b.name)];

/** The default, and it is deliberately narrow. Auto-speech that reads everything is a thing he
 *  turns off once and never turns back on; one that reads only what was aimed at him is one he
 *  leaves on. Widening it is a tick box away, which is the right direction for that door to open. */
export const AIMED_AT_YOU = ["ask", "callout", "question", "approval", "commit", "branch"];

// A block nobody has written a sentence for speaks its own label and never its colons. This is the
// line that keeps the feature from decaying every time the registry grows.
const sayBlock = ({ name, label, attrs, body, kind }) => {
  const f = SPOKEN[name];
  if (f) return String(f({ label, attrs: attrs || {}, body: body || "", kind }) || "").trim();
  return String(label || body || "").trim();
};

// ── the inline pass ────────────────────────────────────────────────────────────────────────────

// An inline directive's bag closes mid-sentence rather than at end of line, so `findAttrBag`'s end
// anchor cannot find it — `scanBag` walks from the `{` the head left off at, and the sentence
// resumes after the `}` the walk found, never after the first one on the line.
const replaceInline = (src, say) => {
  const s = String(src);
  let out = "";
  let last = 0;
  let m;
  INLINE_HEAD.lastIndex = 0;
  while ((m = INLINE_HEAD.exec(s))) {
    const headEnd = m.index + m[0].length;
    const bag = s[headEnd] === "{" ? scanBag(s, headEnd) : null;
    const end = bag ? headEnd + bag.full.length : headEnd;
    out += s.slice(last, m.index) + say(m[1], m[2], bag ? bag.inner : undefined);
    last = end;
    INLINE_HEAD.lastIndex = end;
  }
  return out + s.slice(last);
};

const inlineSpoken = (src) => {
  let s = String(src || "");

  // Inline directives first — a `:file[…]` inside a sentence must become a word before anything
  // else starts deleting punctuation out from under it.
  s = replaceInline(s, (name, label, attrs) => {
    const bag = parseAttrs(attrs);
    const said = sayBlock({ name, label, attrs: bag, kind: "inline" });
    // A CHIP WITH NO LABEL MUST STILL BE A WORD. Several `SPOKEN` handlers answer from the label
    // alone, so the labelless inline form (`:file{src=x.js}`, legal since 2026-12-18) came back
    // EMPTY and the sentence closed over the hole: *"Read now."* The chip on screen says the block's
    // name and its most identifying attribute, so that is what is read out — one surface, one
    // reading, and never a silent deletion.
    if (said) return said;
    const ident = identOf({ label, attrs: bag });
    return ident ? `a ${name}, ${ident}` : `a ${name}`;
  });

  // An image's alt text is a description; a link's text is the sentence. Both beat the URL.
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, (_m, alt) => (alt ? `an image, ${alt}` : "an image"));
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, (_m, text) => text);

  // A URL spoken aloud is the worst case in the file — protocol, slashes, hyphens, query string.
  s = s.replace(/<?\bhttps?:\/\/[^\s<>)]+>?/g, "a link");
  s = s.replace(/\bwww\.[^\s<>)]+/g, "a link");

  // Inline code before emphasis, so `**`localService`**` survives as a word.
  s = s.replace(/`([^`\n]+)`/g, (_m, code) => sayCode(code));

  // Emphasis is tone of voice on screen and has no spoken form. The words inside it are the point.
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "$1");
  s = s.replace(/~~([^~\n]+)~~/g, "$1");
  s = s.replace(/(^|[\s(])[*_]([^\s*_][^*_\n]*)[*_](?=[\s.,;:!?)]|$)/g, "$1$2");

  // Any path that survived the code and directive passes — a bare `src/utils/voice.js` in prose.
  s = s.replace(/\S+/g, (w) => {
    const bare = w.replace(/^[("'[]+|[)"'\].,;:!?]+$/g, "");
    if (!looksLikePath(bare)) return w;
    const b = basename(bare);
    return b ? w.replace(bare, b) : w;
  });

  // A DASH IS A CLAUSE BREAK, NOT A GLYPH. Deleting it ran two thoughts together — "restart the
  // shell the origin fix is cached until then" — so it becomes the punctuation it already is.
  s = s.replace(/\s*[—–]\s*/g, ", ");
  s = s.replace(/(\s|^)-{2,}(\s|$)/g, ", ");
  s = s.replace(SYMBOLS, " ");
  // Leftover markdown furniture. Sentence punctuation stays — it is what makes an engine breathe.
  s = s.replace(/[`*_~#|<>\\]/g, " ");
  // Punctuation left floating by everything above: a space before a comma, a comma landing on a
  // full stop, the same mark twice. Each one is audible as a stumble.
  s = s.replace(/\s+([,.;:!?])/g, "$1");
  s = s.replace(/([,.;:])[\s]*(?=[,.;:])/g, "");
  return s.replace(/\s+/g, " ").trim();
};

// ── sentences ──────────────────────────────────────────────────────────────────────────────────

// A closing quote or bracket AFTER the full stop still ends the sentence — he quotes himself a
// lot, and `…there."` was getting a second period stapled on.
const ENDS = /[.!?:]["')\]]?$/;
// AN ELLIPSIS IS THE ONLY PAUSE AN ENGINE RELIABLY HONOURS that is longer than a full stop. A
// doubled period was the first attempt and bought nothing — every engine reads ".." as ".". This
// is what a heading becomes: the gap you hear instead of the whitespace you see. It is emitted
// only when something came before it, because a recital opening on a pause sounds like a fault.
export const PAUSE = "…";

// Every segment leaves here as a sentence, tidied. `tidy` runs HERE and not only on prose, because
// a block's label and attributes are authored text too: a `::ask` holding an em dash, a path or a
// URL arrives through `sayBlock`, never through the prose pass, and it has the same problems.
const sentence = (text) => {
  const t = inlineSpoken(text).replace(/[,;\s]+$/, "");
  if (!t) return "";
  return ENDS.test(t) ? t : `${t}.`;
};

// ── the walk ───────────────────────────────────────────────────────────────────────────────────

// `only` is null for "read all of it" — the press-to-listen path, unchanged. Otherwise it is
// { blocks: Set, prose: boolean } and this walk becomes a SIEVE.
//
// THE PART THAT IS NOT OBVIOUS: an unselected CONTAINER is descended into, not dropped. A
// `:::thread` he never ticked can hold the `::ask` he did, and a sieve that threw the thread away
// would silently swallow the one block the whole feature exists to deliver. So an unselected
// container contributes nothing of its own and its body is walked with the same sieve; a SELECTED
// container speaks in full, body and all, because ticking it means wanting what is in it.
//
// EVERY SENTENCE REMEMBERS WHERE IT CAME FROM. `walkMap` returns `{ text, lines: [from, to] }` —
// 1-based source lines, inclusive — and `walk` is the same thing with the lines dropped. The lines
// are what lets a surface point at the paragraph the voice is reading (RFC-074): the renderer
// already stamps every block with `data-md-start/end`, so a sentence that knows its lines knows its
// block. A paragraph spans its first line to its last; a block spans its fences; a table's
// announcement is the header row and each spoken row is its own line.
function walkMap(lines, only = null, base = 0) {
  const out = [];
  let para = [];
  let paraFrom = 0;
  let paraTo = 0;
  const wantBlock = (name) => !only || only.blocks.has(name);
  const wantProse = !only || only.prose;
  const at = (i) => base + i + 1; // array index → 1-based source line
  const emit = (text, from, to) => {
    const s = sentence(text);
    if (s) out.push({ text: s, lines: [from, to] });
  };
  const flushPara = () => {
    if (!para.length) return;
    const joined = para.join(" ");
    const [from, to] = [paraFrom, paraTo];
    para = [];
    if (!wantProse) return;
    emit(joined, from, to);
  };
  const addPara = (text, i) => {
    if (!para.length) paraFrom = at(i);
    paraTo = at(i);
    para.push(text);
  };
  const push = (text, from, to) => {
    flushPara();
    emit(text, from, to);
  };
  // Prose, headings, lists, tables and code all ride on the same choice — they are the reply's own
  // words rather than a block's, and `prose` is the single tick that governs them.
  const pushProse = (text, from, to) => {
    if (!wantProse) { flushPara(); return; }
    push(text, from, to);
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // FENCED CODE — announced by size and language, never read. A fence with no closer runs to the
    // end of the reply, the same way every markdown renderer treats it.
    const fence = line.match(FENCE_RE);
    if (fence) {
      const mark = fence[1][0];
      const lang = (fence[2] || "").trim();
      let j = i + 1;
      while (j < lines.length && !new RegExp(`^\\s*${mark}{3,}\\s*$`).test(lines[j])) j += 1;
      const n = j - i - 1;
      pushProse(`A ${lang ? `${sayLang(lang)} ` : ""}code block, ${count(n, "line", "lines")}`, at(i), at(Math.min(j, lines.length - 1)));
      i = j;
      continue;
    }

    // A CONTAINER — `:::name … :::`, closing on a fence of the same width. The body is walked, so
    // a thread wrapping a callout wrapping prose comes out as three nested sentences and not as
    // nine colons.
    // (a `:::name` WITH a closing fence below is a container; with none it falls through to the
    // leaf branch below and is spoken as a leaf — a half-written block still says something.)
    const dir = matchDirectiveLine(line);
    const open = dir && dir[1].length >= 3 ? dir : null;
    if (open) {
      const colons = open[1];
      let j = i + 1;
      let close = -1;
      while (j < lines.length) {
        if (new RegExp(`^\\s*${colons}\\s*$`).test(lines[j])) { close = j; break; }
        j += 1;
      }
      if (close !== -1) {
        const inner = lines.slice(i + 1, close);
        if (wantBlock(open[2])) {
          // SELECTED: speak it whole. The body is walked UNFILTERED — ticking a thread means
          // wanting the thread, not wanting a sieved version of its contents.
          push(
            sayBlock({
              name: open[2],
              label: open[3],
              attrs: parseAttrs(open[4]),
              body: walk(inner).join(" "),
              kind: "container",
            }),
            at(i),
            at(close),
          );
        } else {
          // NOT selected: the wrapper says nothing, but whatever he DID tick inside it survives —
          // with its own lines, offset by where the body sits in the outer text.
          flushPara();
          for (const s2 of walkMap(inner, only, base + i + 1)) out.push(s2);
        }
        i = close;
        continue;
      }
    }

    // A LEAF — `::name[label]{attrs}` alone on its line.
    const leaf = dir;
    if (leaf) {
      if (wantBlock(leaf[2]))
        push(sayBlock({ name: leaf[2], label: leaf[3], attrs: parseAttrs(leaf[4]), kind: "leaf" }), at(i), at(i));
      else flushPara();
      continue;
    }

    // A TABLE, and it is only a table once a separator row proves it — otherwise a sentence with a
    // pipe in it becomes a one-cell grid. The size is announced first (he needs to know what is
    // coming), and then a table small enough to follow by ear is READ — see `readableTable`.
    // Each row is pushed on its own, which also makes it its own seekable chunk in the transport.
    if (line.indexOf("|") !== -1 && isTableSep(lines[i + 1])) {
      const head = splitRow(line);
      const body = [];
      let j = i + 2;
      while (j < lines.length && lines[j].indexOf("|") !== -1 && lines[j].trim()) {
        body.push(splitRow(lines[j]));
        j += 1;
      }
      // "Here's a table, five rows." — the way a person leads into one. His words. No width: the
      // column count was formatting read aloud, and a too-wide table just says it is not being read.
      const readable = readableTable(head, body);
      pushProse(
        readable
          ? `Here's a table, ${count(body.length, "row", "rows")}`
          : `Here's a table, ${count(body.length, "row", "rows")}, too big to read aloud`,
        at(i),
        at(j - 1),
      );
      if (readable) body.forEach((cells, k) => pushProse(sayRow(head, cells), at(i + 2 + k), at(i + 2 + k)));
      i = j - 1;
      continue;
    }

    if (HR_RE.test(line)) { flushPara(); continue; }

    const h = line.match(H_RE);
    if (h) {
      flushPara();
      const head = wantProse ? sentence(h[2]) : "";
      if (head) {
        if (out.length) out.push({ text: PAUSE, lines: [at(i), at(i)] });
        out.push({ text: head, lines: [at(i), at(i)] });
      }
      continue;
    }

    const task = line.match(TASK_RE);
    if (task) {
      const done = task[1].toLowerCase() === "x";
      pushProse(`${done ? "Done" : "Still to do"}, ${task[2]}`, at(i), at(i));
      continue;
    }

    const ul = line.match(UL_RE);
    const ol = line.match(OL_RE);
    // A LIST ITEM IS A SENTENCE OF ITS OWN. Run together they are one unbroken breath and he cannot
    // hear where one point ends — the bullet is visual, the sentence boundary is its spoken form.
    if (ul || ol) { pushProse((ul || ol)[ol ? 2 : 1], at(i), at(i)); continue; }

    const q = line.match(QUOTE_RE);
    if (q) { if (q[1].trim()) addPara(q[1], i); else flushPara(); continue; }

    if (!line.trim()) { flushPara(); continue; }
    addPara(line, i);
  }

  flushPara();
  return out.filter((e) => e && e.text);
}

const walk = (lines, only = null) => walkMap(lines, only).map((e) => e.text);

// ── the public surface ─────────────────────────────────────────────────────────────────────────

// A VERY LONG REPLY IS CUT, OUT LOUD. The budget is characters, not lines, because what costs him
// time is minutes and ~900 characters is roughly a minute at a normal rate — so the default is
// about four minutes of listening. The cut lands on a SENTENCE boundary, never mid-word, and it
// SAYS it was cut: a recital that just stops is indistinguishable from the engine dying, and he
// would sit waiting for the rest. The reply is still on screen, in full, which is why cutting is
// the right call and summarising would not be — this is a second way to take the message, not a
// replacement for it. (Stopping EARLY is the other half and it belongs to the player: the control
// is press-to-stop and `voice.js` speaks in chunks so a stop lands immediately.)
export const MAX_SPOKEN = 3600;
export const CUT_NOTICE = "That is as far as I will read. The rest of this reply is on screen.";

// A FILE read aloud — his: *"if I say read this file, why would it not read it?"* A `::file` chip
// carrying `voice` reads its passage through the same queue as everything else. Deliberate, so the
// cap is generous where a chat reply's is protective: a reply hits MAX_SPOKEN because walls arrive
// by accident; a voiced file was asked for, and it is stoppable at any sentence.
export const MAX_SPOKEN_FILE = 50000;

/**
 * The spoken text of a file's passage: the `#L40-70` slice when the spec carried one, the whole
 * file otherwise. Markdown goes through the spoken form (fences summarized, blocks named);
 * anything else is read as plain text with its whitespace collapsed — code read aloud is already a
 * choice the reader made, and collapsing is what keeps indentation from becoming silence.
 */
export function spokenPassage(content, lines, path, opts) {
  return spokenPassageMap(content, lines, path, opts).text;
}

/**
 * The passage WITH its positions — `{ text, chunks }`, the same shape `spokenPositions` answers for
 * a reply, except the chunk lines are FILE-ABSOLUTE (the range offset applied), so the embed showing
 * that file can light the line being spoken and keep it in view. Plain text has no line map —
 * `chunks` is empty and the read is voice-only.
 */
export function spokenPassageMap(content, lines, path, { maxChars = MAX_SPOKEN_FILE } = {}) {
  const all = String(content == null ? "" : content).split("\n");
  const from = lines ? Math.max(0, lines[0] - 1) : 0;
  const slice = lines ? all.slice(from, lines[1]).join("\n") : all.join("\n");
  if (/\.(md|markdown)$/i.test(String(path || ""))) {
    const map = spokenMap(slice, { maxChars }).map((s) => ({
      ...s,
      lines: s.lines ? [s.lines[0] + from, s.lines[1] + from] : null,
    }));
    const text = map.map((s) => s.text).join(" ");
    return { text, chunks: chunkMap(map, spokenChunks(text)) };
  }
  const text = slice.replace(/\s+/g, " ").trim().slice(0, maxChars);
  return { text, chunks: [] };
}

/**
 * `only` is what makes one reply two different recitals. Omitted (the press-to-listen path) the
 * whole reply is read, exactly as before. Given a list of names — block names plus the literal
 * `prose` — ONLY those are spoken, which is what auto-speech uses: he picks what is worth
 * interrupting him for, and everything else stays on screen where he reads it.
 *
 * An EMPTY list is a real answer and returns "", never the whole reply. "Read me nothing" has to
 * be expressible, or the only way to stop the reading is to turn the feature off — and `only: []`
 * arriving from a settings surface with every box unticked must not become "read everything",
 * which is the loudest possible interpretation of a request for silence.
 */
export function spokenForm(markdown, { maxChars = MAX_SPOKEN, only = null } = {}) {
  return spokenMap(markdown, { maxChars, only }).map((s) => s.text).join(" ");
}

/**
 * The same recital as `spokenForm`, one entry per sentence, each carrying the source lines it was
 * made from — `{ text, lines: [from, to] }`, 1-based, inclusive. The cut notice, when the reply is
 * cut, carries `lines: null`: it came from nowhere on screen. `spokenMap(...).map(text).join(" ")`
 * is `spokenForm(...)` exactly, which is what lets a surface map the engine's sentence index back
 * to a paragraph (see `chunkMap`).
 */
export function spokenMap(markdown, { maxChars = MAX_SPOKEN, only = null } = {}) {
  const sieve = Array.isArray(only)
    ? { blocks: new Set(only.filter((n) => n !== PROSE)), prose: only.includes(PROSE) }
    : null;
  const sentences = walkMap(String(markdown || "").split("\n"), sieve);
  if (!sentences.length) return [];

  const text = sentences.map((s) => s.text).join(" ");
  if (text.length <= maxChars) return sentences;

  const kept = [];
  let used = 0;
  for (const s of sentences) {
    if (used + s.text.length + 1 > maxChars) break;
    kept.push(s);
    used += s.text.length + 1;
  }
  // A single sentence longer than the whole budget still has to be cut somewhere; a word boundary
  // is the worst acceptable place, and it is better than a syllable.
  if (!kept.length) {
    const head = text.slice(0, maxChars);
    kept.push({
      text: `${head.slice(0, head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : maxChars)}.`,
      lines: sentences[0].lines,
    });
  }
  kept.push({ text: CUT_NOTICE, lines: null });
  return kept;
}

/**
 * Align the engine's chunks to the map. `speechEngine` re-chunks the joined string with
 * `spokenChunks` (whole sentences grouped to ~240 chars, long ones split at a word), and reports a
 * position by chunk index — so the caller computes the same chunks and this gives each one the
 * lines it covers: from the first sentence it overlaps to the last. A chunk nothing can be found
 * for (it should not happen; the chunker only ever re-spaces) gets `lines: null`.
 */
export function chunkMap(map, chunks) {
  const joined = map.map((s) => s.text).join(" ");
  // Where each sentence starts and ends in the joined string.
  const spans = [];
  let pos = 0;
  for (const s of map) {
    spans.push({ from: pos, to: pos + s.text.length, lines: s.lines });
    pos += s.text.length + 1;
  }
  let cursor = 0;
  return chunks.map((chunk) => {
    const text = String(chunk || "");
    // The chunker trims and re-spaces, so the chunk's words are the joined string's words in order;
    // its first and last words locate it.
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return { text, lines: null };
    const start = joined.indexOf(words[0], cursor);
    if (start === -1) return { text, lines: null };
    let end = start;
    for (const w of words) {
      const k = joined.indexOf(w, end);
      if (k === -1) { end = -1; break; }
      end = k + w.length;
    }
    if (end === -1) return { text, lines: null };
    cursor = end;
    const hit = spans.filter((sp) => sp.lines && sp.from < end && sp.to > start);
    if (!hit.length) return { text, lines: null };
    return { text, lines: [hit[0].lines[0], hit[hit.length - 1].lines[1]] };
  });
}

// SPEAK IT IN PIECES, so a stop is instant. An engine handed one 3,000-character utterance cannot
// be interrupted on a boundary, and several builds truncate or stall on very long ones. Chunks are
// grouped WHOLE SENTENCES — splitting mid-clause is audible — and only a sentence that is itself
// over budget is broken at a word.
export function spokenChunks(text, { maxChars = 240, firstChars = 80 } = {}) {
  const src = String(text || "").trim();
  if (!src) return [];
  const pieces = src.match(/[^.!?]+[.!?]+\s*|[^.!?]+$/g) || [src];
  const out = [];
  let buf = "";
  const flush = () => { if (buf.trim()) out.push(buf.trim()); buf = ""; };
  // THE FIRST CHUNK IS THE ONLY ONE NOBODY CAN HIDE. Every later chunk is generated while the one
  // before it is sounding, so its cost is covered; the first is silence the listener sits through.
  // Measured on Kokoro q8, 2026-12-16: 1 word 834ms, 5 words 1158ms, 28 words 11283ms — so a
  // full-budget opening chunk of 240 characters is around fifteen seconds before the first sound.
  // His report: *"it's taking forever to load the voice and play."*
  //
  // THE CAP IS ON GROUPING, NOT ON SPLITTING. It decides whether a second sentence joins the
  // opening chunk; a single sentence longer than the full budget is still broken at `maxChars`,
  // because chopping one sentence into 80-character pieces is the mid-clause cut this function
  // exists to avoid. And it holds for the whole first chunk — keying it on an empty buffer let the
  // budget snap back to 240 the moment sentence one was buffered, so the opening chunk came out
  // 220 characters anyway and the measurement caught it.
  const budget = () => (out.length === 0 ? Math.min(firstChars, maxChars) : maxChars);
  for (const raw of pieces) {
    let p = raw.trim();
    if (!p) continue;
    while (p.length > maxChars) {
      const head = p.slice(0, maxChars);
      const at = head.lastIndexOf(" ");
      flush();
      out.push(head.slice(0, at > 0 ? at : maxChars).trim());
      p = p.slice(at > 0 ? at : maxChars).trim();
    }
    if (buf && `${buf} ${p}`.length > budget()) flush();
    buf = buf ? `${buf} ${p}` : p;
  }
  flush();
  return out;
}

/**
 * What a caller of `speak()` needs to report positions (RFC-074), in one call: the text to hand the
 * engine and, per engine chunk, the sentence and its lines. `chunks[p.index]` is the position the
 * engine's `onposition({ index })` is talking about.
 */
export function spokenPositions(markdown, opts = {}) {
  const map = spokenMap(markdown, opts);
  const text = map.map((s) => s.text).join(" ");
  return { text, chunks: chunkMap(map, spokenChunks(text)) };
}

export default spokenForm;
