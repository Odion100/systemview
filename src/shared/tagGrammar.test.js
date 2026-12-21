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

  // A LABEL IS NO LONGER REQUIRED, AND THE REASON THE OLD REFUSAL EXISTED IS THE REASON IT COULD GO.
  // It refused because a labelless directive rendered as RAW TEXT — `LINKISH` in chatLinks.js was
  // `/:(report|file|ns|ui)\[…\]/` and the bracket was mandatory, so `:file{src=x.md}` matched nothing
  // and the source landed as prose. Both halves of that are fixed (2026-12-18): LINKISH accepts every
  // registered name with the label OPTIONAL, and a chip with no label takes its text from the most
  // identifying attribute it carries. So the honest translation now exists and the pass makes it.
  test("a labelless inline tag translates — the chip takes its text from the bag", () => {
    expect(tagsToFences('Open <file src="x.md"/> now.')).toBe("Open :file{src=x.md} now.");
    expect(tagsToFences('A <ns ref="Math.add"/> chip.')).toBe("A :ns{ref=Math.add} chip.");
  });

  // NEITHER a label nor a bag is still a refusal, and it is the one the old doctrine was really
  // about: a chip with no subject draws a blank, which is what this whole seam replaces.
  test("a tag carrying neither label nor attribute stays text — a chip needs a subject", () => {
    expect(tagsToFences("A bare <task/> here.")).toBe("A bare <task/> here.");
  });

  test("position still decides kind — the same tag ALONE on its line is the leaf", () => {
    expect(tagsToFences('<file src="x.md"/>')).toBe("::file{src=x.md}");
  });

  // EVERY registered name has an inline form now — the gate is the registry, as it was before the
  // 2026-12-13 narrowing, except that this time there is a chip behind it. `INLINE_NAMES` keeps the
  // narrower job of naming the four whose own component IS the chip.
  test("a registered name with no chip of its own still translates mid-sentence — it degrades, it does not break", () => {
    expect(tagsToFences('Three landed: <commit sha="c1ecb5fc"/> and <commit sha="ba12b8f9"/>.')).toBe(
      "Three landed: :commit{sha=c1ecb5fc} and :commit{sha=ba12b8f9}."
    );
    expect(tagsToFences('A <test>TestService.CLI.probe</test> proves it.')).toBe(
      "A :test[TestService.CLI.probe] proves it."
    );
    // and position still decides: the same tag alone on its line is the leaf it always was
    expect(tagsToFences('<commit sha="c1ecb5fc"/>')).toBe("::commit{sha=c1ecb5fc}");
  });

  // HIS ASK, the other half of it: *"something that makes it a link or embedding definitively."*
  // Position is still the default and `render=` is the override, read by the RENDERER (SvBlock) in
  // both directions — so the grammar's only job is to carry the attribute through intact.
  test("render= survives the translation in both positions, which is all the grammar owes it", () => {
    expect(tagsToFences('<file src="x.js" render="link">the spec</file>')).toBe(
      "::file[the spec]{src=x.js render=link}"
    );
    expect(tagsToFences('Read <file src="x.js" render="embed">the spec</file> now.')).toBe(
      "Read :file[the spec]{src=x.js render=embed} now."
    );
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

  // THE SETTLE IS fencesToTags(tagsToFences(src)), and with every name converting, the hazard moved.
  // Mid-sentence there is none — position reads a one-colon directive and a mid-sentence tag the
  // same way. ALONE ON ITS LINE there is: the directive renders as a chip and the tag it becomes
  // would be read back as the LEAF, so a save would quietly promote a chip into a full block.
  // `render="link"` is written onto exactly that case, which is what the attribute is FOR.
  test("the inverse converts every name now, and mid-sentence needs no pin", () => {
    const colon = "Three landed: :commit{sha=c1ecb5fc} and :file[src/x.js] too.";
    expect(fencesToTags(colon)).toBe('Three landed: <commit sha="c1ecb5fc"/> and <file>src/x.js</file> too.');
    expect(fencesToTags(colon)).not.toContain("render=");
    expect(tagsToFences(fencesToTags(colon))).toBe(tagsToFences(colon));
  });

  test("a whole-line chip is PINNED rather than promoted to a leaf, and the pin is a fixed point", () => {
    const settle = (s) => fencesToTags(tagsToFences(s));
    expect(settle(":commit{sha=c1ecb5fc}")).toBe('<commit sha="c1ecb5fc" render="link"/>');
    expect(settle(settle(":commit{sha=c1ecb5fc}"))).toBe('<commit sha="c1ecb5fc" render="link"/>');
    // the pinned tag reads back as a LEAF carrying render=link — the renderer is what demotes it,
    // so the rendering survives even though the spelling changed
    expect(tagsToFences('<commit sha="c1ecb5fc" render="link"/>')).toBe("::commit{sha=c1ecb5fc render=link}");
  });

  test("an INDENTED chip is not pinned — a leaf does not parse at an indent, so the grammar already answers", () => {
    const src = '- a list item\n  <file src="x.js">the spec</file>\n';
    expect(fencesToTags(tagsToFences(src))).toBe(src);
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

// A ONE-LINE BLOCK HOLDING A CHIP. His report, 2026-12-19: a one-line `<callout>` wrapping a
// `<file>` chip reached the page as raw tag source. The body becomes the bracket label and a nested
// TAG cannot ride in one — but its inline DIRECTIVE can, because micromark parses a label with
// balanced brackets into children (a nested `file` textDirective, verified against remark-directive
// itself). So the inner tag is translated first and only what is LEFT is judged.
describe("a one-line block carrying a chip in its body", () => {
  const one = (line) => tagsToFences(line);

  it("carries a nested file chip into the label instead of staying raw source", () => {
    const out = one("<callout>at <file>src/App.js</file> here</callout>");
    expect(out).toBe("::callout[at :file[src/App.js] here]");
    expect(out).not.toContain("<file>");
    expect(out).not.toContain("<callout>");
  });

  it("keeps the outer block's own attributes beside the carried chip", () => {
    expect(one('<callout tone="warn">see <file>a/b.js</file></callout>')).toBe(
      "::callout[see :file[a/b.js]]{tone=warn}"
    );
  });

  it("still refuses an UNBALANCED bracket, which really would end the label early", () => {
    const out = one("<callout>a stray ] bracket</callout>");
    expect(out).toContain("]");
    expect(out).not.toBe("::callout[a stray ] bracket]");
  });

  it("is unchanged for a plain one-line body — the common case keeps its old reading", () => {
    expect(one("<callout>just words</callout>")).toBe("::callout[just words]");
  });

  it("leaves a body holding an UNREGISTERED tag as text, so a jam stays visible", () => {
    const out = one("<callout>a <nonsense>thing</nonsense> here</callout>");
    expect(out).toContain("<nonsense>");
  });

  it("is still line-preserving — one tag line in, one directive line out", () => {
    const src = ["before", "<callout>at <file>x.js</file> here</callout>", "after"].join("\n");
    expect(tagsToFences(src).split("\n")).toHaveLength(3);
  });
});

// A CLOSER AT THE END OF A PROSE LINE. The opener has always accepted trailing text — it becomes
// the label — and the closer never did, so a block written the way HTML allows reached the page as
// literal source. The reading spends the BLANK LINE below the closer rather than inserting one,
// because a press writes back by line number.
describe("a closing tag at the end of a prose line", () => {
  const lines = (s) => tagsToFences(s).split("\n");

  it("closes the container, spending the blank line below it", () => {
    const src = [
      "<callout>Two findings, neither mine to close quietly:",
      "",
      "One-line fix, deliberately not made quietly.</callout>",
      "",
      "Also answered in passing.",
    ].join("\n");
    expect(lines(src)).toEqual([
      ":::callout[Two findings, neither mine to close quietly:]",
      "",
      "One-line fix, deliberately not made quietly.",
      ":::",
      "Also answered in passing.",
    ]);
  });

  it("is line-preserving, which is the whole reason it spends a blank instead of inserting", () => {
    const src = "<callout>lead\n\nbody\n\ntail.</callout>\n\nafter";
    expect(lines(src)).toHaveLength(src.split("\n").length);
  });

  it("stays text when there is no blank line below it to spend", () => {
    const src = "<callout>lead\n\ntail.</callout>\nimmediately after";
    expect(tagsToFences(src)).toBe(src);
  });

  it("carries a chip that sits in the trailing sentence", () => {
    const src = '<callout>lead\n\nsee <file src="a.js">the file</file> here.</callout>\n';
    const out = tagsToFences(src);
    expect(out).toContain(":file[the file]{src=a.js}");
    expect(out).not.toContain("</callout>");
  });

  it("refuses a second closer that opens nothing — two closers need two lines", () => {
    const src = '<decision id="d">lead\n\ntail.</callout></decision>\n';
    expect(tagsToFences(src)).toBe(src);
  });

  it("does not steal a ONE-LINE LEAF sitting inside an open container as its closer", () => {
    // Measured on RFC-075: read as a trailing closer, this line closed the claim three above it and
    // silently merged two claims. A line that opens a registered block belongs to the opener.
    const src = [
      '<claim id="c4">Container lead.',
      "",
      '<claim id="cTRY">A disposable claim</claim>',
      "",
      "more body",
      "",
      "</claim>",
    ].join("\n");
    const out = lines(src);
    expect(out[2]).toBe("::claim[A disposable claim]{id=cTRY}");
    expect(out[6]).toBe(":::");
  });

  it("leaves a mismatched name as text", () => {
    const src = "<callout>lead\n\nbody.</decision>\n\n";
    expect(tagsToFences(src)).toBe(src);
  });

  it("never fires inside a code fence", () => {
    const src = "```\n<callout>lead\n\nbody.</callout>\n\n```\n";
    expect(tagsToFences(src)).toBe(src);
  });
});

// THE FILE MUST STAY TEXT. One NUL byte written into it made `file` report "data" and made the
// shimmed `grep` (ugrep -I, skip-binary) return exit 1 with no output for every search against it —
// silently, so the file read as having no matches rather than as unsearchable.
// A SELF-CLOSING TAG IS NEVER A CONTAINER. One that STARTS a line and carries prose after it
// missed the leaf branch (which wants the line to itself), found no closer, and fell through to
// the container arm — pushed onto the open-tag stack to wait for a `</commit>` that cannot exist,
// so the line was never translated and the raw source reached the page. Measured in buAPI's chat.
//
// His rule: *"any block that doesn't take content in the middle should be able to work as a
// self-closing [tag]"* — the slash says there is no body, so only POSITION is left to decide.
describe("a self-closing tag with prose after it", () => {
  it("is the chip, not an unclosed container", () => {
    expect(tagsToFences('<commit sha="b53e924" /> — the two seam claims now point at the walk.')).toBe(
      ":commit{sha=b53e924} — the two seam claims now point at the walk."
    );
  });

  it("does not care whether there is a space before the slash", () => {
    expect(tagsToFences('<commit sha="b53e924"/> — trailing text here.')).toBe(
      ":commit{sha=b53e924} — trailing text here."
    );
  });

  // The two positions that already worked, kept here so the fix cannot be made by breaking them.
  it("alone on its line it is still the leaf", () => {
    expect(tagsToFences('<commit sha="b53e924" />')).toBe("::commit{sha=b53e924}");
  });

  it("mid-sentence it is still the chip", () => {
    expect(tagsToFences('The fix is <commit sha="b53e924" /> and it holds.')).toBe(
      "The fix is :commit{sha=b53e924} and it holds."
    );
  });

  // A real container must keep working — the fix must not make every opener inline.
  it("a genuine opener with a label still opens a container", () => {
    expect(tagsToFences('<callout>a caveat</callout>')).toBe("::callout[a caveat]");
  });
});

describe("the source file itself", () => {
  it("holds no NUL byte", () => {
    const raw = fs.readFileSync(path.join(__dirname, "tagGrammar.js"));
    expect(raw.indexOf(0)).toBe(-1);
  });
});

// THE TWIN. The parity assertion lives in autobot's suite, which `yarn verify` does not run — so
// editing THIS copy goes green here while the host silently runs a different grammar. Measured
// 2026-12-20: the balanced() fix landed 2026-12-19 and never crossed, and the watcher settled
// documents to disk with the old reader for a day. The gate belongs on both sides of the pair.
describe("the host twin", () => {
  const TWIN = path.join(require("os").homedir(), "autobot", "electron", "markdown", "tagGrammar.cjs");
  const here = path.join(__dirname, "tagGrammar.js");

  (fs.existsSync(TWIN) ? it : it.skip)("is byte-identical to this copy", () => {
    expect(fs.readFileSync(TWIN, "utf8")).toBe(fs.readFileSync(here, "utf8"));
  });
});
