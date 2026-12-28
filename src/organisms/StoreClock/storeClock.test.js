import React from "react";
import { render, waitFor, fireEvent } from "@testing-library/react";
import StoreClock from "./StoreClock";

// THE GENERAL PAGE'S COPY OF THE STORE CLOCK — RFC-102 §C. What is only true of THIS control: it
// reads the file through the same door the clocks rail does, it writes `window` and nothing else,
// zero draws as "off" rather than as a number to interpret, and an unanswered door draws "?" rather
// than a confident zero.
//
// THE ONE-VALUE-TWO-PAGES CLAIM IS NOT PROVED HERE and must not look like it is. A mocked door
// cannot show two surfaces agreeing about a real file — that is the behavioural claim, and its
// proof is a cmd against the live door. What this suite pins is that this dial speaks to the same
// door with the same key, which is the half a unit test can actually settle.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const doorAnswering = (over = {}) => {
  const calls = [];
  return {
    calls,
    hub: {
      staleness: (arg) => {
        calls.push(arg);
        return Promise.resolve({ window: 14, lambda: 3, reabsorbBar: 0.75, file: "/home/x/.autobot/context/staleness.json", reachable: true, ...over });
      },
    },
  };
};

describe("the store's clock on the general page", () => {
  test("reads the window off the door and draws it in days", async () => {
    const d = doorAnswering();
    mockAgent = d.hub;
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    // THE READ IS AN EMPTY ASK, not a write. A read that sends a value would turn the sweep's clock
    // on mount — the worst possible shape for a control that deletes.
    expect(d.calls[0]).toEqual({});
  });

  test("says what the thing reaches on its own face, because this page is the store", async () => {
    mockAgent = doorAnswering().hub;
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    expect(getByText(/one file for every shell/i)).toBeTruthy();
    // AND IT NAMES THE FILE, which is the whole reason the reach is not a surprise here.
    expect(getByText("/home/x/.autobot/context/staleness.json")).toBeTruthy();
  });

  test("ZERO IS A POSITION — the door answering 0 draws the word off, not a 0 to interpret", async () => {
    mockAgent = doorAnswering({ window: 0 }).hub;
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("off"));
  });

  test("an ABSENT window key is a real answer and it is off — reachable, so KNOWN", async () => {
    mockAgent = doorAnswering({ window: undefined }).hub;
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("off"));
  });

  test("AN UNANSWERED DOOR DRAWS ? — a clock nobody can read must never look switched off", async () => {
    mockAgent = { staleness: () => Promise.reject(new Error("hub down")) };
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("?"));
  });

  test("no door at all draws ? too, rather than throwing on the way up", async () => {
    mockAgent = null;
    const { getByText } = render(<StoreClock />);
    await waitFor(() => getByText("?"));
  });

  test("turning it writes `window` and ONLY `window` — λ and the scheduler's bar are not this dial's", async () => {
    const d = doorAnswering();
    mockAgent = d.hub;
    const { getByText, getByLabelText } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    fireEvent.change(getByLabelText(/expiry window/i), { target: { value: "30" } });
    await waitFor(() => getByText("30d"));
    const writes = d.calls.filter((c) => c && Object.keys(c).length);
    expect(writes).toEqual([{ window: 30 }]);
  });

  test("it can be turned OFF from this page — the half of control that matters most", async () => {
    const d = doorAnswering();
    mockAgent = d.hub;
    const { getByText, getByLabelText } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    fireEvent.change(getByLabelText(/expiry window/i), { target: { value: "0" } });
    await waitFor(() => getByText("off"));
    expect(d.calls.filter((c) => c && Object.keys(c).length)).toEqual([{ window: 0 }]);
  });

  test("the dial's range is the door's range — 0 to 365, retyped and pinned here", async () => {
    mockAgent = doorAnswering().hub;
    const { getByText, getByLabelText } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    const dial = getByLabelText(/expiry window/i);
    expect(dial.getAttribute("min")).toBe("0");
    expect(dial.getAttribute("max")).toBe("365");
    expect(dial.getAttribute("step")).toBe("1");
  });

  test("NO EXPLAINER ROW — §A's row is for a reach surprise, and on the store's own page there is none", async () => {
    mockAgent = doorAnswering().hub;
    const { getByText, container } = render(<StoreClock />);
    await waitFor(() => getByText("14d"));
    // The press is what opens a row; `expires` here is a plain label, which is the whole point of
    // his 2026-12-27 correction — a row on a control that cannot bite spends what the loud row has.
    expect(container.querySelectorAll(".lt-why-slot, .lc-why, [aria-expanded]").length).toBe(0);
    expect(container.querySelector("label.store-clock__word")).toBeTruthy();
  });
});
