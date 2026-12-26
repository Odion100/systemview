// RFC-097 slice 1 — the browser's data door. The checks are about the two things a reader can get
// wrong in a way nothing downstream would notice: dropping a field that exists, and rendering an
// unreadable registry as an empty one.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const load = () => {
  delete require.cache[require.resolve("./conceptRegistry")];
  return require("./conceptRegistry");
};

const withRegistry = (rows, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "concept-door-"));
  fs.writeFileSync(path.join(dir, "concepts.json"), JSON.stringify(rows));
  const prev = process.env.AUTOBOT_CONCEPTS;
  process.env.AUTOBOT_CONCEPTS = path.join(dir, "concepts.json");
  try {
    return fn(load());
  } finally {
    if (prev === undefined) delete process.env.AUTOBOT_CONCEPTS;
    else process.env.AUTOBOT_CONCEPTS = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const ROWS = [
  {
    id: "arc",
    scope: "system",
    label: "arc",
    body: "the objectives several agents build toward",
    why: "so goals outlive one conversation",
    docs: ["corpus:how-we-work:arcs.md#What an arc is"],
    from: ["RFC-085"],
    at: 1798130539687,
    home: "system.md",
    relations: [
      { verb: "has-part", to: "concept:objective", relationship: "the objectives are the arc's members" },
      { verb: "is-a", to: "concept:registered-document", relationship: "an arc registers by its leaf" },
    ],
  },
  { id: "objective", scope: "system", label: "objective", body: "one owned goal", relations: [] },
  {
    id: "client",
    scope: "project:systemlynx",
    label: "Client",
    body: "the consumer half",
    aliases: ["clients"],
    relations: [
      { verb: "is-a", to: "concept:system:registered-document", relationship: "crosses the ladder" },
      { verb: "documents", to: "docs/API.md", relationship: "not an edge at all" },
    ],
  },
  { id: "the-window", scope: "agent:systemview-test", label: "the window", body: "his live surface" },
];

test("every field in the record travels — including the ones that are EMPTY, because a surface cannot offer a field it was never told exists", () => {
  withRegistry(ROWS, ({ conceptRegistry, FIELDS }) => {
    const r = conceptRegistry({ scope: "system", id: "arc" });
    assert.strictEqual(r.returned, 1);
    const c = r.concepts[0];
    for (const f of FIELDS) assert.ok(f in c, `the door dropped ${f}`);
    // the five list-shaped fields normalise to arrays whether present, absent or null
    assert.deepStrictEqual(c.aliases, []);
    assert.deepStrictEqual(c.uses, []);
    assert.deepStrictEqual(c.observations, []);
    assert.deepStrictEqual(c.docs, ["corpus:how-we-work:arcs.md#What an arc is"]);
    // and the scalars that no card has ever rendered
    assert.strictEqual(c.at, 1798130539687);
    assert.strictEqual(c.home, "system.md");
    assert.strictEqual(c.scope, "system");
    // 13 became 16 deliberately: `kind`, `by` and `pointer` joined for the citizen split
    // (c-the-table-splits-by-citizen) — RFC-099's records carried them and the door dropped them.
    assert.strictEqual(FIELDS.length, 16, "sixteen fields — change this deliberately, never by accident");
  });
});

test("THE CITIZEN TRAVELS — kind, by and pointer ship, and a kindless row ships kind null, so a memory can never read as a definition downstream", () => {
  const rows = [
    { id: "claim", scope: "system", label: "claim", body: "a definition" },
    { id: "old-row", scope: "system", label: "old", body: "written before kind existed" },
    { id: "a-lesson", scope: "system", kind: "memory", by: "systemview-test", pointer: "RFCs/RFC-100.md", at: 5, body: "a dated thing somebody learned" },
    { id: "a-passage", scope: "system", kind: "chunk", body: "an edge written on a passage" },
  ];
  withRegistry(rows, ({ conceptRegistry }) => {
    const r = conceptRegistry({});
    const by = Object.fromEntries(r.concepts.map((c) => [c.id, c]));
    assert.strictEqual(by["claim"].kind, null); // the field exists and the row said nothing
    assert.strictEqual(by["old-row"].kind, null);
    assert.strictEqual(by["a-lesson"].kind, "memory");
    assert.strictEqual(by["a-lesson"].by, "systemview-test");
    assert.strictEqual(by["a-lesson"].pointer, "RFCs/RFC-100.md");
    assert.strictEqual(by["a-passage"].kind, "chunk");
    assert.ok(r.fields.includes("kind"), "the field list offers what the records carry");
  });
});

test("a relation carries its four attributes and a PRE-RESOLVED target, so walkability is honoured once here and not re-derived per consumer", () => {
  withRegistry(ROWS, ({ conceptRegistry }) => {
    const arc = conceptRegistry({ id: "arc" }).concepts[0];
    const hasPart = arc.relations.find((e) => e.verb === "has-part");
    assert.deepStrictEqual(hasPart.target, { scope: "system", id: "objective" }, "a bare address resolves in the concept's OWN scope");
    assert.strictEqual(hasPart.refused, false);
    assert.strictEqual(hasPart.why, "", "the field exists even when no author has ever filled it");

    const client = conceptRegistry({ id: "client" }).concepts[0];
    const crossing = client.relations.find((e) => e.verb === "is-a");
    assert.deepStrictEqual(crossing.target, { scope: "system", id: "registered-document" }, "a scoped address crosses the ladder");
  });
});

test("an edge pointing at something that is not a concept is REPORTED, not hidden — documentation dressed as an edge is the failure the discipline exists to kill", () => {
  withRegistry(ROWS, ({ conceptRegistry }) => {
    const client = conceptRegistry({ id: "client" }).concepts[0];
    const bad = client.relations.find((e) => e.verb === "documents");
    assert.strictEqual(bad.refused, true);
    assert.strictEqual(bad.target, null);
    assert.strictEqual(bad.to, "docs/API.md", "the offending value survives so the surface can show what was refused");
  });
});

test("scopes come back in LADDER order with their counts — the tree reads the way a lookup resolves, and nobody counts them twice", () => {
  withRegistry(ROWS, ({ conceptRegistry }) => {
    const r = conceptRegistry();
    assert.deepStrictEqual(
      r.scopes.map((s) => s.name),
      ["system", "project:systemlynx", "agent:systemview-test"],
    );
    assert.deepStrictEqual(r.scopes.map((s) => s.concepts), [2, 1, 1]);
    assert.strictEqual(r.total, 4);
    // narrowing does not change the ladder — a filtered view still knows the whole shape
    assert.strictEqual(conceptRegistry({ scope: "system" }).scopes.length, 3);
    assert.strictEqual(conceptRegistry({ scope: "system" }).returned, 2);
  });
});

test("AN UNREADABLE REGISTRY IS NOT AN EMPTY ONE — the door says which, because a browser that renders them identically is lying about one of them", () => {
  const prev = process.env.AUTOBOT_CONCEPTS;
  process.env.AUTOBOT_CONCEPTS = path.join(os.tmpdir(), "no-such-registry-" + Date.now(), "concepts.json");
  try {
    const { conceptRegistry } = load();
    const r = conceptRegistry();
    assert.strictEqual(r.reachable, false, "a missing file is UNREACHABLE");
    assert.strictEqual(r.total, 0);
    assert.deepStrictEqual(r.concepts, []);
  } finally {
    if (prev === undefined) delete process.env.AUTOBOT_CONCEPTS;
    else process.env.AUTOBOT_CONCEPTS = prev;
  }

  withRegistry([], ({ conceptRegistry }) => {
    const r = conceptRegistry();
    assert.strictEqual(r.reachable, true, "an empty registry is READABLE and empty — the other fact");
    assert.strictEqual(r.total, 0);
  });
});

test("junk in the file is an empty answer, never a throw — a hub running where no shell has ever lived behaves exactly as it does today", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "concept-door-junk-"));
  fs.writeFileSync(path.join(dir, "concepts.json"), "{not json at all");
  const prev = process.env.AUTOBOT_CONCEPTS;
  process.env.AUTOBOT_CONCEPTS = path.join(dir, "concepts.json");
  try {
    const { conceptRegistry } = load();
    assert.doesNotThrow(() => conceptRegistry());
    assert.strictEqual(conceptRegistry().reachable, false);
  } finally {
    if (prev === undefined) delete process.env.AUTOBOT_CONCEPTS;
    else process.env.AUTOBOT_CONCEPTS = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
