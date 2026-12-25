// LOOK AT THE NOTES SHELF AFTER THE FOLD — in MY OWN headless Chrome, against the real served
// bundle at localhost:3000. Never his window: a read there is fine and a press there is not, and
// this probe presses a lens and a scope.
//
// WHAT IT ANSWERS: RFC-099 `c-no-surface-offers-an-empty-shelf` — "when he opens a surface that used
// to show the shelf memory replaced, it is not offering him a drawer that can no longer hold
// anything." §6 is blunt about it: *a surface still drawing a notes drawer is drawing a container
// nothing can fill.*
//
// WHY A BROWSER AND NOT JSDOM. Two of the four checks are about whether the notice can be SEEN and
// whether it reads as a notice rather than as body text — a border colour and a document position —
// and jsdom has no CSS, so a unit test can assert the class name and nothing about either. The
// border check in particular is the one that matters: the first draft of this rule reached for
// `--sv-amber-border` and `--sv-amber-bg`, NEITHER OF WHICH IS DEFINED ANYWHERE, and an undefined
// custom property is invalid at computed-value time — the border silently draws in the text colour
// and looks deliberate. A class-name assertion is green either way.
import { spawn } from "child_process";
import net from "net";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = process.argv[2] || "http://localhost:3000/context/systemview-test?view=context";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });

// LAUNCHED AT about:blank ON PURPOSE. The surface is gated behind the HARNESS BRIDGE
// (`hostContext.js:13` — `window.systemview.vectors` and `.context`), so a plain browser renders
// `ctx-mgr--empty` and says "open this inside the SystemView browser" — measured, and it is why the
// first run of this probe reported the notice ABSENT when the notice was in the served bundle. So
// the bridge is STUBBED before the document loads and the page is navigated afterwards; that is the
// facilitator, and it is reusable for every harness-gated surface in this window, not just this one.
const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--window-size=1400,900",
  `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-shelf-${dbg}`, "about:blank",
]);

// THE STUB IS DELIBERATELY THIN AND ITS SHAPE IS READ OFF `hostContext.js`, not invented: four
// methods, each returning the shape its wrapper already tolerates. The AGENT scope is given one
// record and the others none, so BOTH states this claim is about are on one page — a populated
// shelf wearing the closed notice, and an empty scope whose wording must not say "yet".
const BRIDGE = `
window.systemview = {
  vectors: {
    collections: async () => ([
      { collection: "ctx-system", count: 0 },
      { collection: "ctx-project-systemview-test", count: 0 },
      { collection: "ctx-agent-systemview-test", count: 1 },
    ]),
    records: async (collection) => ({ collection, records: [] }),
    search: async () => ({ matches: [] }),
  },
  // AND THE STATS DOOR, armed with an EMPTY ranking on purpose. Without it the statistics lens says
  // "The harness can't answer yet — relaunch the browser to arm the statistics door", which is an
  // HONEST "yet" about an unarmed door — and the first version of check 6 grepped for the word
  // anywhere and failed the claim on it. The probe was aimed one sentence left; arming the door is
  // what makes the branch this check is actually about reachable.
  agent: {
    contextStats: async () => ({ since: new Date().toISOString(), notes: [], readers: {}, totals: { notes: 0 } }),
  },
  context: {
    notes: async (scope) => (String(scope || "").includes("agent")
      ? [{ id: "probe-1", title: "a legacy note", text: "written before the fold", scope, at: new Date().toISOString() }]
      : []),
    save: async () => ({ ok: true }),
    remove: async () => ({ ok: true }),
  },
};
`;
let ws;
const problems = [];
// NAMED RESULTS, BESIDE THE PROSE — a spec asserts NAMES and never a count, so deleting a check
// makes its key ABSENT rather than making a total smaller.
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

  // Inject the bridge for every document this target loads, THEN navigate. Order matters: the app
  // reads `hasContextStore()` during its first render.
  const send = (method, params = {}) =>
    new Promise((res) => {
      const id = Math.floor(Math.random() * 1e9);
      const h = (m) => { const d = JSON.parse(m.data); if (d.id !== id) return; ws.removeEventListener("message", h); res(d.result); };
      ws.addEventListener("message", h);
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: BRIDGE });
  await send("Page.navigate", { url: URL_ });

  // SETTLE ON THE REAL THING, AND FAIL LOUDLY IF IT NEVER ARRIVES. The first version of this loop
  // fell through after its timeout and the probe went on to report checks against a page that had
  // never rendered the surface — a probe answering confidently about a page it never reached.
  let settled = false;
  for (let i = 0; i < 50; i++) {
    if (await ask("!!document.querySelector('.ctx-mgr__lenses')")) { settled = true; break; }
    await sleep(400);
  }
  if (!settled) {
    const what = await ask("(()=>{const e=document.querySelector('.ctx-mgr'); return e? e.className + ' :: ' + e.innerText.slice(0,120) : '(no .ctx-mgr at all)';})()");
    throw new Error(`the Notes lens never rendered — the page is showing: ${what}`);
  }
  console.log(`\nREAD: ${await ask("location.pathname + location.search")}\n`);

  console.log("1 · THE SHELF SAYS IT IS CLOSED, BEFORE HE PRESSES ANYTHING");
  const band = await ask("!!document.querySelector('.ctx-mgr__folded')");
  check("bandPresent", band, "the closed-shelf notice is on the page with no scope chosen");

  if (band) {
    const txt = await ask("document.querySelector('.ctx-mgr__folded').innerText");
    check("saysClosed", /closed/i.test(txt), `it says the shelf is CLOSED — "${txt.slice(0, 48)}…"`);
    check("saysMemory", /memor/i.test(txt), "it names what replaced it — a memory");
    check("pointsAtConcepts", /Concepts/.test(txt), "it NAMES the tab the records are on rather than describing a layer");
    // The notice must not read as an accusation that something is broken or lost.
    check("notAFault", !/error|fail|broken|lost|missing/i.test(txt), "it does not read as a fault — nothing here is broken and nothing was lost");

    console.log("\n2 · IT READS AS A NOTICE, NOT AS BODY TEXT — the half jsdom cannot see");
    const border = await ask("getComputedStyle(document.querySelector('.ctx-mgr__folded')).borderTopColor");
    const colour = await ask("getComputedStyle(document.querySelector('.ctx-mgr__folded')).color");
    const width = await ask("getComputedStyle(document.querySelector('.ctx-mgr__folded')).borderTopWidth");
    check("borderIsDrawn", width !== "0px", `the border has a width (${width}) — an undefined token computes to 0px none`);
    check("borderIsNotTheTextColour", border !== colour && border !== "rgba(0, 0, 0, 0)",
          `the border is its own colour (${border}), not the text colour (${colour}) — THE UNDEFINED-TOKEN TELL`);

    console.log("\n3 · IT IS THE FIRST THING IN THE LENS, not a footnote under the list");
    const first = await ask(`(()=>{const b=document.querySelector('.ctx-mgr__folded');
      const s=document.querySelector('.ctx-mgr__scopes');
      if(!b||!s) return false;
      return !!(b.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);})()`);
    check("aheadOfTheScopes", first, "it comes BEFORE the scope buttons in document order");
  }

  console.log("\n4 · AND IT DOES NOT ACT OPEN — no way to ADD one");
  // THE SHARPEST READING OF "a drawer that can no longer hold anything", and it came from a blind
  // pass over the claim rather than from me: a surface can SAY the shelf is closed and still offer
  // the affordance that contradicts it. Editing an existing record is sanctioned — §6 keeps the
  // legacy notes deliberately, and `c-the-old-shelf-is-not-deleted-and-not-carried-forward` is met —
  // so what must be absent is a control that creates a NEW one. Asserted so it stays absent.
  check("offersNoWayToAddOne",
        await ask(`(()=>{const t=[...document.querySelectorAll('.ctx-mgr button')].map(e=>e.textContent.trim().toLowerCase());
          return !t.some(x=>/^(\\+|new note|add note|add a note|write a note)$/.test(x));})()`),
        "no control anywhere in the manager offers to CREATE a note");

  console.log("\n5 · AND THE EMPTY STATE STOPPED SAYING 'YET'");
  // Open a scope and read whatever empty state it lands on. "No notes in this scope YET" was true
  // while the shelf was live and is a lie now: it reads as nobody having written one.
  // BOTH STATES, because the claim is about the drawer and not about one scope. The AGENT scope the
  // stub populates proves the notice stands over REAL records (they were deliberately not deleted);
  // the SYSTEM scope it leaves empty is the one whose wording is the claim's other half. Clicking
  // only the populated one left this check UNEXERCISED and reporting "all checks passed" — a probe
  // that skips its own subject and still prints green.
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-mgr__scope')].find(e=>/Agent/i.test(e.textContent)); if(b) b.click(); return !!b;})()");
  await sleep(1400);
  check("noticeStandsOverRealRecords",
        await ask("!!document.querySelector('.ctx-mgr__folded') && !!document.querySelector('.ctx-mgr__notes .ctx-mgr__note')"),
        "a POPULATED scope still wears the closed notice — the records are history, not a live drawer");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-mgr__scope')].find(e=>/System/i.test(e.textContent)); if(b) b.click(); return !!b;})()");
  await sleep(1400);
  // THE EXACT ELEMENT, NEVER THE FIRST ONE WEARING THE CLASS. The first run of this check read
  // `.ctx-mgr__none` unscoped and got the TOOLS section's empty state — "No tools indexed — attach a
  // service or wire an MCP server" — then failed the claim for not naming the Concepts tab. The
  // surface was right and the probe was aimed one element left; `__none` is shared by several
  // sections, so it is scoped to the notes list it is actually about.
  const none = await ask("(()=>{const e=document.querySelector('.ctx-mgr__notes .ctx-mgr__none'); return e? e.innerText : '';})()");
  if (!none) {
    // A populated scope is not a failure of the claim — it is the legacy records, which §6 says are
    // deliberately not deleted. Record it as unexercised rather than passing it silently.
    named.emptyStateUnexercised = true;
    console.log("  –   this scope has records in it, so the empty state did not render (NOT a pass: unexercised)");
  } else {
    check("noStaleYet", !/\byet\b/i.test(none), `the empty state does not say "yet" — "${none.slice(0, 60)}…"`);
    check("emptyStatePoints", /Concepts/.test(none), "the empty state names the Concepts tab too");
  }

  // THE LINE THE DOOR READS. `headlessProof` matches /result:\s*(\{.*\})/ on stdout, so the key is
  // literally `result:` — a probe printing `NAMED:` is a probe no spec can drive, which is how the
  // sibling claim ended up carrying a chip that could not build.
  console.log("\n6 · THE STATISTICS LENS TOO — the second surface that used to show the shelf");
  await ask("(()=>{const b=[...document.querySelectorAll('.ctx-mgr__scope')].find(e=>/Statistic|Stats/i.test(e.textContent)); if(b) b.click(); return !!b;})()");
  await sleep(1600);
  const statsNone = await ask("(()=>{const e=[...document.querySelectorAll('.ctx-mgr__none')].map(x=>x.innerText).join(' || '); return e;})()");
  // THE SENTENCE THIS IS ABOUT, not every sentence containing the word. A door reporting itself
  // unarmed is allowed to say "yet"; a SHELF is not.
  const aboutTheShelf = /note/i.test(statsNone || "");
  if (!aboutTheShelf) {
    named.statsLensUnexercised = true;
    console.log(`  –   the statistics lens drew no shelf empty state (read: "${(statsNone || "(nothing)").slice(0, 60)}…") — NOT a pass: unexercised`);
  } else {
    check("noStaleYetAnywhere", !/\byet\b/i.test(statsNone),
          `the statistics lens's own shelf line does not say "yet" — read: "${statsNone.slice(0, 70)}…"`);
  }

  console.log(`\nresult: ${JSON.stringify({ ...named, problems: problems.length, checks: Object.keys(named).length })}`);
  console.log(problems.length ? `\n${problems.length} PROBLEM(S)\n` : "\nall checks passed\n");
} catch (e) {
  console.error("PROBE FAILED:", e.message);
  problems.push(`probe failed: ${e.message}`);
} finally {
  try { ws && ws.close(); } catch {}
  try { chrome.kill(); } catch {}
}
process.exit(problems.length ? 1 : 0);
