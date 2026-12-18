import React from "react";
import { render } from "@testing-library/react";
import { readLifecycle } from "./shape";
import Braid from "./display-braid";

// WHAT THE BRAID IS FOR: two states that are current AT ONCE are drawn as lanes of one column, with
// a brace saying they are one moment. The laps grid and the ladder can list a split; neither places
// it. A column index that drifted apart for two concurrent states would be the layout quietly
// re-sequencing them.
const split = readLifecycle({
  name: "arc",
  states: ["spec", "build", "prove", "ship"],
  edges: [
    { from: "spec", to: "build" },
    { from: "spec", to: "prove" },
    { from: "build", to: "ship" },
    { from: "prove", to: "ship" },
  ],
  at: ["build", "prove"],
});

test("two states current at once share a column, on separate lanes, under one brace", () => {
  expect(split.shape).toBe("split");
  const { container } = render(React.createElement(Braid, { lc: split }));

  const live = [...container.querySelectorAll(".lc-braid__chip--at")];
  expect(live.map((el) => el.textContent)).toEqual(["◆build", "◆prove"]);
  expect(new Set(live.map((el) => el.getAttribute("data-col")))).toEqual(new Set(["1"]));
  expect(live.map((el) => el.getAttribute("data-lane"))).toEqual(["0", "1"]);

  const brace = container.querySelector(".lc-braid__brace");
  expect(brace).not.toBeNull();
  expect(brace.textContent).toBe("2");
});

test("the column of a state is read off the edges, and the rejoin carries a join edge", () => {
  const { container } = render(React.createElement(Braid, { lc: split }));
  const col = (id) => container.querySelector(`[title="${id}"]`).getAttribute("data-col");
  expect([col("spec"), col("build"), col("prove"), col("ship")]).toEqual(["0", "1", "1", "2"]);
  expect(container.querySelector(".lc-braid__chip--join").getAttribute("title")).toBe("ship");
});

test("it declares only the shapes a one-place-per-state layout can say", () => {
  expect(Braid.accepts).toEqual(["linear", "split"]);
  expect(Braid.label).toBe("braid");
});
