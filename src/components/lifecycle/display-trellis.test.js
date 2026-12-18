import React from "react";
import { render } from "@testing-library/react";
import { readLifecycle } from "./shape";
import Trellis from "./display-trellis";

// What the trellis is FOR: a fork drawn as a fork. The other four put the states in a declared
// sequence, so `o1` and `o2` — alternatives running at the same time — come out looking like one
// after the other. Here they share a rank and take different lanes, and the front says both.
const arc = readLifecycle({
  states: ["approved", "o1", "o2", "settled"],
  edges: [
    { from: "approved", to: "o1", kind: "branch" },
    { from: "approved", to: "o2", kind: "branch" },
    { from: "o1", to: "settled" },
    { from: "o2", to: "settled" },
  ],
  at: ["o1", "o2"],
});

const draw = (lc) => render(React.createElement(Trellis, { lc })).container;

describe("trellis — position is read off the edges, not the declared order", () => {
  it("two states branching from one share a rank and sit in different lanes", () => {
    const c = draw(arc);
    const o1 = c.querySelector('[data-state="o1"]');
    const o2 = c.querySelector('[data-state="o2"]');
    expect(o1.getAttribute("data-rank")).toBe(o2.getAttribute("data-rank"));
    expect(o1.getAttribute("data-lane")).not.toBe(o2.getAttribute("data-lane"));
  });

  it("a merge lands past both strands rather than beside the one declared before it", () => {
    const c = draw(arc);
    expect(c.querySelector('[data-state="settled"]').getAttribute("data-rank")).toBe("2");
    expect(c.querySelector('[data-state="settled"]').getAttribute("data-lane")).toBe("0");
  });

  it("both currents light, and the front threads through both of them", () => {
    const c = draw(arc);
    expect(c.querySelectorAll(".lc-trellis__dot--at")).toHaveLength(2);
    const points = c.querySelector(".lc-trellis__front").getAttribute("points").trim().split(/\s+/);
    expect(points).toHaveLength(2);
  });

  it("a return is drawn as an edge going back, which is what lets it claim `cyclic`", () => {
    const c = draw(readLifecycle({
      states: ["plan", "build", "verify", "settled"],
      edges: [
        { from: "plan", to: "build" },
        { from: "build", to: "verify" },
        { from: "verify", to: "plan", kind: "return", label: "verify failed" },
        { from: "verify", to: "settled", kind: "exit" },
      ],
      at: "verify",
      laps: [{ n: 1 }, { n: 2 }],
    }));
    expect(c.querySelectorAll(".lc-trellis__back")).toHaveLength(1);
    expect(c.textContent).toContain("↩ verify failed");
    expect(c.textContent).toContain("↻ 2");
  });

  it("the sibling of a branch nobody took is still AHEAD, not passed", () => {
    const c = draw(readLifecycle({
      states: ["approved", "o1", "o2", "settled"],
      edges: [{ from: "approved", to: "o1", kind: "branch" }, { from: "approved", to: "o2", kind: "branch" }],
      at: ["o2"],
    }));
    expect(c.querySelector('[data-state="o1"]').getAttribute("class")).toContain("lc-trellis__node--ahead");
    expect(c.querySelector('[data-state="approved"]').getAttribute("class")).toContain("lc-trellis__node--done");
  });
});
