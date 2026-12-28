import React from "react";
import { render, waitFor, fireEvent, act } from "@testing-library/react";
import RowText, { _resetConceptCache } from "./RowText";
import { LONG_AT } from "./conceptText";

// WHAT THE AGENT ACTUALLY GOT, RENDERED — RFC-102 §F2.
//
// THESE MOUNT THE COMPONENT RATHER THAN ASSERTING THE RESOLVER'S RETURN VALUE, and that is the whole
// point of having both suites. `conceptText.test.js` pins the join; this pins what he SEES. §F's
// proofs stopped one layer short of exactly this distinction earlier in the same RFC — the claims
// said "he reads" and the guards asserted a module's output — so the lesson is spent here rather
// than paid for twice.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const CONCEPTS = [
  { id: "claim", scope: "system", label: "claim", body: "what a claim is, at length", why: "so it is checkable" },
  { id: "long-one", scope: "system", label: "long", body: "L".repeat(LONG_AT + 50) },
  { id: "bare", scope: "system", label: "bare", body: "" },
];

const hubWith = (concepts = CONCEPTS, over = {}) => ({
  concepts: () => Promise.resolve({ reachable: true, concepts, ...over }),
});

const row = (over = {}) => ({ kind: "concept", id: "claim", address: "concept:claim", as: [], ...over });

beforeEach(() => {
  _resetConceptCache();
  mockAgent = hubWith();
});

describe("the text inside an expanded row", () => {
  test("HE READS THE CONCEPT'S OWN WORDS, not a name and not a summary", async () => {
    const { getByText } = render(<RowText row={row()} agent="systemview-test" />);
    await waitFor(() => getByText("what a claim is, at length"));
    expect(getByText("so it is checkable")).toBeTruthy();
  });

  test("AND THE SENTENCE EACH ROUTE WROTE ABOUT IT, named by route", async () => {
    const { getByText } = render(
      <RowText
        row={row({
          as: [
            { via: "skill:rfc-execution", relationship: "what a contractual claim owes" },
            { via: "rfc:RFC-102", relationship: "the press that settles the contract" },
          ],
        })}
        agent="systemview-test"
      />,
    );
    await waitFor(() => getByText("what a contractual claim owes"));
    expect(getByText("the press that settles the contract")).toBeTruthy();
    expect(getByText("skill:rfc-execution")).toBeTruthy();
    expect(getByText("rfc:RFC-102")).toBeTruthy();
  });

  test("LONG TEXT CLIPS AND OPENS AGAIN IN PLACE — the second expansion, inside the row's", async () => {
    const { getByText, container } = render(<RowText row={row({ id: "long-one", address: "concept:long-one" })} agent="x" />);
    await waitFor(() => getByText(/^L+$/));
    // Clipped, and the control says the rest is reachable.
    expect(container.querySelector(".rowtext__body--clipped")).toBeTruthy();
    const more = getByText("read all of it");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    // THE TEXT IS NOT RE-FETCHED OR REPLACED — the same node stops being clipped, which is what
    // "in place" means. A second surface would be the thing this claim exists to avoid.
    expect(container.querySelector(".rowtext__body--clipped")).toBeNull();
    expect(getByText("less").getAttribute("aria-expanded")).toBe("true");
  });

  test("SHORT TEXT GETS NO CONTROL — the second expansion is owed only when something is hidden", async () => {
    const { getByText, queryByText, container } = render(<RowText row={row()} agent="x" />);
    await waitFor(() => getByText("what a claim is, at length"));
    expect(container.querySelector(".rowtext__body--clipped")).toBeNull();
    expect(queryByText("read all of it")).toBeNull();
  });

  test("A LADDER RESOLUTION SAYS SO, with the scope the body actually came from", async () => {
    const { getByText } = render(<RowText row={row()} agent="systemview-test" />);
    await waitFor(() => getByText("what a claim is, at length"));
    // The row's address was the bare `concept:claim`; the body is system's. A reader comparing two
    // agents' rows has to know that rather than assume the row named it.
    expect(getByText(/resolved up the ladder/i)).toBeTruthy();
    expect(getByText("system")).toBeTruthy();
  });

  test("an exact-address row says NOTHING about the ladder — the note is for the fallback only", async () => {
    mockAgent = hubWith([{ id: "cliff-table", scope: "agent:sv", body: "the table" }]);
    const { getByText, queryByText } = render(
      <RowText row={row({ id: "cliff-table", address: "concept:agent:sv:cliff-table" })} agent="sv" />,
    );
    await waitFor(() => getByText("the table"));
    expect(queryByText(/resolved up the ladder/i)).toBeNull();
  });

  test("AN UNANSWERED DOOR SAYS SO — it must never draw as an absence of text", async () => {
    mockAgent = { concepts: () => Promise.reject(new Error("down")) };
    const { getByText } = render(<RowText row={row()} agent="x" />);
    await waitFor(() => getByText(/did not answer/i));
  });

  test("no concepts door at all is the same honest answer, not a crash", async () => {
    mockAgent = {};
    const { getByText } = render(<RowText row={row()} agent="x" />);
    await waitFor(() => getByText(/did not answer/i));
  });

  test("AN ADDRESS THE SET DOES NOT HOLD IS SAID, and distinguished from an empty body", async () => {
    const { getByText } = render(<RowText row={row({ id: "ghost", address: "concept:ghost" })} agent="x" />);
    await waitFor(() => getByText(/holds nothing at this address/i));
  });

  test("a concept the set HOLDS but which carries nothing reads differently from one it lacks", async () => {
    const { getByText } = render(<RowText row={row({ id: "bare", address: "concept:bare" })} agent="x" />);
    await waitFor(() => getByText(/carries no body, no why and no route sentence/i));
  });

  test("THE DOOR IS READ ONCE FOR THE WHOLE PAGE, however many rows expand", async () => {
    let calls = 0;
    mockAgent = {
      concepts: () => {
        calls += 1;
        return Promise.resolve({ reachable: true, concepts: CONCEPTS });
      },
    };
    const { getAllByText } = render(
      <>
        <RowText row={row()} agent="x" />
        <RowText row={row()} agent="x" />
        <RowText row={row()} agent="x" />
      </>,
    );
    await waitFor(() => expect(getAllByText("what a claim is, at length").length).toBe(3));
    // THE CACHE IS THE IN-FLIGHT PROMISE, not the resolved value — three rows mounting in one frame
    // would otherwise all fire before the first answer landed.
    expect(calls).toBe(1);
  });

  test("A FAILED READ DOES NOT POISON THE CACHE — the next row tries again", async () => {
    let calls = 0;
    mockAgent = {
      concepts: () => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error("down")) : Promise.resolve({ reachable: true, concepts: CONCEPTS });
      },
    };
    const first = render(<RowText row={row()} agent="x" />);
    await waitFor(() => first.getByText(/did not answer/i));
    const second = render(<RowText row={row()} agent="x" />);
    await waitFor(() => second.getByText("what a claim is, at length"));
    expect(calls).toBe(2);
  });

  test("it says it is still reading before the door answers — not an absence", async () => {
    let settle;
    mockAgent = { concepts: () => new Promise((r) => { settle = r; }) };
    const { getByText } = render(<RowText row={row()} agent="x" />);
    expect(getByText(/reading the concept set/i)).toBeTruthy();
    await act(async () => {
      settle({ reachable: true, concepts: CONCEPTS });
    });
    await waitFor(() => getByText("what a claim is, at length"));
  });
});
