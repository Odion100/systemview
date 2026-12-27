/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/render-result-naming-convention --
   B'S ANATOMY *IS* ITS PARTS. What this file checks is that the row has a word, a reach badge, three
   paragraphs in one order and an address printed last — parts with no accessible role of their own,
   which is exactly what these rules forbid reaching for. They are right about a behaviour test and
   wrong about a presentational module judged on the shape it renders; the folder's other suites
   reach the same way for the same reason. */
import React from "react";
import { render, fireEvent } from "@testing-library/react";
import ExplainerB, { Press, Row } from "./ExplainerB";

// VARIATION B'S ANATOMY, NOT ITS PROSE.
//
// `Row` is rendered DIRECTLY off a hand-built `facts` object — the contract in this folder's README
// says the row states a reading it is handed rather than one it re-reads, so the row is testable
// without a hub, a door or a mounted panel, and these cases pin the part that would otherwise ship
// inert: a badge, a reach, a sentence, and an ADDRESS, for every id the rail can press.
//
// The SENTENCES are deliberately not frozen. They are what he is converging on by eye across three
// variations, and a wording-locked test makes the three expensive to compare — which is the one
// thing this slice must not do. What is pinned is the shape (four lines, in order), the reach each
// control claims, and the two facts a reach claim is worth nothing without: that Δ and λ name the
// file they write, and that every row ends on an address.

const NOW = 1798147076635;
const MIN = 60000;

const FACTS = {
  slot: "systemview-test",
  windowLabel: "all",
  paths: false,
  draw: "curve",
  maxDelta: 25,
  lambda: 3,
  doorP: null,
  doorPAt: null,
  doorPFresh: false,
  doorPUsable: false,
  now: NOW,
};

const row = (id, facts = {}, props = {}) => {
  const r = render(<Row id={id} facts={{ ...FACTS, ...facts }} caretX={null} onClose={() => {}} {...props} />);
  return { ...r, el: r.container.querySelector(".lt-reachrow") };
};

// THE FIVE CONTROLS THE RAIL CAN PRESS, and `now @`'s two states — one id, two reaches, because the
// rail renders a measured reading in delta and a hand dial everywhere else. Each case names the
// reach it must claim: the badge is this variation's headline, and a row claiming the wrong reach is
// worse than a row with no badge at all.
const CASES = [
  ["since", {}, "view"],
  ["records", { paths: true }, "view"],
  ["mdelta", { draw: "delta" }, "system"],
  ["lambda", { draw: "curve" }, "system"],
  ["pnow", { draw: "delta", doorP: 0.61, doorPAt: NOW - 5 * MIN, doorPFresh: true }, "agent"],
  ["pnow", { draw: "curve", doorP: null }, "browser"],
];

describe("variation B — the reach badge and the address", () => {
  it.each(CASES)("%s (%#) opens a row that claims its reach and ends on an address", (id, facts, reach) => {
    const { el } = row(id, facts);
    expect(el).toBeTruthy();
    expect(el.id).toBe("lt-reachrow");
    expect(el.getAttribute("role")).toBe("note");
    expect(el.getAttribute("data-control")).toBe(id);
    // THE REACH, in the attribute, in the row's own modifier, and on the badge — one fact said three
    // ways because three different things read it: a test, the stylesheet, and the eye.
    expect(el.getAttribute("data-reach")).toBe(reach);
    expect(el.className).toContain(`lt-reachrow--${reach}`);
    expect(el.querySelector(`.lt-reachrow__badge--${reach}`)).toBeTruthy();
  });

  it.each(CASES)("%s (%#) carries B's four lines, in B's order", (id, facts) => {
    const { el } = row(id, facts);
    // WORD + BADGE in the head, then what it is, then what the reach means, then where the setting
    // lives. The order is the anatomy — a reader learns it once and then reads only the badge.
    const word = el.querySelector(".lt-reachrow__head .lt-reachrow__word");
    const badge = el.querySelector(".lt-reachrow__head .lt-reachrow__badge");
    const what = el.querySelector(".lt-reachrow__what");
    const means = el.querySelector(".lt-reachrow__reach");
    const where = el.querySelector(".lt-reachrow__where");
    [word, badge, what, means, where].forEach((n) => {
      expect(n).toBeTruthy();
      expect(n.textContent.trim().length).toBeGreaterThan(0);
    });
    // The three paragraphs are siblings in that order, so the row cannot be assembled upside down.
    expect([...el.querySelectorAll("p")].map((p) => p.className)).toEqual([
      "lt-reachrow__what",
      "lt-reachrow__reach",
      "lt-reachrow__where",
    ]);
    // THE ADDRESS IS THE PROOF — every row ends on one, including the rows whose answer is nowhere.
    const address = where.querySelector("code");
    expect(address).toBeTruthy();
    expect(address.textContent.trim().length).toBeGreaterThan(0);
  });

  it("the two dials that write the machine name the file they write", () => {
    const d = row("mdelta", { draw: "delta" }).el;
    const l = row("lambda", { draw: "curve" }).el;
    [d, l].forEach((el) => {
      expect(el.getAttribute("data-reach")).toBe("system");
      expect(el.querySelector(".lt-reachrow__where code").textContent).toContain("staleness.json");
      expect(el.querySelector(".lt-reachrow__where code").textContent).toContain("Agent.staleness");
    });
  });

  it("now @'s two states differ by their badge and their address, not by their shape", () => {
    const measured = row("pnow", { draw: "delta", doorP: 0.61, doorPAt: NOW - 5 * MIN, doorPFresh: true }).el;
    const dial = row("pnow", { draw: "curve", doorP: null }).el;
    expect(measured.getAttribute("data-reach")).toBe("agent");
    expect(dial.getAttribute("data-reach")).toBe("browser");
    // The measured reading is one agent's — the row says whose, because "this agent" means nothing
    // to someone looking at four panels.
    expect(measured.querySelector(".lt-reachrow__where").textContent).toContain("systemview-test");
    // The dial's address is the browser key, which is the asymmetry this variation exists to show:
    // two dials, one writes the machine and one writes a key nothing else reads.
    expect(dial.querySelector(".lt-reachrow__where code").textContent).toContain("sv-loaded-context-pnow");
    expect(measured.querySelector(".lt-reachrow__word").textContent).toBe(dial.querySelector(".lt-reachrow__word").textContent);
  });

  it("the row states the reading it was handed, so it cannot disagree with the rail", () => {
    expect(row("since", { windowLabel: "24h" }).el.textContent).toContain("24h");
    expect(row("mdelta", { draw: "delta", maxDelta: 7 }).el.textContent).toContain("7");
    expect(row("lambda", { lambda: 4.5 }).el.textContent).toContain("4.5");
    expect(row("pnow", { draw: "delta", doorP: 0.61, doorPAt: NOW - 5 * MIN }).el.textContent).toContain("61%");
  });

  it("an id this variation has nothing to say for opens nothing at all", () => {
    // `draw` has no word on the rail to press and `tokens` left the rail with the revert — neither
    // one gets an empty row with a badge on it.
    expect(render(<Row id="draw" facts={FACTS} caretX={null} />).container.innerHTML).toBe("");
    expect(render(<Row id="tokens" facts={FACTS} caretX={null} />).container.innerHTML).toBe("");
    expect(render(<Row id={null} facts={FACTS} caretX={null} />).container.innerHTML).toBe("");
  });

  it("a row with no facts at all still renders rather than throwing", () => {
    const { container } = render(<Row id="since" caretX={null} />);
    expect(container.querySelector(".lt-reachrow")).toBeTruthy();
  });

  it("the caret is drawn when it was measured and not drawn when it was not", () => {
    const none = row("since", {}, { caretX: null }).el;
    expect(none.querySelector(".lt-reachrow__caret")).toBeNull();
    expect(none.getAttribute("style")).toBeNull();
    const at = row("since", {}, { caretX: 212 }).el;
    expect(at.querySelector(".lt-reachrow__caret")).toBeTruthy();
    expect(at.getAttribute("style")).toContain("212px");
  });

  it("the × closes it, and so does escape", () => {
    const onClose = jest.fn();
    const { el } = row("since", {}, { onClose });
    fireEvent.click(el.querySelector(".lt-reachrow__close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    // Any other key is a key he pressed while working, not a dismissal.
    fireEvent.keyDown(window, { key: "a" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("the press keeps the control's word a word and bolts the glyph on beside it", () => {
    const { container } = render(
      <Press id="mdelta" open={false} onPress={() => {}} className="lt-lambda__word" title="t">
        Δ
      </Press>,
    );
    expect(container.querySelector(".lt-lambda__word").textContent).toBe("Δ");
    const press = container.querySelector("[data-control='mdelta']");
    expect(press.tagName).toBe("BUTTON");
    expect(press.getAttribute("aria-controls")).toBe("lt-why-slot");
    expect(press.getAttribute("aria-expanded")).toBe("false");
    // TINTED BY REACH AT REST — the glance, before anybody presses anything. The tint rides a class
    // and a data attribute, and the reach rides the accessible name too, because the tint is exactly
    // the half a screen reader cannot have.
    expect(press.getAttribute("data-reach")).toBe("system");
    expect(press.className).toContain("lt-reach-press--system");
    expect(press.getAttribute("aria-label")).toContain("system-wide");
  });

  it("a press reports its own id once, and says so while its row is open", () => {
    const onPress = jest.fn();
    const { container, rerender } = render(
      <Press id="since" open={false} onPress={onPress} className="lt-windows__word">
        since
      </Press>,
    );
    fireEvent.click(container.querySelector("[data-control='since']"));
    expect(onPress).toHaveBeenCalledWith("since");
    rerender(
      <Press id="since" open onPress={onPress} className="lt-windows__word">
        since
      </Press>,
    );
    const press = container.querySelector("[data-control='since']");
    expect(press.getAttribute("aria-expanded")).toBe("true");
    expect(press.className).toContain("lt-reach-press--on");
  });

  it("now @'s press goes untinted, because the press is handed no facts to tint from", () => {
    const { container } = render(
      <Press id="pnow" open={false} onPress={() => {}} className="lt-lambda__word">
        now @
      </Press>,
    );
    const press = container.querySelector("[data-control='pnow']");
    expect(press.getAttribute("data-reach")).toBeNull();
    expect(press.className).not.toContain("lt-reach-press--");
  });

  it("the module exports exactly what the switch registers it by", () => {
    expect(ExplainerB.label).toBe("B");
    expect(ExplainerB.Press).toBe(Press);
    expect(ExplainerB.Row).toBe(Row);
  });
});
