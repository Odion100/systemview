import React from "react";
import { render, screen } from "@testing-library/react";
import CompactionBar from "./CompactionBar";

// ONE BAR, TWO SURFACES — the agent definition's compaction section and the chat drawer's. It was
// 45 lines of markup inside the first of them, which is how the second ended up with six labelled
// rows and no picture of where any of them sit.
describe("the context window drawn as one line", () => {
  it("puts each mark at its own percentage and says which number it is", () => {
    const { container } = render(<CompactionBar soft={60} hard={70} />);
    expect(container.querySelector(".sv-cbar__mark--soft").style.left).toBe("60%");
    expect(container.querySelector(".sv-cbar__mark--hard").style.left).toBe("70%");
    expect(screen.getByText(/soft 60%/)).toBeInTheDocument();
    expect(screen.getByText(/hard 70%/)).toBeInTheDocument();
  });

  // THE ZONES ARE THE READING: amber from the soft line to the ceiling (a countdown you can stop),
  // danger past the ceiling (the valve). A zone measured from 0 would paint the quiet region as
  // though compaction were already due.
  it("starts the soft zone at the soft line and the hard zone at the ceiling", () => {
    const { container } = render(<CompactionBar soft={60} hard={70} />);
    const soft = container.querySelector(".sv-cbar__zone--soft");
    const hard = container.querySelector(".sv-cbar__zone--hard");
    expect([soft.style.left, soft.style.width]).toEqual(["60%", "10%"]);
    expect([hard.style.left, hard.style.width]).toEqual(["70%", "30%"]);
  });

  it("marks a value it is riding as a default, and says nothing when it is set", () => {
    render(<CompactionBar soft={60} hard={70} softDefault hardDefault={false} />);
    expect(screen.getByText("soft 60% · default")).toBeInTheDocument();
    expect(screen.getByText("hard 70%")).toBeInTheDocument();
  });

  // NOTHING TO DRAW IS THE CALLER'S SENTENCE. A bar with one end missing would have to invent the
  // other, and both surfaces already say why the numbers are unreadable in their own words.
  it("draws nothing at all rather than guessing when either end is missing", () => {
    expect(render(<CompactionBar soft={60} hard={null} />).container.firstChild).toBeNull();
    expect(render(<CompactionBar soft={null} hard={70} />).container.firstChild).toBeNull();
    expect(render(<CompactionBar />).container.firstChild).toBeNull();
  });

  it("dims whole rather than hiding when auto-compaction is off — the lines still exist", () => {
    const { container } = render(<CompactionBar soft={60} hard={70} off />);
    expect(container.querySelector(".sv-cbar").className).toContain("sv-cbar--off");
    expect(screen.getByText(/soft 60%/)).toBeInTheDocument();
  });

  it("pins a mark inside the track rather than painting off the end of it", () => {
    const { container } = render(<CompactionBar soft={-20} hard={180} />);
    expect(container.querySelector(".sv-cbar__mark--soft").style.left).toBe("0%");
    expect(container.querySelector(".sv-cbar__mark--hard").style.left).toBe("100%");
  });
});

// MEASURED, NOT GUESSED: at 98% a centred tag's right edge sat 48px past the track and gave the
// 480px chat drawer 42px of horizontal scroll. The wide studio panel never showed it.
describe("a mark near an edge does not drag its tag off the track", () => {
  const tagClass = (sel, props) => render(<CompactionBar {...props} />).container.querySelector(sel).className;

  it("anchors a high mark's tag by its right side", () => {
    expect(tagClass(".sv-cbar__mark--hard .sv-cbar__tag", { soft: 60, hard: 98 })).toContain("sv-cbar__tag--from-right");
  });

  it("anchors a low mark's tag by its left side", () => {
    expect(tagClass(".sv-cbar__mark--soft .sv-cbar__tag", { soft: 3, hard: 70 })).toContain("sv-cbar__tag--from-left");
  });

  it("leaves a tag in the middle of the track centred, where centring is right", () => {
    const c = tagClass(".sv-cbar__mark--soft .sv-cbar__tag", { soft: 60, hard: 70 });
    expect(c).not.toContain("from-right");
    expect(c).not.toContain("from-left");
  });
});
