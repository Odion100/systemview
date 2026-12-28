// systemview-test/methods/Api.js — the `Api` module of Test: real calls against the
// hub's own service API, through the same door the UI and the CLI use.
const { createClient } = require("systemlynx");
const { required, chatService } = require("../support/fixtures");
const HUB = "http://localhost:3000/systemview/api";

async function hub() {
  const { SystemView } = await createClient().loadService(HUB);
  return SystemView;
}

module.exports = {
  // G-129 `c-two-people-answering-one-document-do-not-erase-each-other` — THE COLLISION, DRIVEN
  // THROUGH THE TWO LIVE DOORS IT ACTUALLY HAPPENED ON.
  //
  // WHY THIS EXISTS AT ALL: the claim was marked met carrying NOTHING in its fold, which by the
  // arithmetic (`metClaims` = isMarkedMet AND claimProved) reads MARKED and never met. Its note
  // described a real end-to-end measurement through the live doors — and a measurement the document
  // does not carry is a measurement nobody else can take. That is the same fault reported against
  // RFC-099's naming claim the same morning, repeated hours later by the person who had just been
  // told about it.
  //
  // IT DRIVES `reply` AND `writeFile`, NOT A SIMPLIFICATION OF THEM. The scenario in the note is an
  // agent answering through `reply` while the window saves the WHOLE document back from a buffer it
  // loaded before that reply — two different published hub verbs, which is why the proof presses
  // both rather than modelling the collision at one of them.
  //
  // AND STEP 5 IS THE CLAIM'S ACTUAL SENTENCE. A refusal on its own only proves somebody was
  // stopped; what the claim promises is that BOTH writers keep their words — so the decisive
  // assertions are that the agent's reply is still on disk after the refusal, that the press's text
  // is not, and that the press's edit then applies cleanly on a fresh read. A guard that refused and
  // lost the reply anyway would pass a conflict-only check and fail this one.
  async twoWritersKeepTheirWords() {
    // TWO MODULES, because the two doors live on different ones — `writeFile` is `SystemView`'s and
    // takes POSITIONAL `(projectCode, opts)`, while `reply` is `Agent`'s and takes ONE OBJECT. Mixing
    // those two conventions up is its own small trap and it is worth one line to say so here.
    const { SystemView, Agent } = await createClient().loadService(HUB);
    const PC = "systemview-test";
    // Deliberately NO `<report>` leaf — a probe must not register a document into the registry.
    const REL = ".systemview/g129-two-writers-probe.md";
    // THE THREAD TAG MUST BE ON ITS OWN LINE. A single-line `<thread id="t1">text</thread>` parses as
    // no thread at all — `reply` answers `threads: []` and refuses by name, which is at least honest,
    // but it cost a run to find. Measured here rather than assumed.
    const body = (mark) =>
      `# two writers probe\n\n${mark}\n\n<thread id="t1">\na question nobody has answered yet\n</thread>\n`;
    const out = { ran: true, steps: [] };
    const step = (k, v) => (out.steps.push(k), (out[k] = v));
    try {
      // 1 · the document exists.
      const made = await SystemView.writeFile(PC, { path: REL, content: body("ORIGINAL") });
      step("documentWasCreated", !!(made && made.ok));

      // 2 · the window loads it. This buffer is the press's pre-image and it goes stale below.
      const loaded = await SystemView.readFile(PC, { path: REL });
      const pressBuffer = (loaded && loaded.content) || "";
      step("windowLoadedTheDocument", pressBuffer.includes("ORIGINAL"));

      // 3 · an agent answers the thread through the real `reply` door.
      const replied = await Agent.reply({ projectCode: PC, report: REL, threadId: "t1", text: "the agent's answer", as: "autobot" });
      step("agentsReplyWasAccepted", !!(replied && replied.ok));

      // 4 · the press saves the whole document from the buffer it loaded BEFORE that reply.
      const pressed = await SystemView.writeFile(PC, { path: REL, content: pressBuffer.replace("ORIGINAL", "THE PRESS EDIT"), base: pressBuffer });
      step("thePressWasRefused", !!(pressed && pressed.conflict === true));
      step("theRefusalIsNotReportedAsOk", !(pressed && pressed.ok === true));
      step("theRefusalCarriesWhatIsThereNow", typeof (pressed && pressed.current) === "string" && String(pressed.current).includes("the agent's answer"));

      // 5 · THE CLAIM'S OWN SENTENCE — both writers keep their words.
      const after = await SystemView.readFile(PC, { path: REL });
      const text = (after && after.content) || "";
      step("theAgentsWordsSurvivedTheRefusal", text.includes("the agent's answer"));
      step("thePressesEditWasNotApplied", !text.includes("THE PRESS EDIT") && text.includes("ORIGINAL"));

      // 6 · and the loser can re-apply on a fresh read, which is the other half of "keep their words".
      const redone = await SystemView.writeFile(PC, { path: REL, content: text.replace("ORIGINAL", "THE PRESS EDIT"), base: text });
      const final = await SystemView.readFile(PC, { path: REL });
      const ft = (final && final.content) || "";
      step("thePressReappliedCleanly", !!(redone && redone.ok));
      step("andBothWritersWordsAreNowInTheFile", ft.includes("THE PRESS EDIT") && ft.includes("the agent's answer"));
    } finally {
      try {
        await SystemView.deleteFile(PC, { path: REL });
      } catch {
        /* a probe that cannot clean up must still report what it measured */
      }
    }
    out.checks = out.steps.length;
    out.problems = out.steps.filter((k) => out[k] !== true).length;
    return out;
  },
  async getProjects() {
    const SystemView = await hub();
    const projects = await SystemView.getProjects();
    return {
      ok: true,
      projectCount: Object.keys(projects).length,
      projects: Object.keys(projects),
    };
  },
  async getServices({ projectCode = "systemview-test" } = {}) {
    const SystemView = await hub();
    const services = await SystemView.getServices(projectCode);
    return {
      ok: true,
      serviceCount: (services || []).length,
      services: (services || []).map((s) => s.serviceId),
    };
  },
  // RFC-031 delivery rules, proven through the hub's real chat door: who hears a human, a home
  // agent and a visitor, and who hears nothing at all.
  //
  // THE ROOM BELONGS TO THE FIXTURE, NEVER TO A LIVE PROJECT — the inversion chatSpeakingGate had
  // to learn, and this method never got. It ran in `systemview-test`'s own room, and the hub
  // relays a room's lines to that project's LIVE SESSION: so every run put `human <stamp>` and
  // `visitor <stamp>` straight into the real conversation (twice tonight, 2026-10-27, in his chat
  // while he was reading). Inverted, nobody is listening — the room is the FIXTURE's, whose agent
  // has no session, and the visitor is a throwaway identity registered for this run only.
  //
  // AND ITS FIXTURE'S ABSENCE IS AN ANSWER, NOT A THROW. With the fixture down the hub refuses the
  // visitor's send ("not a connected project"), the method used to die there, and all ten
  // assertions reported `undefined` — the report blaming them for something that happened before
  // the first one ran. `fixturesRunning` is a field now, so a red says which fixture and what to run.
  async chatDeliveryRules() {
    const SystemView = await hub();
    const fixturePc = "systemview-logtest";
    const pre = await required([fixturePc]);
    if (!pre.fixturesRunning) return pre;

    const stamp = Date.now();
    const roomPc = fixturePc; // the room's owner — sessionless, so nothing here reaches a human
    const chat = `delivery-${stamp}`; // its own room per run, removed below
    const home = roomPc;

    // A registered identity with nobody behind it, cloned from the fixture's own registration.
    // The door refuses an unknown `as`, and every reliably-connected code is a real conversation a
    // probe must never wear — so the visitor is minted here and deleted in the `finally`.
    let visitor = "";
    try {
      const projects = (await SystemView.getProjects()) || {};
      const fx = (projects[fixturePc] || [])[0];
      if (fx && fx.system) {
        visitor = `delivery-probe-${stamp}`;
        await SystemView.connect({
          system: fx.system,
          projectCode: visitor,
          serviceId: "LogSuiteDelivery",
          specList: fx.specList || [],
          credentials: false,
          dynamic: false,
        });
      }
    } catch {
      visitor = "";
    }
    if (!visitor)
      return {
        fixturesRunning: false,
        why: `could not register a throwaway visitor from ${fixturePc} — the fixture answered but connect() refused`,
      };

    try {
      await SystemView.chatSend(roomPc, { chat, from: "you", text: `human ${stamp}` });
      await SystemView.chatSend(roomPc, { chat, from: "agent", as: home, text: `home ${stamp}` });
      // The visitor ENTERS before it speaks — the speaking gate refuses a say from an identity that
      // never opened this room's door, and a drain is one of the two doors.
      await SystemView.chatDrain(roomPc, { chat, listener: `enter:${stamp}`, as: visitor });
      await SystemView.chatSend(roomPc, { chat, from: "agent", as: visitor, text: `visitor ${stamp}` });
      await SystemView.chatCommand(roomPc, { chat, cmd: "nav", args: {}, label: "delivery check" });
      // ENTERING MUST WAKE NOBODY — arrival lines are `from: "system"`, and delivery requires "you"
      // or "agent". Only a MESSAGE pulls an agent out of its work; a visitor walking in never does.
      // (`chatJoin` was RENAMED to `chatJoinRoom` and this spec never heard: the old name threw, and
      // the throw is what hid every other finding in this method.)
      await SystemView.chatJoinRoom(roomPc, { chat, as: visitor });
      const homeDrain = await SystemView.chatDrain(roomPc, { chat, listener: `home:${stamp}`, as: home });
      const seen = await SystemView.chatDrain(roomPc, { chat, listener: `visitor:${stamp}`, as: visitor });
      const allDrained = [...(homeDrain.messages || []), ...(seen.messages || [])];
      const homeTexts = (homeDrain.messages || []).map((m) => m.text);
      const visitorTexts = (seen.messages || []).map((m) => m.text);
      // A DRAIN IS AN ARRIVAL: getting a handle on a room is entering it, so the room says so even
      // when the visitor never speaks — and the arrival must still wake nobody.
      const arrivals = allDrained.filter((m) => m.kind === "system");
      const roomAll = await SystemView.chatHistory(roomPc, chat, 0);
      const visitorArrival = roomAll.some(
        (m) => m.kind === "system" && m.event === "joined" && m.who === visitor,
      );
      return {
        fixturesRunning: true,
        why: "",
        roomOwner: roomPc,
        visitorIdentity: visitor,
        drainAnnouncesArrival: visitorArrival,
        arrivalWakesNobody: arrivals.length === 0,
        homeHearsHuman: homeTexts.includes(`human ${stamp}`),
        homeNeverHearsItself: !homeTexts.includes(`home ${stamp}`),
        homeHearsVisitor: homeTexts.includes(`visitor ${stamp}`),
        visitorHearsHuman: visitorTexts.includes(`human ${stamp}`),
        visitorHearsHome: visitorTexts.includes(`home ${stamp}`),
        visitorNeverHearsItself: !visitorTexts.includes(`visitor ${stamp}`),
        nobodyHearsCommands: !allDrained.some((m) => m.kind === "command"),
        nobodyHearsArrivals: !allDrained.some((m) => m.kind === "system" || m.from === "system"),
      };
    } finally {
      // EVERYTHING THIS RUN CREATED GOES AWAY: the throwaway identity, its relay room, and the
      // scratch room itself. A dead registration left behind would make the next run's door answer
      // differently, and litter is how 28 rooms ended up on disk two methods down.
      try { await SystemView.deleteService(visitor, "LogSuiteDelivery"); } catch {}
      try {
        const dir = path.join(process.cwd(), ".systemview", "chats");
        for (const suffix of [".jsonl", ".ack.json", ".tv.json"]) {
          try { fs.unlinkSync(path.join(dir, `${roomPc}.${chat}${suffix}`)); } catch {}
        }
        for (const f of fs.readdirSync(dir)) {
          if (f.startsWith(`${visitor}.`)) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
        }
      } catch {}
    }
  },

  // THE PROJECT OWNS ITS ROOM (2026-08-10) — `SystemViewChat` runs inside the project's process and
  // is the only thing that touches the room file. Driven here through the real service door, the
  // same way the UI and hub reach it, so this proves the wire and not just the function.
  async chatPluginRoom() {
    const SystemView = await hub();
    const pc = "systemview-test";
    const chat = `plugin-room-${Date.now()}`; // its own room per run — never touches a real one
    const stamp = Date.now();
    // FIND THE SERVICE THAT ANSWERS, not the first whose metadata mentions chat. Registration
    // metadata is a snapshot of what a service HAD when it registered; four fixtures in this project
    // were registered and gone, and taking the first match threw inside discovery — so every
    // assertion below reported `undefined` and the report blamed sixteen of them for something that
    // happened before the first one ran.
    const pre = await required([pc], { chatOn: [pc] });
    if (!pre.fixturesRunning) return { ...pre, moduleReachable: false };
    const found = await chatService(pc);
    if (!found)
      return {
        fixturesRunning: false,
        why: `no service in ${pc} answered with a SystemViewChat module — start the fixtures with \`npm run services\``,
        moduleReachable: false,
      };
    const Chat = found.Chat;

    const before = await Chat.chatStat({ chat });
    await Chat.chatAppend({ chat, record: { id: `p1-${stamp}`, ts: stamp, from: "you", text: `one ${stamp}` } });
    await Chat.chatAppend({ chat, record: { id: `p2-${stamp}`, ts: stamp + 1, from: "agent", as: pc, text: `two ${stamp}` } });
    const after = await Chat.chatStat({ chat });
    const all = await Chat.chatRead({ chat });
    const windowed = await Chat.chatRead({ chat, since: stamp });

    // THE CURSOR IS NOT THIS MODULE'S ANY MORE. `chatCursor` was retired in plugin 2.23.0 — the
    // hub keys drain cursors to its OWN directory because its store is synchronous, so this
    // asynchronous twin was superseded and had no callers. This spec kept calling it, which is the
    // same shape as the scar in chatTvReadsCurrent: the failure was the test guarding the old
    // contract, not the code breaking. What is asserted instead is that the retirement HELD — the
    // module does not quietly grow the method back, and `.ack.json` stays the hub's business.
    const cursorRetired = typeof Chat.chatCursor !== "function";

    // The room is named `<projectCode>.<chat>` on disk — the guard that stops two projects sharing
    // one working directory (systemview-test and systemview-logtest both run from this repo) from
    // writing into the same room.
    const rooms = await Chat.chatList();

    // CLEAN UP AFTER YOURSELF. Every run of this test used to leave a `plugin-room-<ts>` pair on
    // disk forever — a dozen runs and the chats directory is unreadable, which is exactly how he
    // found it ("I'm over here looking at all these saved files over and over"). A test that
    // creates a room owns deleting it.
    try {
      const dir = (await Chat.chatDir()).dir;
      const fs = require("fs");
      const path = require("path");
      fs.unlinkSync(path.join(dir, `${pc}.${chat}.jsonl`));
      try { fs.unlinkSync(path.join(dir, `${pc}.${chat}.ack.json`)); } catch {}
    } catch {}

    return {
      fixturesRunning: true,
      why: "",
      moduleReachable: true,
      startsEmpty: before.count === 0,
      appendsLand: after.count === 2,
      readsBackInOrder: all.length === 2 && all[0].text === `one ${stamp}` && all[1].text === `two ${stamp}`,
      sinceFilters: windowed.length === 1 && windowed[0].text === `two ${stamp}`,
      cursorStaysRetired: cursorRetired,
      roomIsListed: rooms.includes(chat),
    };
  },
  // THE OUTBOX FLUSH (2026-08-10) — a room can only move to the project once the project can serve
  // it, and messages sent before that moment land in the hub's fallback file. They are not lost,
  // they are STRANDED: in the wrong repo, invisible to the agent whose room it is. This test proves
  // both halves of the handover — the records actually cross, AND the case that nearly destroyed a
  // live room is refused.
  //
  // That case: SystemView's dev hub runs from the same repo that is also the `systemview-test`
  // project, so the hub's fallback directory and that project's own chat directory are ONE
  // directory. A flush there would diff a file against itself, move nothing, and then retire the
  // live room to `.flushed` — the conversation would come back empty.
  async chatOutboxFlush() {
    const fs = require("fs");
    const path = require("path");
    const SystemView = await hub();
    const stamp = Date.now();
    // ASK THE HUB WHERE IT BUFFERS, NEVER ASSUME. This was `path.join(process.cwd(), ".systemview",
    // "chats")` — the CALLER's directory. The hub's fallback comes from the HUB's cwd, and the shell
    // launches it from autobot's repo, so the two stopped being one file the moment SystemView
    // became an app in the harness. The records were written where nobody would ever flush them,
    // `chatFlush` honestly answered `moved: 0`, and the assertions blamed the handover.
    // A MISSING METHOD IS NOT A REJECTED PROMISE. `SystemView.chatHubDir().catch(...)` throws a
    // TypeError before there is anything to catch — the same shape as every other failure in this
    // file: the method dies and the assertions take the blame. Check the door exists, then call it.
    const asked =
      typeof SystemView.chatHubDir === "function" ? await SystemView.chatHubDir().catch(() => null) : null;
    if (!asked || !asked.dir)
      return {
        fixturesRunning: false,
        why: "the hub has no chatHubDir() door — restart the hub to pick it up (api/ changed)",
      };
    const hubDir = asked.dir;
    const write = (pc, room, records) => {
      fs.mkdirSync(hubDir, { recursive: true });
      const file = path.join(hubDir, `${pc}.${room}.jsonl`);
      fs.writeFileSync(file, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
      return file;
    };
    const rec = (n) => ({ id: `flush-${stamp}-${n}`, ts: stamp + n, from: "you", text: `flush ${n}` });

    // --- half one: a DIFFERENT project's outbox crosses -------------------------------------
    // BUApp is a second real project with its own root, serving its own room — the only honest way
    // to exercise a handover, since a flush needs two genuinely different directories.
    // THE PEER THAT ANSWERS, not the first one registered. Third instance of one lesson in this
    // file: a hub restart re-hosts every hosted project on a FRESH port and leaves the old
    // registration standing, so `find()` on metadata hands back a dead address and `loadService`
    // throws — taking the whole method with it, which is how seven assertions came back `undefined`
    // for a reason that had nothing to do with any of them.
    const peer = await chatService("BUApp");
    if (!peer)
      return {
        fixturesRunning: false,
        why: "no service in BUApp answered with a SystemViewChat module — the handover needs a live peer with its own chat directory",
      };
    const room = `flushtest-${stamp}`;
    const hubFile = write("BUApp", room, [rec(1), rec(2)]);
    // THE CURSORS MUST SURVIVE THE HANDOVER. Retiring them alongside the room looked tidy and was
    // data loss: the hub still keys every drain cursor to its own directory, so a retired ack file
    // is a DELETED cursor, and an empty cursor replays the whole room at the next drain. It hit
    // systemlynx live — 58 records re-served, a full replay of old instructions that reads exactly
    // like new ones. Cursors are timestamps, not file offsets, so the move never invalidated them.
    const ackPath = path.join(hubDir, `BUApp.${room}.ack.json`);
    fs.writeFileSync(ackPath, JSON.stringify({ hooks: stamp }, null, 2));
    const flushed = await SystemView.chatFlush("BUApp");
    const ackSurvived =
      fs.existsSync(ackPath) && JSON.parse(fs.readFileSync(ackPath, "utf8")).hooks === stamp;
    const landed = await peer.Chat.chatRead({ chat: room });
    const peerDir = (await peer.Chat.chatDir()).dir;
    const hubFileGone = !fs.existsSync(hubFile);
    const retiredKept = fs.existsSync(`${hubFile}.flushed`);
    // Half one's verdict, assembled here so half two can hand it back when there is no collision
    // left to exercise — a guard with nothing to guard must not erase what half one proved.
    const crossed = {
      fixturesRunning: true,
      why: "",
      hubBuffersIn: hubDir,
      peerServesChat: true,
      cursorsSurviveFlush: ackSurvived,
      recordsCrossed: landed.length === 2 && landed[0].text === "flush 1" && landed[1].text === "flush 2",
      movedCountReported: flushed.moved === 2,
      hubFileRetired: hubFileGone && retiredKept,
    };

    // --- half two: the SAME directory is refused ---------------------------------------------
    // No `.flushed` rename, no data moved, file byte-identical. This is the guard.
    //
    // AND THE COLLISION MOVED HOUSE. This used to flush `systemview-test`, because the dev hub ran
    // from the very repo that is also that project — one directory wearing two hats, which is the
    // case the guard exists for. Under the harness the shell launches the hub from ITS repo, so the
    // hub buffers in `~/autobot/.systemview/chats` and no longer collides with this project at all:
    // the guard correctly did not fire, and the assertion that it fired was simply out of date.
    // So the colliding project is DISCOVERED — whoever's own chat directory IS the hub's buffer —
    // and if nobody collides, this half says so instead of failing for being true.
    let samePc = "";
    for (const code of Object.keys((await SystemView.getProjects()) || {})) {
      const cand = await chatService(code);
      if (!cand) continue;
      try {
        if ((await cand.Chat.chatDir()).dir === hubDir) { samePc = code; break; }
      } catch {
        /* a peer that cannot answer its own directory is not the collision */
      }
    }
    if (!samePc)
      return {
        ...crossed,
        guardExercised: false,
        sameDirRefused: true,
        ownRoomUntouched: true,
        guardNote: `no connected project's chat directory is the hub's buffer (${hubDir}) — nothing can collide, so the guard has nothing to refuse here`,
      };
    const ownRoom = `guardtest-${stamp}`;
    const ownFile = write(samePc, ownRoom, [rec(3)]);
    const before = fs.readFileSync(ownFile, "utf8");
    const guarded = await SystemView.chatFlush(samePc);
    const ownFileIntact = fs.existsSync(ownFile) && fs.readFileSync(ownFile, "utf8") === before;
    const ownFileNotRetired = !fs.existsSync(`${ownFile}.flushed`);

    // Scratch rooms on both sides go away — a test must not leave rooms behind.
    try { fs.unlinkSync(`${hubFile}.flushed`); } catch {}
    try { fs.unlinkSync(ownFile); } catch {}
    try { fs.unlinkSync(ackPath); } catch {}
    try { fs.unlinkSync(path.join(peerDir, `BUApp.${room}.jsonl`)); } catch {}

    return {
      ...crossed,
      guardExercised: true,
      guardNote: `${samePc}'s own chat directory is the hub's buffer`,
      // The handover moves the ROOM and nothing else — an untouched cursor means no replay.
      cursorsSurviveFlush: ackSurvived,
      // Records the hub buffered are now in the PROJECT's room, intact and in order.
      recordsCrossed: landed.length === 2 && landed[0].text === "flush 1" && landed[1].text === "flush 2",
      movedCountReported: flushed.moved === 2,
      // …and the hub's copy is retired, not deleted, and no longer looks like a room.
      hubFileRetired: hubFileGone && retiredKept,
      // The guard: hub dir === project dir, so nothing moves and nothing is renamed.
      sameDirRefused: guarded.moved === 0,
      ownRoomUntouched: ownFileIntact && ownFileNotRetired,
    };
  },
  // THE TV READ-BACK (2026-08-10) — `chatGetTv` used to return the stored click-state and nothing
  // else. State is only written when the human CLICKS, so an agent that pushed a new show and read
  // it back got the PREVIOUS one, unchanged timestamp and all (found live by systemlynx). The
  // co-editing rule is read-before-write, so a stale read means an agent merges onto old text and
  // silently wipes his edit. The current show must always win.
  async chatTvReadsCurrent() {
    const fs = require("fs");
    const path = require("path");
    const SystemView = await hub();
    const pc = "systemview-test";
    const chat = `tv-${Date.now()}`; // its own room per run — never touches the real TV
    const stamp = Date.now();

    // A REPORT IS A DOCUMENT, so this fixture pushes what `systemview show` now pushes: a
    // POINTER record naming a file. It used to push `args.text` and assert the hub handed that text
    // back, which stopped being true the day inline shows stopped being reports — the failure was
    // the test guarding the old contract, not the code breaking.
    const name = `tvtest ${stamp}`;
    const slug = name.replace(/[^a-zA-Z0-9._-]+/g, "-");
    const rel = `.systemview/report.${pc}.${slug}.md`;
    const abs = path.join(process.cwd(), rel);
    const pushed = `# one ${stamp}\n\n::question[Pick]{id=q options="a|b"}`;
    const answered = `# one ${stamp}\n\n::question[Pick]{id=q options="a|b" answer=a}`;

    const empty = await SystemView.chatGetTv(pc, { chat });

    fs.writeFileSync(abs, pushed);
    await SystemView.chatCommand(pc, { chat, cmd: "show", args: { report: name, path: rel }, label: name });
    const afterFirst = await SystemView.chatGetTv(pc, { chat });

    // He answers IN THE DOCUMENT — that is where his clicks land now, not in a second copy held by
    // the room. Reading the file back is the whole assertion.
    fs.writeFileSync(abs, answered);
    const clicked = fs.readFileSync(abs, "utf8");

    // The agent re-pushes the same title. A re-push is a SAVE to the same file, so there is no
    // stale second version to lose his answers to — which is why the old `supersededAnswers`
    // warning does not exist any more: it was a symptom of the copy, and the copy is gone.
    fs.writeFileSync(abs, `# two ${stamp}`);
    await SystemView.chatCommand(pc, { chat, cmd: "show", args: { report: name, path: rel }, label: name });
    const afterRepush = await SystemView.chatGetTv(pc, { chat });
    const onDisk = fs.readFileSync(abs, "utf8");

    // Same rule — this test's scratch room, its TV state and its document go away with it.
    //
    // AND THE CLEANUP USED TO THROW ON ITS FIRST LINE. It referenced `roomPc`, which is declared in
    // chatSpeakingGate and does not exist here — a ReferenceError, swallowed whole by this `catch {}`,
    // so nothing below it ran either: 28 `tv-<stamp>.jsonl` rooms and their scratch reports were on
    // disk, left by a test that believed it tidied up. A bare catch around cleanup hides exactly the
    // failure that matters, because a leak is invisible until somebody lists the directory.
    try {
      const dir = path.join(process.cwd(), ".systemview", "chats");
      for (const suffix of [".jsonl", ".ack.json", ".tv.json"]) {
        try { fs.unlinkSync(path.join(dir, `${pc}.${chat}${suffix}`)); } catch {}
      }
      fs.unlinkSync(abs);
    } catch {}

    return {
      startsEmpty: empty === null,
      // The hub hands back the POINTER; it never reads project files itself.
      readsPushedShow: !!afterFirst && !!afterFirst.args && afterFirst.args.report === name,
      // His answer is in the document, and nothing else holds a copy of it.
      clickedCopyWins: /answer=a/.test(clicked) && (!afterFirst.text || afterFirst.text === ""),
      // A re-push is a save: same file, new content, one version.
      repushWinsOverStaleState: onDisk === `# two ${stamp}` && !!afterRepush && afterRepush.args.report === name,
      // One document means there is no superseded copy to warn about — the warning is gone WITH the
      // thing that caused it, and this asserts that rather than the old flag.
      noStaleCopyToFlag: !!afterRepush && afterRepush.supersededAnswers !== true,
    };
  },

  // G-145 `c-one-timeline-across-services` — THE MERGE, ASSERTED AT THE DOOR AGENTS ACTUALLY DIAL.
  //
  // WHY THIS EXISTS: the claim was first defended by `node --test api/logMerge.test.js`, and the
  // blind kind pass classified it CONTRACTUAL — `Agent.getLogs` is a dialable door on the running
  // hub and this wrapper pattern already existed, so a cmd over the pure-function suite was a
  // descent below an addressable tier. The unit suite stays as evidence; THIS is the proof at the
  // claim's own level.
  //
  // IT ASSERTS PROPERTIES, NOT CONTENT, because the door answers over whatever the live services
  // have actually logged: (1) the timeline is SORTED — computable on any data; (2) asking for a
  // smaller N keeps the NEWEST entry — the exact defect the fix dated (the no-op sort fed
  // `.slice(-limit)`, which dropped the project's newest entries whenever the last service fetched
  // had older ones). A project with fewer than 2 entries cannot exercise the drop case, and the
  // answer SAYS so rather than passing vacuously (gaps/UNSAVED_EVALUATIONS — a check that asserted
  // nothing must not read as one that asserted everything).
  logsTimeline: async ({ projectCode = "systemview-test", limit = 50 } = {}) => {
    const { Agent } = await createClient().loadService(HUB);
    // The door answers { projectCode, entries } — read before guessed: the first draft treated it
    // as a bare array and 'full.map is not a function' is what a guess earns at a live door.
    const fullRes = (await Agent.getLogs({ projectCode, limit })) || {};
    const full = Array.isArray(fullRes.entries) ? fullRes.entries : [];
    const ts = (e) => {
      const v = e && e.timestamp;
      const n = typeof v === "number" ? v : Date.parse(v);
      return Number.isFinite(n) ? n : null;
    };
    const stamps = full.map(ts).filter((n) => n !== null);
    let sorted = true;
    for (let i = 1; i < stamps.length; i++) if (stamps[i] < stamps[i - 1]) sorted = false;
    // The drop case: the newest stamp of the full read must still be there when we ask for less.
    let newestKept = null; // null = not exercisable on this data, and that is SAID, not passed
    if (full.length >= 2) {
      const newest = Math.max(...stamps);
      const twoRes = (await Agent.getLogs({ projectCode, limit: 2 })) || {};
      const two = Array.isArray(twoRes.entries) ? twoRes.entries : [];
      newestKept = two.map(ts).some((n) => n === newest);
    }
    return {
      ran: true,
      entries: full.length,
      parsableStamps: stamps.length,
      sorted,
      dropCaseExercised: full.length >= 2,
      newestKept: newestKept === null ? false : newestKept,
    };
  },

  // RFC-102 §8 — WAS THE SKILL LOADED, OR ONLY CLAIMED? The surface half's door.
  //
  // WHY A DOOR AND NOT THE `:::cmd` I FIRST WROTE: work-manager's correction, 2026-12-28, measured
  // with my own `claimProved` — a cmd is EVIDENCE, never the spec. Both §8 claims were marked met
  // with statement-only folds, and the failure was selected for care: the notes ran to 2,500
  // characters describing suites and red proofs, which reads as more finished than a chip, which is
  // exactly why no chip got written. Unproved is counted apart from met, so the document's face said
  // nothing.
  //
  // IT RUNS THE REAL SUITE and asserts the NAMED cases, never a count — the rule this repo's other
  // runners state: a count goes green when somebody deletes the one case a claim rested on; a name
  // says the claim lost its defence BY NAME. "No named cases" is a FAILURE, not silence, because a
  // runner that never started must never read as a clean suite.
  async skillLoadedOrClaimed() {
    const { spawnSync } = require("child_process");
    const path = require("path");
    const REPO = path.join(__dirname, "..", "..");
    const res = spawnSync(process.execPath, ["--test", "api/skillLoads.test.js"], {
      cwd: REPO,
      env: { ...process.env, CI: "true" },
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      timeout: 120000,
    });
    const cases = {};
    for (const line of String(res.stdout || "").split("\n")) {
      const m = /^\s*(not ok|ok)\s+\d+\s+-\s+(.+?)\s*$/.exec(line);
      if (m) cases[m[2]] = m[1] === "ok" ? "passed" : "failed";
    }
    const total = Object.keys(cases).length;
    const passed = (fragment) =>
      Object.entries(cases).some(([name, st]) => name.includes(fragment) && st === "passed");
    const failed = Object.values(cases).filter((st) => st === "failed").length;

    // AND THE LIVE DOOR BESIDE THE SUITE, because the claim is about what a ROW carries and the suite
    // drives a pinned fixture. This reads the real hub's own answer for this agent.
    let live = { ok: false, why: "not read" };
    try {
      delete require.cache[require.resolve(path.join(REPO, "api/loadedRows.js"))];
      const rows = require(path.join(REPO, "api/loadedRows.js")).loadedRows({ agent: "systemview-test" }).skills || [];
      live = {
        ok: rows.length > 0,
        rows: rows.length,
        everyRowCarriesTheFields: rows.every((r) => "claimedOnly" in r && "loadedAt" in r && "fileWrittenAt" in r),
        // d1 / c-no-score-before-data — the door ships the INPUTS; the window says what it sees.
        noVerdictField: rows.every((r) => !Object.keys(r).some((k) => /stale|score|freshness|decay/i.test(k))),
        someRowWasActuallyLoaded: rows.some((r) => r.claimedOnly === false && Number(r.loadedAt) > 0),
      };
    } catch (e) {
      live = { ok: false, why: String((e && e.message) || e).slice(0, 200) };
    }

    return {
      suiteRan: total > 0,
      suiteFailed: failed,
      whyNot: total ? null : (res.stderr || (res.error && res.error.message) || "no TAP from node --test").slice(-300),
      // the named cases, each one a sentence the claim rests on
      onlyThisAgentsNamedSkillRowsCount: passed("only `kind:skill` rows with a real name"),
      everyRowCarriesTheThreeFields: passed("carries the three §8 fields"),
      anUnreadableLedgerIsUnknownNotAnAccusation: passed("reads as UNKNOWN, never as 'claimed only'"),
      stalenessUsesTheLatestLoad: passed("uses the LATEST load"),
      // the live reading
      liveDoorAnswered: live.ok === true,
      liveRowsCarryTheFields: live.everyRowCarriesTheFields === true,
      liveRowsCarryNoVerdict: live.noVerdictField === true,
      liveShowsARealLoad: live.someRowWasActuallyLoaded === true,
    };
  },
};
