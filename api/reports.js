// REPORTS, AS THE HUB'S OWN FILE LAYER — what `show`, `tv` and `reply` are actually made of.
//
// a report is a DOCUMENT, and the chat record is a pointer to it. The writing lived in
// `cli/chat.js`, which reached the project's folder the long way round: load the hub over HTTP, ask
// it for the project root, call back through a plugin shim. Inside the hub all three hops are one
// function call — it holds the roots and it is the thing being dialled.
//
// `readFile`/`writeFile` are INJECTED rather than imported, because they live in api/index.js
// alongside the path-escape guard (`inside()`), and a second copy of a containment check is how one
// of them quietly stops matching the other.
//
// `hashOf` is IMPORTED and never re-implemented. The window writes `sent=<member>:<hash>` with its
// own hash (src/atoms/Markdown/docMembers.js); api/documentMembers.js already mirrors it and is
// pinned against the same fixtures. A second hash in here would agree right up until one of them
// changed, and the symptom would be a stamp that reads like a record of who was told while telling
// nobody anything.
const { hashOf } = require("./documentMembers");
const { tagsToFences, setTagLineAttr, tagLineAttrs } = require("../src/shared/tagGrammar");

const slug = (v) => String(v || "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const reportPath = (pc, name) => `.systemview/report.${slug(pc)}.${slug(name)}.md`;
const REPORT_INDEX = ".systemview/reports.index.json";

// The label a report is known by: its first heading, else the file name, else the opening words.
function labelFor(content, file) {
  const heading = (String(content).match(/^#{1,6}\s+(.+)$/m) || [])[1];
  return heading || (file ? String(file).split("/").pop() : String(content).trim().slice(0, 48));
}


// A CONTAINER NESTS BY GAINING COLONS: a thread wrapping a `::::columns` block is opened with FIVE,
// and matching exactly four missed precisely the threads on well-built reports, where the content
// worth discussing is code beside its explanation. The close must be the SAME fence, or the reply
// splices into the middle of the inner block.
//
// THE ID IS THE FIRST ATTRIBUTE, NOT THE WHOLE BRACE. This matched `id=([^}]+)` and compared the
// capture to the id, which was correct for exactly as long as `id` was the only attribute a
// thread carried. RFC-071 gave threads `members=`, `sent=` and `auto=`, so the capture became
// `bugs members=systemview-test|autobot sent=...` and no id could ever match — every reply into a
// thread with members was refused, with a teaching error that then listed those same swollen
// strings as the ids that exist. Nothing caught it because the test data had no instance of the
// new shape: every thread in `.systemview/` is a bare `::::thread{id=x}`, and only a MEETING
// carries members. Stop at whitespace or the brace, and let whatever else the opener carries ride.
const THREAD_OPEN = /^(:{4,})thread\{id=([^}\s]+)[^}]*\}\s*$/;

// WHERE ONE THREAD STARTS AND ENDS, in one place — `replyInto` splices at the close and `stampSent`
// rewrites the open, and two searches for one thread is two answers to where it is. `close` is -1
// for a thread that is never closed; the callers say so differently and neither may guess.
function threadAt(lines, threadId) {
  // A DOCUMENT SAVED AS TAGS CARRIES `<thread id=…>`, WHICH THIS MATCHER CANNOT SEE. Tags are the
  // form agents are told to write, and this door read the raw file — so a tag-form thread answered
  // `no thread "t1"` AND `threads: []`, which says the document has none at all rather than that
  // this one could not be found. Measured 2026-12-18 while the doctrine was being rewritten to
  // teach tags everywhere, i.e. the moment it was about to start happening to everybody.
  //
  // SCAN A TRANSLATED VIEW, WRITE INTO THE ORIGINAL. Translation is line-for-line for containers —
  // the opener becomes a fence on its own line and `</thread>` becomes the bare closer — so the
  // indices this returns are the real file's. Verified across 40 live documents; the guard below
  // is the honest fallback for the day that stops being true, because a shifted index would
  // splice a reply into the wrong place.
  const scanned = tagsToFences(lines.join("\n")).split("\n");
  const scan = scanned.length === lines.length ? scanned : lines;
  for (let i = 0; i < scan.length; i++) {
    const m = scan[i].trim().match(THREAD_OPEN);
    if (!m || m[2] !== threadId) continue;
    const fence = m[1];
    let close = -1;
    for (let j = i + 1; j < scan.length; j++)
      if (scan[j].trim() === fence) {
        close = j;
        break;
      }
    // AND WHICH GRAMMAR THE REAL LINE IS IN, because the scan above read a TRANSLATION. The fence
    // belongs to the translated view; the row at `open` is whatever is on disk, and a writer handed
    // only the fence will compose a colon opener around a tag. That is how `<thread id="t1">`
    // became `::::thread{<thread id="t1" sent=…}` on buAPI RFC-038 — reported 2026-12-19, and the
    // claim it sat in never closed again because the hybrid opener widened nothing.
    return { open: i, close, fence, tag: /^\s*<thread[\s/>]/.test(lines[i] || "") };
  }
  return null;
}

// THE BODY A THREAD IS HASHED ON, SLICED EXACTLY AS THE WINDOW SLICES IT. `threadBlocksOf` in
// src/atoms/Markdown/docMembers.js does `lines.slice(i + 1, end)` and says why: the opening line is
// where `sent=` is stamped, so hashing it would make the stamp its own change and a thread would be
// dirty again the instant anyone was told about it. The hub must exclude it the same way or the two
// stamps are different strings for the same version.
//
// `null` for a thread that is absent or unclosed — there is no body to speak of either way.
function threadBodyOf(docText, threadId) {
  const lines = String(docText).split("\n");
  const at = threadAt(lines, threadId);
  if (!at || at.close === -1) return null;
  return lines.slice(at.open + 1, at.close).join("\n");
}

// `sent=a:1jqt6sb|b:4d5e6f` — per member, because they were last told at different moments. Parsed
// on the LAST colon: the hash never holds one and a member's name conceivably could.
const sentMapOf = (raw) =>
  String(raw || "")
    .split(/[|,]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .reduce((acc, p) => {
      const i = p.lastIndexOf(":");
      if (i > 0) acc[p.slice(0, i).trim()] = p.slice(i + 1).trim();
      return acc;
    }, {});

// AN ATTRIBUTE VALUE WITH A SPACE IN IT KILLS THE DIRECTIVE SILENTLY — the block stops rendering
// and nothing says why. A serialized map never holds one, but it is one character to be sure.
const sentAttrOf = (map) => {
  const v = Object.entries(map || {})
    .filter(([k, h]) => k && h)
    .map(([k, h]) => `${k}:${h}`)
    .join("|");
  return /\s/.test(v) ? `"${v}"` : v;
};

// ── WRITING IS BEING TOLD ─────────────────────────────────────────────────────────────────────
// His, 2026-10-20: *"if there's only me and you in the document, there's no one to update."* A
// reply left its own AUTHOR behind on the thread they had just written. In a document whose only
// member is the agent writing it, the surface showed "1 update owed" permanently and the only
// person who could clear it was him — pressing a button to tell an agent about words that agent
// wrote. He pressed it, and because a thread's summary is its LAST reply, the send quoted the
// agent's own reply back at the agent. Stamping the author at write time kills the whole class at
// the source: nobody is owed an update about their own writing.
//
// MERGE, NEVER REPLACE. `sent=` is the record of who has heard WHICH version; another member's
// stamp is their state, not ours, and clobbering it would tell the document somebody was told who
// was not. Only the one author's entry moves — written in place when it is already there, so a
// second reply re-stamps instead of duplicating.
//
// `hash` is normally the thread's new body hash (the default below). It stays a parameter because
// the hash and the stamp are two decisions, and a caller holding a hash already must not re-derive
// it.
function stampSent(docText, threadId, member, hash) {
  const who = String(member || "").trim();
  if (!who) return { error: "stampSent needs the member being stamped" };
  const lines = String(docText).split("\n");
  const at = threadAt(lines, threadId);
  if (!at) return { error: `no thread "${threadId}" in this document` };
  const body = at.close === -1 ? null : lines.slice(at.open + 1, at.close).join("\n");
  if (hash === undefined || hash === null) {
    if (body === null) return { error: `thread "${threadId}" is never closed — there is no version to stamp` };
    hash = hashOf(body);
  }
  const row = lines[at.open];
  const indent = (row.match(/^\s*/) || [""])[0];
  // THE STAMP IS WRITTEN IN THE GRAMMAR THE LINE IS ALREADY IN. A tag row has no `{…}` to slice:
  // `indexOf("{")` answers -1 so the slice starts at 0, `lastIndexOf("}")` answers -1 so it ends one
  // character early, and the "bag" recovered from `<thread id="t1">` is `<thread id="t1"` — which
  // the colon composer below then wrapped in a fence. `setTagLineAttr` is the same writer every
  // other tag attribute goes through, including the merge-not-replace rule for `sent=`.
  if (at.tag) {
    const prior = tagLineAttrs(row) || {};
    const map = sentMapOf(prior.sent || "");
    map[who] = String(hash);
    const written = setTagLineAttr(row, "sent", sentAttrOf(map).replace(/^"|"$/g, ""));
    if (written == null) return { error: `the thread on line ${at.open + 1} is not a writable tag line` };
    lines[at.open] = written;
    return { content: lines.join("\n") };
  }
  const trimmed = row.trim();
  const attrs = trimmed.slice(trimmed.indexOf("{") + 1, trimmed.lastIndexOf("}"));
  const found = /\bsent=("[^"]*"|[^\s}]*)/.exec(attrs);
  const map = sentMapOf(found ? found[1].replace(/^"|"$/g, "") : "");
  map[who] = String(hash);
  const attr = `sent=${sentAttrOf(map)}`;
  // NEVER ADD `members=` AS A SIDE EFFECT. A thread carrying no list INHERITS the document's
  // people, and writing a list while stamping would narrow the conversation to whoever happened to
  // reply — everybody else silently dropped out of a thread they were in a moment ago. A bare
  // thread gets a stamp and stays bare: `sent=` says who has been told, `members=` says who is on
  // it, and only the second one is inherited.
  const next = found
    ? attrs.slice(0, found.index) + attr + attrs.slice(found.index + found[0].length)
    : `${attrs.trimEnd()} ${attr}`;
  lines[at.open] = `${indent}${at.fence}thread{${next}}`;
  return { content: lines.join("\n") };
}

// ANSWERING IN A THREAD, PURELY — document text in, document text out.
function replyInto(docText, threadId, body, author) {
  const lines = String(docText).split("\n");
  const at = threadAt(lines, threadId);
  if (!at) {
    // Same capture, same reason — an error that lists `bugs members=...|autobot sent=...` as an
    // available id teaches the caller a string it can never successfully pass back.
    const ids = [...String(docText).matchAll(/(:{4,})thread\{id=([^}\s]+)[^}]*\}/g)].map((m) => m[2]);
    return {
      error: `no thread "${threadId}" in this document`,
      threads: ids,
      ...(ids.length ? {} : { hint: "this document has no threads to answer in" }),
    };
  }
  if (at.close === -1)
    return { error: `thread "${threadId}" is never closed — fix the document before replying into it` };
  // THE CHILD IS EMITTED IN THE HOST'S GRAMMAR. A colon child spliced into a tag thread is not
  // broken on its own — the settle translates it — but it leaves the document in two grammars
  // between the write and the settle, and anything that reads it in between (the stamp, the
  // registry, a fence check) is reading a shape neither half describes.
  const ts = Date.now();
  const bodyLines = String(body).trim().split("\n");
  const block = at.tag
    ? [`<reply author="${author}" ts="${ts}">`, ...bodyLines, "</reply>"]
    : [`:::reply{author=${author} ts=${ts}}`, ...bodyLines, ":::"];
  return { content: [...lines.slice(0, at.close), ...block, ...lines.slice(at.close)].join("\n") };
}

// Does the head of the document already carry a registration leaf? Head only — a leaf is a line at
// the top, and a `::report` quoted in a code fence further down is an example, not an identity.
const LEAF = /^\s*::(arc|rfc|report|gap)\{[^}]*\bid=/m;
const LEAF_ID = /^\s*::(arc|rfc|report|gap)\{[^}]*\bid=("[^"]*"|[^\s}]*)/m;
const { upsertRow } = require("./documentsRegistry");
function registered(content, name) {
  const head = content.slice(0, 4000);
  if (LEAF.test(head)) return content;
  // the name IS the id — it is what the index keys on and what `show` is asked for by
  const id = String(name || "").trim();
  if (!id) return content;
  return `::report{id=${/[\s"]/.test(id) ? JSON.stringify(id) : id}}\n\n${content.replace(/^\n+/, "")}`;
}

function reportsOn({ readFile, writeFile, listFiles }) {
  // INDEXED, not walked — the Reports tab lists the index, so a report that skips it exists on disk
  // and nowhere a human looks.
  async function write(projectCode, name, content) {
    const path = reportPath(projectCode, name);
    // RFC-073 §4, REGISTRATION PATH 2 — `show()` REGISTERS THE REPORT, so no skill has to remember.
    // A document is a report because it says `::report{id=…}` at the top, not because of the folder
    // it lands in — and `.systemview/` is a folder the session watcher ignores by design, so this
    // door is the ONLY way a report ever gets its leaf. Left alone when the document already says
    // what it is (an RFC or an arc shown as a report is still an RFC or an arc).
    const body = registered(String(content == null ? "" : content), name);
    // G-129 — NO `base` HERE, AND THAT IS A STATED ABSENCE RATHER THAN AN OVERSIGHT. The pre-image
    // guard compares against the text a caller READ; this door never reads the report, it is handed
    // a whole body and asked to put it there. There is nothing to compare against, and inventing a
    // comparison would refuse the legitimate overwrite this door exists to perform.
    //
    // WHAT THAT LEAVES EXPOSED, said plainly: two agents writing the same report NAME still erase
    // each other, and neither can be told, because neither read the other's version. Closing that
    // needs a different shape — the caller carrying the version it based its edit on — not a guard
    // bolted on here. The INDEX write below is a genuine read-modify-write and does take one.
    const w = await writeFile(projectCode, { path, content: body });
    if (!w || w.ok === false) throw new Error((w && w.error) || "could not write the report");
    let index = {};
    // `rawIndex` IS THE PRE-IMAGE and it stays null when there is no index yet — a first write must
    // not read as a mismatch. It is also deliberately the text that THIS parse succeeded on: an
    // unparseable index leaves it null, so a rewrite over corrupt JSON is allowed rather than
    // refused forever.
    let rawIndex = null;
    try {
      const res = await readFile(projectCode, { path: REPORT_INDEX });
      if (res && res.ok !== false) {
        index = JSON.parse(res.content) || {};
        rawIndex = res.content;
      }
    } catch {
      /* no index yet is the normal case */
    }
    // RFC-073 — the write door is also the REGISTRATION door for reports: `.systemview/` is
    // invisible to the shell's watcher by design, so the leaf this write ensured registers HERE or
    // nowhere, and the lists (which read the registry now) would never show a filed report.
    try {
      const m = body.slice(0, 4000).match(LEAF_ID);
      if (m) upsertRow({ id: m[2].replace(/^"|"$/g, ""), kind: m[1], path, project: projectCode });
    } catch {
      /* a failed registration must not lose the document */
    }
    const rows = (index[projectCode] || []).filter((r) => r.name !== name);
    index[projectCode] = [{ name, path, ts: Date.now() }, ...rows];
    // G-129 — THIS one is a read-modify-write of the whole index, so it takes the pre-image: `raw`
    // is the exact text the `index` object above was parsed from. Two reports filed at once used to
    // drop one of their rows, and this door's own comment says what that costs — "a report that
    // skips the index exists on disk and nowhere a human looks."
    try {
      const iw = await writeFile(projectCode, {
        path: REPORT_INDEX,
        content: JSON.stringify(index, null, 2),
        base: rawIndex,
      });
      // NOT THROWN, AND NOT SWALLOWED EITHER. The old comment is right that a failed index entry must
      // not lose the document — so this still never throws. But it DISCARDED the result entirely,
      // which meant a refused index write reached nobody and the caller got a path back believing the
      // report was listed. That is the exact sentence this gap is about, one layer in.
      //
      // The right end state is a re-read-and-re-apply, because this index is a pure accumulator and
      // re-applying is always safe — deliberately NOT built here: a retry written before the refusal
      // exists is a retry nobody can observe, so it is its own step in G-129's list.
      if (iw && (iw.conflict || iw.ok === false))
        console.warn(
          `[systemview] "${name}" is on disk at ${path} but its REPORT INDEX row was not written` +
            `${iw.conflict ? " — the index changed under this write" : ` — ${iw.error || "unknown"}`}` +
            " — the report exists and the Reports tab will not list it until the index is rewritten",
        );
    } catch (e) {
      console.warn(`[systemview] "${name}" is on disk but its report-index write threw: ${(e && e.message) || e}`);
    }
    return path;
  }

  // By NAME or by PATH, one place — so `tv` and `reply` can never disagree about where a document
  // lives. A miss answers with the reports that DO exist: an error that teaches.
  async function read(projectCode, report) {
    const path = /\.md$/i.test(report) ? report : reportPath(projectCode, report);
    const res = await readFile(projectCode, { path });
    if (res && res.ok !== false)
      return {
        path,
        name: /\.md$/i.test(report) ? path.split("/").pop().replace(/\.md$/i, "") : report,
        text: res.content || "",
      };
    return { error: `no report "${report}" in ${projectCode} (looked for ${path})`, known: await list(projectCode) };
  }

  // AN INDEXED NAME IS A CLAIM, NOT A REPORT. This answered straight out of the index, so a report
  // deleted outside this door — by hand, by git, by a lane's cleanup — was still offered by name in
  // every teaching error (`nothing on the TV, here is what exists`) and the agent that took the
  // offer got a miss. A name is only handed over while its file answers.
  //
  // A REFUSAL IS ABSENCE; A THROW IS NOT. `ok === false` is the door saying the file is not there,
  // which is the whole point of the check — but a door that threw knows nothing about the file, and
  // pruning on that would turn one bad read into "this project has no reports".
  async function list(projectCode) {
    try {
      const res = await readFile(projectCode, { path: REPORT_INDEX });
      if (!res || res.ok === false) return [];
      const rows = ((JSON.parse(res.content) || {})[projectCode] || []).filter((r) => r && r.name);
      const kept = await Promise.all(
        rows.map(async (r) => {
          if (!r.path) return r.name; // an entry from before paths were indexed — nothing to check
          try {
            const f = await readFile(projectCode, { path: r.path });
            return f && f.ok !== false ? r.name : null;
          } catch {
            return r.name;
          }
        }),
      );
      const named = kept.filter(Boolean);

      // AND THE REPORTS THE INDEX NEVER HEARD OF. The index is written in a `catch` that
      // deliberately swallows its own failure so a failed index entry cannot lose the report —
      // except that reading only the index is exactly how it lost them: the document sits in
      // `.systemview/` and the panel, which lists the index, can never show it. Measured
      // 2026-10-21 on this project: 32 report files, 30 index rows, SEVEN files unindexed,
      // including real handovers nobody had ever been able to open.
      //
      // So the folder is the other half of the answer. The index still leads — it carries the
      // name a report was filed under and the order it was filed in — and the walk only ADDS what
      // the index is missing. The reverse direction is untouched: an index row whose file is gone
      // still disappears, because an indexed name is a claim and not a report.
      const found = await fromFolder(projectCode);
      const seen = new Set(named);
      return [...named, ...found.filter((n) => !seen.has(n))];
    } catch {
      return [];
    }
  }

  // A report's NAME is its first heading — the same rule `labelFor` already applies, so a file
  // recovered by the walk is known by exactly the name it would have been indexed under rather
  // than by a slugged filename nobody typed.
  async function fromFolder(projectCode) {
    if (typeof listFiles !== "function") return []; // an older caller wired without the door
    try {
      const res = await listFiles(projectCode, { dir: ".systemview" });
      const files = ((res && (res.files || res)) || [])
        .map((f) => (f && f.path) || f)
        .filter((p) => typeof p === "string" && /\.systemview\/report\..+\.md$/i.test(p));
      const names = await Promise.all(
        files.map(async (path) => {
          try {
            const f = await readFile(projectCode, { path });
            if (!f || f.ok === false) return null;
            return labelFor(f.content || "", path);
          } catch {
            return null;
          }
        }),
      );
      return names.filter(Boolean);
    } catch {
      // A folder that cannot be walked is NOT "there are no reports" — the index's answer stands.
      return [];
    }
  }

  return { write, read, list, reportPath, labelFor, REPORT_INDEX };
}

// LEAF_ID IS EXPORTED so nobody writes a second one. It is the rule for "what id does this
// document declare", and commitLinks has to ask it of documents that no longer exist — read out of
// git rather than off disk, but the same question and so the same regex.
module.exports = { reportsOn, replyInto, stampSent, threadBodyOf, reportPath, labelFor, REPORT_INDEX, slug, LEAF_ID };
