import React from "react";
import { render, screen } from "@testing-library/react";
import Uses from "./Uses";

// A TOP-LEVEL `<uses>` DRAWS THE CARD — the same Bloom the dial opens — resolved from the same
// registry door the orrery reads. The ruling is Concept.js's ("that exact card"); this suite pins
// that the reference sibling obeys it too, and that every state where resolution CANNOT happen
// falls back to the row that carries the document's own half: the address and the author's
// sentence. Caught 2026-12-25: a skill's declared concepts drew as cards while a report's
// references drew as flat rows — the ruling applied to one sibling and not the other.

jest.mock("../../../utils/hub", () => ({
  getAgent: jest.fn(),
}));
const { getAgent } = require("../../../utils/hub");

afterEach(() => jest.resetAllMocks());

// ORDER IS LOAD-BEARING: the registry read is cached at module level, so the no-door case
// must run before any test caches a graph — after one, getAgent is never consulted again.
test("no hub door → the plain row stands, carrying address and sentence — never a spinner, never a card invented", () => {
  getAgent.mockReturnValue(undefined);
  const { container } = render(
    <Uses attrs={{ ref: "concept:system:claim", relationship: "what the fix is checked against" }} />,
  );
  expect(container.querySelector(".orrery-bloom")).toBeNull();
  expect(screen.getByText(/system:claim/)).toBeInTheDocument();
  expect(screen.getByText(/what the fix is checked against/)).toBeInTheDocument();
});

test("a resolvable reference mounts the dial's own card, with the author's sentence riding above it", async () => {
  getAgent.mockReturnValue({
    concepts: async () => ({
      concepts: [
        {
          id: "memory",
          scope: "system",
          label: "memory",
          body: "a dated thing somebody learned",
          at: Date.now(),
          home: "rfc-099.md",
        },
      ],
    }),
  });
  const { container } = render(
    <Uses attrs={{ ref: "concept:system:memory", relationship: "the precedent he named" }} />,
  );
  // the card arrives — Bloom's own class, not a styled copy
  expect(await screen.findByText("memory", { selector: ".orrery-bloom__label" })).toBeInTheDocument();
  expect(container.querySelector(".orrery-bloom")).toBeInTheDocument();
  // the document's half stays visible above it
  expect(screen.getByText(/the precedent he named/)).toBeInTheDocument();
});

test("an address the registry does not hold → the row, not a refusal — the registry moves and absence is the dial's call", async () => {
  getAgent.mockReturnValue({ concepts: async () => ({ concepts: [] }) });
  const { container } = render(<Uses attrs={{ ref: "concept:system:nothing-here", relationship: "x" }} />);
  // let the fetch settle
  await screen.findByText(/system:nothing-here/);
  expect(container.querySelector(".orrery-bloom")).toBeNull();
  expect(container.querySelector(".md-uses--refused")).toBeNull();
});

test("a non-concept address is still refused loudly", () => {
  render(<Uses attrs={{ ref: "corpus:how-we-work:claims.md" }} />);
  expect(screen.getByText("not a reference")).toBeInTheDocument();
});
