// MEASUREMENT — his ask: the codebase search reachable from the RIGHT-CLICK menu in a document.
// "a file search option to click… similar in size to the right click menu. I can interact with it
// and choose a file."
//
// Reasoning cannot answer whether the item is on the menu, whether the drawer opens at the menu's
// own size, or whether typing brings real files back — Markdown.js cannot even be mounted in jest
// (react-markdown is ESM). So this drives MY OWN headless Chrome on an ephemeral port against the
// served bundle — never his window on :9223 — right-clicks a real editable document, presses the
// item, types a query and reads the rows.
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = "systemview-test";
const QUERY = process.argv[2] || "closeTab";
// --pick writes a throwaway document, selects ONE WORD in it (the seed half he described as
// "click on something and search it"), opens the drawer, picks the first row, and reads the file
// back to see what the press actually wrote. Never a repo file: the scratch doc is deleted after.
const PICK = process.argv.includes("--pick");
const SCRATCH = "docs/.scratch-doc-search.md";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--window-size=1600,1000", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-docsearch-${dbg}`, "about:blank"], { stdio: "ignore" });
const done = (c) => { try { chrome.kill(); } catch {} process.exit(c); };

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const evalIn = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " :: " + (r.exceptionDetails.exception?.description || ""));
  return r.result.value;
};

try {
  let target = null;
  for (let i = 0; i < 40 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find((t) => t.type === "page"); } catch {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error("no page target");
  ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  ws.on("message", (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
  await send("Runtime.enable");
  await send("Page.enable");

  // A real document the window can SAVE — the menu only exists where the surface is editable.
  if (PICK) {
    const { writeFileSync } = await import("fs");
    writeFileSync(new URL(`../${SCRATCH}`, import.meta.url), `# scratch\n\nThe word closeTab is in this sentence on purpose.\n`);
  }
  const path = PICK ? SCRATCH : "docs/interactive-markdown.md";
  await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}?tab=docs&file=${encodeURIComponent(path)}&fproj=${PC}&flang=markdown` });
  await sleep(6000);

  const ready = await evalIn(`!!document.querySelector(".markdown")`);
  console.log("document rendered:", ready);
  if (!ready) throw new Error("no .markdown on the page");

  // SELECT A WORD FIRST, so the seed half is measured too. Then right-click inside the document.
  const rc = await evalIn(`
    (() => {
      const p = [...document.querySelectorAll(".markdown p")].find(e => (e.innerText||"").length > ${PICK ? 10 : 40});
      if (!p) return "no paragraph";
      const node = p.firstChild || p;
      const r = document.createRange();
      ${PICK
        ? `const txt = node.textContent || ""; const i = txt.indexOf("closeTab"); r.setStart(node, i); r.setEnd(node, i + "closeTab".length);`
        : `r.selectNodeContents(node);`}
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      const b = p.getBoundingClientRect();
      p.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: Math.round(b.left + 20), clientY: Math.round(b.top + 8) }));
      return "right-clicked, selection: " + String(window.getSelection()).trim().slice(0, 40);
    })()
  `);
  console.log("RIGHT-CLICK:", rc);
  await sleep(600);

  const menu = await evalIn(`
    (() => {
      const m = document.querySelector(".md-menu");
      if (!m) return { open: false };
      const r = m.getBoundingClientRect();
      return { open: true, w: Math.round(r.width), h: Math.round(r.height),
               items: [...m.querySelectorAll(".md-menu__item")].map(b => (b.innerText||"").trim()) };
    })()
  `);
  console.log("MENU open:", menu.open, "size:", menu.w + "x" + menu.h);
  console.log("MENU has 'Search the codebase':", (menu.items || []).some((t) => /Search the codebase/i.test(t)));

  const pressed = await evalIn(`
    (() => {
      const b = [...document.querySelectorAll(".md-menu__item")].find(e => /Search the codebase/i.test(e.innerText||""));
      if (!b) return "item not found";
      b.click();
      return "pressed";
    })()
  `);
  console.log("PRESS:", pressed);
  await sleep(500);

  const drawer = await evalIn(`
    (() => {
      const d = document.querySelector(".md-menu--drawer");
      if (!d) return { open: false };
      const r = d.getBoundingClientRect();
      const i = d.querySelector(".md-menu__filter");
      return { open: true, w: Math.round(r.width), h: Math.round(r.height),
               head: (d.querySelector(".md-menu__head")||{}).innerText || "",
               seeded: i ? i.value : null, placeholder: i ? i.placeholder : null };
    })()
  `);
  console.log("DRAWER:", JSON.stringify(drawer));

  // TYPE A QUERY — the real gesture, through React's own onChange.
  await evalIn(`
    (() => {
      const i = document.querySelector(".md-menu__filter");
      const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      set.call(i, ${JSON.stringify(QUERY)});
      i.dispatchEvent(new Event("input", { bubbles: true }));
      return "typed";
    })()
  `);
  for (let i = 0; i < 24; i++) {
    const n = await evalIn(`document.querySelectorAll(".md-menu--drawer .md-menu__item").length`);
    if (n) break;
    await sleep(500);
  }
  const rows = await evalIn(`
    (() => {
      const d = document.querySelector(".md-menu--drawer");
      if (!d) return { gone: true };
      const r = d.getBoundingClientRect();
      return {
        w: Math.round(r.width), h: Math.round(r.height),
        note: (d.querySelector(".md-menu__note")||{}).innerText || "",
        rows: [...d.querySelectorAll(".md-menu__item")].slice(0, 8).map(b => ({
          tag: (b.querySelector(".md-menu__tag")||{}).innerText || "",
          dir: (b.querySelector(".md-menu__dir")||{}).innerText || "",
          text: (b.innerText||"").trim().replace(/\\s+/g, " ").slice(0, 70),
          title: b.getAttribute("title") || "",
        })),
      };
    })()
  `);
  console.log("QUERY:", QUERY);
  console.log("DRAWER after search:", rows.w + "x" + rows.h, "note:", JSON.stringify(rows.note));
  console.log("ROWS:", rows.rows.length);
  for (const r of rows.rows || []) console.log("   ", r.tag.padEnd(22), "|", r.title);
  console.log(rows.rows && rows.rows.length ? "\n✅ the drawer searched and came back with files" : "\n❌ no rows came back");

  if (PICK) {
    const { readFileSync, unlinkSync } = await import("fs");
    const file = new URL(`../${SCRATCH}`, import.meta.url);
    const picked = await evalIn(`
      (() => {
        const b = document.querySelector(".md-menu--drawer .md-menu__item");
        if (!b) return "no row to pick";
        const t = b.getAttribute("title");
        b.click();
        return "picked " + t;
      })()
    `);
    console.log("\nPICK:", picked);
    await sleep(2500);
    let wrote = "";
    try { wrote = readFileSync(file, "utf8"); } catch (e) { wrote = "(could not read: " + e.message + ")"; }
    console.log("THE DOCUMENT NOW READS:\n" + wrote.split("\n").map((l) => "    " + l).join("\n"));
    const ok = /::file\[[^\]]+\]\{project=/.test(wrote);
    console.log(ok ? "✅ the press wrote a file block naming its project" : "❌ nothing was written");
    try { unlinkSync(file); } catch {}
    done(ok ? 0 : 1);
  } else {
    done(rows.rows && rows.rows.length ? 0 : 1);
  }
} catch (e) {
  console.error("FAILED:", e.message);
  done(1);
}
