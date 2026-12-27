/* eslint-disable testing-library/no-container, testing-library/no-node-access --
   C'S ANATOMY *IS* ITS CLASS NAMES. What this file checks is that the row has a name, a reach
   chip, two paragraphs, a labelled second term and the address chip under them — parts with no
   accessible role of their own, which is exactly what these two rules forbid reaching for. The
   folder's other suite reaches the same way for the same reason; the rules are right about
   behaviour tests and wrong about a presentational module being judged on its parts. */
import React from "react";
import { render } from "@testing-library/react";
import { Press, Row } from "./ExplainerC";

// VARIATION C'S OWN ANATOMY, NOT ITS PROSE.
//
// `Row` is rendered DIRECTLY, with a hand-built `facts`, so these cases are about the module's
// contract and nothing above it: the rail's wiring has its own suite, and a variation that can only
// be tested through the organism cannot be swapped out for the next one.
//
// The row's SENTENCES are deliberately not pinned. They are what he is converging on by eye, and a
// test that freezes the wording makes the three variations expensive to compare, which is the one
// thing this slice must not do. So what is asserted is C's parts — the name, the reach chip, the
// two paragraphs, the labelled second term, and the ADDRESS printed last, which is C's whole wager.

const NOW = 1798147076635;
const MIN = 60000;

// Every field the contract declares, so a row reading one that was not thought about here fails
// loudly rather than rendering "undefined" into prose.
const facts = (over = {}) => ({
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
  ...over,
});

const row = (id, over) => {
  const { container } = render(<Row id={id} facts={facts(over)} caretX={null} onClose={() => {}} />);
  return container.querySelector(".lt-explain");
};

// C's anatomy, in one place: every row has all of it, and the parts carry words rather than being
// present and empty.
const anatomy = (el) => {
  expect(el).toBeTruthy();
  expect(el.getAttribute("role")).toBe("note");
  expect(el.id).toBe("lt-explain");
  const part = (sel) => {
    const n = el.querySelector(sel);
    expect(n).toBeTruthy();
    expect(n.textContent.trim().length).toBeGreaterThan(0);
    return n;
  };
  part(".lt-explain__name");
  part(".lt-reach");
  part(".lt-explain__is");
  part(".lt-explain__applies");
  part(".lt-explain__term"); // the second part is LABELLED where the first is not
  part(".lt-explain__where"); // the address, printed so the reach can be checked
  expect(el.querySelector(".lt-explain__close")).toBeTruthy();
  return el.getAttribute("data-reach");
};

describe("variation C — what it is, how it applies, and the address under both", () => {
  it("since — a view-scoped reading choice", () => {
    expect(anatomy(row("since"))).toBe("view");
    expect(row("since").getAttribute("data-ctl")).toBe("since");
  });

  it("records — also this view's, and the row says so beside the one that is not", () => {
    expect(anatomy(row("records"))).toBe("view");
    expect(row("records").getAttribute("data-ctl")).toBe("records");
  });

  it("Δ — system-wide, with the consequence sentence and the file it writes", () => {
    const el = row("mdelta", { draw: "delta" });
    expect(anatomy(el)).toBe("system");
    // THE FACT THE ROW EXISTS TO CARRY: not the wording, but the reach, the consequence sentence
    // that only a system-wide control has, and the address that lets the claim be checked.
    expect(el.querySelector(".lt-explain__also")).toBeTruthy();
    expect(el.querySelector(".lt-explain__where").textContent).toMatch(/staleness\.json/);
    expect(el.querySelector(".lt-reach--system")).toBeTruthy();
  });

  it("λ — the same file one field over, so it carries the same consequence", () => {
    const el = row("lambda");
    expect(anatomy(el)).toBe("system");
    expect(el.querySelector(".lt-explain__also")).toBeTruthy();
    expect(el.querySelector(".lt-explain__where").textContent).toMatch(/staleness\.json/);
  });

  it("expires — the store's clock, which is the same file's and says so", () => {
    // The CLOCKS rail's own id. Its facts (`expiryWindow`, `windowKnown`) are drawn on the rail
    // above; what the row owes is the reach and the address, in every state the clock can be in.
    [{ expiryWindow: 30, windowKnown: true }, { expiryWindow: 0, windowKnown: true }, { windowKnown: false }].forEach(
      (over) => {
        const el = row("expiry", over);
        expect(anatomy(el)).toBe("system");
        expect(el.querySelector(".lt-explain__where").textContent).toMatch(/staleness\.json/);
        expect(el.querySelector(".lt-explain__also")).toBeTruthy();
        expect(el.textContent).not.toMatch(/undefined/);
      }
    );
  });

  it("now @ — the MEASURED nature, which is one slot's and names it", () => {
    const el = row("pnow", { draw: "delta", doorP: 0.04, doorPAt: NOW - 40 * MIN });
    expect(anatomy(el)).toBe("agent");
    // "this agent" means nothing to someone looking at four panels, so the slot is named inside the
    // per-agent row.
    expect(el.querySelector(".lt-explain__applies").textContent).toContain("systemview-test");
  });

  it("now @ — the HAND DIAL nature, which is this browser's and nothing else's", () => {
    const el = row("pnow", { draw: "curve", doorP: null });
    expect(anatomy(el)).toBe("browser");
    expect(el.querySelector(".lt-explain__where").textContent).toMatch(/sv-loaded-context-pnow/);
    // One id, two natures — and they are different rows, not one hedged sentence.
    const measured = row("pnow", { draw: "delta", doorP: 0.04 });
    expect(measured.querySelector(".lt-explain__is").textContent).not.toBe(
      el.querySelector(".lt-explain__is").textContent
    );
  });

  it("an id C has nothing to say for opens no row at all", () => {
    // `draw` is the curve|delta switch, which has no word on the rail to press.
    const { container } = render(<Row id="draw" facts={facts()} caretX={null} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
    expect(render(<Row id="tokens" facts={facts()} caretX={null} />).container.firstChild).toBeNull();
    expect(render(<Row id={null} facts={facts()} caretX={null} />).container.firstChild).toBeNull();
  });

  it("the caret is drawn only where something was measured", () => {
    expect(row("since").querySelector(".lt-explain__caret")).toBeNull();
    const { container } = render(<Row id="since" facts={facts()} caretX={212} />);
    const caret = container.querySelector(".lt-explain__caret");
    expect(caret).toBeTruthy();
    expect(caret.style.left).toBe("212px");
  });

  it("a row survives being handed no facts at all", () => {
    const { container } = render(<Row id="records" caretX={null} />);
    expect(container.querySelector(".lt-explain")).toBeTruthy();
    expect(container.textContent).not.toMatch(/undefined/);
  });

  it("the press is the control's own word, with C's ask badge beside it", () => {
    const { container } = render(
      <Press id="mdelta" open={false} onPress={() => {}} className="lt-lambda__word" title="t">
        Δ
      </Press>
    );
    const b = container.querySelector("button");
    expect(b.getAttribute("data-control")).toBe("mdelta");
    expect(b.className).toContain("lt-lambda__word"); // the rail's own class is kept, not replaced
    expect(b.className).toContain("lt-explain-press");
    expect(b.getAttribute("aria-expanded")).toBe("false");
    expect(b.getAttribute("aria-controls")).toBe("lt-explain");
    expect(b.textContent).toContain("Δ");
    expect(b.querySelector(".lt-explain-press__ask")).toBeTruthy();
  });
});
