import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import Preview from "./Preview";

// WHAT THE PREVIEW CLAIMS. Almost all of it is about telling four things apart that all render as an
// empty box if you are careless: nothing selected, a FOLDER selected, a file that is genuinely empty,
// and a read that FAILED. Three of those are facts and one is a failure, and a blank pane says all
// four at once.

var mockResolve = async (p) => ({ projectCode: "systemview", path: p });
var mockRead = async () => ({ content: "" });
jest.mock("../../../utils/resolveRef", () => ({ resolveRef: (p, h) => mockResolve(p, h) }));
jest.mock("../../../utils/hostFiles", () => ({ hostFiles: () => ({ readFile: (a) => mockRead(a) }) }));

const mount = (props = {}) => render(<Preview address="" openable={false} {...props} />);
// The read is debounced by 160ms, so every case has to let the timer run.
const letItRead = () => act(async () => { await new Promise((r) => setTimeout(r, 220)); });

beforeEach(() => {
  mockResolve = async (p) => ({ projectCode: "systemview", path: p });
  mockRead = async () => ({ content: "" });
});

it("says what would fill it, rather than sitting blank, with nothing selected", async () => {
  mount();
  expect(screen.getByText(/Select a file and it shows up here/)).toBeVisible();
});

// A FOLDER IS A DIFFERENT SENTENCE FROM NOTHING. Selecting one is a real selection that simply has
// no file behind it, and saying "select a file" at that moment would be telling him he did nothing.
it("tells a folder apart from nothing being selected", async () => {
  mount({ address: "src/organisms", openable: false });
  expect(screen.getByText(/walk into it, or select a file/)).toBeVisible();
});

it("shows the file under the selection, with its name and its project", async () => {
  mockRead = async () => ({ content: "const a = 1;\nconst b = 2;\n" });
  mount({ address: "src/App.js", openable: true });
  await waitFor(() => expect(screen.getByText(/const a = 1;/)).toBeVisible());
  expect(screen.getByText("App.js")).toBeVisible();
  expect(screen.getByText("systemview")).toBeVisible();
});

// AN EMPTY FILE IS A FACT, and it must not read the same as a read that never landed.
it("says a file is empty rather than showing an empty pane", async () => {
  mockRead = async () => ({ content: "" });
  mount({ address: "src/empty.js", openable: true });
  await waitFor(() => expect(screen.getByText("This file is empty.")).toBeVisible());
});

// A FAILED READ NAMES ITSELF AND NAMES THE ADDRESS. "Could not read" with no address is a sentence
// nobody can act on.
it("states a failed read and prints the address it failed on", async () => {
  mockRead = async () => { throw new Error("no such file"); };
  mount({ address: "src/gone.js", openable: true });
  await waitFor(() => expect(screen.getByText(/no such file/)).toBeVisible());
  expect(screen.getByText("src/gone.js")).toBeVisible();
});

it("says so when nothing on the machine resolves the address", async () => {
  mockResolve = async () => null;
  mount({ address: "nowhere.js", openable: true });
  await waitFor(() => expect(screen.getByText(/nothing here resolves nowhere\.js/)).toBeVisible());
});

// IT READS ON A SETTLE. Walking a column of eighty files with the arrows must not be eighty reads.
it("does not read while the selection is still moving", async () => {
  const reads = jest.fn(async () => ({ content: "x" }));
  mockRead = reads;
  const { rerender } = mount({ address: "a.js", openable: true });
  rerender(<Preview address="b.js" openable />);
  rerender(<Preview address="c.js" openable />);
  await letItRead();
  // ONE read, for where the walk stopped — not three.
  expect(reads).toHaveBeenCalledTimes(1);
  expect(reads).toHaveBeenCalledWith({ path: "c.js" });
});

// A LATE ANSWER FOR A ROW HE HAS WALKED AWAY FROM MUST NOT LAND. The ticket is what stops the pane
// showing one file's contents under another file's name.
it("drops an answer that arrives for a selection that has moved on", async () => {
  let release;
  mockRead = async ({ path }) =>
    path === "slow.js" ? new Promise((r) => { release = () => r({ content: "THE SLOW ONE" }); }) : { content: "the quick one" };
  const { rerender } = mount({ address: "slow.js", openable: true });
  await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
  rerender(<Preview address="quick.js" openable />);
  await act(async () => { await new Promise((r) => setTimeout(r, 220)); });
  if (release) await act(async () => { release(); await Promise.resolve(); });
  expect(screen.queryByText(/THE SLOW ONE/)).toBeNull();
  await waitFor(() => expect(screen.getByText(/the quick one/)).toBeVisible());
});
