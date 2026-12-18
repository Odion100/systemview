// WHICH COMMIT SERVED WHICH DOCUMENT — both directions, and whether they agree.
//
// WHAT WAS WRONG. Agents commit their own work now, and nothing connected a commit to the thing it
// was for. Measured 2026-11-01 across forty commits: `RFC-072`, `ARC-004` and claim ids appear in
// commit bodies as PROSE — no field, no trailer, nothing a parser could pick up — while the other
// direction, `::commit{sha=}` inside the document, appeared in two files in the whole repo. So the
// record could not answer the first question anybody asks of landed work: which plan was this.
//
// HIS DESIGN, and the reason the trailer carries an ID rather than a path: *"you probably just got
// to point back to the ID that's made with the leaf, just in a way that's parsable so that you can
// work programmatically, backwards and forwards."* A registration id is already globally unique —
// the registry keys rows by id across every project — so `ARC-004-O2` names one thing from any
// repo, and a document that moves keeps its id while every path to it changes.
//
// WHY A GIT TRAILER AND NOT A CONVENTION IN THE SUBJECT. Git parses trailers itself
// (`%(trailers:key=Serves,valueonly)`), they survive rebase and cherry-pick, and they are the one
// place in a commit message that is already agreed to be machine-readable. A subject-line
// convention would have to be re-parsed by every reader with its own regex, which is how one fact
// becomes three spellings.
//
//     Serves: ARC-004-O2        an objective — the work it commissioned
//     Serves: RFC-073           the plan being executed
//     Serves: G-12              the gap being closed
//     Serves: <report id>       the account it belongs to
//
// ONE ID PER LINE; repeat the trailer for work that serves several. The value is the whole line
// because a report's id is its title and carries spaces and commas. One commit serving nothing is not an error
// here — a typo fix serves nothing — but a commit on a lane, or one landing a slice, that serves
// nothing is exactly what the audit below is for.

const TRAILER = "Serves";

// A TRAILER IS THE LAST BLOCK OF THE MESSAGE, and only the last: `Serves:` written in the middle of
// a paragraph is prose that happens to have a colon in it, which is precisely the un-parsable thing
// this replaces. Git's own rule, and worth following exactly rather than approximately — a lenient
// parser would read the example lines in THIS comment out of a commit that quoted them.
const TRAILER_LINE = new RegExp(`^${TRAILER}:[ \\t]*(.+?)[ \\t]*$`, "i");
const ANY_TRAILER = /^[A-Za-z][A-Za-z0-9-]*:[ \t]*\S/;

/**
 * The ids a commit message says it serves, in order, de-duplicated. Reads only the final trailer
 * block — a run of `Key: value` lines at the very end, after a blank line.
 */
function servesOf(message) {
  const lines = String(message == null ? "" : message).replace(/\r/g, "").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const block = [];
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (!line.trim()) break;
    if (!ANY_TRAILER.test(line)) return []; // a non-trailer line inside it means there is no block
    block.unshift(line);
  }
  const out = [];
  for (const line of block) {
    const m = line.match(TRAILER_LINE);
    if (!m) continue;
    // ONE ID PER LINE, AND NO INLINE LISTS — repeat the trailer for work that serves several.
    // Splitting the value looks friendlier and cannot be done safely: a report's id is its TITLE
    // ("Do the skills match the infrastructure?"), so it carries spaces, and plenty carry commas
    // too. A parser guessing between "a list of two ids" and "one id with a comma in it" is
    // exactly the ambiguity a machine-readable field exists to remove, and it would guess wrong
    // on the kind of document this convention most needs to reach.
    const id = m[1].trim();
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * The ids a message MEANT to serve with a `Serves:` line that is not in the trailer block.
 *
 * Deliberately narrow: only lines whose whole content is the trailer, so a sentence mentioning the
 * word in prose cannot become a link. `servesOf` stays strict about the block — that is what makes
 * the convention mean something — and this says what a near-miss was trying to say.
 */
function strayServes(message) {
  const inBlock = new Set(servesOf(message));
  const out = [];
  for (const line of String(message == null ? "" : message).replace(/\r/g, "").split("\n")) {
    const m = line.match(TRAILER_LINE);
    if (!m) continue;
    const id = m[1].trim();
    if (id && !inBlock.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** The shas a DOCUMENT claims, off its `::commit{sha=…}` blocks — the other direction. */
// A FENCED BLOCK IS AN EXAMPLE, NOT A RECORD.
//
// `RFC-033` and `docs/interactive-markdown.md` teach this syntax, so they carry `::commit{sha=…}`
// with made-up shas on purpose. That cost nothing while an unknown sha was simply skipped — but the
// moment a document's records are checked for resolving at all, a teaching example becomes a false
// finding, and a check that cries wolf about documentation is one nobody runs twice.
//
// So the fences are stripped first. Three backticks or more, the way CommonMark closes them, and
// the opening run has to be matched by at least as long a run — a four-tick fence containing a
// three-tick one is how you show a fence inside a fence, and that is in the markdown guide too.
function stripFences(text) {
  const lines = String(text || "").split("\n");
  const out = [];
  let fence = null;
  for (const line of lines) {
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
      continue;
    }
    if (m) { fence = m[1]; continue; }
    out.push(line);
  }
  return out.join("\n");
}

// EVERY MATCHER IN THIS FILE READS `readable(text)`, NEVER `d.text` — ONE SEAM, NOT ONE CALL PER
// REGEX. Tags became the canonical authoring form on 2026-12-12 and the watcher settles every saved
// document into them, so a matcher written against the colon spelling stopped asking the question it
// thinks it asks. It does not degrade either: it reports an ABSENCE, which is indistinguishable from
// a clean repo, so both halves of this file went silently blind at once and two agents spent a night
// each debugging their own authoring.
//
// MEASURED, autobot G-80 and buAPI's report, 2026-12-13:
//   - `recordsIn` found 0 `::commit` records in buAPI/RFCs/049-atlas-off-the-free-tier.md, which
//     carries two. Five committed representations were tried against it — fold, top level, short
//     sha, full sha — every one correct, every one invisible. The ONE spelling that reader could
//     have read, the colon form, was settled back to tags by the watcher within seconds.
//   - the objective index read 0 of the 29 `<objective …>` declarations in BUApp's ARC-001, so nine
//     correct commits reported serving an id "this repo has NEVER held" while the registry answered
//     with seventeen documents.
//
// `src/shared/tagGrammar.js` is byte-identical to autobot's `electron/markdown/tagGrammar.cjs` and
// held that way by a parity test, so this is the ONE grammar rather than a second. Strip the fenced
// examples FIRST and translate after, so a block quoted inside a ```markdown fence is gone before it
// can be read as real.
const { tagsToFences } = require("../src/shared/tagGrammar");
const readable = (text) => tagsToFences(stripFences(String(text == null ? "" : text)));

// A RECORD IS A SHA AND THE REPO IT IS IN. `project=` is not decoration: a commit from another
// repo is only addressable with it, and a reader that drops it asks the wrong git log — which is
// how the check written to catch exactly this fault reported ten of my own CORRECT records as
// broken the first time it ran against real documents.
function recordsIn(text) {
  const out = [];
  // THIS IS A SCANNER, NOT A BLOCK PARSER — it answers "every record anywhere in this text", so it
  // reads BOTH SPELLINGS DIRECTLY rather than leaning on the translation, and it accepts a record at
  // EVERY WEIGHT. One colon is not a typo here: since 2026-12-18 every registered name has an inline
  // form, so a `<commit …/>` written MID-LINE (`<details><commit sha="…"/></details>` on one line)
  // translates to `:commit{sha=…}` — the chip. The header of this function already said the rule
  // that decides the matter and it still holds: position decides how a record RENDERS; it must not
  // decide whether a record COUNTS. The old comment here claimed a mid-line commit was never
  // translated, which is how a correct record wrapped in a fold stopped being read the day that
  // changed.
  //
  // `(.*?)` and not `[^}]*`: a `}` inside a quoted value ends the span early and the record is then
  // simply not there. Lazy, because several records sit on one line in a fold.
  const re = /:{1,4}commit\{(.*?)\}|<commit\s+([^<>]*?)\s*\/?>/g;
  let m;
  const body = readable(text);
  while ((m = re.exec(body))) {
    const attrs = m[1] != null ? m[1] : m[2];
    const sha = (attrs.match(/\bsha=("?)([0-9a-fA-F]{4,40})\1/) || [])[2];
    if (!sha) continue;
    const project = (attrs.match(/\bproject=("?)([A-Za-z0-9_.-]+)\1/) || [])[2] || "";
    if (out.some((r) => r.sha === sha && r.project === project)) continue;
    out.push({ sha, project });
  }
  return out;
}

/** The sha-only view, which is what the agreement checks compare. */
function shasIn(text) {
  const out = [];
  for (const { sha } of recordsIn(text)) if (!out.includes(sha)) out.push(sha);
  return out;
}

/** Two shas name the same commit when either is a prefix of the other — git abbreviates. */
const sameSha = (a, b) => {
  const x = String(a || "").toLowerCase();
  const y = String(b || "").toLowerCase();
  if (!x || !y) return false;
  return x.startsWith(y) || y.startsWith(x);
};

/**
 * Do the two directions agree? `commits` is `[{sha, subject, message}]`, `documents` is
 * `[{id, kind, path, text}]` — both injected, so this is pure and the hub owns the IO.
 * `unreadable` is the registry rows the caller could NOT open, each carrying why, and `registered`
 * is how many rows there were before any of them failed — both so a count that reads like full
 * coverage can say where coverage stopped.
 *
 * Four findings, and each one is a different kind of wrong:
 *   unlinked  — a commit naming nothing. Honest for a typo; a hole for a slice.
 *   dangling  — a commit serving an id no registered document has. A rename, or a guess.
 *   unreadable — the id IS registered and the hub could not open the file. Not a disagreement and
 *               not a dangling trailer: one finding per document, carrying where it looked and why
 *               the read failed, because the fix is in the registry or on disk, never in the commit.
 *   oneWay    — the commit says it served X and X does not carry its sha. The usual case, and the
 *               one that makes a document unable to show what built it.
 *   unclaimed — a document carries a sha whose commit does not point back. Either the commit
 *               predates the convention or somebody pasted the wrong sha.
 *   crossed   — ONE mistake that used to be reported as two: the commit's trailer names document A
 *               while document B carries its sha. Found by using this door on my own night's work,
 *               2026-11-07: three commits in a row named the PREVIOUS sitting's report, because a
 *               trailer is written at COMMIT time and a report's id is decided at the END of a
 *               sitting — so the title already in hand is last sitting's. Each read as an unrelated
 *               `oneWay` plus an unrelated `unclaimed` in two different sections, which is why it
 *               took three repeats to see. A crossed pair is therefore reported once and withheld
 *               from both halves: the count of findings should be the count of mistakes.
 */
// WHICH DOCUMENTS COMMISSION WORK — the question `unclaimed` is really asking.
//
// A `Serves:` trailer answers "what asked for this work". An ARC, an RFC and a GAP all asked for
// something: the commit owes them the line, and a record on one of them with no trailer behind it
// is a genuine hole. AN ACCOUNT ASKED FOR NOTHING. A report is written AFTER the work it accounts
// for, so its commits CANNOT carry `Serves: <report id>` — the id did not exist when they were
// made — while report-authoring requires a `::commit{sha=}` record per commit. Every honest account
// therefore manufactured findings: 17 of them on this repo on 2026-11-11, eight from one report,
// growing every night. A door whose output is mostly noise stops being read, and then it is worth
// less than nothing, because it looks like a check.
//
// THE DEFAULT IS STRICT. An unknown or missing kind is still checked: noise is visible and silence
// is not, so a new document kind must not quietly lose its teeth by not being listed here.
const COMMISSIONS = (kind) => !["report"].includes(String(kind || "").toLowerCase());

// `retired` — ids this repository ONCE held and no longer does, each with the path it lived at and
// the commit that deleted it. Supplied by the caller because gathering it means reading git; the
// rule for what to DO with it is here, where it can be checked.
// WHERE A RECORD'S COMMIT ACTUALLY IS — answered by the caller, because answering it means asking
// git, and keyed `"<project>:<sha>"` for exactly the records the rule needs to ask about:
//
//   true          — it is in the repo the record names. Nothing to report.
//   "<project>"   — it is not there, but it IS in that one. The finding carries the exact edit.
//   false         — no repo this hub knows holds it.
//   (absent)      — nobody looked, so nothing is claimed. Absence of evidence, as before.
//
// IT IS NOT A LIST OF REACHABLE SHAS, and that distinction is not academic: the first version asked
// `git log --format=%H` and reported forty-five records in RFC-078 as pointing nowhere. Every one
// of them is a real commit — on the branch `before-rfc078-rollback`, which HEAD cannot see. A check
// that calls a reachability question an existence question manufactures findings about work that is
// sitting right there.
const RESOLVED = (resolved, home, sha) => (resolved ? resolved[`${home}:${sha}`] : undefined);

function audit({ commits = [], documents = [], retired = {}, resolved = null, unreadable = [], registered = null, project = "" } = {}) {
  const byId = new Map(documents.map((d) => [String(d.id), d]));
  // OBJECTIVE ADDRESSES RESOLVE, NOT JUST DOCUMENT LEAVES. A `Serves:` trailer may name an
  // OBJECTIVE — `ARC-001-O-socket-leak` — which is the form arc-development prescribes for a commit
  // that lands an objective's work. But an objective lives INSIDE its arc document as an
  // `::objective` block, never as its own registry row, so `byId` (keyed by leaf id) held `ARC-001`
  // and missed `ARC-001-O-socket-leak`, reporting correct work as `dangling` — "serves an id this
  // repo never held". That hit EVERY project with objective-level trailers, not one: registry /
  // attach / the arc document all resolve the objective address and this door alone did not. So
  // index each arc's OWN declared objectives as full addresses pointing at the arc that holds them.
  // Only objectives the arc actually declares are indexed, so a typo'd objective still dangles —
  // the finding this bucket exists for survives. Grammar mirrors objectives.js's CONTAINER("objective")
  // (`:{3,}`, id attr); a server module cannot import the renderer's, and the two must agree.
  // The optional `\[…\]` is the LABEL, which this expression had no group for — so
  // `:::objective[Ship the website]{id=O-website}` never resolved in the colon spelling either, and
  // that half of the bug predates the tag form entirely. `(.*)` runs to the brace that CLOSES the
  // line for the reason above.
  const OBJECTIVE = /^\s*:{3,}\s*objective(?:\[[^\]]*\])?\s*\{(.*)\}\s*$/i;
  for (const d of documents) {
    if (String(d.kind || "") !== "arc") continue;
    for (const line of readable(d.text).split("\n")) {
      const m = OBJECTIVE.exec(line);
      if (!m) continue;
      const idm = /\bid=("[^"]*"|[^\s}]*)/.exec(m[1]);
      const objId = idm ? idm[1].replace(/^"|"$/g, "") : "";
      if (!objId) continue;
      const addr = `${String(d.id)}-${objId}`;
      if (!byId.has(addr)) byId.set(addr, d);
    }
  }
  // REGISTERED AND UNOPENABLE IS ITS OWN ANSWER, and the reason it has to exist is that the
  // alternative is not silence — it is a lie. A document the caller could not read is absent from
  // `byId`, so without this map the `!doc` branch below reaches `dangling` and reports "serves an
  // id nothing registered" about a document that IS registered, sending the reader to edit a
  // trailer that was already correct.
  //
  // One finding per DOCUMENT, never per commit: six commits serving one unreadable document is one
  // broken registration, and counting it six times is how a real finding gets buried under its own
  // echoes — the lesson from the burial bucket, applied before it could happen here.
  const unopenable = new Map(
    (Array.isArray(unreadable) ? unreadable : [])
      .filter((u) => u && u.id != null)
      .map((u) => [String(u.id), { ...u, id: String(u.id), shas: [] }]),
  );
  // EVERY RECORD WITH THE REPO IT NAMES, and the sha-only view beside it for the agreement checks
  // that only ever ask about this project's own log.
  const docRecords = documents.map((d) => ({ doc: d, records: recordsIn(d.text) }));
  // WHICH RECORDS BELONG TO THE LOG THIS CALL IS READING — and the question is about the LOG, never
  // about the document's own repo. Those are the same thing only while a commit and the document it
  // serves live in one repo, which is why this was wrong for a year without showing: it needs the
  // CROSS-REPO case, which is exactly the shape `report-authoring` prescribes.
  //
  // What it used to ask was `!r.project || r.project === doc.project`. That is right for `unclaimed`
  // — a record naming another repo cannot point back into this log, so counting it there would
  // accuse a correct record of being wrong — and the same list also feeds `oneWay`, where the
  // question inverts. A commit in autobot serving a report that lives in systemview, with the
  // record correctly written `::commit{sha=… project=autobot}`, compared "autobot" against the
  // DOCUMENT's "systemview-test", dropped the record, and reported oneWay: advice to make an edit
  // that was already there. Found by using this door on my own cross-repo commit (2026-11-11).
  //
  // So a record counts for this log when it NAMES this log, or when it names nothing and the
  // document itself lives here — because an absent `project=` means "this document's own repo".
  // With no project passed, `home` falls back to the document's own and the behaviour is what it
  // always was, so a caller that does not say which log it is reading loses nothing.
  const belongsHere = (r, doc) => {
    const home = project || doc.project;
    return r.project ? r.project === home : doc.project === home;
  };
  const docShas = docRecords.map(({ doc, records }) => ({
    doc,
    shas: records.filter((r) => belongsHere(r, doc)).map((r) => r.sha),
  }));
  const unlinked = [];
  const dangling = [];
  // A COMMIT THAT ONLY WROTE THE DOCUMENT IT SERVES. Not a disagreement between the two directions
  // — the arithmetic of a report recording its own history — so it is counted and listed rather
  // than left to dilute the bucket a reader is meant to act on.
  const selfWriting = [];
  // SERVED SOMETHING THIS REPO ONCE HELD — a finding with an address rather than an accusation.
  const expired = [];
  const oneWay = [];
  // A `Serves:` LINE THAT IS NOT IN THE TRAILER BLOCK, which this door used to answer about
  // wrongly in both directions. Measured 2026-11-07: a commit put its trailer on the line after
  // the subject (character 82 of 1343), so `servesOf` — which reads the block at the END, and must,
  // or a prose mention of "Serves:" would become a link — saw nothing. The commit then read as
  // UNLINKED and the document carrying its sha read as UNCLAIMED with "that commit does not serve
  // it", which is a sentence the message plainly contradicts. A reader following that advice edits
  // a document that was already right.
  //
  // So the intent is reported instead of being guessed at or denied: the id it MEANT to serve, and
  // the one move that fixes it. Both false halves are withdrawn below, the same way a cross is —
  // one mistake, one finding.
  const misplaced = [];

  for (const c of commits) {
    const serves = servesOf(c.message);
    if (!serves.length) {
      const stray = strayServes(c.message);
      if (stray.length) misplaced.push({ sha: c.sha, subject: c.subject || "", ids: stray });
      else unlinked.push({ sha: c.sha, subject: c.subject || "" });
      continue;
    }
    for (const id of serves) {
      const doc = byId.get(id);
      if (!doc) {
        // A RETIRED DOCUMENT IS NOT A TYPO, and telling them apart is the whole value of this
        // bucket. A report's normal end of life — the janitor collects it, its row leaves the
        // registry — used to make every trailer that ever named it read "serves an id nothing
        // registered". Measured on this repo 2026-11-11: 49 of them at a 400-commit window, with
        // ONE structured id (an RFC) hiding among them, which is exactly the finding the noise was
        // burying.
        //
        // THE REASONING IS NOT LOST, it is one `git show` away — so the finding carries the address
        // instead of an accusation: where the document lived, and the commit that deleted it.
        const gone = retired[String(id)];
        if (gone) {
          expired.push({ sha: c.sha, subject: c.subject || "", id, path: gone.path || "", deletedIn: gone.sha || "" });
          continue;
        }
        // IT IS REGISTERED; WE JUST COULD NOT OPEN IT. The trailer is not the fault here, so the
        // commit is recorded against the document's own finding rather than accused.
        const shut = unopenable.get(id);
        if (shut) {
          shut.shas.push(c.sha);
          continue;
        }
        dangling.push({ sha: c.sha, subject: c.subject || "", id });
        continue;
      }
      const claimed = (docShas.find((d) => d.doc === doc) || { shas: [] }).shas;
      if (!claimed.some((s) => sameSha(s, c.sha))) {
        // THE SELF-REFERENCE IS ARITHMETIC, NOT A FINDING — and nine of them were burying the
        // tenth. A report cannot hold the sha of the commit that writes it, so every account ever
        // filed left a permanent entry here. Measured 2026-11-11 on one night's work: `oneWay` was
        // NINE, every one a commit that wrote or edited the report it serves, and the fault this
        // bucket exists for — a code commit whose document forgot to record it — would have had
        // nowhere to stand out. This door already named that fault class when the unreadable
        // bucket landed ("how a real finding gets buried under its own echoes"); it had not been
        // applied to its own busiest bucket.
        //
        // IT IS CLASSIFIED, NEVER HIDDEN. Note `pq5k` is explicit that the fixed point should stay
        // VISIBLE rather than be made to disappear by dropping a trailer, and it does: `selfWriting`
        // is reported in full, with the same fields, and counted. What changes is that it is no
        // longer mixed in with the links somebody has to go and fix.
        //
        // STRUCTURAL, NEVER A SUBJECT-LINE GUESS. A `docs(report):` prefix is a habit; the files a
        // commit touched are a fact — and this repo has been bitten twice by checks that read prose
        // (a dupes guard that broke on the comment explaining it, a dead-wire rule that sniffed
        // messages). An absent file list is UNKNOWABLE and stays a finding: a merge lists nothing,
        // and "touched only its own document" is not a claim an empty list can support.
        const files = Array.isArray(c.files) ? c.files : [];
        const itsOwn = doc.path && files.length && files.every((f) => f === doc.path);
        (itsOwn ? selfWriting : oneWay).push({
          sha: c.sha,
          subject: c.subject || "",
          id,
          path: doc.path || "",
        });
      }
    }
  }

  const unclaimed = [];
  // A RECORD THAT POINTS AT NOTHING — the fault that renders as "no such commit" in his window and
  // was only ever caught AFTER it was written and read. A `::commit{sha=…}` naming a commit from
  // ANOTHER repo needs `project=`; without it the sha is looked for in the document's own project
  // and is not there. Three store notes said the rule and it still happened twice in two days,
  // which makes it a missing CHECK rather than a knowledge gap.
  const unresolvable = [];
  // NOT A FINDING, AND NOT DROPPED EITHER. Records carried by a document that commissioned nothing
  // are counted and named here, so the door can say what it did not check instead of going quiet
  // about it — the same rule the window facts answer to. A check that narrows itself in silence is
  // the thing it was built to catch.
  const noted = [];
  // CAPTURED BEFORE THE LOOP SHADOWS IT. Inside, `const { sha, project } of records` rebinds
  // `project` to the repo the RECORD names, which is correct there and silently wrong for any test
  // of the repo being AUDITED — the first version of the scope below read the shadow and inverted
  // itself, caught by an existing case rather than by me.
  const auditedIn = String(project || "");
  for (const { doc, records } of docRecords) {
    for (const { sha, project } of records) {
      // THE REPO THE RECORD NAMES, not the document's — that is the whole point of `project=`.
      const home = project || doc.project;
      const c = home === doc.project ? commits.find((x) => sameSha(x.sha, sha)) : null;
      if (!c) {
        // NOT IN THE WINDOW IS NOT THE SAME AS NOT REAL, and until the caller hands over the repo's
        // own sha list there is no way to tell them apart — so without one, absence stays silence.
        const where = RESOLVED(resolved, home, sha);
        if (where === undefined) continue; // nobody looked — absence here is not evidence
        if (where === true) continue; // real, just not in the window we were handed
        // AND IT IS ONLY THIS PROJECT'S FINDING WHEN IT IS THIS PROJECT'S DOCUMENT. `documents` is
        // deliberately EVERY registered document (a commit here routinely serves a document
        // registered elsewhere, and filtering would call that correct link dangling) — but a broken
        // record inside ANOTHER repo's document is that repo's to fix, and reporting it here sends an
        // agent to edit files it does not own in a repo it was not asked about. `unclaimed` above
        // cannot leak this way because it only fires on a commit found in THIS window; this bucket
        // reaches past the window by design and so has to re-scope itself.
        //
        // Measured 2026-12-13: buAPI filed it off its own output — `commitLinks({projectCode:
        // "buAPI"})` named `reports/arc-001-website-atomic-rebuild.md` and
        // `RFCs/72-the-record-and-the-forum-rfc.md`, neither of which exists in that repo or its
        // registry; both are BUApp's. The second row contradicted itself from there, asking for
        // `project=buAPI` on a record living in a document buAPI does not hold.
        if (auditedIn && doc.project && String(doc.project) !== auditedIn) continue;
        unresolvable.push({
          sha,
          id: doc.id,
          path: doc.path || "",
          project: home || "",
          // The repo that actually holds it, when there is one — which turns "no such commit" into
          // the exact edit rather than a report of a fault.
          foundIn: typeof where === "string" ? where : "",
        });
        continue;
      }
      if (!COMMISSIONS(doc.kind)) {
        // Still only counted when the commit is in the window, so this number means the same thing
        // the findings do: records this run could actually see.
        noted.push({ sha, id: doc.id, path: doc.path || "", kind: String(doc.kind || "") });
        continue;
      }
      // A MISPLACED TRAILER IS NOT A MISSING ONE. If the commit meant to serve this document and
      // put the line in the wrong place, that is reported once as `misplaced`; saying "does not
      // serve it" here as well would be the second false half of one mistake.
      if (strayServes(c.message).includes(String(doc.id))) continue;
      // RESOLVES TO THIS DOC EITHER WAY — by its leaf id, or by an OBJECTIVE ADDRESS that points at
      // this arc (byId indexes those). Without the second, an arc carrying the sha of a commit that
      // served one of its objectives read as `unclaimed` — "the commit does not serve it" — about a
      // commit that plainly does, which is the mirror of the dangling-objective bug one bucket over.
      if (!servesOf(c.message).some((s) => s === String(doc.id) || byId.get(s) === doc)) {
        unclaimed.push({ sha, id: doc.id, path: doc.path || "" });
      }
    }
  }

  // THE CROSS. A commit serving A whose sha is carried by B is not two problems — it is one wrong
  // label, and naming it as one is what makes it recognisable. Both halves are withdrawn so nothing
  // is counted twice; `says` is what the trailer claims and `carriedBy` is the document that
  // actually accounts for the work, which is the pair a reader needs side by side.
  const crossed = [];
  for (const o of [...oneWay]) {
    // A MULTI-SERVE IS NOT A CROSS, and the claim for that case is what caught this: one commit may
    // legitimately serve two documents, and when only one of them carries the record the finding is
    // a plain `oneWay` on the other — the trailer is right and a record is missing. So the document
    // holding the sha only makes this a cross when the commit does NOT also name it.
    const c = commits.find((x) => sameSha(x.sha, o.sha));
    const mine = c ? servesOf(c.message).map(String) : [];
    const other = docShas.find(
      ({ doc, shas }) => String(doc.id) !== o.id && !mine.includes(String(doc.id)) && shas.some((x) => sameSha(x, o.sha)),
    );
    if (!other) continue;
    crossed.push({
      sha: o.sha,
      subject: o.subject,
      says: o.id,
      carriedBy: String(other.doc.id),
      path: other.doc.path || "",
    });
    oneWay.splice(oneWay.indexOf(o), 1);
    const half = unclaimed.findIndex((u) => sameSha(u.sha, o.sha) && u.id === String(other.doc.id));
    if (half > -1) unclaimed.splice(half, 1);
  }

  return {
    checked: commits.length,
    // `documents` NOW MEANS WHAT IT SAYS. It was `documents.length` — the number the caller could
    // READ — printed under the word "registered", so a registration the hub could not open made the
    // count smaller and the sentence no less confident. `read` sits beside it, and the two being
    // equal is the ordinary case rather than an assumption.
    documents: registered == null ? documents.length : registered,
    read: documents.length,
    linked: commits.length - unlinked.length,
    unlinked,
    dangling,
    oneWay,
    // REPORTED IN FULL AND SEPARATELY — visible, as `pq5k` requires, and out of the way.
    selfWriting,
    expired,
    unresolvable,
    unclaimed,
    noted,
    misplaced,
    crossed,
    // NOT A DISAGREEMENT, AND NOT DROPPED EITHER — the same standing this door gives `noted` and
    // the window facts. Nothing here says the two directions disagree; it says there are documents
    // about which this answer has nothing to report, which is a different sentence and has to be
    // said out loud or the clean bill of health is false. Every unreadable row appears, including
    // the ones no commit in the window serves: a registration pointing at nothing is a fault on its
    // own, before any trailer names it.
    unreadable: [...unopenable.values()],
    // `unresolvable` COUNTS as a disagreement: a record pointing at no commit anywhere is the one
    // finding here that renders as a visible fault in his window.
    // `selfWriting` IS DELIBERATELY NOT IN THIS LIST. Every other bucket here is something somebody
    // has to go and fix; a report recording its own writing history is not, and it can never be
    // emptied — so counting it would mean this door could never say "agreed" again after any
    // account was ever filed. That is the whole reason it was split out.
    agreed:
      !dangling.length && !oneWay.length && !unclaimed.length && !crossed.length && !misplaced.length && !unresolvable.length,
  };
}

// WHAT THE WINDOW WAS, AND WHETHER ANYTHING LIES BEHIND IT.
//
// `audit` is honest about what it was HANDED; it cannot be honest about what it was not. The
// commits arrive from `git log --max-count=N`, and a completeness check whose default is a window
// is a check that reports clean by not looking — its most dangerous output is "the two directions
// agree", produced by stopping early.
//
// THE ONE INFERENCE, and it is the whole mechanism: `git log --max-count=N` answers FEWER than N
// records when it runs out of history. So `read < window` means the window reached the beginning
// of the repository and the answer is about EVERYTHING; `read === window` means there are older
// commits this run never saw, and any "clean" has to be said about the window rather than about
// the project.
//
// `oldest` is the floor the reader can quote — the last commit this run could see — so "raise the
// window" is a concrete instruction rather than a shrug.
function windowFacts({ requested, commits = [], max = 2000, fallback = 200 } = {}) {
  const window = Math.min(Math.max(Number(requested) || fallback, 1), max);
  const read = commits.length;
  const exhausted = read < window;
  const last = read ? commits[read - 1] : null;
  return {
    window,
    read,
    exhausted,
    // A WINDOW THAT IS ALREADY THE CAP CANNOT BE RAISED, and saying "raise it" there would be
    // advice that cannot be taken. The reader is told to narrow the question instead.
    atCap: !exhausted && window >= max,
    oldest: last ? { sha: String(last.sha || ""), subject: String(last.subject || "") } : null,
  };
}

// THE ONE LINE THIS CHECK LEAVES BEHIND.
//
// His ruling, 2026-11-11: *"then it's a log, I don't give a fuck… that's how I pick up things.
// Whoever knows someone's making a mistake — boom, boom, boom. I will start learning what it is if
// it was a log and I see it naturally."*
//
// So this is not a surface and it is not a gate. It is a line in the hub's log, which is where he
// meets things in passing and learns what they are without anyone explaining them. Two rules fall
// out of that and neither is decoration:
//
//   IT IS BORING WHEN NOTHING IS WRONG. One short line, counts only. A log he scrolls past is the
//   whole mechanism — the moment it shouts on a normal day he stops reading it, and then it is a
//   green light nobody looks at.
//
//   IT NAMES WHAT IS WRONG, NOT HOW MANY. "2 dangling" teaches nothing in passing; the ids do. The
//   list is capped because a log line that wraps five times is one he scrolls past for the wrong
//   reason.
const NAMES = (xs = [], cap = 4) => {
  const ids = xs.map((x) => x.sha || x.id || x.serves || "?").map((x) => String(x).slice(0, 8));
  return ids.length > cap ? `${ids.slice(0, cap).join(", ")} +${ids.length - cap}` : ids.join(", ");
};

/**
 * One line for the hub's log, or "" when there is nothing worth a line.
 *
 * `oneWay` IS NOT REPORTED HERE, and that is the difference between a log and a dump. A report
 * cannot carry the sha of the commit that writes it, so the newest commit is one-way on every
 * finished piece of work — reporting it would mean the line is never boring, which is the one
 * property it has to have.
 */
const logLine = ({ projectCode, window: win, dangling = [], unclaimed = [], unlinked = [] } = {}) => {
  const read = (win && win.read) || 0;
  const bad = [];
  if (dangling.length) bad.push(`${dangling.length} dangling (${NAMES(dangling)})`);
  if (unclaimed.length) bad.push(`${unclaimed.length} unclaimed (${NAMES(unclaimed)})`);
  const tail = bad.length ? ` — ${bad.join(" · ")}` : unlinked.length ? ` — ${unlinked.length} served nothing` : "";
  return `[commitLinks] ${projectCode || "?"}: ${read} commits read${tail}`;
};

module.exports = {
  logLine, TRAILER, servesOf, strayServes, shasIn, recordsIn, stripFences, readable, sameSha, audit, windowFacts };
