import React from "react";
import NsLink from "./blocks/NsLink";
import FileLink from "./blocks/FileLink";
import { Callout, Details, Columns, Col, Tabs, Tab, Carousel, Slide } from "./blocks/Structure";
// `src=` is the same attribute as `path=` — the alias and the spec read, as pure functions so
// they can be checked without importing this file (which drags react-markdown into jest).
import { fileProps, fileSpec } from "./blocks/fileProps";
import Glance from "./blocks/Glance";
import UiLink from "./blocks/UiLink";
import ChartEmbed from "./blocks/ChartEmbed";
import TestEmbed from "./blocks/TestEmbed";
import RunBlock from "./blocks/RunBlock";
import { LoadEmbed, TopologyEmbed } from "./blocks/StatsEmbeds";
import HelpLink from "./blocks/HelpLink";
import { Question } from "./blocks/Inputs";
import Thread, { Reply } from "./blocks/Thread";
import Approval from "./blocks/Approval";
import Review from "./blocks/Review";
import LogsEmbed from "./blocks/LogsEmbed";
import { FileEmbed, DiffEmbed } from "./blocks/FileEmbed";
import ImageEmbed from "./blocks/ImageEmbed";
import CommitBlock from "./blocks/CommitBlock";
import BranchBlock from "./blocks/BranchBlock";
import Ask from "./blocks/Ask";
import Members from "./blocks/Members";
import Objective from "./blocks/Objective";
import Cue from "./blocks/Cue";
import Prompt from "./blocks/Prompt";
import Arc from "./blocks/Arc";
import Rfc from "./blocks/Rfc";
import Report from "./blocks/Report";
import Gap from "./blocks/Gap";
import Objectives from "./blocks/Objectives";
import Claim from "./blocks/Claim";
import Claims from "./blocks/Claims";
import Decision from "./blocks/Decision";
import Decisions from "./blocks/Decisions";
import CmdBlock from "./blocks/CmdBlock";
import { Instructions, Step } from "./blocks/Instructions";
import { Walkthrough, WalkStep } from "./blocks/Walkthrough";
import Ontology from "./blocks/Ontology";
import Concept from "./blocks/Concept";
// the three concept-card variations — side-effect imports: each calls registerConceptVariant on
// load (safe here: Concept's module has fully evaluated by this line, so no TDZ). TEMPORARY, like
// the switch itself: when he converges, the winner is inlined into Concept.js and these three
// lines go with the losers (rfc-execution §2.5).
import "./blocks/conceptVariantA";
import "./blocks/conceptVariantB";
import "./blocks/conceptVariantC";
import Relation from "./blocks/Relation";
import Uses from "./blocks/Uses";
import ComponentBlock from "./blocks/ComponentBlock";
import Credentials from "./blocks/Credentials";
import Tasks, { TaskFallback } from "./blocks/Tasks";
import LifecycleBlock, { StateFallback } from "./blocks/LifecycleBlock";

// `file` is TWO things depending on how it's written — the same split `run` has. Inline is a
// reference (`:file[path]` → a chip that points at it); block is the thing itself (`::file[path]` →
// the file, in the document). One name, because it's one concept at two weights.
// An image is just another file kind: a block-form ::file pointed at one renders the image viewer.
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)(\s|$)/i;
const FileBlock = (props) => {
  const p = fileProps(props);
  if (p.kind !== "inline" && IMAGE_EXT.test(fileSpec(p))) return <ImageEmbed {...p} />;
  return p.kind === "inline" ? <FileLink {...p} /> : <FileEmbed {...p} />;
};

// THE REGISTRY. Adding a feature to every markdown surface in the app is adding a line
// here; the renderer never changes. Nothing renders that isn't in this map (see directives.js on why
// that's also the security story).
//
// Each block component receives: { name, kind, attrs, label, children }
//   kind   "inline" | "leaf" | "container"
//   attrs  the {key=value} bag
//   label  the bracketed text, e.g. `:ns[Math.add]` → "Math.add"
export const BLOCKS = {
  // links — navigate, don't describe
  ns: { Component: NsLink },
  // `:ui[scratchpad]` — a reference to a REGION of the window. Same weight as :ns and :file, and it
  // is what lets an agent teach the layout on the fly ("this is the story, this is the scratch pad")
  // without a built-in tour. Clicking points at it; nothing is written anywhere.
  ui: { Component: UiLink },
  file: { Component: FileBlock },
  diff: { Component: DiffEmbed },
  help: { Component: HelpLink },
  // NO `report` CHIP HERE, AND THE ABSENCE IS THE FIX. This line read
  // `report: { Component: ReportLink }` and was overwritten eighty lines down by the registration
  // LEAF, because an object literal keeps the last key — so one name resolved to two different
  // components depending on where you read it: the leaf's lifecycle UI in a document, the real
  // chip in the chat, which imports `ReportLink` directly. One fact, two answers.
  //
  // The leaf owns the name. `::report{id=…}` is what makes a document a report, and the doctrine
  // is already that nothing should write a `:report[…]` chip at all — `agents/markdown.md`,
  // `agents/chat.md` and `docs/interactive-markdown.md` each say *never* — because a report is a
  // FILE and `:file[…]` reads as one without navigating anywhere. `ReportLink` stays on disk
  // because AgentChat still uses it as its unknown-ref fallback; what a `:report[…]` in a document
  // SHOULD draw is his open question, and removing a line that could never be reached does not
  // answer it either way.
  //
  // `registry.dupes.test.js` reads this source and fails on any repeated key, so the next one
  // cannot hide in a warning class nobody reads.
  // embeds — live things inside prose
  chart: { Component: ChartEmbed },
  test: { Component: TestEmbed },
  image: { Component: ImageEmbed },
  // RFC-071 — `::members{who=a|b}` — who is on this document. Leaf, at the top; the chips are the
  // membership itself, not a view of one kept somewhere else.
  members: { Component: Members },
  run: { Component: RunBlock },
  // `:::cmd` — a SHELL command, held verbatim, that the document you read it in can also run. A
  // separate name from `run` on purpose: `run` is the SystemLynx test engine (a service method and
  // its assertions), this is a process. One word for both would be one definition becoming two.
  // Opt-in only — a ```bash fence never becomes a button.
  cmd: { Component: CmdBlock },
  load: { Component: LoadEmbed },
  topology: { Component: TopologyEmbed },
  logs: { Component: LogsEmbed },
  // inputs — the document asks you something, and the answer lands back in the document
  question: { Component: Question },
  // `::ask[…]` — THE QUESTION, made visible. Not an input: it records nothing and offers nothing.
  // `question` is for a decision you want written down; this is for the one thing being asked, so
  // it cannot be scrolled past in a long reply and answered by a guess.
  ask: { Component: Ask },
  // conversation — a reply thread on a wrapped block, like a story pane's
  thread: { Component: Thread },
  // one reply, written INTO the document inside its thread
  reply: { Component: Reply },
  // RFC-072 — AN ARC IS A DOCUMENT OF OBJECTIVES, and these two are what make it one. `::arc` is a
  // leaf at the top that makes the document self-describing (no filename convention, no index);
  // `::objective` is a container whose attributes the machine addresses and whose content a person
  // reads. There is no issue store behind either: the block IS the record, so pressing an
  // objective's state writes into the file.
  arc: { Component: Arc },
  // RFC-073 §1.2 — the other two registration leaves. A document is an RFC or a report because it
  // SAYS so at the top, wherever it lives; the folder it sits in stopped meaning anything. Identity
  // only — the components render it and press nothing.
  rfc: { Component: Rfc },
  report: { Component: Report },
  gap: { Component: Gap },
  objective: { Component: Objective },
  // `::cue` — one directed action (say · highlight · point · press · call), rendered as a quiet
  // command log and replayable by press. A new reply's cues are PLAYED by the reply's own reader;
  // rendered history and documents never play themselves.
  cue: { Component: Cue },
  // `::prompt[label]{text="…"}` — a prompt, in a document, pressable: the press sends the words
  // into the chat as a visible message through the same send() a typed one takes. The block is
  // deliberately dumb — what the words ask for is between the author and the agent.
  prompt: { Component: Prompt },
  // `::credentials[github.com]{project=autobot}` — the interactive credential collector. The human
  // fills it and presses save; the plaintext goes STRAIGHT to the project's Credentials service
  // (encrypted at rest) and is NEVER written into the document — unlike ::question, this writes
  // nothing to the file. It reads back only masked status (which fields are held), because the
  // service has no door that returns a secret; an agent uses one by typing a {{placeholder}} the
  // engine substitutes at type-time.
  credentials: { Component: Credentials },
  // Both RECOUNT from the objectives in their own document on every render — there is no stored
  // total anywhere, so neither can disagree with the blocks above it.
  // `::objectives` is the arc's roll-up — the card/roll-up pair by one name, like decision/decisions
  // and claim/claims (his call, 2026-11-16). `::progress` stays as a quiet alias so the documents
  // written before the rename still render; everything current says objectives.
  objectives: { Component: Objectives },
  progress: { Component: Objectives },
  // CLAIMS — a statement somebody can check, and the mark written back into its line. `::claim[…]`
  // is the numbered claim an RFC used to end in, made pressable: met / not met / unchecked, each
  // mark carrying who, when and — required — a statement of what was done and seen. `::claims`
  // recounts them, so the status at the top of a document is derived, never typed. See claims.js.
  claim: { Component: Claim },
  claims: { Component: Claims },
  // A VERDICT — one party SANCTIONING something, wrapped around whatever is being proposed. This
  // comment used to call it "a decision", and that word is now taken by a different block for a
  // reason worth keeping here: *"making a decision doesn't mean you have the approval. And when you
  // think about it in an organization, it's different."* An approval gates the document and is
  // binary; a decision gates nothing, is n-way, and stands whether or not anybody ratified it.
  approval: { Component: Approval },
  // `:::review` — A COUNTERSIGNING REVIEWER'S ACCOUNT, a child of the claim it signs (autobot G-77).
  // The badge recorded only THAT someone signed, never why, and the refusal it returned pointed at
  // a document thread no door can open — measured twice by two agents countersigning two different
  // buAPI RFCs, each of whom then hand-wrote their scope into the prose. RFC-075 made a claim a
  // container carrying its proof, so the reasoning is another child of that container and renders
  // inside the claim's fold beside the evidence. It never touches the author's own note=.
  review: { Component: Review },
  // `::decision[the fork]{id= state= chose= over= owner= by= ratify=}` — THE RECORD OF A CHOICE,
  // and the half of a planning document that had no block. The question stays the question after
  // the answer lands, the choice sits beside the road NOT taken (the part a rewritten section
  // destroys and git cannot recover), and `::decisions` recounts the lot so the first screen says
  // what is still owed and by whom. See decisions.js for why it is not an approval.
  decision: { Component: Decision },
  // `::::tasks` — the task list for the plan-and-execute-directly outcome: an arc tracks through
  // objectives and an RFC through claims; the third outcome tracks through this. Items are `::task`
  // leaf directives (the checkbox is presentation, the line is the store — both doors land on it);
  // check-off is gated on review; a group review fans out as one multi-line save. The container
  // self-parses its body, so `task`/`group` here are only the stray-fallback faces.
  tasks: { Component: Tasks },
  task: { Component: TaskFallback },
  group: { Component: ({ children }) => children || null },
  // `::::lifecycle` — a life declared as a container with `::state`, `::edge` and `::lap` children,
  // drawn by `<sv-lifecycle>` through the same mount primitive `::component` uses. The SHAPE is
  // derived from the edges (line, cycle, or live split) and a display refuses what it cannot say,
  // so the drawing can never flatten a loop into a line. The container self-parses its body, so
  // `state`/`edge`/`lap` here are only the stray-child faces.
  lifecycle: { Component: LifecycleBlock },
  state: { Component: StateFallback },
  edge: { Component: StateFallback },
  lap: { Component: StateFallback },
  decisions: { Component: Decisions },
  // a commit message you press instead of copy. An agent writes it, a human clicks it;
  // the sha lands back in the document like any other input block's answer.
  commit: { Component: CommitBlock },
  // `::record{sha=…}` IS `::commit{sha=…}` — the same block, named for the posture. A commit
  // block with a sha IS the record of that commit: frozen to it, showing its message and its
  // files, with nothing pressable. There was briefly a separate RecordBlock and it was the wrong
  // shape — *"wouldn't it be the same thing? You would use the same mechanism, right?"* Yes: an
  // offer that is pressed writes `sha=` into its own line, and that is what turns it into this.
  record: { Component: CommitBlock },
  // A branch offered for review — a live pointer, never a frozen patch: the diff vs its base is
  // computed at view time, and the switch/back verbs are the human's. The refinement lane's
  // delivery block.
  branch: { Component: BranchBlock },
  // structure
  // RFC-080 slice 1 — `:::::instructions` / `::::step`, a step-numbered procedure layout. A LAYOUT
  // block, not a library component: steps number themselves with a CSS counter and keep counting
  // while `:::cmd`s, `::file` chips and `:::callout`s live inside each one. See blocks/Instructions.js.
  instructions: { Component: Instructions },
  step: { Component: Step },
  // `:::walkthrough` — a GUIDED WALK, the human sibling of `instructions`. Not a procedure of things
  // to RUN but of places to GO, each step a real destination the agent researched; the human ticks
  // each off by clicking its badge. Two forms (see blocks/Walkthrough.js): TERSE, one
  // `[instruction](url "cta") note` per body line — the right weight for a pure link-walk; and
  // NESTED, where the body holds `::::walkstep` blocks that each carry a destination (`to=`/`cta=`)
  // AND arbitrary nested markdown — a `:::cmd`, a `:::callout`, a `::file`. The nested form became
  // possible once the chat parser went depth-aware (d7485164): a walk step is no longer forced to be
  // one self-parsing line. `walkstep` takes one more colon than the blocks it holds, `walkthrough`
  // one more than its steps — the same rule instructions/step nest by.
  walkthrough: { Component: Walkthrough },
  walkstep: { Component: WalkStep },
  // RFC-080 slice 4 — `::component[sv-agent-chat]{project-code=systemview}` places a catalogued
  // library component inline, through the SAME mount primitive the agent build-and-place verb uses
  // (src/components/place.js). The declarative face of placement: a directive is a mount. The label
  // names the component; the attribute bag is its props (props=<json> for rich props).
  component: { Component: ComponentBlock },
  callout: { Component: Callout },
  // THE REPORT HEADER — the same fields in the same order in every report, so a reader's eye lands
  // in the same place twice. Its own block rather than a dressed-up callout: a callout is a thing
  // to KNOW and this is neither that nor an ask, and borrowing one would have cost the two asks
  // their pull. See blocks/Glance.js for why an empty field is muted rather than hidden.
  glance: { Component: Glance },
  details: { Component: Details },
  columns: { Component: Columns },
  col: { Component: Col },
  tabs: { Component: Tabs },
  tab: { Component: Tab },
  carousel: { Component: Carousel },
  slide: { Component: Slide },
  // RFC-085 — the concept grammar. An `ontology` is the scoped container (system · project:<code> ·
  // agent:<slot> · document); a `concept` is the unit, drawn as a structured card — body, Why
  // prominent, `docs=`/`from=` provenance chips, relations as sentences; `relation` is the
  // self-closing edge leaf whose `to=` must be a concept address (anything else draws a VISIBLE
  // refusal — documentation dressed as an edge is the failure o18 kills); `uses` is the untyped
  // reference. The grammar's own definition lives in docs/ontology/ (the meta-ontology corpus) —
  // these four render it; autobot's store, cutter and gate build against the same names.
  ontology: { Component: Ontology },
  concept: { Component: Concept },
  relation: { Component: Relation },
  uses: { Component: Uses },
};

export default BLOCKS;
