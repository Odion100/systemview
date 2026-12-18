// THE TASK LIST'S OWN CONTRACT, pinned where it bites: the review gate (a written item has no
// checkbox AT ALL — a dot, until review turns it into one), the section fan-out landing as ONE
// save, the line math that makes every press hit the right document line — and the display rule
// from his correction: NO summary-only bar, ever. The header and every section header are always
// on screen; sections fold on their own with the whole row as the click, and the top level opens
// or closes all of them.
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

const openAll = () => fireEvent.click(screen.getByText("tasks").closest("button"));
const groupHead = (name) => screen.getByText(name).closest(".md-tasks__group-head");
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
    openAll();
    expect(boxes()).toHaveLength(2); // t2 (reviewed) and t3 (done) — t1 has no box to click
    const t1row = screen.getByText("Wire the header counts").closest(".md-tasks__item");
    expect(t1row.querySelector(".md-tasks__mark--dot")).toBeTruthy();
    expect(t1row.querySelector("button.md-tasks__mark--box")).toBeNull();
  });

  test("checking a reviewed item writes state=done on ITS line", () => {
    const setAttr = jest.fn();
    mount({ setAttr });
    openAll();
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
    openAll();
    fireEvent.click(boxes()[1]); // t3 — the done one
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(16);
    expect(pairs.state).toBe("reviewed");
    expect(pairs.became).toBeNull();
  });
});

describe("the section review fans out as ONE save", () => {
  test("the group press writes state=reviewed onto every WRITTEN item line via setAttrs — and does NOT fold the section", () => {
    const setAttrs = jest.fn();
    mount({ setAttrs });
    openAll();
    fireEvent.click(screen.getAllByText("I reviewed this entire section")[0]);
    expect(setAttrs).toHaveBeenCalledTimes(1);
    const writes = setAttrs.mock.calls[0][0];
    expect(writes).toHaveLength(1); // only t1 is written in that group; t2 already reviewed
    expect(writes[0].line).toBe(12);
    expect(writes[0].pairs.state).toBe("reviewed");
    // the press rides ON the clickable row — it must not also toggle the fold
    expect(screen.getByText("Wire the header counts")).toBeInTheDocument();
  });

  test("a group with nothing unreviewed offers no section press", () => {
    mount();
    openAll();
    expect(screen.getAllByText("I reviewed this entire section")).toHaveLength(1);
  });
});

describe("no summary-only bar — headers always on screen, sections fold on their own", () => {
  test("at rest: the header AND every section header show; the items do not", () => {
    mount();
    expect(screen.getByText("tasks")).toBeInTheDocument();
    expect(screen.getByText("The panel")).toBeInTheDocument();
    expect(screen.getByText("The verb")).toBeInTheDocument();
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    expect(screen.queryByText("Refuse done without review")).not.toBeInTheDocument();
  });

  test("the WHOLE section row expands just its own section, and clicking again folds it back", () => {
    mount();
    fireEvent.click(groupHead("The panel")); // the row, not a tiny caret
    expect(screen.getByText("Wire the header counts")).toBeInTheDocument();
    expect(screen.queryByText("Refuse done without review")).not.toBeInTheDocument();
    fireEvent.click(groupHead("The panel")); // unexpand works on EVERY section
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    fireEvent.click(groupHead("The verb"));
    expect(screen.getByText("Refuse done without review")).toBeInTheDocument();
    fireEvent.click(groupHead("The verb"));
    expect(screen.queryByText("Refuse done without review")).not.toBeInTheDocument();
  });

  test("the top level opens ALL sections, and closes ALL — headers stay both ways", () => {
    mount();
    openAll();
    expect(screen.getByText("Wire the header counts")).toBeInTheDocument();
    expect(screen.getByText("Refuse done without review")).toBeInTheDocument();
    openAll(); // any open → close all
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    expect(screen.queryByText("Refuse done without review")).not.toBeInTheDocument();
    expect(screen.getByText("The panel")).toBeInTheDocument();
    expect(screen.getByText("The verb")).toBeInTheDocument();
  });

  test("with one section open, the top level CLOSES everything rather than wedging", () => {
    mount();
    fireEvent.click(groupHead("The panel"));
    openAll(); // anyOpen → fold all
    expect(screen.queryByText("Wire the header counts")).not.toBeInTheDocument();
    expect(screen.getByText("The panel")).toBeInTheDocument();
  });
});

describe("the header still informs", () => {
  test("counts on the header at rest", () => {
    mount();
    expect(screen.getByText(/1 done · 1 reviewed · 1 written/)).toBeInTheDocument();
  });

  test("ungrouped items have no header to open — they always show", () => {
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr: jest.fn(), setAttrs: jest.fn() }}>
        <Tasks attrs={{}} line={0} src={'::task[loose end]{id=t8}'} />
      </MarkdownWriteProvider>
    );
    expect(screen.getByText("loose end")).toBeInTheDocument();
  });

  test("the decision pointer is a footnote on the label, not a chip", () => {
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr: jest.fn(), setAttrs: jest.fn() }}>
        <Tasks attrs={{}} line={0} src={':::group[G]\n::task[pointed]{id=t9 from="d-context"}\n:::'} />
      </MarkdownWriteProvider>
    );
    fireEvent.click(screen.getByText("G").closest(".md-tasks__group-head"));
    const fn = screen.getByText("d-context");
    expect(fn.tagName).toBe("SUP");
  });
});

// G-53 IN THE TRACKER. The item line was matched with `(?:\{([^}]*)\})?`, and that class cannot
// cross a `}` inside a quoted value — so a task whose `became=` or `note=` carried one failed the
// whole match and the item was simply ABSENT from the list. Not mis-rendered: gone, with the
// counts still reading clean, which is the version of this bug nobody notices.
describe("a brace in a task's attributes does not delete the task", () => {
  it("keeps the item, its label and its state", () => {
    const body = [
      "::task[Wire the seam]{state=done by=me at=1 became=\"see note {ref}\"}",
      "::task[The next one]{state=reviewed by=me at=2}",
    ].join("\n");
    const groups = parseTasks(body, 0);
    const items = groups.flatMap((g) => g.items);
    expect(items.map((it) => it.label)).toEqual(["Wire the seam", "The next one"]);
    expect(items[0].state).toBe("done");
    expect(items[0].attrs.became).toBe("see note {ref}");
  });

  it("still ignores a line that is a task plus something else", () => {
    expect(parseTasks("::task[x]{state=done} and then some", 0).flatMap((g) => g.items)).toEqual([]);
  });
});
