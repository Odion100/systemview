// LOOK AT RFC-102 §C'S PAGE SPLIT — in MY OWN headless Chrome, against the real served bundle at
// localhost:3000. Never his window: a read there is fine and a press there is not, and this asks
// for presses.
//
// WHY A BROWSER AND NOT JSDOM. The Context page reaches the markdown renderer, which is ESM, so it
// cannot be mounted in jest at all — that is recorded on `centerKind.js`, which exists because of
// it. Every rule about this page that was left inline in its render is a rule nothing could check;
// a browser is the only place the page itself can be asked what it drew.
//
// THE SPEED BOUND IS NOT A STYLE CHOICE. `Test.Window.*` reaches this through `headlessProof`, which
// is `spawnSync` and BLOCKS the service's event loop for the whole run — measured 2026-12-25, an
// 18.5s walk starved the service's own WebSocket and it died at ~20s, reported back as "the probe
// did not complete", which is the helper answering about the wrong field. So this does ONE chrome
// boot and ONE page load, and moves between views by clicking rather than by navigating.
import { spawn } from "child_process";
import net from "net";
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
// THE AGENT IS IN THE ADDRESS, which is the claim. Loading this URL and finding the reading already
// drawn is the whole of "reaches them from the page's own address rather than by pressing his way
// in" — so the probe must never click its way to the Agents view before reading it.
const AGENT = process.env.SV_LOOK_AGENT || "systemview-test";
const URL_ = process.argv[2] || `http://localhost:3000/context/${AGENT}?view=agents&agent=${AGENT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });

const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--window-size=1500,950",
  `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-split-${dbg}`, URL_,
]);
let ws;
const problems = [];
// NAMED RESULTS, BESIDE THE PROSE — a spec asserts NAMES and never a count: "12 checks passed" goes
// green after somebody deletes the one that mattered. `say` keeps printing for a human; `check` is
// the same assertion under a key a document can cite, so deleting one makes its key ABSENT rather
// than making a total smaller.
const named = {};
const say = (ok, line) => { console.log(`${ok ? "  ok " : "  ✕  "}${line}`); if (!ok) problems.push(line); };
const check = (key, ok, line) => { named[key] = !!ok; say(ok, line); };

try {
  let targets = [];
  for (let i = 0; i < 40 && !targets.length; i++) {
    await sleep(250);
    try {
      const r = await fetch(`http://127.0.0.1:${dbg}/json/list`);
      targets = (await r.json()).filter((t) => t.type === "page" && t.webSocketDebuggerUrl);
    } catch { /* not up yet */ }
  }
  if (!targets.length) throw new Error("headless chrome never came up");
  ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const ask = (expression) =>
    new Promise((res, rej) => {
      const id = Math.floor(Math.random() * 1e9);
      const h = (m) => {
        const d = JSON.parse(m.data);
        if (d.id !== id) return;
        ws.removeEventListener("message", h);
        if (d.result?.exceptionDetails) return rej(new Error(d.result.exceptionDetails.text + " :: " + expression.slice(0, 80)));
        res(d.result?.result?.value);
      };
      ws.addEventListener("message", h);
      ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    });

  // settle: the app boots, reads the hub, and paints the page's tab row
  for (let i = 0; i < 40; i++) {
    if (await ask("!!document.querySelector('.ctx-page__views')")) break;
    await sleep(250);
  }
  // and then the door answers — the rail draws nothing until `Agent.loadedRows` comes back
  for (let i = 0; i < 24; i++) {
    if (await ask("!!document.querySelector('.lcr')")) break;
    await sleep(250);
  }

  console.log(`\nREAD: ${await ask("location.pathname + location.search")}`);
  // THE POPULATION, PRINTED BEFORE ANY VERDICT — how many of each thing is on the page, so a check
  // reading "the rail is there" can be read against whether anything else is.
  console.log(`POP : rails=${await ask("document.querySelectorAll('.lcr').length")}` +
    ` profiles=${await ask("document.querySelectorAll('.agent-profile').length")}` +
    ` clocks=${await ask("document.querySelectorAll('.store-clock').length")}` +
    ` stores=${await ask("document.querySelectorAll('.ctx-mgr').length")}\n`);

  console.log("1 · THE AGENT'S OWN CONTEXT ARRIVES FROM THE ADDRESS, WITH NO PRESS");
  check("agents_view_from_url",
    await ask("[...document.querySelectorAll('.ctx-page__view--on')].map(e=>e.textContent.trim()).join('|') === 'Agents'"),
    `the Agents view is the one up, straight off the url (on: ${await ask("[...document.querySelectorAll('.ctx-page__view--on')].map(e=>e.textContent.trim()).join('|')")})`);
  check("rail_on_agents_view", await ask("!!document.querySelector('.lcr')"),
    "the loaded-context rail is drawn on the Agents view");
  check("rail_has_its_switch",
    await ask("[...document.querySelectorAll('.lcr__tab')].map(e=>e.textContent.trim()).join('|') === 'ledger|rows|clocks'"),
    `all three presentations are reachable here (${await ask("[...document.querySelectorAll('.lcr__tab')].map(e=>e.textContent.trim()).join('|')")})`);
  // THE SELECTOR IS PER PRESENTATION, AND GETTING IT WRONG IS HOW THIS PROBE FIRST LIED. It asked
  // for `.lt-row` — a class that has never existed: the LEDGER draws lanes and spans (`.lt-lane`),
  // only ROWS and CLOCKS draw a thing called a row. The check went red against a page that was
  // drawing nine held rows perfectly well, which would have read as the move breaking the rail.
  // A working instrument aimed one field left answers cleanly and sends the next person to fix
  // something that is not broken.
  const ROWISH = ".lt-lane, .lt-span, .lr-row, .lc-row";
  check("rail_drew_rows", await ask(`document.querySelectorAll('${ROWISH}').length > 0`),
    `the rail drew real rows off the door (${await ask(`document.querySelectorAll('${ROWISH}').length`)})`);
  check("profile_on_agents_view", await ask("!!document.querySelector('.agent-profile')"),
    "the agent's dossier — what it is fed and how it is observed — is on this view too");
  check("rail_names_the_addressed_agent",
    await ask(`document.body.textContent.includes(${JSON.stringify(AGENT)})`),
    `the reading is of the agent the address named (${AGENT})`);

  console.log("\n2 · THE EXPIRY DIAL IS REACHABLE FROM HERE — all three rail views, not just one");
  await ask("(()=>{const b=[...document.querySelectorAll('.lcr__tab')].find(e=>e.textContent.trim()==='clocks'); if(b) b.click(); return !!b;})()");
  await sleep(700);
  check("clocks_reachable_from_address", await ask("!!document.querySelector('.lc-dial--window')"),
    "one press from the addressed page reaches the clocks rail and its `expires` dial");

  console.log("\n3 · THE CONTEXT VIEW IS THE STORE, AND NOTHING ABOUT ONE AGENT");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Context'); if(b) b.click(); return !!b;})()");
  await sleep(900);
  check("store_clock_on_context", await ask("!!document.querySelector('.store-clock')"),
    "the store's clock is on the Context view");
  check("store_clock_says_its_reach",
    await ask("/one file for every shell/i.test(document.querySelector('.store-clock')?.textContent || '')"),
    "and it says on its own face that it is one file for every shell");
  check("store_clock_is_a_real_dial",
    await ask("(()=>{const d=document.querySelector('#store-clock-window'); return !!d && d.min==='0' && d.max==='365';})()"),
    "the dial is a real range over the door's own band, 0 to 365");
  check("corpora_reachable_on_context", await ask("!!document.querySelector('.ctx-mgr')"),
    "the universal store — the notes and the corpora behind its lens — is here");
  const storeFace = String(await ask("(document.querySelector('.store-clock__value')||{}).textContent || ''")).trim();
  // THE ABSENCES, WHICH ARE THE HALF THE CLAIM IS ACTUALLY ABOUT. The page keeps the Agents view
  // mounted and HIDDEN rather than destroying it (a tab is state you keep), so "not here" has to be
  // asked as not-drawn rather than not-in-the-DOM — offsetParent is null for a display:none subtree.
  const shown = (sel) => ask(`(()=>{const e=document.querySelector('${sel}'); return !!e && e.offsetParent !== null;})()`);
  check("no_profile_on_context", !(await shown(".agent-profile")),
    "the per-agent dossier is NOT drawn on the Context view");
  check("no_rail_on_context", !(await shown(".lcr")),
    "the per-agent loaded-context rail is NOT drawn on the Context view");
  // AND THE TWO ABSENCE CHECKS ABOVE ARE NOT TRIVIALLY TRUE — this is what makes them evidence.
  // Both nodes are still IN the dom here, because the page keeps the Agents view mounted; an
  // existence check (`!!querySelector`) would therefore pass at this moment too and prove nothing
  // about what he SEES. Asserting they are present-but-undrawn is what shows the previous two
  // checks are reading drawn-ness rather than deletion, and it would go red the day somebody
  // "fixed" the split by conditionally unmounting — which is the regression the hidden-not-unmounted
  // rule exists to prevent (a remount replays the mount-time url seed and reopens closed docs).
  check("absences_are_undrawn_not_deleted",
    (await ask("!!document.querySelector('.agent-profile')")) && (await ask("!!document.querySelector('.lcr')")),
    "both are still mounted and merely undrawn — so the two checks above measure what he sees, not what was deleted");

  console.log("\n4 · AND THE AGENTS VIEW IS STILL THERE WHEN HE GOES BACK — a tab is state he keeps");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Agents'); if(b) b.click(); return !!b;})()");
  await sleep(700);
  check("rail_survives_the_round_trip", await ask("(()=>{const e=document.querySelector('.lcr'); return !!e && e.offsetParent !== null;})()"),
    "the rail is drawn again, not rebuilt from an empty door");
  check("clocks_pick_survives", await ask("!!document.querySelector('.lc-dial--window')"),
    "and it came back on the presentation he left it on");

  console.log("\n5 · ONE DIAL, TWO PAGES, ONE VALUE — read off both faces and off the file itself");
  // A PURE READ, DELIBERATELY. Turning the dial here would turn the SWEEP's real clock on his
  // machine — `api/staleness.js` resolves its file eagerly at require time, so no fixture can
  // redirect it and a probe that writes is a probe that deletes his records on its own schedule.
  // That is exactly why this claim was declared behavioural: the write half is a cmd he presses.
  // What a read CAN settle is that both faces are showing the same one file, which is the half an
  // agent should never be asked to take on trust.
  const railFace = String(await ask("(document.querySelector('.lc-dial--window .lc-dial__value')||{}).textContent || ''")).trim();
  let fileWindow = "absent";
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".autobot", "context", "staleness.json"), "utf8"));
    fileWindow = Object.prototype.hasOwnProperty.call(raw, "window") ? String(raw.window) : "absent";
  } catch { fileWindow = "unreadable"; }
  // The two faces render the same number in the same words — "off" for no clock, "Nd" otherwise —
  // so they are comparable as strings without either side being asked to format like the other.
  const expected = fileWindow === "absent" ? "off" : fileWindow === "0" ? "off" : `${fileWindow}d`;
  check("both_faces_agree",
    storeFace !== "" && storeFace === railFace,
    `the general page and the rail show the same value (store "${storeFace}" · rail "${railFace}")`);
  check("both_faces_match_the_file",
    storeFace === expected && railFace === expected,
    `and it is what the one file says (window ${fileWindow} → "${expected}")`);
  // AND NEITHER IS A CONFIDENT GUESS. An unreachable door must draw "?" and not "off" — the two are
  // the same picture of a clock nobody can read if this is ever got wrong, which is the one failure
  // mode a system-wide delete dial cannot afford.
  check("neither_face_is_a_question_mark",
    storeFace !== "?" && railFace !== "?",
    "both read a door that actually answered, so this comparison is of values and not of two shrugs");

  // THE LINE `headlessProof` PARSES — this script is a DOOR as well as a report, so a claim can name
  // it and an agent can run it without remembering it exists. `checks` is the count for a human; the
  // named keys are what the spec asserts, because deleting a check must make its key ABSENT rather
  // than make a total smaller.
  console.log("\n6 · §F2 — PRESSING A HELD ROW SHOWS THE TEXT THE AGENT GOT");
  // Back on the Agents view, on the LEDGER presentation (where a held lane is pressable), expand the
  // first held lane and read what appears. The claims say "when he PRESSES a held row, he READS" —
  // the subject is the rendered row, which is why this is here and not only in jest.
  await ask("(()=>{const b=[...document.querySelectorAll('.lcr__tab')].find(e=>e.textContent.trim()==='ledger'); if(b) b.click(); return !!b;})()");
  await sleep(800);
  const pressed = await ask(`(()=>{
    const l=[...document.querySelectorAll('.lt-lane')];
    for (const e of l) { const b=e.querySelector('button,[role="button"]'); if(b){ b.click(); return true; } }
    return false;
  })()`);
  await sleep(1400);
  check("a_held_row_opens", pressed === true, "a held lane expands when pressed");
  const textBlocks = await ask("document.querySelectorAll('.rowtext').length");
  check("row_shows_the_text_block", textBlocks > 0, `the expanded row carries a text block (${textBlocks})`);
  // THE WORDS, NOT A NAME. An expanded row that merely has the block is not the claim — the claim is
  // that the CONCEPT'S OWN BODY is on screen, so this asserts real prose length rather than presence.
  const bodyLen = await ask("(()=>{const e=document.querySelector('.rowtext__body'); return e ? e.textContent.trim().length : 0;})()");
  check("row_shows_real_prose", bodyLen > 40, `and the body is real prose, not a label (${bodyLen} chars)`);
  // AND IT IS NOT ONE OF THE HONEST-FAILURE STATES. "did not answer" and "holds nothing" are correct
  // things to draw and would both satisfy a presence check, so they are excluded by name — otherwise
  // this whole section greens on a page that is telling the reader it has nothing.
  const rowtextText = await ask("(document.querySelector('.rowtext')||{}).textContent || ''");
  check("row_text_is_not_an_excuse",
    !/did not answer|holds nothing at this address|reading the concept set/i.test(rowtextText),
    "the block is showing TEXT, not one of its own honest absence states");

  console.log("\n7 · §F2 — LONG TEXT OPENS AGAIN, IN PLACE");
  const clipped = await ask("document.querySelectorAll('.rowtext__body--clipped').length");
  const moreBtns = await ask("document.querySelectorAll('.rowtext__more').length");
  // A CLIPPED BODY WITHOUT A CONTROL IS THE DEFECT THIS SECTION FIXES, so the invariant is asserted
  // in BOTH directions rather than only looking for a button: every clipped body has a control, and
  // a page whose bodies all fit legitimately shows neither.
  check("clipped_bodies_all_have_a_control", clipped === 0 || moreBtns >= clipped,
    `every clipped body carries a control to reach the rest (clipped ${clipped}, controls ${moreBtns})`);
  if (moreBtns > 0) {
    const before = await ask("document.querySelectorAll('.rowtext__body--clipped').length");
    await ask("document.querySelector('.rowtext__more').click()");
    await sleep(500);
    const after = await ask("document.querySelectorAll('.rowtext__body--clipped').length");
    check("the_second_expansion_opens_in_place", after < before,
      `pressing it unclips the text where it sits (${before} clipped -> ${after})`);
  } else {
    // NO SILENT CAP: say that the case was not exercised rather than letting its key be absent and
    // read as covered.
    console.log("  ·   no body on this page is long enough to clip — the in-place expansion was NOT exercised live");
  }

  console.log(`\nresult: ${JSON.stringify({ ...named, checks: Object.keys(named).length, problems: problems.length })}`);
  if (problems.length) {
    console.log(`\n${problems.length} PROBLEM(S):`);
    problems.forEach((p) => console.log(`  ✕ ${p}`));
    process.exitCode = 1;
  } else {
    console.log("\nall checks passed");
  }
} catch (e) {
  console.log(`\nFAILED: ${e.message}`);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* already gone */ }
  chrome.kill("SIGKILL");
}
