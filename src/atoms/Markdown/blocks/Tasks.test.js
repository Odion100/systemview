// THE TASK LIST'S OWN CONTRACT, pinned where it bites: the review gate (a drafted item cannot be
// executed as a decided one), the section fan-out landing as ONE save, the line math that makes
// every press hit the right document line, and the states living per item.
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

describe("the review gate", () => {
  test("an unreviewed item offers no check-off; a reviewed one checks and writes state=done on ITS line", () => {
    const setAttr = jest.fn();
    mount({ setAttr });
    fireEvent.click(screen.getByText("tasks").closest("button")); // expand

    const checks = screen.getAllByRole("button").filter((b) => b.className.includes("md-tasks__check"));
    expect(checks[0]).toBeDisabled(); // t1 is written — the gate

    fireEvent.click(checks[1]); // t2 is reviewed
    expect(setAttr).toHaveBeenCalledTimes(1);
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(13);
    expect(pairs.state).toBe("done");
    expect(pairs.by).toBe("you");
  });

  test("checking a done item takes it back to reviewed and clears became", () => {
    const setAttr = jest.fn();
    mount({ setAttr });
    fireEvent.click(screen.getByText("tasks").closest("button"));
    const checks = screen.getAllByRole("button").filter((b) => b.className.includes("md-tasks__check"));
    fireEvent.click(checks[2]); // t3 is done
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
    fireEvent.click(screen.getByText("tasks").closest("button"));
    fireEvent.click(screen.getAllByText("I reviewed this entire section")[0]);
    expect(setAttrs).toHaveBeenCalledTimes(1);
    const writes = setAttrs.mock.calls[0][0];
    expect(writes).toHaveLength(1); // only t1 is written in that group; t2 already reviewed
    expect(writes[0].line).toBe(12);
    expect(writes[0].pairs.state).toBe("reviewed");
  });

  test("a group with nothing unreviewed offers no section press", () => {
    mount({});
    fireEvent.click(screen.getByText("tasks").closest("button"));
    // "The verb" group holds only a done item — exactly one review-all button renders (The panel's)
    expect(screen.getAllByText("I reviewed this entire section")).toHaveLength(1);
  });
});

describe("the collapsed header still informs", () => {
  test("collapsed by default, counts on the header", () => {
    mount({});
    expect(screen.getByText(/1 done · 1 reviewed · 1 written/)).toBeInTheDocument();
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument(); // collapsed
  });
});
