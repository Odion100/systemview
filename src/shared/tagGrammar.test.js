// THE TRANSLATOR'S CONTRACT: line-preserving, registered-names-only, computed fences, jams stay
// visible, the quote trap refused, untouched sources returned IDENTICAL. The host twin runs the
// same fixtures in autobot's tests plus a byte-equality check between the two copies.
import fs from "fs";
import path from "path";
import { tagsToFences, fencesToTags, NAMES } from "./tagGrammar";

const TAG_DOC = [
  "# Title",
  "",
  '<report id="R" as="planning"/>',
  "",
  '<decision label="The pick" id="d-1" state="decided" by="odion">',
  "Why it landed.",
  '<question label="open fork" id="q-1">',
  "body",
  "</question>",
  "</decision>",
  "",
  '<task id="t1">Wire the counts</task>',
].join("\n");

const COLON_DOC = [
  "# Title",
  "",
  "::report{id=R as=planning}",
  "",
  "::::decision[The pick]{id=d-1 state=decided by=odion}",
  "Why it landed.",
  ":::question[open fork]{id=q-1}",
  "body",
  ":::",
  "::::",
  "",
  "::task[Wire the counts]{id=t1}",
].join("\n");

describe("tagsToFences", () => {
  test("the whole shape: leaves, nested containers, computed colon counts", () => {
    expect(tagsToFences(TAG_DOC)).toBe(COLON_DOC);
  });

  test("LINE-PRESERVING — one tag line is one directive line", () => {
    expect(tagsToFences(TAG_DOC).split("\n")).toHaveLength(TAG_DOC.split("\n").length);
  });

  test("NO TAGS, NO TOUCH — an untouched source comes back identical (===)", () => {
    expect(tagsToFences(COLON_DOC)).toBe(COLON_DOC);
    const prose = "just prose\nwith a < sign and `::task[x]` in code";
    expect(tagsToFences(prose)).toBe(prose);
  });

  test("an unknown tag is inert text — never a general HTML door", () => {
    const src = "<div>\n<widget id=\"w\"/>\n</div>";
    expect(tagsToFences(src)).toBe(src);
  });

  test("an unclosed tag stays visible text instead of jamming", () => {
    const src = '<decision label="never closes" id="d-9">\nbody';
    expect(tagsToFences(src)).toBe(src);
  });

  test("a mismatched closer leaves both sides as text", () => {
    const src = '<decision id="d">\n</question>';
    expect(tagsToFences(src)).toBe(src);
  });

  test("tags inside code fences are examples, not structure", () => {
    const src = ["```", '<task id="t1">in a code block</task>', "```"].join("\n");
    expect(tagsToFences(src)).toBe(src);
  });

  test("the quote trap is REFUSED, never sprung — a literal double quote cannot reach the bag", () => {
    const src = "<task id='t1' note='say \"hi\"'>x</task>";
    expect(tagsToFences(src)).toBe(src); // one such value once deleted 22 claim blocks
  });

  test("a tag container wrapping an existing colon fence still lands outer-longer-than-inner", () => {
    const src = ['<decision id="d-2">', ":::question[q]{id=q-2}", "body", ":::", "</decision>"].join("\n");
    const out = tagsToFences(src).split("\n");
    expect(out[0]).toBe("::::decision{id=d-2}");
    expect(out[4]).toBe("::::");
  });

  test("attribute values with spaces are quoted in the bag", () => {
    expect(tagsToFences('<task id="t1" note="two words">x</task>')).toBe('::task[x]{id=t1 note="two words"}');
  });
});

describe("the inline pass — a tag inside a sentence is the LINK form", () => {
  test("a self-closing tag and a paired tag in prose become inline directives (one colon)", () => {
    expect(tagsToFences('See the <file src="notes.md">spec</file> and the <ns>Math.add</ns> chip.')).toBe(
      "See the :file[spec]{src=notes.md} and the :ns[Math.add] chip."
    );
  });

  // THESE TWO ASSERTED A BUG, AND IT REACHED HIS SCREEN. A LABELLESS INLINE DIRECTIVE RENDERS AS
  // RAW TEXT: the chat's matcher is `/:(report|file|ns|ui)\[…\]/` (chatLinks.js LINKISH) and it
  // REQUIRES the bracketed label, so `:ns{ref=Math.add}` matches nothing and the source lands as
  // prose. Measured 2026-12-13 on three `<commit sha="…"/>` written in one sentence. So the inline
  // pass now refuses a labelless tag and leaves it visible as itself — a `<file src="x.md"/>` that
  // shows up as `<file src="x.md"/>` tells the author what is wrong; `:file{src=x.md}` does not.
  test("a labelless inline tag stays a VISIBLE TAG — there is no labelless inline form to translate into", () => {
    expect(tagsToFences('Open <file src="x.md"/> now.')).toBe('Open <file src="x.md"/> now.');
    expect(tagsToFences('A <ns ref="Math.add"/> chip.')).toBe('A <ns ref="Math.add"/> chip.');
  });

  test("position still decides kind — the same tag ALONE on its line is the leaf", () => {
    expect(tagsToFences('<file src="x.md"/>')).toBe("::file{src=x.md}");
  });

  // Only four names have an inline form at all. A registered name with no inline form, written
  // mid-sentence, is the case that put `:commit{sha=…}` on screen as text three times.
  test("a registered name with NO inline form stays a visible tag mid-sentence", () => {
    const src = 'Three landed: <commit sha="c1ecb5fc"/> and <commit sha="ba12b8f9"/>.';
    expect(tagsToFences(src)).toBe(src);
    expect(tagsToFences('<commit sha="c1ecb5fc"/>')).toBe("::commit{sha=c1ecb5fc}");
  });

  test("backtick spans are quoted speech — an example never translates", () => {
    const src = 'Write `<file src="x"/>` to link a file.';
    expect(tagsToFences(src)).toBe(src);
  });

  test("an unknown inline tag stays text", () => {
    const src = "A <widget id=\"w\"/> in prose.";
    expect(tagsToFences(src)).toBe(src);
  });

  test("inline round trip — colon prose → tags → the same colon prose", () => {
    const colon = "See the :file[spec]{src=notes.md} and :ns[Math.add] chip.";
    expect(tagsToFences(fencesToTags(colon))).toBe(colon);
  });

  // THE SETTLE IS fencesToTags(tagsToFences(src)), so the inverse must be gated the same way or a
  // sweep converts a working `:commit{sha=…}` into a tag the read pass no longer translates —
  // breaking a block that renders today.
  test("the inverse is gated identically — an inline directive with no tag form is left alone", () => {
    const colon = "Three landed: :commit{sha=c1ecb5fc} and :file[src/x.js] too.";
    expect(fencesToTags(colon)).toContain(":commit{sha=c1ecb5fc}");
    expect(tagsToFences(fencesToTags(colon))).toBe(tagsToFences(colon));
  });

  test("a bare :word in prose never becomes a tag — ratios, times, emoticons are safe", () => {
    const src = "At 10:30 the ratio was 1:2 :shrug";
    expect(fencesToTags(src)).toBe(src);
  });
});

describe("fencesToTags — the sweep's inverse", () => {
  test("round trip: colon → tag → colon survives exactly", () => {
    const tags = fencesToTags(COLON_DOC);
    expect(tagsToFences(tags)).toBe(COLON_DOC);
  });

  test("a bare leaf self-closes; a labelled leaf carries its label as the body", () => {
    expect(fencesToTags("::claims")).toBe("<claims/>");
    expect(fencesToTags("::task[Wire it]{id=t1}")).toBe('<task id="t1">Wire it</task>');
  });

  test("unregistered directives stay as they are", () => {
    const src = ":::mystery[x]\nbody\n:::";
    expect(fencesToTags(src)).toBe(src);
  });
});

describe("the emitter refuses what the reader cannot read back", () => {
  // THIS TEST ONCE PINNED THE READER'S LIMITATION AND NOW PINS THE SYMMETRY. On 2026-12-12 a `<` or
  // `>` in an attr value made the whole tag line unreadable, so the emitter refused to write one and
  // the line stayed colon. The reader learned the quote-aware walk on 2026-12-13 — and leaving the
  // emitter's refusal in place after that was not caution but a MUTATION, because the watcher's
  // settle is `fencesToTags(tagsToFences(src))`: a tag the reader could suddenly read and the
  // emitter still would not write came back as colons, and the save meant to preserve the canonical
  // form is what rewrote it. What the emitter must still refuse is the `"` alone, which has no
  // escape in this grammar.
  test("an attr value holding < or > now travels BOTH ways — the settle is a fixed point", () => {
    const line = '::decision[x]{id=d1 chose="until: run:<source> ends it"}';
    const tag = fencesToTags(line);
    expect(tag).toBe('<decision id="d1" chose="until: run:<source> ends it">x</decision>');
    expect(tagsToFences(tag)).toBe(line); // the reader reads back exactly what the emitter wrote
    expect(fencesToTags(tagsToFences(tag))).toBe(tag); // and the settle leaves the document alone
  });

  test("a literal double quote still stays COLON — this grammar has no escape for it", () => {
    const line = ':::claim[x]{id=c9 note=\'he said "no"\'}\nbody\n:::';
    expect(fencesToTags(line)).toBe(line);
  });
});

describe("the name set", () => {
  test("NAMES carries exactly the window registry's block names — a block added there must land here", () => {
    // the registry drags the whole render tree (react-markdown ESM) into jest if imported, so the
    // keys are read off its SOURCE — the runSpec.parity pattern. A null match means the registry's
    // shape moved and this check stopped seeing anything, which must fail loudly, not pass forever.
    const src = fs.readFileSync(path.join(__dirname, "../atoms/Markdown/registry.js"), "utf8");
    const keys = [...src.matchAll(/^  ([a-z][a-z0-9]*): \{/gm)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(30);
    expect([...NAMES].sort()).toEqual([...new Set(keys)].sort());
  });
});
