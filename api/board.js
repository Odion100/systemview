// THE BOARD, AS A HUB CAPABILITY — his surface, addressed by project.
//
// The parse/serialize pair is the format and belongs to nobody; the rest was a terminal program
// hunting a live service through HTTP for a folder the hub has always known. Found live before that
// hunt was fixed: `board --add` burned three connection timeouts against dead registrations and then
// refused to leave a note on a repo whose root was sitting in the registry.
const ROOT = ".systemview/boards";
const boardPath = (name) => `${ROOT}/${name || "board"}.md`;

// THE STATE IS THE FIRST WORD OF THE ACCOUNT — his ruling, 2026-10-19: *"the whole point of a
// status in the first place is things like being able to delete all the fucking implemented
// ones… it's about being able to MANAGE the shit."* A free-text account cannot be managed: the
// board still has to be read card by card to know what is finished, which is the cost the status
// existed to remove. So an account carries a state, and the state is what bulk deletion runs on.
//
// It is parsed from the line rather than stored as another attribute: `implemented — reports are a
// band tab now` is how he said it in the first place, it stays readable in the markdown, and there
// is no second place for the two to disagree.
// FOUR WORDS, AND EACH ONE IS A THING HE DOES NEXT — the test the vocabulary has to pass, from
// the way he actually reads the board (2026-10-19): *"if I see things are blocked, that means I
// probably need to respond. Open, and the day is old — why is this still open? Answered, I don't
// know what that means… there's no thing that shows things are RESOLVED, and I'm like, oh, let me
// look what's resolved, delete, delete, delete."*
//
//   open      nobody has started it          → his nudge, when it has sat too long
//   partial   started, half of it is real    → nothing for him to do
//   blocked   waiting on HIM                 → the only state that is a request
//   resolved  finished                       → read one line, delete it
//
// `implemented` and `answered` were two words for one of those: both mean "read it and delete it",
// and `answered` only parsed if you already knew the card had been a question — which is knowledge
// the reader should never need. The line beside the state says whether it was code or a cause
// written down; the state says it is over.
const STATES = ["resolved", "reviewed", "partial", "blocked"];
// WHAT THIS DOOR UNDERSTANDS, named so a refusal can hand it back. Split read/write because the
// refusal is most useful to a caller who meant to WRITE and reached for a word this hub does not
// have yet — the two lists tell them which half they were in.
const READS = ["projectCode", "name", "state", "at", "brief"];
const WRITES = ["add", "reply", "remove", "removeSettled", "status", "title", "report", "as"];
// DONE is narrower than "has a status", and that gap is the whole safety of a bulk delete: a
// `partial` or `blocked` card carries an account precisely because work is still outstanding on
// it, so clearing by "has an account" would delete exactly the cards that must survive.
const DONE = ["resolved"];
// A HYPHEN IS NOT A SEPARATOR HERE: `implemented-ish, sort of` is not the word `implemented`,
// and reading it as one would file a hedge as finished. A spaced ` - ` still splits on the space.
const stateOf = (text) => {
  const first = String(text || "").trim().split(/[\s—:]/)[0].toLowerCase();
  return STATES.includes(first) ? first : null;
};

// The file is markdown: an optional `# title`, then cards separated by an invisible stamp comment.
// A NOTE HOLDS A CONVERSATION. Replies used to be a single slot, so writing a second one
// erased the first; they are a list now, each stamped with who wrote it. `<!--reply-->` with no
// author is the old single form and still reads, as his.
function parseBoard(text) {
  const src = String(text || "");
  const head = src.split(/<!--card /)[0];
  const t = head.match(/^\s*#\s+(.+)\s*$/m);
  const cards = [];
  // THE TITLE IS A FIELD ON THE STAMP, not the first line of the prose. His call, 2026-10-19,
  // when we worked out that a card has no NAME: *"a real field"* — because a convention that
  // reads a title out of the body means every card that opens with a sentence has a title nobody
  // chose, and the one thing a name has to be is deliberate. It rides in the comment so the file
  // still renders as plain notes anywhere else, and it is what lets him SAY which card he means.
  src.split(/<!--card (\d+)((?: [a-z]+=(?:"[^"]*"|[^\s>]+))*)-->/).forEach((part, i, arr) => {
    if (i % 3 !== 1) return;
    const attrs0 = String(arr[i + 1] || "");
    const who0 = (attrs0.match(/\bby=("[^"]*"|[^\s]+)/) || [])[1] || "";
    const title0 = (attrs0.match(/\btitle=("[^"]*"|[^\s]+)/) || [])[1] || "";
    // WHAT THE WORK ON THIS CARD OWES, DECLARED BEFORE ANYBODY DOES IT. His design, 2026-11-02:
    // the agent that finishes its own work is the party with an interest, and asked at the end
    // whether its work needed proving it will say no. So the card carries the answer from before
    // the work started — the same move `rfc-authoring` makes by forcing `kind=experiential` to be
    // declared at authoring, "while nobody yet knows which proof is inconvenient".
    //
    // NOT REQUIRED, deliberately: his own cards arrive raw from a voice recorder with nothing on
    // them, and a required field would refuse every one of them. An absent `report=` is the honest
    // "nobody has decided yet", and `context-maintenance`'s board pass is what sweeps for those.
    const report0 = (attrs0.match(/\breport=("[^"]*"|[^\s]+)/) || [])[1] || "";
    const unquote = (v) => String(v || "").replace(/^"|"$/g, "");
    const chunk = String(arr[i + 2] || "");
    // ONE SPLIT THAT REMEMBERS WHICH COMMENT IT CUT AT. Splitting on `reply|status` without
    // capturing the kind meant telling a status from a reply by comparing their text afterwards —
    // which works until two of them say the same thing. The kind is in the delimiter; capture it.
    const bits = chunk.split(/<!--(reply|status)(?: ([^>]*?))?-->/);
    const replies = [];
    let status = null;
    for (let b = 1; b < bits.length; b += 3) {
      const kind = bits[b];
      const attrs = String(bits[b + 1] || "");
      const body = String(bits[b + 2] || "").trim();
      if (!body) continue;
      const at = {
        by: (attrs.match(/by=([^\s]+)/) || [])[1] || "",
        ts: Number((attrs.match(/ts=(\d+)/) || [])[1]) || 0,
        text: body,
        ...(kind === "status" ? { state: stateOf(body) } : {}),
      };
      // A STATUS IS ONE SLOT, NOT A LIST — the opposite of replies, on purpose. A reply is a turn in
      // a conversation and losing one loses what somebody said; a status is the card's CURRENT
      // account ("implemented — reports are a band tab now"), so the newest is the only one that is
      // true, and a history of accounts is exactly the re-read this surface exists to kill. A file
      // carrying two takes the LAST, which is the same rule the writer follows.
      if (kind === "status") status = at;
      else replies.push(at);
    }
    cards.push({
      ts: Number(part),
      by: unquote(who0),
      ...(title0 ? { title: unquote(title0) } : {}),
      ...(report0 ? { report: unquote(report0) } : {}),
      text: bits[0].trim(),
      replies,
      ...(status ? { status } : {}),
    });
  });
  return { title: t ? t[1].trim() : "", cards };
}

function serializeBoard({ title, cards }) {
  return `${title ? `# ${title}\n\n` : ""}${cards
    .map(
      (c) =>
        // A title with a space in it has to survive the round trip, so it is quoted; `by` never
        // has one and stays bare, which keeps every card already on disk byte-identical.
        `<!--card ${c.ts}${c.by ? ` by=${c.by}` : ""}${c.title ? ` title="${String(c.title).replace(/"/g, "'")}"` : ""}${c.report ? ` report=${c.report}` : ""}-->\n${c.text}\n` +
        // The status rides directly under the card's own words, above the conversation — it is the
        // card's account, and reading the file top-down should hand it over before the thread.
        (c.status && c.status.text
          ? `<!--status${c.status.by ? ` by=${c.status.by}` : ""}${c.status.ts ? ` ts=${c.status.ts}` : ""}-->\n${c.status.text}\n`
          : "") +
        (c.replies || [])
          .map((r) => `<!--reply${r.by ? ` by=${r.by}` : ""}${r.ts ? ` ts=${r.ts}` : ""}-->\n${r.text}\n`)
          .join("")
    )
    .join("\n")}`;
}


// HOW A CARD IS ADDRESSED — one resolver, used by every door that aims at one. His ask,
// 2026-10-19: *"just making sure the MCP can easily let you grab it by its title, its status, its
// ID, or whatever."*
//
// The ORDER is the safety. An id is exact and wins outright. A title is matched next — exactly
// first, then as a substring — and AMBIGUITY IS REFUSED rather than resolved to the first hit,
// because the one thing worse than not finding his card is confidently acting on a different one.
// A bare position is still refused everywhere, as it always was: positions shift when anyone adds
// a note, and `status` or `remove` on the wrong card is loss.
function addressCard(cards, want) {
  const q = String(want == null ? "" : want).trim();
  if (!q) return { error: "which card? pass its id, or its title" };
  const byId = cards.find((c) => String(c.ts) === q);
  if (byId) return { card: byId, how: "id" };
  const low = q.toLowerCase();
  const exact = cards.filter((c) => String(c.title || "").toLowerCase() === low);
  const hits = exact.length ? exact : cards.filter((c) => String(c.title || "").toLowerCase().includes(low));
  if (hits.length === 1) return { card: hits[0], how: exact.length ? "title" : "part of the title" };
  if (hits.length > 1)
    return {
      error: `"${q}" matches ${hits.length} cards — say which`,
      matches: hits.map((c) => ({ ts: c.ts, title: c.title || "" })),
    };
  return {
    error: /^\d{1,4}$/.test(q)
      ? `no card with id "${q}" — and a POSITION is never accepted, because positions shift when anyone adds a note. Pass the id or the title.`
      : `nothing on the board has the id or title "${q}" — ${cards.length} cards`,
    ids: cards.map((c) => ({ ts: c.ts, ...(c.title ? { title: c.title } : {}) })),
  };
}

// ONE LINE PER CARD — the index rather than the bodies, which is where the whole cost is. A reader
// choosing what to work on needs four things: how to address the card, whether anybody has read it,
// what the work on it owes, and how much body is waiting if they want it. Reading all of that whole
// to pick ONE is what made the board expensive to consult — 30 open cards came back as ~12k tokens
// and truncated mid-card, so the last cards were not merely costly, they were unreadable.
//
// `title` falls back to the opening of the text because an untitled card still has to be nameable,
// and `untitled` says which it was — the title is a reviewer's act, and inferring one would hide
// that nobody has done it.
const indexRow = (c) => ({
  ts: c.ts,
  title: c.title || c.text.slice(0, 60).trim(),
  ...(c.title ? {} : { untitled: true }),
  state: c.status && c.status.text ? c.status.state || "no state" : "open",
  ...(c.report ? { report: c.report } : {}),
  chars: c.text.length,
  ...(c.replies && c.replies.length ? { replies: c.replies.length } : {}),
});

function boardOn({ readFile, writeFile }) {
  // G-129 — THE BOARD CARRIES THE TEXT IT WAS PARSED FROM, because that text is what `base` has to
  // be. Every write below is a read-modify-write of the WHOLE file: the door reads the board, edits
  // cards in memory, and writes all of it back. Two writers on one board therefore erase each
  // other's cards and both are told it worked — the same defect `reply` had, on a surface he reads
  // more often than any document.
  //
  // AND THE PRE-IMAGE MUST BE THE EXACT TEXT THE BOARD WAS PARSED FROM, or the guard is theatre.
  // This door used to read the file TWICE — once to probe for an unknown project, once in `load` —
  // so collapsing them is not tidying: a change landing between those two reads would have made the
  // base disagree with the cards built from it, and the comparison would then pass on a board that
  // was already stale. One read, one parse, one base.
  async function load(projectCode, name) {
    const res = await readFile(projectCode, { path: boardPath(name) });
    // No board yet is the normal case, not an error — and `base: null` is how a FIRST write says
    // there was no pre-image, which the hub reads as "no guard asked for" rather than as a mismatch.
    if (!res || res.ok === false) return { board: { title: "", cards: [] }, base: null, miss: res };
    return { board: parseBoard(res.content), base: res.content, miss: null };
  }

  // One place to answer a collision, so five call sites cannot drift into five different sentences.
  // It says what was NOT done, because a card the writer believes landed is worse than a refusal.
  const collided = (where, w) => ({
    ...where,
    error:
      "that board changed on disk after this door read it, so nothing was written and your card was NOT added — " +
      "read the board again and send the same thing; it will land on top of whatever arrived in between",
    conflict: true,
    path: w && w.path,
  });

  // THE REST ELEMENT IS THE WHOLE OF THE REFUSAL BELOW, and it has to be here rather than there: a
  // destructured signature makes an unrecognised parameter INVISIBLE, so a call carrying one looked
  // exactly like a plain read and answered with the whole board. That is how `report=` hid before
  // the hub restart that taught it — the caller saw 125 cards and no error, and could not tell that
  // nothing had happened.
  return async function board({ projectCode, name, add, reply, remove, removeSettled, status, state, title, at, as, report, brief, ...rest } = {}) {
    if (!projectCode) return { error: "projectCode required" };
    // UNDERSTOOD BEFORE ANYTHING IS READ OR WRITTEN. A parameter this door does not know is not a
    // read with a typo in it — it is a question nobody answered, and answering it with the board is
    // the silent failure this names instead.
    const spare = Object.keys(rest).filter((k) => rest[k] !== undefined);
    if (spare.length)
      return {
        error: `the board door does not understand ${spare.map((k) => `"${k}"`).join(", ")} — nothing was read or written`,
        understands: READS.concat(WRITES),
      };
    // AN UNKNOWN PROJECT IS NOT AN EMPTY BOARD. Reading straight through answered `cards: []` for a
    // project the hub has never heard of — the same silent shrug as "no tests to run" standing in
    // for "nothing was ever asked". The file layer already knows the difference; ask it.
    //
    // ONE READ ANSWERS BOTH QUESTIONS — see `load`. It used to be two (a probe, then load's own
    // read), and the second one is what made a pre-image impossible to take honestly.
    const { board, base, miss } = await load(projectCode, name);
    // `/no folder/` and not the whole old sentence: the hub names the CODE now (and the near miss
    // beside it), so matching on "…for this project" would silently stop recognising its own refusal
    // — and this branch failing open means an unknown project reads as an EMPTY BOARD again, which
    // is the exact shrug the comment above is about.
    if (miss && miss.ok === false && /no folder/i.test(miss.error || ""))
      return { error: `no connected project "${projectCode}"` };
    const where = { project: projectCode, board: name || "board" };

    // WHO WROTE IT IS SAID BY THE WRITER. Any agent can write on any board, and nothing in this
    // path can tell who is calling — so a missing signature cannot default to anything. "agent"
    // meant nobody, and defaulting to the board's OWNER would stamp a visitor's answer as his.
    if (add != null || reply != null || remove != null || status != null || removeSettled) {
      if (!as) return { ...where, error: "say who you are — every note, reply, status and removal is signed by its writer" };
    }

    if (add != null) {
      const text = String(add).trim();
      if (!text) return { ...where, error: "a note needs something to say" };
      board.cards = [
        { ts: Date.now(), by: as, ...(title ? { title: String(title).trim() } : {}), ...(report ? { report: String(report).trim() } : {}), text },
        ...board.cards,
      ];
      const w = await writeFile(projectCode, { path: boardPath(name), content: serializeBoard(board), base });
      if (w && w.conflict) return collided(where, w);
      if (!w || w.ok === false) return { ...where, error: (w && w.error) || "could not write the board" };
      return { ...where, ok: true, added: board.cards[0].ts, ...(title ? { title: board.cards[0].title } : {}), ...(report ? { report: board.cards[0].report } : {}), by: as };
    }

    // NAMING, DECLARING AND ACCOUNTING FOR A CARD — ONE MOTION, AND THEY COMPOSE.
    //
    // These were three `if (…) { … return }` blocks in the order report → title → status, so a
    // call passing a status AND a declaration took the declaration, answered `ok: true`, and
    // DROPPED THE STATUS SILENTLY. Measured 2026-11-10 during a board pass: three cards in a row
    // got their `report` and not one got the line that was supposed to justify it, and every
    // answer said ok. A write that does not happen and reports success is the worst shape a door
    // has — the caller has no way to find out, and the next reader sees a declaration with no
    // account behind it.
    //
    // They compose because REVIEWING A CARD IS ONE ACT: name it in his words, say what the work
    // owes, and stamp what you found. `add` already composed with title and report, so status was
    // the odd one out rather than this being a new idea.
    //
    // ONE WRITE AT THE END, not one per field: three serializations of the same board is three
    // chances for a lost update, and the file is read-modify-written whole.
    //
    // An empty string on any of them takes that field back OFF — "nobody has decided" has to stay
    // expressible, or a wrong declaration can only be replaced by another wrong one.
    if ((report != null || title != null || status != null) && add == null) {
      const found = addressCard(board.cards, at);
      if (found.error) return { ...where, ...found };
      const card = found.card;
      const out = { ...where, ok: true, card: card.ts, by: as };

      if (report != null) {
        const wasReport = card.report || "";
        const next = String(report).trim();
        if (next) card.report = next;
        else delete card.report;
        out.report = card.report || "";
        out.wasReport = wasReport;
        // `was` kept as well when the declaration is the only write, so nothing that read the old
        // single-purpose answer changes meaning under it.
        if (title == null && status == null) out.was = wasReport;
      }

      if (title != null) {
        const was = card.title || "";
        const next = String(title).trim();
        if (next) card.title = next;
        else delete card.title;
        out.title = next || null;
        if (was && was !== next) out.was = was;
      }

      // THE STATE RIDES WITH THE FREE TEXT — it never replaces it. His ruling, 2026-10-19: *"the
      // status can come with some free text, probably should"* — so leading with a state word is
      // what makes the board manageable (scan it, group it, clear the finished ones without
      // reading a line), and the line after it is what makes the card followable-up without
      // redoing the work. An account with no state is still an account; it simply cannot be
      // managed by anything but a human eye, which is what the grey mark says on the card.
      //
      // ONE SLOT, OVERWRITTEN. A second status replaces the first: the card's account is whatever
      // is true now, and a card with a history of accounts is the re-read this surface exists to
      // kill.
      if (status != null) {
        const text = String(status).trim();
        const state = text ? stateOf(text) : null;
        const had = card.status ? card.status.text : "";
        if (text) card.status = { by: as, ts: Date.now(), text, state };
        else delete card.status;
        out.status = text || null;
        out.state = state;
        if (had && had !== text) out.replaced = had;
      }

      const w = await writeFile(projectCode, { path: boardPath(name), content: serializeBoard(board), base });
      if (w && w.conflict) return collided(where, w);
      if (!w || w.ok === false) return { ...where, error: (w && w.error) || "could not write the board" };

      // Both numbers whenever an account was touched, because they answer different questions and
      // the gap between them is the point: `settled` is how many carry an account, `done` is how
      // many a bulk clear would take.
      if (status != null) {
        out.settled = board.cards.filter((c) => c.status && c.status.text).length;
        out.done = board.cards.filter((c) => c.status && DONE.includes(c.status.state)).length;
      }
      return out;
    }

    // CLEARING THE SETTLED ONES IN ONE MOTION — the second half of his ask (*"then I could come,
    // see what it is and delete all of them"*). Every card carrying a status goes, and every one of
    // their texts comes back, because this is a batch deletion and a batch is exactly where a
    // single returned card would hide the others.
    //
    // A board with nothing settled is NOT an error and NOT a silent success: it answers `removed: 0`
    // with the count it looked at, so a caller can tell "nothing to clear" from "it worked".
    if (removeSettled) {
      // BULK DELETE RUNS ON THE STATE, NEVER ON "HAS AN ACCOUNT". `true` takes the DONE ones —
      // implemented and answered — and leaves `partial` and `blocked` standing, because those
      // carry an account precisely to say work is still outstanding; clearing them would delete
      // exactly the cards that must survive. A state name takes that state alone, which is how
      // "delete all the implemented ones" is said.
      const want = typeof removeSettled === "string" ? removeSettled.trim().toLowerCase() : null;
      if (want && !STATES.includes(want))
        return { ...where, error: `no state "${want}" — one of ${STATES.join(", ")}, or true for the finished ones (${DONE.join(", ")})`, states: STATES };
      const takes = (c) =>
        !!(c.status && c.status.text) && (want ? c.status.state === want : DONE.includes(c.status.state));
      const settled = board.cards.filter(takes);
      board.cards = board.cards.filter((c) => !takes(c));
      if (settled.length) {
        const w = await writeFile(projectCode, { path: boardPath(name), content: serializeBoard(board), base });
        if (w && w.conflict) return collided(where, w);
      if (!w || w.ok === false) return { ...where, error: (w && w.error) || "could not write the board" };
      }
      return {
        ...where,
        ok: true,
        by: as,
        removed: settled.length,
        open: board.cards.length,
        took: want || DONE.join("+"),
        // WHAT WAS LEFT BEHIND IS SAID OUT LOUD. A clear that silently skipped a card carrying an
        // account reads as "the board is clean" when it is not — so the states still standing come
        // back with their counts.
        ...(() => {
          const left = {};
          board.cards.forEach((c) => {
            if (c.status && c.status.text) left[c.status.state || "no state"] = (left[c.status.state || "no state"] || 0) + 1;
          });
          return Object.keys(left).length ? { stillSettled: left } : {};
        })(),
        // Whole, not truncated, and with the account that justified each removal beside it.
        cleared: settled.map((c) => ({ ts: c.ts, status: c.status.text, state: c.status.state, text: c.text })),
      };
    }

    // TAKING A CARD OFF THE BOARD — his ruling, 2026-10-14, after weighing a `done` state against
    // deletion and choosing deletion: *"the board is so fluid that if it is lost, it's not a big
    // deal. If something is still a problem, you might mention it on the board again."* And the
    // argument that settled it: *"if it was so important it would have never just gone on the
    // board"* — a card is real-but-not-urgent by construction, so the cost of losing one is small
    // and the cost of a `done` state is paid by every future reader, forever, re-reading finished
    // rows to reject them. Deleting keeps the card count equal to the outstanding count, which is
    // the one number the surface can show honestly.
    //
    // ID ONLY — NO POSITIONS, and this is deliberately stricter than `reply` above. That path
    // accepts a position with a warning because a reply on the wrong card is noise; a REMOVAL on
    // the wrong card is loss, and positions shift the moment anyone adds a note.
    //
    // THE REMOVED TEXT COMES BACK. A caller is meant to delete a card once its account has landed
    // somewhere — a report, a lane, a commit — so the answer hands the words back, and a removal
    // can never be the only place the card existed.
    if (remove != null) {
      const found = addressCard(board.cards, remove);
      if (found.error) return { ...where, ...found };
      const card = found.card;
      board.cards = board.cards.filter((c) => c !== card);
      const w = await writeFile(projectCode, { path: boardPath(name), content: serializeBoard(board), base });
      if (w && w.conflict) return collided(where, w);
      if (!w || w.ok === false) return { ...where, error: (w && w.error) || "could not write the board" };
      return {
        ...where,
        ok: true,
        removed: card.ts,
        by: as,
        open: board.cards.length,
        // Handed back whole, not truncated: this is the last copy the caller will be offered.
        text: card.text,
        ...(card.replies && card.replies.length ? { replies: card.replies.length } : {}),
      };
    }

    if (reply != null) {
      // ADDRESS BY ID, NOT BY POSITION. `at: 2` names a place in a list that reorders the
      // moment a note is added: read the board, he writes one, answer — and the reply lands on a
      // card nobody read. That happened. Cards carry a stable ts, and it is always returned.
      const want = String(at || "1");
      const byId = board.cards.find((c) => String(c.ts) === want);
      const card = byId || board.cards[Number(want) - 1];
      if (!card)
        return { ...where, error: `no note "${want}" — the board has ${board.cards.length}`, ids: board.cards.map((c) => c.ts) };
      card.replies = [...(card.replies || []), { by: as, ts: Date.now(), text: String(reply) }];
      const w = await writeFile(projectCode, { path: boardPath(name), content: serializeBoard(board), base });
      if (w && w.conflict) return collided(where, w);
      if (!w || w.ok === false) return { ...where, error: (w && w.error) || "could not write the board" };
      return {
        ...where,
        ok: true,
        answered: card.ts,
        note: card.text.slice(0, 80),
        by: as,
        ...(!byId && board.cards.length > 1 ? { warning: `"${want}" was a POSITION — pass the id (${card.ts}) next time` } : {}),
      };
    }
    // READING ONE GROUP. `state: "open"` answers only the unaccounted ones, `"implemented"` only
    // the finished — the same filter his panel puts on the row of marks, so what an agent can ask
    // for and what he can press are the same question. An unknown state is refused with the
    // vocabulary rather than silently answering nothing, which would read as "none of those".
    // READING ONE CARD. `at` with no write fell past every branch to the whole board, which is the
    // same silent shrug as the unknown parameter above: the caller asked a precise question and got
    // everything, with nothing saying the question had not been understood. `at` already addresses a
    // card by id, title or part of one for every write, and it addresses one here the same way.
    if (at != null && !brief) {
      const found = addressCard(board.cards, at);
      if (found.error) return { ...where, ...found };
      return { ...where, title: board.title, how: found.how, card: found.card, of: board.cards.length };
    }

    if (state) {
      const want = String(state).trim().toLowerCase();
      if (want !== "open" && !STATES.includes(want))
        return {
          ...where,
          error: `no state "${want}" — one of ${STATES.join(", ")}, or "open" for the cards nobody has even read yet`,
          states: STATES,
        };
      // `open` IS THE ONLY DERIVED STATE, and it is derived from an ABSENCE — no account at all.
      // Everything else is stamped by whoever did the thing, which is the only way either of them
      // can trust it. I had `review` derived from "untitled and unsigned" for about ten minutes;
      // his answer killed it: *"how can I derive that you actually reviewed it?"* A title proves
      // somebody typed a title. Only a stamp proves somebody read the card.
      const cards = board.cards.filter((c) => {
        const st = c.status && c.status.text ? c.status.state : null;
        return want === "open" ? !st : st === want;
      });
      if (brief) return { ...where, title: board.title, state: want, brief: cards.map(indexRow), of: board.cards.length };
      return { ...where, title: board.title, state: want, cards, of: board.cards.length };
    }
    if (brief) return { ...where, title: board.title, brief: board.cards.map(indexRow), of: board.cards.length };
    return { ...where, ...board };
  };
}

module.exports = { boardOn, parseBoard, serializeBoard, boardPath, addressCard, STATES, DONE, stateOf };
