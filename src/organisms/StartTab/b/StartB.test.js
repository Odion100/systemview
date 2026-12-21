import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import StartB from "./StartB";

// ─── WHAT THE PAGE HAS TO DO ───────────────────────────────────────────────────────────────────
//
// His complaint was that the old door could not be navigated. So the claims here are navigation
// claims, in his terms: something to look at before anything is typed, a trail that grows as you
// walk, a filter that NARROWS the column instead of replacing the view, and the keyboard reaching
// all of it. The opening half is asserted as a call to the SHARED door, never as a tab — this page
// has no second answer about what opening an address means and the test is what keeps it that way.

const mockProject = {
  ".": [
    { name: "src", dir: true },
    { name: "RFCs", dir: true },
    { name: "package.json", dir: false },
  ],
  src: [
    { name: "organisms", dir: true },
    { name: "App.js", dir: false },
    { name: "reorganise.md", dir: false },
  ],
  "src/organisms": [{ name: "StartTab", dir: true }, { name: "CenterTabs", dir: true }],
};
const mockMachine = {
  "~": [{ name: "Systemly", dir: true }, { name: "notes.txt", dir: false }],
  "~/Systemly": [],
};

jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: () => ({
    listFiles: async ({ dir }) => {
      if (!(dir in mockProject)) throw new Error(`no such folder: ${dir}`);
      return { dir, shallow: true, entries: mockProject[dir] };
    },
  }),
  machineFiles: () => ({
    listDir: async ({ path }) => {
      if (!(path in mockMachine)) throw new Error(`EACCES: ${path}`);
      return mockMachine[path];
    },
  }),
}));

const makeDoor = (over = {}) => ({
  open: false,
  setOpen: jest.fn(),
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

const cols = () => [...document.querySelectorAll(".start-b__col")];
const namesIn = (i) => [...cols()[i].querySelectorAll(".start-b__name")].map((n) => n.textContent);
const rowIn = (i, name) => [...cols()[i].querySelectorAll(".start-b__name")].find((n) => n.textContent === name);
const filterBox = () => document.querySelector(".start-b__filter");
const selectedIn = (i) => {
  const on = cols()[i].querySelector(".start-b__row.is-on");
  return on && on.querySelector(".start-b__name").textContent;
};

// Walk from the places column into the project root, which is the opening move of every other test.
const intoProject = async (door = makeDoor()) => {
  render(<StartB projectCode="systemview" door={door} />);
  fireEvent.click(screen.getByText("systemview"));
  await screen.findByText("package.json");
  return door;
};

it("opens on a places column, so there is something to look at before anything is typed", () => {
  render(<StartB projectCode="systemview" door={makeDoor({ recents: ["RFCs/RFC-001-a-thing.md"] })} />);
  expect(namesIn(0)).toEqual(["systemview", "~ home", "/ machine", "RFCs/RFC-001-a-thing.md"]);
  expect(cols()).toHaveLength(1);
  expect(screen.getByText(/Look around systemview/)).toBeTruthy();
});

it("grows a column each time he goes in, and the breadcrumb says where that is", async () => {
  await intoProject();
  expect(namesIn(1)).toEqual(["RFCs", "src", "package.json"]);

  fireEvent.click(rowIn(1, "src"));
  await screen.findByText("App.js");
  expect(cols()).toHaveLength(3);
  expect(namesIn(2)).toEqual(["organisms", "App.js", "reorganise.md"]);

  fireEvent.click(rowIn(2, "organisms"));
  await screen.findByText("StartTab");
  expect(cols()).toHaveLength(4);
  const crumbs = [...document.querySelectorAll(".start-b__crumb")].map((c) => c.textContent);
  expect(crumbs).toEqual(["Places", "systemview", "src", "organisms"]);
});

it("filters the column he is standing in and leaves the columns behind it alone", async () => {
  await intoProject();
  fireEvent.click(rowIn(1, "src"));
  await screen.findByText("App.js");

  fireEvent.change(filterBox(), { target: { value: "org" } });
  // the filtered column narrows…
  expect(namesIn(2)).toEqual(["organisms", "reorganise.md"]);
  // …and the view he filtered it FROM is still standing, which is the whole difference between
  // this and a flat search that swaps the page for a result list.
  expect(namesIn(1)).toEqual(["RFCs", "src", "package.json"]);
  expect(namesIn(0)).toEqual(["systemview", "~ home", "/ machine"]);

  fireEvent.keyDown(filterBox(), { key: "Escape" });
  expect(namesIn(2)).toEqual(["organisms", "App.js", "reorganise.md"]);
});

it("says so when a filter matches nothing, instead of reading as an empty folder", async () => {
  await intoProject();
  fireEvent.change(filterBox(), { target: { value: "zzz" } });
  expect(screen.getByText("nothing matches that")).toBeTruthy();
  expect(screen.queryByText("empty folder")).toBeNull();
});

it("walks with the arrows and opens a file through the shared door", async () => {
  const door = await intoProject();
  // The listing is folders-first: RFCs, src, package.json.
  fireEvent.keyDown(filterBox(), { key: "ArrowDown" });
  expect(selectedIn(1)).toBe("src");
  fireEvent.keyDown(filterBox(), { key: "ArrowDown" });
  expect(selectedIn(1)).toBe("package.json");
  expect(document.querySelector(".start-b__addr").textContent).toBe("package.json");

  fireEvent.keyDown(filterBox(), { key: "Enter" });
  expect(door.submit).toHaveBeenCalledWith("package.json");
});

it("descends with the right arrow and comes back out with the left, without refetching the way back", async () => {
  await intoProject();
  fireEvent.keyDown(filterBox(), { key: "ArrowDown" }); // src
  fireEvent.keyDown(filterBox(), { key: "ArrowRight" });
  await screen.findByText("App.js");
  expect(cols()).toHaveLength(3);

  fireEvent.keyDown(filterBox(), { key: "ArrowLeft" });
  expect(document.querySelector(".start-b__crumb.is-on").textContent).toBe("systemview");
  // The column he stepped out of is still there and still listed — going back in is a focus move,
  // not a fresh listing.
  expect(cols()).toHaveLength(3);
  fireEvent.keyDown(filterBox(), { key: "ArrowRight" });
  expect(cols()).toHaveLength(3);
  expect(namesIn(2)).toEqual(["organisms", "App.js", "reorganise.md"]);
});

it("opens a deep file at its full project path", async () => {
  const door = await intoProject();
  fireEvent.click(rowIn(1, "src"));
  await screen.findByText("App.js");
  fireEvent.click(rowIn(2, "App.js"));
  fireEvent.keyDown(filterBox(), { key: "Enter" });
  expect(door.submit).toHaveBeenCalledWith("src/App.js");
});

it("walks the machine through the machine door, and an empty folder says it is empty", async () => {
  render(<StartB projectCode="systemview" door={makeDoor()} />);
  fireEvent.click(screen.getByText("~ home"));
  await screen.findByText("notes.txt");
  expect(namesIn(1)).toEqual(["Systemly", "notes.txt"]);

  fireEvent.click(rowIn(1, "Systemly"));
  expect(await screen.findByText("empty folder")).toBeTruthy();
});

it("opens a machine file at its absolute address", async () => {
  const door = makeDoor();
  render(<StartB projectCode="systemview" door={door} />);
  fireEvent.click(screen.getByText("~ home"));
  await screen.findByText("notes.txt");
  fireEvent.click(rowIn(1, "notes.txt"));
  fireEvent.click(document.querySelector(".start-b__open"));
  expect(door.submit).toHaveBeenCalledWith("~/notes.txt");
});

it("re-opens a recent through the door, since nothing recorded whether it was a folder", () => {
  const door = makeDoor({ recents: ["RFCs/RFC-001-a-thing.md"] });
  render(<StartB projectCode="systemview" door={door} />);
  fireEvent.click(screen.getByText("RFCs/RFC-001-a-thing.md"));
  fireEvent.keyDown(filterBox(), { key: "Enter" });
  expect(door.submit).toHaveBeenCalledWith("RFCs/RFC-001-a-thing.md");
  expect(cols()).toHaveLength(1);
});

it("shows a refused listing in the column that asked for it", async () => {
  render(<StartB projectCode="systemview" door={makeDoor()} />);
  fireEvent.click(screen.getByText("/ machine"));
  expect(await screen.findByText("EACCES: /")).toBeTruthy();
  expect(screen.queryByText("listing…")).toBeNull();
});

it("surfaces the door's own error, so a failed resolve is not silent", () => {
  render(<StartB projectCode="systemview" door={makeDoor({ err: "nothing at that path" })} />);
  expect(screen.getByText("nothing at that path")).toBeTruthy();
});

// THE FOOTER BUTTON IS ABOUT OPENING A FILE, and it said two different words depending on what was
// selected. His read, 2026-12-21: *"It should be open 'cause you're opening a file. It only needs to
// be selectable when you're clicking a file."* The folder behaviour he explicitly kept — *"right
// now it goes into the next section if it's a folder, but that doesn't hurt. I ain't mad at it"* —
// so descending stays on the ROW, and the footer stops pretending to be a second way to do it.
describe("the footer button opens a file, and only a file", () => {
  // ARROWING ONTO A FOLDER IS HOW ONE BECOMES *SELECTED* WITHOUT BEING ENTERED — clicking one
  // descends immediately, which moves the selection into the new column, so the click path can
  // never show a selected folder at all. The keyboard path is the one that can.
  const arrowTo = (name) => {
    for (let n = 0; n < 12; n += 1) {
      const on = document.querySelector(".start-b__row.is-on .start-b__name");
      if (on && on.textContent === name) return true;
      fireEvent.keyDown(filterBox(), { key: "ArrowDown" });
    }
    return false;
  };

  it("says Open, never a second word — the folder case is where it said 'Go in'", async () => {
    render(<StartB projectCode="systemview" door={makeDoor()} />);
    fireEvent.click(screen.getByText("~ home"));
    await screen.findByText("Systemly");
    expect(arrowTo("Systemly")).toBe(true);
    expect(document.querySelector(".start-b__open").textContent).toBe("Open");
  });

  it("is NOT pressable while a folder is selected — there is nothing to open yet", async () => {
    render(<StartB projectCode="systemview" door={makeDoor()} />);
    fireEvent.click(screen.getByText("~ home"));
    await screen.findByText("Systemly");
    expect(arrowTo("Systemly")).toBe(true);
    expect(document.querySelector(".start-b__open").disabled).toBe(true);
  });

  it("still DESCENDS a folder from the row, which he kept on purpose", async () => {
    render(<StartB projectCode="systemview" door={makeDoor()} />);
    fireEvent.click(screen.getByText("~ home"));
    await screen.findByText("Systemly");
    fireEvent.click(rowIn(1, "Systemly"));
    expect(await screen.findByText("empty folder")).toBeTruthy();
  });

  it("is pressable the moment a file is selected", async () => {
    render(<StartB projectCode="systemview" door={makeDoor()} />);
    fireEvent.click(screen.getByText("~ home"));
    await screen.findByText("notes.txt");
    fireEvent.click(rowIn(1, "notes.txt"));
    expect(document.querySelector(".start-b__open").disabled).toBe(false);
  });
});
