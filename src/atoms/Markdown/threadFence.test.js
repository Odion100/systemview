import { normalizeFences, wrapLinesInThread } from "./docEdit";

// THE BUG THESE CLAIMS EXIST FOR. `api/reports.js` requires four colons on a thread opener (a
// thread holds `:::reply` blocks, so it must out-fence them). The window used to write three and
// normalize back down to three, so a thread rendered perfectly and could never be answered.

describe("a thread is born wide enough to hold a reply", () => {
  it("wraps at four colons, not three", () => {
    const out = wrapLinesInThread("a line about something\n", 1, 1);
    expect(out).toMatch(/^::::thread\{id=t1\}$/m);
    expect(out).toMatch(/^::::$/m);
  });

  it("is matched by the same rule api/reports.js uses", () => {
    const out = wrapLinesInThread("a line about something\n", 1, 1);
    const API_OPENER = /^(:{4,})thread\{id=([^}\s]+)[^}]*\}\s*$/m;
    expect(API_OPENER.test(out)).toBe(true);
  });
});

describe("normalizeFences no longer narrows an empty thread", () => {
  // The exact shape that "reverted" on RFC-072, three times.
  it("leaves a four-colon thread with no replies alone", () => {
    const src = ["::::thread{id=state}", "nothing said in it yet", "::::", ""].join("\n");
    expect(normalizeFences(src)).toBe(src);
  });

  it("widens a hand-written three-colon thread rather than trusting it", () => {
    const src = [":::thread{id=state}", "nothing said in it yet", ":::", ""].join("\n");
    expect(normalizeFences(src)).toMatch(/^::::thread\{id=state\}$/m);
  });

  // The selectivity that made this look like a haunting: a thread with a reply already computed
  // to four and survived, so only the untouched ones appeared to revert.
  it("still gives a thread holding a reply exactly four", () => {
    const src = [
      "::::thread{id=bugs}",
      "the prompt",
      ":::reply{author=you ts=1}",
      "a reply",
      ":::",
      "::::",
      "",
    ].join("\n");
    expect(normalizeFences(src)).toBe(src);
  });

  it("widens a thread further when it nests something deeper than a reply", () => {
    const src = [
      ":::thread{id=deep}",
      "::::columns",
      ":::col",
      "x",
      ":::",
      "::::",
      ":::",
      "",
    ].join("\n");
    const out = normalizeFences(src);
    expect(out).toMatch(/^:{5}thread\{id=deep\}$/m);
  });

  // The floor is per KIND — everything that is not a thread keeps the old behaviour, so this
  // change cannot quietly widen the rest of the vocabulary.
  it("leaves other containers at three", () => {
    const src = [":::callout", "a caveat", ":::", ""].join("\n");
    expect(normalizeFences(src)).toBe(src);
  });

  it("does not touch fences inside a code block", () => {
    const src = ["```md", ":::thread{id=shown}", ":::", "```", ""].join("\n");
    expect(normalizeFences(src)).toBe(src);
  });
});

// BUAPI RFC-038, 2026-12-19 — THE MARGIN CLICK WRAPPED A CLAIM AND MADE IT THE THREAD'S CHILD.
//
// buapi-38 found `<thread id="t2">` sitting between two claims with the second claim inside it and
// the reply after that claim's own `</claim>`. His question was about the claim ABOVE it. Both
// halves of the fault are pinned here: the thread went AROUND a block instead of into its fold, and
// it was written in colon form into a document that is entirely tags.
describe("a thread on a block goes inside that block's fold", () => {
  const CLAIM = [
    '<claim label="When a user cuts a clip at any point, they get the clip" id="c-clip" state="met" by="buapi">',
    '<test project="buAPI">Media.Clips.cutClip</test>',
    "Facilitators: a live broadcast",
    "</claim>",
  ].join("\n");

  it("lands INSIDE the claim, never wrapped around it", () => {
    const out = wrapLinesInThread(CLAIM, 1, 4);
    const lines = out.split("\n");
    const open = lines.findIndex((l) => /thread/.test(l));
    const claimOpen = lines.findIndex((l) => /<claim /.test(l));
    const claimClose = lines.findIndex((l) => l.trim() === "</claim>");
    expect(claimOpen).toBeLessThan(open);
    expect(open).toBeLessThan(claimClose);
    // The claim must NOT be inside the thread — that is the shape that swallowed it.
    const threadClose = lines.findIndex((l, i) => i > open && /^\s*(<\/thread>|:{3,}\s*$)/.test(l));
    expect(lines.slice(open, threadClose).some((l) => /<claim /.test(l))).toBe(false);
  });

  it("is written as a TAG, because the claim is", () => {
    const out = wrapLinesInThread(CLAIM, 1, 4);
    expect(out).toMatch(/<thread id="t1">/);
    expect(out).toMatch(/<\/thread>/);
    expect(out).not.toMatch(/::::thread\{/);
  });

  it("a COLON claim still gets a colon thread — the host decides", () => {
    const colon = [":::::claim[a statement]{id=c1}", "::test{namespace=X.y}", ":::::"].join("\n");
    const out = wrapLinesInThread(colon, 1, 3);
    expect(out).toMatch(/thread\{id=t1\}/);
    expect(out).not.toMatch(/<thread /);
  });

  // PROSE HAS NO FOLD OF ITS OWN, so wrapping is still right for it — the inside-the-fold rule
  // must not swallow the ordinary case this control was built for.
  it("plain prose is still WRAPPED, which is what the control is for", () => {
    const out = wrapLinesInThread("a line about something\nand a second line\n", 1, 2);
    const lines = out.split("\n");
    const open = lines.findIndex((l) => /thread/.test(l));
    expect(lines[open + 1]).toBe("a line about something");
  });
});
