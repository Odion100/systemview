// RFC-080 c-compile-on-the-fly (compile half) — a component written against the library compiles
// in-process to a mountable ES module, with React and the library kept external (the window
// provides them), and a bad source answers with a legible reason rather than a thrown stack.

const assert = require("node:assert");
const { test, describe } = require("node:test");
const { compileComponent } = require("./compileComponent");

const SRC = `
  import { defineReactComponent } from "sv-lib";
  import React from "react";
  function Hello({ who }) { return React.createElement("p", { className: "hi" }, "hi " + (who || "world")); }
  defineReactComponent("sv-hello", Hello, { observed: ["who"] });
`;

describe("compileComponent — in-process compile of an agent-written component", () => {
  test("compiles JSX source to an ES module and registers the tag", async () => {
    const r = await compileComponent({ source: SRC });
    assert.equal(r.ok, true, r.error);
    assert.match(r.js, /sv-hello/, "the tag registration survives the compile");
    assert.match(r.js, /defineReactComponent/, "the library call is preserved");
  });

  test("keeps react / react-dom / sv-lib EXTERNAL — no second runtime bundled", async () => {
    const r = await compileComponent({ source: SRC });
    assert.equal(r.ok, true, r.error);
    // External means they remain IMPORTS, not inlined definitions.
    assert.match(r.js, /from\s*"react"/, "react stays an import");
    assert.match(r.js, /from\s*"sv-lib"/, "the library stays an import");
    // A bundled React would be thousands of bytes; an external-only module is tiny.
    assert.ok(r.js.length < 4000, `expected a small module, got ${r.js.length} bytes`);
  });

  test("transforms JSX syntax (not only React.createElement calls)", async () => {
    const r = await compileComponent({ source: `import React from "react"; export const X = () => <div className="x">hi</div>;` });
    assert.equal(r.ok, true, r.error);
    assert.match(r.js, /React\.createElement/, "JSX became React.createElement");
  });

  test("answers a syntax error with a legible reason and a line, not a thrown stack", async () => {
    const r = await compileComponent({ source: `import React from "react"; const broken = (<div>oops</div` });
    assert.equal(r.ok, false);
    assert.equal(typeof r.error, "string");
    assert.match(r.error, /line \d+/, "the error names where it failed");
  });

  test("bundled mode is self-contained — the boundary and React are bundled IN, not imported", async () => {
    const r = await compileComponent({ source: SRC, bundled: true });
    assert.equal(r.ok, true, r.error);
    assert.match(r.js, /sv-hello/, "the tag registration survives");
    // Self-contained: no leftover bare imports of react / the library — they are inlined.
    assert.doesNotMatch(r.js, /from\s*"react"/, "react is bundled, not left an import");
    assert.doesNotMatch(r.js, /from\s*"sv-lib"/, "the library is bundled, not left an import");
    // And it is substantial because it carries its own runtime (vs the tiny external module).
    assert.ok(r.js.length > 50000, `expected a self-contained bundle carrying React, got ${r.js.length} bytes`);
  });

  test("refuses empty or non-string source rather than compiling nothing", async () => {
    assert.equal((await compileComponent({ source: "" })).ok, false);
    assert.equal((await compileComponent({})).ok, false);
    assert.equal((await compileComponent({ source: 42 })).ok, false);
  });
});
