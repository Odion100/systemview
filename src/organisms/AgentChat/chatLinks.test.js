import { linkRefs, collectLinks, LINK_LIMIT } from "./chatLinks";

// The panel's whole promise is ONE list, newest first, where the thing you were just sent is the
// top row. Every test here is a sentence of that promise.

const say = (text, ts) => ({ kind: "say", text, ts });
const mine = (text, ts) => ({ kind: "mine", text, ts });
const said = (text, ts, extra = {}) => ({ id: `r${ts}`, kind: undefined, from: "agent", text, ts, ...extra });
const show = (label, ts, extra = {}) => ({
  id: `s${ts}`,
  kind: "command",
  cmd: "show",
  label,
  args: { report: label, text: `# ${label}` },
  ts,
  ...extra,
});

describe("linkRefs", () => {
  it("finds every reference form the chat draws, in reading order", () => {
    const refs = linkRefs(
      "see :file[src/a.js] and :report[Nav]{project=buAPI}, [the spec](/specs/x) plus https://ex.com/y",
    );
    expect(refs.map((r) => r.kind)).toEqual(["file", "report", "link", "link"]);
    expect(refs[0].label).toBe("src/a.js");
    expect(refs[1].attrs).toBe("project=buAPI");
    expect(refs[2].href).toBe("/specs/x");
    expect(refs[3].href).toBe("https://ex.com/y");
  });

  it("is a scanner, not a renderer — prose produces nothing", () => {
    expect(linkRefs("just words, and a colon: here")).toEqual([]);
    expect(linkRefs(null)).toEqual([]);
  });

  // HIS ASK, 2026-10-05. An agent writing plain markdown writes `[label](src/thing.js)`, because it
  // is writing markdown and not this app's grammar — *"those links and files, markdown should
  // work."* It used to match nothing at all and render as literal text.
  describe("a markdown link to a PATH is a file reference", () => {
    it("reads a relative target as a file, not a route", () => {
      const [r] = linkRefs("see [the picker](src/atoms/CodeView/colorPicker.js) for why");
      expect(r.kind).toBe("file");
      expect(r.label).toBe("src/atoms/CodeView/colorPicker.js");
    });

    it("takes a bare filename and a home-relative path too", () => {
      expect(linkRefs("[detector](colorTokens.js)")[0]).toMatchObject({ kind: "file", label: "colorTokens.js" });
      expect(linkRefs("[the skill](~/.claude/skills/delegation/SKILL.md)")[0].kind).toBe("file");
    });

    it("keeps a line range attached to the path", () => {
      expect(linkRefs("[the resolver](api/index.js#L780-790)")[0].label).toBe("api/index.js#L780-790");
    });

    // The guard, and the reason it is an EXTENSION rather than a looser rule: an anchor and a
    // mailto are ordinary markdown and must stay ordinary links, or the chip steals them.
    it("leaves routes, URLs, anchors and schemes alone", () => {
      expect(linkRefs("[the spec](/specs/x)")[0]).toMatchObject({ kind: "link", href: "/specs/x" });
      expect(linkRefs("[chores](#chores)")).toEqual([]);
      expect(linkRefs("[mail him](mailto:a@b.com)")).toEqual([]);
      expect(linkRefs("[docs](https://ex.com/a.js)")[0]).toMatchObject({ kind: "link" });
    });

    it("needs an extension — a word in parentheses is not a file", () => {
      expect(linkRefs("[the lane](subs-are-hooks)")).toEqual([]);
    });

    // One identity for one file: the panel must not list the same path twice because it was written
    // two different ways in two messages.
    it("is the same row as the directive form of the same path", () => {
      const a = linkRefs(":file[src/a.js]")[0];
      const b = linkRefs("[alpha](src/a.js)")[0];
      expect(b.kind).toBe(a.kind);
      expect(b.label).toBe(a.label);
    });
  });
});

describe("collectLinks", () => {
  // THE BUG. The collector read the room's records only, and the room stopped being the
  // conversation when the session took the panel over — so the links an agent had just put on his
  // screen were in the one place it never looked.
  it("lists links from the live session, not only the room", () => {
    const out = collectLinks({
      records: [said("old :file[src/old.js]", 1000)],
      rows: [say("new :file[src/new.js]", 2000)],
    });
    expect(out.map((e) => e.label)).toEqual(["src/new.js", "src/old.js"]);
  });

  it("puts the newest thing on top whichever surface it came from", () => {
    const out = collectLinks({
      records: [said("a :file[a.js]", 1000)],
      rows: [say("b :file[b.js]", 2000), say("c :file[c.js]", 4000)],
    });
    expect(out.map((e) => e.label)).toEqual(["c.js", "b.js", "a.js"]);
  });

  it("gives every link its own row, in reading order inside one message", () => {
    const out = collectLinks({ records: [], rows: [say(":file[a.js] then :file[b.js]", 10)] });
    expect(out).toHaveLength(2);
    expect(out.map((e) => e.label)).toEqual(["a.js", "b.js"]);
  });

  it("keeps the newest mention of the same thing and drops the rest", () => {
    const out = collectLinks({
      records: [],
      rows: [say(":file[a.js]", 1000), say(":file[a.js]", 5000), say(":file[b.js]", 2000)],
    });
    expect(out.map((e) => [e.label, e.ts])).toEqual([
      ["a.js", 5000],
      ["b.js", 2000],
    ]);
  });

  it("treats the same path in two projects as two things", () => {
    const out = collectLinks({
      records: [],
      // REAL CODES, even in a fixture that does not resolve one. `systemview` stood here and is not a
      // project — `systemview-test` is — and an example is the most-copied line in any file.
      rows: [say(":file[a.js]{project=buAPI}", 1000), say(":file[a.js]{project=autobot}", 2000)],
    });
    expect(out).toHaveLength(2);
  });

  it("lists no report rows — the TV's own header is where a report is picked", () => {
    const out = collectLinks({ records: [show("Nav", 1000), show("Nav", 4000)], rows: [] });
    expect(out).toEqual([]);
  });

  it("caps the list, keeping the newest", () => {
    const rows = Array.from({ length: 40 }, (_, i) => say(`:file[f${i}.js]`, 1000 + i));
    const out = collectLinks({ records: [], rows });
    expect(out).toHaveLength(LINK_LIMIT);
    expect(out[0].label).toBe("f39.js");
    expect(collectLinks({ records: [], rows, limit: 5 })).toHaveLength(5);
  });

  it("skips what was taken off the list, and the machinery", () => {
    const out = collectLinks({
      records: [show("Gone", 1000, { hidden: true }), { kind: "system", text: ":file[x.js]", ts: 1100 }],
      rows: [
        { kind: "tool", text: ":file[tool.js]", ts: 1200 },
        { kind: "think", text: ":file[think.js]", ts: 1300 },
        mine(":file[his.js]", 1400),
      ],
    });
    expect(out.map((e) => e.label)).toEqual(["his.js"]);
  });

  it("filters on what the row actually shows", () => {
    const records = [];
    const rows = [say("about :file[src/CodebaseNav.js] and https://ex.com/nav", 2000)];
    expect(collectLinks({ records, rows, q: "nav" }).map((e) => e.label)).toEqual([
      "src/CodebaseNav.js",
      "ex.com/nav",
    ]);
    expect(collectLinks({ records, rows, q: "nothing here" })).toEqual([]);
  });

  it("survives an empty call", () => {
    expect(collectLinks()).toEqual([]);
  });
});

// EVERY REGISTERED BLOCK NAME IS A REFERENCE THE CHAT CAN SEE (2026-12-18). `LINKISH` was
// `/:(report|file|ns|ui)\[…\]/` with the bracket mandatory, which had two measured consequences:
// every other registered name written mid-sentence reached the bubble as literal source, and
// `help`/`diff` sat in `REF_BLOCKS` where the matcher could never reach either of them.
describe("the widened reference grammar", () => {
  it("sees a name the four-name matcher could never reach", () => {
    expect(linkRefs("Try :help[markdown] for the topic.")).toEqual([
      { kind: "help", label: "markdown", attrs: "" },
    ]);
  });

  it("takes a bag with NO bracket — the self-closing case that used to be untranslatable", () => {
    expect(linkRefs("The record is :commit{sha=93b970e0 project=systemview} here.")).toEqual([
      { kind: "commit", label: "", attrs: "sha=93b970e0 project=systemview" },
    ]);
  });

  it("keeps the whole bag beside a label, as it always did", () => {
    expect(linkRefs(":file[the spec]{project=buAPI}")).toEqual([
      { kind: "file", label: "the spec", attrs: "project=buAPI" },
    ]);
  });

  // `:claims{…}` must not be read as `:claim` with a stray `s` — the alternation is longest-first.
  it("a longer name wins over its own prefix", () => {
    expect(linkRefs("See :claims{met=3} and :claim[the statement].").map((e) => e.kind)).toEqual([
      "claims",
      "claim",
    ]);
  });

  // A LEAF IS NOT A REFERENCE. `::commit{…}` on its own line is the block; reading it here would
  // list the full block as a chip in the links panel.
  it("a two-colon leaf is not a chip", () => {
    expect(linkRefs("::commit{sha=93b970e0}")).toEqual([]);
  });

  it("a bare :word is still safe — ratios, times, emoticons", () => {
    expect(linkRefs("At 10:30 the ratio was 1:2 :shrug and :file is bare too")).toEqual([]);
  });

  it("plain markdown links and bare URLs are untouched by the widening", () => {
    expect(linkRefs("see [the picker](src/atoms/CodeView/colorPicker.js) and https://ex.com/x")).toEqual([
      { kind: "file", label: "src/atoms/CodeView/colorPicker.js", attrs: "" },
      { kind: "link", label: "ex.com/x", href: "https://ex.com/x" },
    ]);
  });
});
