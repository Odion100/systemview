import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import TemplateStudioC from "./TemplateStudioC";

// THE PROFILE DOSSIER — variant C. What these tests hold:
//   - a save round-trips the WHOLE record: fields this surface never heard of ride through;
//   - a mint makes a def only, and a refusal is shown in the host's own words, never retried
//     past, never resetting what was typed;
//   - the map is honest: counts come off the record, absence says "none".
// hostAgents and hostContext are mocked at the module seam: the studio owns no store, these tests
// own no harness.

// The house renderer and editor drag ESM chains Jest cannot parse — and these tests assert the
// studio's behaviour, not rendering, so both atoms are passthroughs here.
jest.mock("../../atoms/Markdown/Markdown", () => ({ children }) =>
  require("react").createElement("div", { "data-testid": "roledoc" }, children));
jest.mock("../../atoms/CodeView/CodeEditor", () => (props) =>
  require("react").createElement("textarea", {
    "data-testid": "doc-editor",
    value: props.value,
    onChange: (e) => props.onChange(e.target.value),
  }));

jest.mock("../../utils/hostAgents", () => ({
  hasTemplates: jest.fn(),
  listTemplates: jest.fn(),
  getTemplate: jest.fn(),
  saveTemplate: jest.fn(),
  createTemplate: jest.fn(),
  removeTemplate: jest.fn(),
  createAgent: jest.fn(),
  listDefs: jest.fn(),
  listHooks: jest.fn(),
}));
jest.mock("../../utils/hostContext", () => ({ collections: jest.fn() }));
const hostAgents = require("../../utils/hostAgents");
const hostContext = require("../../utils/hostContext");

// The record carries a field this surface has never heard of (def.futureField) and a top-level
// extra — the round-trip tests below are about exactly those.
const REC = {
  template: true,
  id: "",
  name: "",
  projectCode: "",
  cwd: "",
  def: {
    description: "runs the fleet",
    prompt: "# The manager\n\nIntent first.",
    hooks: ["context-retrieval"],
    chores: [{ what: "sweep the registry", period: "daily" }],
    subscriptions: [{ what: "note:a-b-c@system", when: ["session-start"], until: { untilTs: Date.now() + 86400000 }, addedAt: 1 }],
    futureField: { the: "harness grew this" },
  },
  permissionMode: "bypassPermissions",
};

// CRA sets resetMocks, which strips implementations before each test — everything is armed HERE.
beforeEach(() => {
  hostAgents.hasTemplates.mockReturnValue(true);
  hostAgents.listTemplates.mockResolvedValue([{ name: "manager-shape", description: "runs the fleet" }]);
  hostAgents.getTemplate.mockImplementation(async () => JSON.parse(JSON.stringify(REC)));
  hostAgents.saveTemplate.mockResolvedValue({ ok: true });
  hostAgents.createTemplate.mockResolvedValue({ ok: true });
  hostAgents.removeTemplate.mockResolvedValue({ ok: true });
  hostAgents.listDefs.mockResolvedValue([{ id: "manager", name: "manager", projectCode: "manager" }]);
  hostAgents.listHooks.mockResolvedValue({
    hooks: [
      { name: "context-retrieval", on: "session-start" },
      { name: "perf-triage", on: "perf.hot" },
    ],
    events: [],
  });
  hostContext.collections.mockResolvedValue([
    { collection: "how-we-work", count: 12 },
    { collection: "ctx-system", count: 40 },
  ]);
  hostAgents.createAgent.mockResolvedValue({
    ok: false,
    error: 'project "taken" already has its agent: manager. One agent per project — a spawn claims an UNOWNED one',
  });
});

const openManagerShape = async () => {
  await act(async () => {
    render(<TemplateStudioC />);
  });
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
  await act(async () => {}); // drain the open's chained reads
};

it("the rail lists profiles with their genomes, and opening one maps it out", async () => {
  await openManagerShape();
  // the genome, counted off the record
  expect(screen.getByText("role doc")).toBeInTheDocument();
  expect(screen.getByText("1 hooks")).toBeInTheDocument();
  // the map: every facet header carries an honest summary before anything expands
  expect(screen.getByText("role document")).toBeInTheDocument();
  expect(screen.getByText(/The manager — \d+ words/)).toBeInTheDocument();
  expect(screen.getByText("none carried")).toBeInTheDocument(); // corpora: absent says none
  expect(screen.getByText("1 daily")).toBeInTheDocument();
  // and the blanks a mint will fill are first-class
  expect(screen.getByText("id")).toBeInTheDocument();
  expect(screen.getByText("project")).toBeInTheDocument();
});

it("an edit round-trips the WHOLE record — unknown fields survive the save untouched", async () => {
  await openManagerShape();
  await act(async () => {
    fireEvent.click(screen.getByText("hooks"));
  });
  // the picker is the hook library; carrying one more is a checkbox, not a form
  fireEvent.click(screen.getByText("perf-triage").closest("label").querySelector("input"));
  expect(screen.getByText(/unsaved edits to manager-shape/)).toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByText("save the profile"));
  });
  await act(async () => {});
  expect(hostAgents.saveTemplate).toHaveBeenCalledTimes(1);
  const [name, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(name).toBe("manager-shape");
  expect(body.template).toBe(true);
  expect(body.id).toBe(""); // the blanks stay blank — identity never rides a profile save
  expect(body.def.hooks).toEqual(["context-retrieval", "perf-triage"]);
  expect(body.def.prompt).toBe(REC.def.prompt); // untouched fields come back byte-identical
  expect(body.def.futureField).toEqual({ the: "harness grew this" }); // never heard of it, still there
  expect(body.permissionMode).toBe("bypassPermissions");
});

it("a chore is edited right there and rides the same whole-record save", async () => {
  await openManagerShape();
  await act(async () => {
    fireEvent.click(screen.getByText("chores"));
  });
  fireEvent.click(screen.getByText("＋ add a chore"));
  const blanks = screen.getAllByPlaceholderText(/what must happen/);
  fireEvent.change(blanks[blanks.length - 1], { target: { value: "wipe the lens" } });
  await act(async () => {
    fireEvent.click(screen.getByText("save the profile"));
  });
  await act(async () => {});
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.chores).toEqual([
    { what: "sweep the registry", period: "daily" },
    { what: "wipe the lens", period: "daily" },
  ]);
});

it("a mint refusal is shown in the host's own words, and nothing resets what was typed", async () => {
  await openManagerShape();
  fireEvent.click(screen.getByText("mint an agent"));
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "taken" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/mint — def only/));
  });
  expect(hostAgents.createAgent).toHaveBeenCalledWith(
    expect.objectContaining({ template: "manager-shape", id: "second", projectCode: "taken" }),
  );
  expect(screen.getByText(/already has its agent/)).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/lowercase, dashes/).value).toBe("second");
});

it("a successful mint says created-not-running and tells the page", async () => {
  hostAgents.createAgent.mockResolvedValue({ ok: true, id: "second" });
  const onSpawned = jest.fn();
  await act(async () => {
    render(<TemplateStudioC onSpawned={onSpawned} />);
  });
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
  fireEvent.click(screen.getByText("mint an agent"));
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "fresh" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/mint — def only/));
  });
  expect(onSpawned).toHaveBeenCalled();
  expect(screen.getByText(/minted second — on the roster now, not running/)).toBeInTheDocument();
  expect(screen.queryByPlaceholderText(/lowercase, dashes/)).not.toBeInTheDocument();
});

it("deriving writes a copy of the SAVED record under the new name", async () => {
  await openManagerShape();
  fireEvent.change(screen.getByPlaceholderText("the new profile's name"), { target: { value: "auditor-shape" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/derive — copies the saved profile/));
  });
  await act(async () => {});
  const call = hostAgents.saveTemplate.mock.calls.find(([n]) => n === "auditor-shape");
  expect(call).toBeTruthy();
  expect(call[1].template).toBe(true);
  expect(call[1].def.futureField).toEqual({ the: "harness grew this" });
  // and a name collision is refused before the host is bothered
  fireEvent.change(screen.getByPlaceholderText("the new profile's name"), { target: { value: "manager-shape" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/derive — copies the saved profile/));
  });
  expect(screen.getByText(/already exists — derive under a new name/)).toBeInTheDocument();
});

it("no profiles says so, and no harness explains itself", async () => {
  hostAgents.listTemplates.mockResolvedValue([]);
  await act(async () => {
    render(<TemplateStudioC />);
  });
  expect(screen.getByText(/No profiles yet/)).toBeInTheDocument();
});

it("without the harness bridge the studio says where profiles live", async () => {
  hostAgents.hasTemplates.mockReturnValue(false);
  await act(async () => {
    render(<TemplateStudioC />);
  });
  expect(screen.getByText(/harness bridge is not here/)).toBeInTheDocument();
});
