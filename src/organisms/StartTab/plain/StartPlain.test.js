import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import StartPlain from "./StartPlain";

// THE BASELINE IS WHAT THE CANDIDATES MUST BEAT, so what it does is worth pinning: it is the
// popup's exact behaviour on a page, and the popup's craft was in its KEYS.
//
// AND IT IS THE FLOOR. The page you land on when nothing else resolves used to be How-we-work,
// which ships inside the bundle and needs no service — so moving the floor here made "what does
// this do with no hub answering" a real question rather than a theoretical one. The answer is
// asserted below rather than claimed in a comment: the listing comes back empty and you still get
// your recents, which are localStorage and need nothing.

const door = (over = {}) => ({
  open: true,
  setOpen: () => {},
  path: "",
  setPath: jest.fn(),
  err: "",
  recents: [],
  submit: jest.fn(),
  found: [],
  sel: 0,
  setSel: jest.fn(),
  pick: jest.fn(),
  ...over,
});

describe("the baseline start page", () => {
  it("degrades to its input and RECENTS when nothing can be listed — the floor's cold case", () => {
    render(<StartPlain door={door({ found: [], recents: ["~/.autobot/presence.md", "src/App.js"] })} />);
    expect(screen.getByPlaceholderText(/Open a file by path/)).toBeTruthy();
    expect(screen.getByText("~/.autobot/presence.md")).toBeTruthy();
    expect(screen.getByText("src/App.js")).toBeTruthy();
  });

  it("opens a recent on click, through the shared door", () => {
    const d = door({ recents: ["src/App.js"] });
    render(<StartPlain door={d} />);
    fireEvent.click(screen.getByText("src/App.js"));
    expect(d.submit).toHaveBeenCalledWith("src/App.js");
  });

  it("shows the listing instead of recents once there is one, dirs marked", () => {
    render(<StartPlain door={door({ found: [{ name: "organisms", dir: true }, { name: "App.js" }], recents: ["x"] })} />);
    expect(screen.getByText("organisms/")).toBeTruthy();
    expect(screen.getByText("App.js")).toBeTruthy();
    expect(screen.queryByText("x")).toBeNull();
  });

  it("surfaces a refusal rather than swallowing it", () => {
    render(<StartPlain door={door({ err: "nothing at that path" })} />);
    expect(screen.getByText("nothing at that path")).toBeTruthy();
  });

  // THE POPUP'S KEYS, which are the part that would have been lost silently.
  it("Enter opens the selected row, and submits the typed path when there is no row", () => {
    const withRow = door({ found: [{ name: "App.js" }] });
    const { unmount } = render(<StartPlain door={withRow} />);
    fireEvent.keyDown(screen.getByPlaceholderText(/Open a file by path/), { key: "Enter" });
    expect(withRow.pick).toHaveBeenCalledWith({ name: "App.js" });
    unmount();

    const bare = door({ path: "~/x.md" });
    render(<StartPlain door={bare} />);
    fireEvent.keyDown(screen.getByPlaceholderText(/Open a file by path/), { key: "Enter" });
    expect(bare.submit).toHaveBeenCalledWith("~/x.md");
  });

  it("Tab COMPLETES a file without opening it — the one that would have gone quietly", () => {
    const d = door({ path: "src/A", found: [{ name: "App.js" }] });
    render(<StartPlain door={d} />);
    fireEvent.keyDown(screen.getByPlaceholderText(/Open a file by path/), { key: "Tab" });
    expect(d.setPath).toHaveBeenCalledWith("src/App.js");
    expect(d.submit).not.toHaveBeenCalled();
    expect(d.pick).not.toHaveBeenCalled();
  });

  it("Tab on a DIRECTORY descends instead, because there is nothing to complete to", () => {
    const d = door({ path: "src/o", found: [{ name: "organisms", dir: true }] });
    render(<StartPlain door={d} />);
    fireEvent.keyDown(screen.getByPlaceholderText(/Open a file by path/), { key: "Tab" });
    expect(d.pick).toHaveBeenCalledWith({ name: "organisms", dir: true });
  });

  it("arrows WRAP rather than stopping at the ends", () => {
    const d = door({ found: [{ name: "a" }, { name: "b" }], sel: 1 });
    render(<StartPlain door={d} />);
    fireEvent.keyDown(screen.getByPlaceholderText(/Open a file by path/), { key: "ArrowDown" });
    expect(d.setSel).toHaveBeenCalledWith(0);
  });
});
