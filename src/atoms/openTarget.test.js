import fs from "fs";
import path from "path";
import { addressedTo, isAddressed, WINDOW } from "./openTarget";

// HIS REPORT, 2026-12-17: clicking a file in the floating chat's own codebase panel opened it in
// the chat AND added a tab to the window's real document strip; and the window's side navigator
// could reach into the floating chat. "Both are wrong… you could be clicking through somebody
// else's file system and then it will pop up in the floating chat of another."
//
// Measured before the fix, in a real browser: the chat's card opened, a tab appeared in the
// window's strip, and `handled` read FALSE at bubble time — because the chat marks it from a
// capture listener and the browser runs window-targeted listeners in REGISTRATION order.

describe("a dispatch says who it is for", () => {
  it("a sink takes what is addressed to it", () => {
    expect(addressedTo({ to: "inst-abc" }, "inst-abc")).toBe(true);
    expect(addressedTo({ to: WINDOW }, WINDOW)).toBe(true);
  });

  it("and leaves alone what is addressed to somebody else", () => {
    // the cross-chat leak: another project's chat must not take this
    expect(addressedTo({ to: "inst-abc" }, "inst-xyz")).toBe(false);
    // the tab that appeared in the window's strip
    expect(addressedTo({ to: "inst-abc" }, WINDOW)).toBe(false);
    // the side navigator reaching into the chat, the same bug from the other side
    expect(addressedTo({ to: WINDOW }, "inst-abc")).toBe(false);
  });

  it("an UNADDRESSED detail is still everybody's — chips and blocks are unchanged", () => {
    expect(addressedTo({ path: "a.js" }, WINDOW)).toBe(true);
    expect(addressedTo({ path: "a.js" }, "inst-abc")).toBe(true);
    expect(addressedTo({}, "anything")).toBe(true);
    expect(addressedTo(null, "anything")).toBe(true);
  });

  it("says whether an address was given at all, so a sink can skip its guesswork", () => {
    expect(isAddressed({ to: "inst-abc" })).toBe(true);
    expect(isAddressed({ path: "a.js" })).toBe(false);
    expect(isAddressed(null)).toBe(false);
  });
});

// THE WIRING IS THE CLAIM. A helper nobody calls fixes nothing, and jsdom cannot catch the
// ordering bug underneath this — it disagrees with Chrome about listener order at the target —
// so the guard is that each surface is wired to the right address.
describe("every sink and every surface-owned dispatch is wired", () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

  it("the window's centre pane answers to the window", () => {
    const f = read("pages/SystemView/SystemView.js");
    expect(f).toContain('from "../../atoms/openTarget"');
    expect(f).toMatch(/addressedTo\(d,\s*WINDOW\)/);
  });

  it("the window's side doc panel answers to the window", () => {
    const f = read("organisms/DocPanel/useOpenedFile.js");
    expect(f).toMatch(/addressedTo\(d,\s*WINDOW\)/);
  });

  it("the floating chat answers to its own instance", () => {
    const f = read("organisms/AgentChat/AgentChat.js");
    expect(f).toMatch(/addressedTo\(d,\s*instanceId\)/);
  });

  it("the chat's own codebase panel addresses its clicks to that chat", () => {
    const f = read("organisms/AgentChat/AgentChat.js");
    expect(f).toMatch(/to:\s*instanceId/);
    // …and only when the chat actually has a card to put a file in
    expect(f).toMatch(/const takesFiles = !inNav && !inRail && !embedded/);
  });

  it("the window's side navigator addresses its clicks to the window", () => {
    const f = read("organisms/AgentNav/AgentNav.js");
    expect(f).toMatch(/to:\s*WINDOW/);
  });
});
