// FILES ARE THE HUB'S — AND NOTHING MAY GATE THEM ON THE SHELL BRIDGE.
//
// `hostFiles` used to route through `window.systemview.files`, so a `hasHostFiles()` test before
// touching files made sense. It stopped routing through it — every verb asks the hub now — and the
// guard quietly became a question about the wrong mechanism, answering NO in any window that is
// not the Electron shell. A plain browser tab on the hub is an ordinary way to use this package.
//
// IT HAS BEEN WRITTEN TWICE AND COST A SURFACE BOTH TIMES: the report picker sat permanently empty,
// and the board sat on "opening…" under the invented line "no live service for this project" while
// the code pane beside it read files perfectly well.
//
// This is a SOURCE assertion, deliberately, and the reason is not convenience: the two surfaces
// that carried the guard — `Board` and `AgentChat` — cannot be mounted in this suite at all
// (react-markdown is ESM outside `transformIgnorePatterns`), and the failure mode is not a
// rendering bug. It is somebody writing the guard back in a third place, which no amount of
// rendering the other two would catch.
import fs from "fs";
import path from "path";

const SRC = path.join(__dirname, "..");

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : walk(p);
    return /\.jsx?$/.test(e.name) ? [p] : [];
  });

const files = walk(SRC);

it("no module asks whether the shell bridge is present before using files", () => {
  const guilty = files
    .filter((f) => !/hostFiles\.callsites\.test\.js$/.test(f))
    .filter((f) => /hasHostFiles/.test(fs.readFileSync(f, "utf8")))
    // A COMMENT SAYING WHY THE GUARD IS ABSENT IS THE OPPOSITE OF THE FAULT, so a file whose only
    // mention is in a comment passes. What fails is a CALL.
    .filter((f) => /hasHostFiles\s*\(/.test(fs.readFileSync(f, "utf8").replace(/\/\/[^\n]*/g, "")));
  expect(guilty.map((f) => path.relative(SRC, f))).toEqual([]);
});

it("hostFiles exports no shell-bridge test for anyone to reach for", () => {
  const src = fs.readFileSync(path.join(SRC, "utils/hostFiles.js"), "utf8");
  expect(src).not.toMatch(/export\s+(const|function)\s+hasHostFiles/);
});

// WHAT IS STILL ALLOWED, so this file is not read as "the shell bridge is forbidden": `writeFile`
// touches `window.systemview` AFTER a successful hub write, to tell the shell to parse the document
// (RFC-073 §3). That is an announcement, not a gate — the file is already written, and outside the
// shell there is simply no announcement. The fault was never using the bridge; it was asking the
// bridge for PERMISSION to use the hub.

// ── G-129 · A PROVIDER THAT EXPOSES `writeFile` MUST ACCEPT `base` ────────────────────────────────
//
// SAME SHAPE AS THE GUARD ABOVE, AND WRITTEN FOR THE SAME REASON: a fault that is not a rendering
// bug and that nobody catches by mounting a surface. The fault is a PROVIDER whose `writeFile`
// destructures `{ path, content }` and silently discards the pre-image its caller passed.
//
// IT HAS NOW HAPPENED TWICE. `hostFiles` dropped it (fixed in G-129 step 1, 96574256), and I then
// declared the provider layer done — `hostProject`'s `hostBackedPlugin` was still dropping it weeks
// later, which disabled `CodePane`'s stale-tab guard for every HOST-MARKED project with nothing
// anywhere saying so. Both times the mechanism was the same: a destructure tells nobody what it
// threw away, so the caller cannot find out and the guard has no failures to show.
//
// A SOURCE ASSERTION IS THE RIGHT INSTRUMENT because the failure is a THIRD provider being written,
// and a test that exercises the two that exist cannot see one that does not exist yet.
//
// WHAT THIS DOES NOT CHECK, named so the guard is not over-trusted: that the pre-image is actually
// HONOURED. A provider could accept `base` and ignore the parameter and this would pass. It catches
// the discard-by-destructure, which is the fault that has actually occurred, and nothing else.
it("every file provider's writeFile accepts `base` — a destructure that drops it tells nobody", () => {
  const offenders = [];
  // BOTH TREES. This walked `src/` alone on the day it was written and a blind pass immediately
  // found the FOURTH provider in the half it could not see — `cli/projectPlugin.js`, the command
  // surface's own file layer. A guard whose root is the tree it happens to live in is a guard with
  // a blind spot shaped like the other tree; the fault is a provider anywhere in this package.
  const cli = path.join(SRC, "..", "cli");
  const everywhere = files.concat(fs.existsSync(cli) ? walk(cli) : []);
  for (const f of everywhere) {
    if (/\.test\.jsx?$/.test(f)) continue;
    const src = fs.readFileSync(f, "utf8");
    // A provider is a `writeFile:` property whose value destructures an options object. Positional
    // signatures and plain `writeFile(` CALLS are not providers and are deliberately not matched.
    const re = /writeFile:\s*(?:async\s*)?\(\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      if (!/\bbase\b/.test(m[1])) {
        const line = src.slice(0, m.index).split("\n").length;
        offenders.push(`${path.relative(SRC, f)}:${line}`);
      }
    }
  }
  expect(offenders).toEqual([]);
});
