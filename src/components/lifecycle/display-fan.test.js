import React from "react";
import { render } from "@testing-library/react";
import Fan from "./display-fan";
import { readLifecycle, standingOf } from "./shape";

const standingIn = (container, id) =>
  container.querySelector(`[data-state="${id}"]`).getAttribute("data-standing");

const boxX = (container, id) =>
  container.querySelector(`[data-state="${id}"] rect`).getAttribute("x");

describe("the fan display", () => {
  // The fork: `rejected` is declared BEFORE the current state, so index arithmetic calls it walked.
  const forked = readLifecycle({
    states: ["review", "rejected", "approved", "shipped"],
    edges: [
      { from: "review", to: "rejected", kind: "branch", label: "if rejected" },
      { from: "review", to: "approved", kind: "branch", label: "if approved" },
      { from: "approved", to: "shipped" },
    ],
    at: "approved",
  });

  // This display is what FOUND the lie in the shared helper: `standingOf` was declaration-index
  // arithmetic, so `rejected` — declared before the current state — came back `done` and every
  // drawing put a tick on the road not taken. The helper reads the edges now and agrees, which is
  // why this no longer asserts a contrast: the fan is still the one that SHOWS it, with its own
  // standing and a key naming what the dashed boxes are.
  it("sets a branch the walk never took aside, and says what the aside ones are", () => {
    expect(standingOf(forked, "rejected")).toBe("aside");

    const { container } = render(React.createElement(Fan, { lc: forked }));
    expect(standingIn(container, "rejected")).toBe("aside");
    expect(standingIn(container, "review")).toBe("behind");
    expect(standingIn(container, "approved")).toBe("at");
    expect(standingIn(container, "shipped")).toBe("ahead");
    expect(container.querySelector(".lc-fan__key-head").textContent).toBe("the branch not taken");
  });

  it("puts the two ways out of one state in the same column, each carrying its own condition", () => {
    const { container, getByText } = render(React.createElement(Fan, { lc: forked }));
    expect(boxX(container, "rejected")).toBe(boxX(container, "approved"));
    expect(boxX(container, "review")).not.toBe(boxX(container, "approved"));
    getByText("if rejected");
    getByText("if approved");
  });

  it("says two states are live at once rather than lighting one of them", () => {
    const split = readLifecycle({
      states: ["planned", "o1", "o2", "shipped"],
      edges: [
        { from: "planned", to: "o1" },
        { from: "planned", to: "o2" },
        { from: "o1", to: "shipped" },
        { from: "o2", to: "shipped" },
      ],
      at: ["o1", "o2"],
    });
    expect(split.shape).toBe("split");

    const { container, getByText } = render(React.createElement(Fan, { lc: split }));
    expect(standingIn(container, "o1")).toBe("at");
    expect(standingIn(container, "o2")).toBe("at");
    getByText("both at once");
    expect(container.querySelector(".lc-fan__key")).toBeNull();
  });

  it("accepts only the shapes it can say", () => {
    expect(Fan.accepts).toEqual(["linear", "split"]);
    expect(Fan.label).toBe("fan");
  });
});
