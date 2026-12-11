// THE TASK LIST'S OWN CONTRACT, pinned where it bites: the review gate (a written item has no
// checkbox AT ALL — a dot, until review turns it into one), the section fan-out landing as ONE
// save, the line math that makes every press hit the right document line, per-section folds with
// the top level driving all of them, and states living per item.
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import Tasks, { parseTasks } from "./Tasks";
import { MarkdownWriteProvider } from "../context";

const BODY = [
  ":::group[The panel]",
  "::task[Wire the header counts]{id=t1 at=1700000000000}",
  "::task[Age badge names the debt]{id=t2 at=1700000000000 state=reviewed by=odion}",
  ":::",
  ":::group[The verb]",
  '::task[Refuse done without review]{id=t3 state=done by=you at=1700000000000 became="f8752d19"}',
  ":::",
].join("\n");

const BLOCK_LINE = 10; // the ::::tasks opener's document line

const mount = (api = {}) =>
  render(
    <MarkdownWriteProvider value={{ editable: true, setAttr: jest.fn(), setAttrs: jest.fn(), ...api }}>
      <Tasks attrs={{}} line={BLOCK_LINE} src={BODY} />
    </MarkdownWriteProvider>
  );

const expand = () => fireEvent.click(screen.getByText("tasks").closest("button"));
const boxes = () =>
  screen.getAllByRole("button").filter((b) => b.className.includes("md-tasks__mark--box"));

describe("parseTasks — the line math is the press's correctness", () => {
  test("items carry their absolute document lines and their states", () => {
    const groups = parseTasks(BODY, BLOCK_LINE);
    const flat = groups.flatMap((g) => g.items);
    expect(flat.map((i) => i.line)).toEqual([12, 13, 16]); // body index + blockLine + 1
    expect(flat.map((i) => i.state)).toEqual(["written", "reviewed", "done"]);
    expect(groups.map((g) => g.name)).toEqual(["The panel", "The verb"]);
    expect(flat[2].attrs.became).toBe("f8752d19");
  });

  test("silence is written — an item with no attrs at all", () => {
    const [g] = parseTasks("::task[bare]", 0);
    expect(g.items[0].state).toBe("written");
  });
});

describe("the review gate — the mark switches with the state", () => {
  test("a written item wears a DOT, not a checkbox; reviewed and done wear boxes", () => {
    mount();
    expand();
    expect(boxes()).toHaveLength(2); // t2 (reviewed) and t3 (done) — t1 has no box to click
    const t1row = screen.getByText("Wire the header counts").closest(".md-tasks__item");
    expect(t1row.querySelector(".md-tasks__mark--dot")).toBeTruthy();
    expect(t1row.querySelector("button.md-tasks__mark--box")).toBeNull();
  });

  test("checking a reviewed item writes state=done on ITS line", () => {
    const setAttr = jest.fn();
    mount({ setAttr });
    expand();
    fireEvent.click(boxes()[0]); // t2 — the reviewed one
    expect(setAttr).toHaveBeenCalledTimes(1);
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(13);
    expect(pairs.state).toBe("done");
    expect(pairs.by).toBe("you");
  });

  test("checking a done item takes it back to reviewed and clears became", () => {
    const setAttr = jest.fn();
    mount({ setAttr });
    expand();
    fireEvent.click(boxes()[1]); // t3 — the done one
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(16);
    expect(pairs.state).toBe("reviewed");
    expect(pairs.became).toBeNull();
  });
});

describe("the section review fans out as ONE save", () => {
  test("the group press writes state=reviewed onto every WRITTEN item line via setAttrs", () => {
    const setAttrs = jest.fn();
    mount({ setAttrs });
    expand();
    fireEvent.click(screen.getAllByText("I reviewed this entire section")[0]);
    expect(setAttrs).toHaveBeenCalledTimes(1);
    const writes = setAttrs.mock.calls[0][0];
    expect(writes).toHaveLength(1); // only t1 is written in that group; t2 already reviewed
    expect(writes[0].line).toBe(12);
    expect(writes[0].pairs.state).toBe("reviewed");
  });

  test("a group with nothing unreviewed offers no section press", () => {
    mount();
    expand();
    expect(screen.getAllByText("I reviewed this entire section")).toHaveLength(1);
  });
});

describe("the folds — sections on their own, the top level driving all", () => {
  test("a section folds alone; its items hide, the other section's stay", () => {
    mount();
    expand();
    fireEvent.click(screen.getByText("The panel").closest("button")); // fold group 1
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    expect(screen.getByText("Refuse done without review")).toBeInTheDocument();
    expect(screen.getByText("The panel")).toBeInTheDocument(); // the sub header row still shows
  });

  test("the top level closes ALL sections at once — headers stay — and opens them all again", () => {
    mount();
    expand(); // open: all groups open
    fireEvent.click(screen.getByText("tasks").closest("button")); // toggleAll → close all
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    expect(screen.queryByText("Refuse done without review")).not.toBeInTheDocument();
    expect(screen.getByText("The panel")).toBeInTheDocument();
    expect(screen.getByText("The verb")).toBeInTheDocument();
    fireEvent.click(screen.getByText("tasks").closest("button")); // toggleAll → open all
    expect(screen.getByText("Wire the header counts")).toBeInTheDocument();
  });

  test("the caret collapses the whole block back to its summary line", () => {
    mount();
    expand();
    fireEvent.click(screen.getByTitle("Collapse the task list to its summary line"));
    expect(screen.queryByText("The panel")).not.toBeInTheDocument();
    expect(screen.getByText(/1 done · 1 reviewed · 1 written/)).toBeInTheDocument();
  });
});

describe("the collapsed header still informs", () => {
  test("collapsed by default, counts on the header", () => {
    mount();
    expect(screen.getByText(/1 done · 1 reviewed · 1 written/)).toBeInTheDocument();
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
  });

  test("the decision pointer is a footnote on the label, not a chip", () => {
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr: jest.fn(), setAttrs: jest.fn() }}>
        <Tasks attrs={{}} line={0} src={'::task[pointed]{id=t9 from="d-context"}'} />
      </MarkdownWriteProvider>
    );
    fireEvent.click(screen.getByText("tasks").closest("button"));
    const fn = screen.getByText("d-context");
    expect(fn.tagName).toBe("SUP");
  });
});
