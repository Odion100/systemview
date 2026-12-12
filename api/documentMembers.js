// RFC-071 — WHICH DOCUMENTS HAVE MEMBERS, as a question the hub can answer.
//
// WHY THIS IS A HUB CAPABILITY AND NOT A WINDOW SCAN: "what is buAPI on?" and "how many documents
// have updates nobody has sent?" are questions about a FOLDER, not about the document currently
// open. The window would have to read every markdown file in the project to answer either, over a
// door meant for one file at a time. The hub is already standing in the folder.
//
// The parse is deliberately the dumbest thing that can work — one regex over the head of the file —
// because this runs across every markdown file in a project and the expensive version of it is the
// reason nobody builds this feature.

// `::members{who=a|b sent=a:hash|b:hash}` — the same line the window writes.
//
// `[ \t]`, NOT `\s`, AT BOTH ENDS. Under /m, `\s*$` matches newlines too, so the match ran past
// the end of the line and swallowed the blank line after it — invisible while this regex was only
// ever READ from (`membersOf` takes the attributes and throws the rest away), and immediately
// destructive the moment anything rewrote the match in place: stamping the line deleted the blank
// line below it, which changed the document's body, which moved the hash the stamp had just been
// computed from. A document that re-dirties itself on being settled.
const LINE = /^[ \t]*::members\{([^}]*)\}[ \t]*$/m;

const attrOf = (attrs, key) => {
  const m = new RegExp(`\\b${key}=("[^"]*"|[^\\s}]*)`).exec(attrs || "");
  return m ? m[1].replace(/^"|"$/g, "") : "";
};

const listOf = (raw) =>
  String(raw || "")
    .split(/[|,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s, i, arr) => arr.indexOf(s) === i);

// WHAT COUNTS AS CHANGED is one module, required — src/shared/docHash.js, which the window imports
// for the same question. It used to be a second implementation here, and the comment said the two
// "have to agree or the band's count argues with the chip." They drifted three times, and the last
// one was the expensive one: this half learned that a thread's own bookkeeping is not content and
// the window never did, so removing somebody from a thread made every DOCUMENT member behind.
// `src/shared/` is in the package's `files` so this require survives the published layout.
const { AUDIENCE_KEYS, bodyOf, hashOf } = require("../src/shared/docHash");
// CANONICAL = TAGS (his decision 2026-12-12): disk holds the tag form, and this module's matchers
// speak colon. Every content entry translates to colon-space first (identical for colon input),
// and the one function that RETURNS edited text translates back, so the caller writes the stored
// form. Both transforms are line-preserving, so nobody's line math moves.
const { tagsToFences, fencesToTags } = require("../src/shared/tagGrammar");

const sentOf = (raw) =>
  String(raw || "")
    .split(/[|,]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .reduce((acc, p) => {
      const i = p.lastIndexOf(":");
      if (i > 0) acc[p.slice(0, i).trim()] = p.slice(i + 1).trim();
      return acc;
    }, {});

// EVERY THREAD THAT NAMES MEMBERS, with its own body.
//
// SCANNING for them is still the hub's own: the window finds threads out of a parsed tree and this
// walks lines, so the two cannot be one function. What they must not disagree about is the
// VOCABULARY — which attribute names the audience, and what counts as a change — and that now comes
// from src/shared/docHash.js rather than being rewritten here. The scanner keeps the two rules the
// window learned the hard way:
//
//   · A CONTAINER NESTS BY GAINING COLONS, so a thread wrapping a `::::columns` block opens with
//     five. Matching exactly four misses precisely the threads on well-built documents.
//   · THE ID IS THE FIRST ATTRIBUTE, NOT THE WHOLE BRACE. `id=([^}]+)` swallowed `members=` and
//     `sent=` the moment RFC-071 added them, which is what made every reply into a meeting's thread
//     impossible. Stop at whitespace.
const THREAD = /^(:{3,})\s*thread\{id=([^}\s]+)([^}]*)\}\s*$/;

// WHO IS ON A THREAD — RFC-073 §2.1 spelling first, then the two it replaced. `subscribe=` is the
// audience attribute on every block now, and reading only `who`/`members` made the three threads he
// had just migrated invisible here: no rows, no count, no refusal — they simply were not threads.
//
// ABSENT IS NOT EMPTY, and that difference is the whole of inheritance. A thread that names nobody
// is a thread about the DOCUMENT's people (so they are behind when a reply lands in it), while
// `subscribe=""` is present and names nobody on purpose — the one way a document can say "this
// conversation is not theirs". Mirrors `threadMembers` in the window.
const audienceOf = (attrs, docWho) => {
  for (const key of AUDIENCE_KEYS) {
    if (new RegExp(`\\b${key}=`).test(attrs || "")) return listOf(attrOf(attrs, key));
  }
  return listOf((docWho || []).join("|"));
};

function threadsOf(content, docWho = []) {
  content = tagsToFences(String(content == null ? "" : content));
  const lines = String(content || "").split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const open = THREAD.exec(lines[i]);
    if (!open) continue;
    const fence = open[1];
    const closer = new RegExp(`^:{${fence.length}}\\s*$`);
    const opener = new RegExp(`^:{${fence.length},}\\s*\\w`);
    let depth = 1;
    let end = lines.length;
    for (let j = i + 1; j < lines.length; j += 1) {
      if (opener.test(lines[j])) depth += 1;
      else if (closer.test(lines[j])) {
        depth -= 1;
        if (!depth) {
          end = j;
          break;
        }
      }
    }
    const who = audienceOf(open[3], docWho);
    if (who.length)
      out.push({
        id: open[2],
        who,
        sent: sentOf(attrOf(open[3], "sent")),
        // THE OPENING LINE IS EXCLUDED, so telling somebody cannot re-dirty the thread: stamping
        // `sent=` rewrites that line, and hashing it would make the stamp its own change.
        body: lines.slice(i + 1, end).join("\n"),
      });
  }
  return out;
}

// Reads one document's membership — BOTH LEVELS.
//
// It used to read only the `::members` line, which meant the one verb that answers "what am I on?"
// was blind to the case the thread level exists to serve: somebody brought into a single
// conversation. They were on the document by its own text and invisible to the tool, and a document
// carrying thread members but no `::members` line was not listed at all. A verb that reports a
// subscription nobody can see is the same failure RFC-071 was written to end, one layer out — and
// it got sharper the day the delivery message started telling members *"you are on it because the
// document says so"* and sending them here to check.
//
// WHAT THIS ANSWER NO LONGER CARRIES (his ruling, 2026-11-06): the edit channel. "Behind" used to
// be the document's prose hash against a per-member `sent=` stamp — general text sends no updates,
// period, so that whole question is gone from this answer at both levels. Blocks are the only
// senders now, a fire's receipt is `told=` on the block's own line, and who is OWED a fire is the
// shell's fires engine's to say — the hub answering it off hashes was a second copy of a rule that
// had already been retired where the first copy lived. This verb answers membership: who is on the
// document, who is on each thread, nothing about who has been told what.
function membersOf(content) {
  content = tagsToFences(String(content == null ? "" : content));
  const m = LINE.exec(String(content || ""));
  const who = m ? listOf(attrOf(m[1], "who")) : [];
  // The roster is read first because a bare thread inherits it.
  const threads = threadsOf(content, who);
  // NOT A DOCUMENT ONLY WHEN NEITHER LEVEL NAMES ANYBODY. A thread-only document is a document.
  if (!who.length && !threads.length) return null;
  return {
    who,
    // AUTO IS PER MEMBER (his correction): the attribute is a list of who is told automatically,
    // not a switch on the whole document. It still matters without the edit channel — it is the
    // fires gate's split between a copy sent now and a copy held for his press.
    auto: m ? listOf(attrOf(m[1], "auto")) : [],
    threads: threads.map((t) => ({ id: t.id, who: t.who })),
    // EVERYONE AT ANY LEVEL, counted once — what "is this project on this document?" actually asks.
    everyone: [...new Set([...who, ...threads.flatMap((t) => t.who)])],
  };
}

function documentMembersOn({ listFiles, readFile }) {
  // `member` narrows to one project's documents ("what is buAPI on?"); without it, every document
  // that has any membership at all.
  return async function documents({ projectCode, member, root } = {}) {
    if (!projectCode) return { error: "projectCode required" };
    const listed = await listFiles(projectCode, { root, max: 4000 });
    if (!listed || listed.error) return { error: (listed && listed.error) || "could not list the project" };
    const paths = (Array.isArray(listed) ? listed : listed.files || [])
      .map((f) => (typeof f === "string" ? f : f && f.path))
      .filter((p) => typeof p === "string" && /\.md$/i.test(p));

    const docs = [];
    for (const path of paths) {
      let res;
      try {
        res = await readFile(projectCode, { path, root });
      } catch {
        continue; // a file that cannot be read is not a document with members; it is a file
      }
      if (!res || res.ok === false || typeof res.content !== "string") continue;
      // CHEAP FIRST. Most markdown has no members line; the regex only runs on files that contain
      // the string at all, which keeps a 4000-file project from being 4000 regex passes.
      // A THREAD OPENER CARRIES `members=`, NOT `::members`, so gating on the block's own spelling
      // skipped every document whose membership lived only on its threads — the cheap-first check
      // was quietly deciding the answer. `members` catches both and is just as cheap.
      if (!res.content.includes("members")) continue;
      const m = membersOf(res.content);
      if (!m) continue;
      if (member && !m.everyone.includes(member)) continue;
      docs.push({ path, who: m.who, auto: m.auto, threads: m.threads, everyone: m.everyone });
    }
    return {
      project: projectCode,
      ...(member ? { member } : {}),
      documents: docs,
      // One count, so a consumer never has to re-walk this answer. `withUpdates` is gone with the
      // edit channel (his ruling, 2026-11-06): "who has not been sent this version" was a hash
      // question, and hash questions died with it.
      withMembers: docs.length,
    };
  };
}

// WRITING IS BEING TOLD — AT BOTH LEVELS. `stampSent` in api/reports.js makes a reply's author
// current on the THREAD; this is the same sentence one line up, on the document's own `::members`.
//
// WITHOUT IT THE SURFACE INVENTS AN UPDATE OUT OF NOTHING. A reply changes the document, so every
// document member goes behind — including the person who just wrote it. In a document whose only
// member is the agent, nobody can ever clear that: he presses the pinned row and the send quotes
// the agent's own reply back at the agent. His words: *"in a document where I am the only member
// that is where your '1 update owed' keeps coming from."*
//
// THE ORDER IS THE SUBTLE PART AND IT IS WHY THIS TAKES A HASH. `bodyOf` strips `::members` lines,
// so stamping this line does NOT change the document's hash — but the THREAD opener is part of the
// body, so `stampSent` does. Hash after the thread stamp, never before, or the author is recorded
// against a version that stopped existing one line earlier.
//
// THREE REFUSALS, each because the alternative is a lie:
//   - no `::members` line  → there is no document membership to be current on
//   - the member is not on `who` → stamping would claim somebody heard a document they are not on,
//     and ADDING them would quietly put a replier onto a document nobody invited them to
//   - no member named     → there is nobody to stamp
function stampDocSent(docText, member, hash) {
  const who_ = String(member || "").trim();
  if (!who_) return { error: "stampDocSent needs the member being stamped" };
  // in colon-space for the matchers; the return goes back to THE DIALECT IT WAS HANDED — a pure
  // function answers in the caller's spelling (colon fixtures stay colon; a tag-canonical file
  // round-trips to tags), and the hash is spelling-invariant either way (docHash normalizes).
  const raw = String(docText || "");
  const text = tagsToFences(raw);
  const wasTags = text !== raw;
  const m = LINE.exec(text);
  if (!m) return { error: "this document has no ::members line" };
  const roster = listOf(attrOf(m[1], "who"));
  if (!roster.includes(who_))
    return { error: `"${who_}" is not a member of this document` };

  const stamp = hash === undefined || hash === null ? hashOf(text) : String(hash);
  // MERGE, NEVER REPLACE — another member's stamp is their state, not ours.
  const map = sentOf(attrOf(m[1], "sent"));
  map[who_] = stamp;
  const serialized = Object.entries(map)
    .map(([k, v]) => `${k}:${v}`)
    .join("|");

  const attrs = m[1];
  const found = /\bsent=("[^"]*"|[^\s}]*)/.exec(attrs);
  const attr = `sent=${serialized}`;
  const nextAttrs = found
    ? attrs.slice(0, found.index) + attr + attrs.slice(found.index + found[0].length)
    : `${attrs.trimEnd()} ${attr}`;
  const line = m[0];
  const indent = (line.match(/^\s*/) || [""])[0];
  const stamped = text.replace(line, `${indent}::members{${nextAttrs}}`);
  return { content: wasTags ? fencesToTags(stamped) : stamped };
}

module.exports = { documentMembersOn, membersOf, threadsOf, hashOf, bodyOf, listOf, stampDocSent };
