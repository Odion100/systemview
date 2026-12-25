// LOOK AT THE THREE SURFACES HIS CORRECTION OF 2026-12-25 MOVED — in MY OWN headless Chrome, against
// the real served bundle at localhost:3000. Never his window: a read there is fine and a press there
// is not, and the geometry this asks for needs presses.
//
// WHY GEOMETRY AND NOT JSDOM. Two of the three things he reported are LAYOUT — "it's designed like a
// tab", "push it all the way to the right" — and jsdom has no CSS, so a unit test can assert the
// class name and nothing about where the thing sits or what shape it is. That gap is exactly how the
// last round shipped a control that passed every behavioural case and rendered a tab.
import { spawn } from "child_process";
import net from "net";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
// `/context/`, NOT `/specs/`: the Context page is the one that draws these. Aiming this probe at
// the wrong page is what found the route defect, so the wrong aim is worth recording rather than
// just corrected — a probe that reports "no tab row" is reporting the page, not the control.
const URL_ = process.argv[2] || "http://localhost:3000/context/systemview-test?view=concepts";
// RUN ONLY THE NAMING SECTION — because `Test.Window.relevantRegister` calls this through
// `headlessProof`, which is `spawnSync`, which BLOCKS THE SERVICE'S EVENT LOOP for the whole run.
// Measured 2026-12-25: the full walk is 18.5s and the service's own WebSocket starves and dies at
// ~20s (`ws/lib/receiver.js`, `permessage-deflate`) — reported by the helper as "the probe did not
// complete", which is the helper answering about the wrong field. The three sibling proof scripts
// are 45-75 lines and finish in seconds, which is why nothing had hit this. The whole walk stays
// the default for a human; the door asks for the short path.
const ONLY_NAMING = process.env.SV_LOOK_ONLY === "naming";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });

const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--window-size=1400,900",
  `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-look-${dbg}`, URL_,
]);
let ws;
const problems = [];
// NAMED RESULTS, BESIDE THE PROSE — because `Test.Window.*`'s own doctrine is that a spec asserts
// NAMES and never a count: "34 tests passed" goes green after somebody deletes the one case that
// mattered. `say` keeps printing for a human; `named()` is the same check under a key a document can
// cite, so deleting a check makes its key ABSENT rather than making a total smaller.
const named = {};
const say = (ok, line) => { console.log(`${ok ? "  ok " : "  ✕  "}${line}`); if (!ok) problems.push(line); };
const check = (key, ok, line) => { named[key] = !!ok; say(ok, line); };

try {
  let targets = [];
  for (let i = 0; i < 40 && !targets.length; i++) {
    await sleep(300);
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

  // settle: the app boots, reads the hub, and paints
  for (let i = 0; i < 40; i++) {
    if (await ask("!!document.querySelector('.ctx-page__views')")) break;
    await sleep(400);
  }

  console.log(`\nREAD: ${await ask("location.pathname + location.search")}\n`);

  if (!ONLY_NAMING) {
  console.log("1 · THE CONCEPTS VIEW ARRIVES AT THE TABLE, AND THE SWITCH IS NOT A SECOND ROW");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Concepts'); if(b) b.click(); return !!b;})()");
  await sleep(1200);
  say(await ask("document.querySelectorAll('.ctx-page__views').length === 1"),
      `exactly ONE tab row on the page (found ${await ask("document.querySelectorAll('.ctx-page__views').length")})`);
  say(!(await ask("!!document.querySelector('.ctx-graph-switch .ctx-page__views')")),
      "no switch row of its own under the tab row");
  say(await ask("!!document.querySelector('.ctbl, .ctx-table, table')"),
      "a TABLE is what the Concepts view landed on");

  console.log("\n2 · THE CONTROL IS A CIRCLE, IN THE TAB ROW, PUSHED ALL THE WAY RIGHT");
  const orb = await ask("!!document.querySelector('.ctx-page__orb')");
  say(orb, "the circle is on the page");
  if (orb) {
    say(await ask("getComputedStyle(document.querySelector('.ctx-page__orb')).borderRadius === '50%'"),
        `border-radius is 50% (got ${await ask("getComputedStyle(document.querySelector('.ctx-page__orb')).borderRadius")})`);
    const sameRow = await ask(`(()=>{const o=document.querySelector('.ctx-page__orb').getBoundingClientRect();
      const t=[...document.querySelectorAll('.ctx-page__view')].map(e=>e.getBoundingClientRect());
      if(!t.length) return false;
      const top=Math.min(...t.map(r=>r.top)), bot=Math.max(...t.map(r=>r.bottom));
      return o.top >= top - 14 && o.bottom <= bot + 14;})()`);
    say(sameRow, "it sits on the SAME ROW as the page tabs, not above or below them");
    const gap = await ask(`(()=>{const o=document.querySelector('.ctx-page__orb').getBoundingClientRect();
      const row=document.querySelector('.ctx-page__views').getBoundingClientRect();
      return Math.round(row.right - o.right);})()`);
    say(gap <= 24, `pushed to the right edge of the row — ${gap}px of row left to its right (the row's own padding is 20)`);
    const past = await ask(`(()=>{const o=document.querySelector('.ctx-page__orb').getBoundingClientRect();
      return [...document.querySelectorAll('.ctx-page__view')].every(e=>e.getBoundingClientRect().right <= o.left);})()`);
    say(past, "every tab sits to its LEFT — it is last in the row");
    const cls = await ask("document.querySelector('.ctx-page__orb').className");
    say(!cls.split(/\\s+/).includes("ctx-page__view"), `it does not wear the tab's own class (class="${cls}")`);
  }

  console.log("\n3 · THE CIRCLE ONLY EXISTS ON CONCEPTS");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Agents'); if(b) b.click(); return !!b;})()");
  await sleep(900);
  say(!(await ask("!!document.querySelector('.ctx-page__orb')")), "gone on Agents");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Statistics'); if(b) b.click(); return !!b;})()");
  await sleep(900);
  say(!(await ask("!!document.querySelector('.ctx-page__orb')")), "gone on Statistics");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-page__view')].find(e=>e.textContent.trim()==='Concepts'); if(b) b.click(); return !!b;})()");
  await sleep(900);
  say(await ask("!!document.querySelector('.ctx-page__orb')"), "back on Concepts");

  console.log("\n4 · ONE PRESS GETS THE GRAPH AND ONE GETS BACK");
  await ask("document.querySelector('.ctx-page__orb').click()");
  await sleep(1200);
  say(await ask("!!document.querySelector('.orrery, .ctx-orrery, svg')"), "the graph is up after one press");
  say(await ask("document.querySelector('.ctx-page__orb').getAttribute('aria-pressed') === 'true'"), "and the control says so to a screen reader");
  await ask("document.querySelector('.ctx-page__orb').click()");
  await sleep(1200);
  say(await ask("!!document.querySelector('.ctbl, .ctx-table, table')"), "and one more press is back at the table");

  console.log("\n5 · THE CLIFF IS A DOCUMENT TAB — every document host draws it, and closing it stays put");
  // HIS TWO REPORTS, 2026-12-25: *"The cliff page is not going away and closing properly… It caused
  // me to navigate to the agent page"* and *"It's a fucking document so it can open in wherever
  // documents open."* Both are about HOSTING, so both hosts get walked and the close is measured on
  // each one.
  //
  // THE CLOSE IS `.doc-tab__close`, NAMED EXACTLY. The first version of this check took "the first
  // button inside the tab", which is `.doc-tab__face` — the tab itself — so it reported the page as
  // failing to close when it had only ever been re-focused. That is this file's own instance of the
  // standing failure: a working instrument answering cleanly about the wrong element.
  const closeCliff = () => ask(`(()=>{const t=[...document.querySelectorAll('.doc-tab')].find(e=>/Cliff/.test(e.textContent));
    if(!t) return 'no cliff tab in the strip';
    const x=t.querySelector('.doc-tab__close');
    if(!x) return 'the tab has no close control';
    x.click(); return 'closed';})()`);

  // HOST ONE — the Code page, reached by its ROUTE, which is the dashboard's route.
  await ask(`location.assign("/specs/systemview-test?tab=cliff")`);
  await sleep(1500);
  for (let i = 0; i < 40; i++) {
    if (await ask("!!document.querySelector('.lt, .lt--msg')").catch(() => false)) break;
    await sleep(400);
  }
  say(await ask("!!document.querySelector('.lt')"), "the CODE page draws the cliff from its route — the dashboard's route, not one of its own");
  say(!(await ask("!!document.querySelector('.lt--noagent')")), "  drawn for a real agent, not the no-agent hole");
  const before = await ask("location.pathname");
  say((await closeCliff()) === "closed", "  its tab carries a close control in the strip");
  await sleep(1300);
  say(!(await ask("!!document.querySelector('.lt')")), "  CLOSING IT ACTUALLY CLOSES IT — the page is gone, not left standing behind a shut tab");
  say(!(await ask("!!document.querySelector('.doc-tab--kind-cliff')")), "  and its tab is out of the strip");
  say((await ask("location.pathname")) === before, `  and it did NOT navigate away (was ${before}, now ${await ask("location.pathname")})`);

  // HOST TWO — the Context page, reached the way the ◎ reaches it: the OFFER, not a URL. This page
  // deliberately does not read `?tab=` (neither does it for the dashboard) — its tabs come from the
  // store and from this door, so testing it by URL would be testing a path the app never takes.
  await ask(`location.assign("/context/systemview-test?view=agents")`);
  await sleep(1800);
  for (let i = 0; i < 40; i++) {
    if (await ask("!!document.querySelector('.ctx-page__views')").catch(() => false)) break;
    await sleep(400);
  }
  const claimed = await ask(`(()=>{const d={kind:"cliff",projectCode:"systemview-test"};
    window.dispatchEvent(new CustomEvent("sv:openCenterKind",{detail:d})); return !!d.handled;})()`);
  say(claimed, "the CONTEXT page CLAIMS the offer — so pressing the ◎ there never navigates his window away");
  await sleep(1800);
  say(await ask("!!document.querySelector('.lt')"), "  and it draws the cliff where it stands");
  const before2 = await ask("location.pathname");
  say((await closeCliff()) === "closed", "  its tab carries a close control here too");
  await sleep(1300);
  say(!(await ask("!!document.querySelector('.lt')")), "  CLOSING IT ACTUALLY CLOSES IT here as well");
  say((await ask("location.pathname")) === before2, `  and it did NOT navigate away (was ${before2}, now ${await ask("location.pathname")})`);

  // AND A FOREIGN AGENT'S CLIFF, which is the case that was broken: the band carries buAPI while the
  // page is systemview-test, and the old single guard declined it and fell through to a navigation.
  const foreign = await ask(`(()=>{const d={kind:"cliff",projectCode:"buAPI"};
    window.dispatchEvent(new CustomEvent("sv:openCenterKind",{detail:d})); return !!d.handled;})()`);
  say(foreign, "a FOREIGN agent's cliff is claimed by this page too — the exact press that used to push him to another project");
  await sleep(1500);
  say(await ask("!!document.querySelector('.doc-tab--kind-cliff')"), "  it opened as a tab rather than as a navigation");

  say(!(await ask("!!document.querySelector('.ctxd')")), "there is no drawer anywhere — the class is not in the bundle at all");

  }
  // 6 — RFC-099 SLICE 9's NAMING HALF, read off the register the page actually draws rather than off
  // the source. His ruling 2026-12-25: *"we should start calling things relevant concepts, right?
  // We're not looping, we're not loading, we're not holding."* Three words die and one replaces
  // them — but only for the STANDING half: the pair's axis is survival, not subject, so `touched`
  // stays exactly as it is and a check that demanded both rename would be asserting a thing the
  // design explicitly decided against.
  console.log("\n6 · THE WINDOW CALLS IT THE RELEVANT CONCEPTS — and the pair is still a pair");
  // Open THIS project's cliff — by the time section 5 ends, the tab standing open is buAPI's, whose
  // records are genuinely empty, so reading the registers off that one would be reading an absent
  // page and calling it a naming failure.
  await ask(`(()=>{const d={kind:"cliff",projectCode:"systemview-test"};
    window.dispatchEvent(new CustomEvent("sv:openCenterKind",{detail:d})); return !!d.handled;})()`);
  await sleep(1800);
  const word = (await ask("(document.querySelector('.lt-register--standing .lt-register__word')||{}).textContent")) || "";
  check("standingRegisterIsNamedRelevant", word.trim() === "relevant", `the standing register is named "relevant" (got "${word.trim()}")`);
  const aria = (await ask("(document.querySelector('.lt-register--standing')||{}).getAttribute&&document.querySelector('.lt-register--standing').getAttribute('aria-label')")) || "";
  check("screenReaderHearsRelevant", /^relevant/.test(String(aria)), `  and a screen reader hears it too (aria-label "${aria}")`);
  const pageText = (await ask("(document.querySelector('.lt')||{}).textContent")) || "";
  check("heldSetAppearsNowhere", !/held set/i.test(pageText), "  the words 'held set' appear NOWHERE on the rendered page");
  check("loopAndLoadedContextAppearNowhere", !/loop context|loaded context/i.test(pageText), "  and neither does 'loop context' or 'loaded context'");
  const mortal = (await ask("(document.querySelector('.lt-register--mortal .lt-register__word')||{}).textContent")) || "";
  check("mortalRegisterIsStillTouched", mortal.trim() === "touched", `the mortal register is STILL "touched" — renamed together or neither, and the decision was neither (got "${mortal.trim()}")`);
  check("standingHalfStatesThePropertyNotTheMechanism", /survives a compaction/i.test(pageText), "  the standing half states the PROPERTY that survives slice 8, not the mechanism that does not");
  check("mechanismSentenceIsGone", !/composed loop context/i.test(pageText), "  and the mechanism sentence is gone — nothing on the page half-describes two worlds");

  // THE LINE `headlessProof` PARSES — this script is a DOOR as well as a report, so a claim can
  // name it and an agent can run it without remembering it exists. `checks` is the count for a
  // human; the named keys are what a spec asserts.
  console.log(`result: ${JSON.stringify({ ...named, checks: Object.keys(named).length, problems: problems.length })}`);
  console.log(`\n${problems.length ? `${problems.length} PROBLEM(S)` : "ALL CLEAR — every check above was read off the rendered page"}`);
  for (const p of problems) console.log(`  · ${p}`);
  process.exitCode = problems.length ? 1 : 0;
} finally {
  try { ws && ws.close(); } catch {}
  try { chrome.kill(); } catch {}
}
