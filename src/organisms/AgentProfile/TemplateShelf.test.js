import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import TemplateShelf from "./TemplateShelf";

// THE TEMPLATE SHELF — the spawn makes a def only, and every refusal the host answers is SHOWN
// in its own words, never retried past. hostAgents is mocked at the module seam: the shelf owns
// no store and these tests own no harness. The shelf lives on the Agents & context page — it
// first shipped inside a component nothing mounted, which is why these tests also assert the
// shelf renders standalone from its props alone.

// The house renderer drags an ESM chain Jest cannot parse — and these tests assert the shelf's
// behaviour, not markdown rendering, so the atom is a passthrough here.
jest.mock("../../atoms/Markdown/Markdown", () => ({ children }) => require("react").createElement("div", { "data-testid": "roledoc" }, children));

jest.mock("../../utils/hostAgents", () => ({
  hasTemplates: () => true,
  listDefs: async () => [{ id: "manager", name: "manager", projectCode: "manager" }],
  getTemplate: async (name) => ({ template: true, id: "", name: "", def: { description: "run the fleet", prompt: "# The manager\n\nrole doc body", hooks: ["a", "b"] } }),
  listTemplates: async () => [{ name: "manager-shape", description: "run the fleet" }],
  createTemplate: async () => ({ ok: true }),
  removeTemplate: async () => ({ ok: true }),
  createAgent: jest.fn(),
}));
const hostAgents = require("../../utils/hostAgents");

const AGENTS = [{ id: "manager", name: "manager", projectCode: "manager" }];

// CRA sets resetMocks, which strips factory implementations before each test — so the refusal is
// armed HERE, not in the factory, or the mock answers undefined and the shelf reads success.
beforeEach(() => {
  hostAgents.createAgent.mockResolvedValue({
    ok: false,
    error: 'project "taken" already has its agent: manager. One agent per project — a spawn claims an UNOWNED one',
  });
});

it("lists the templates and opens the spawn form", async () => {
  await act(async () => { render(<TemplateShelf agents={AGENTS} />); });
  expect(screen.getByText("manager-shape")).toBeInTheDocument();
  fireEvent.click(screen.getByText("manager-shape"));
  await act(async () => {});
  fireEvent.click(screen.getByText("spawn an agent from this"));
  expect(screen.getByPlaceholderText(/lowercase, dashes/)).toBeInTheDocument();
  // created, not running — the button says what the press does
  expect(screen.getByText(/create — def only/)).toBeInTheDocument();
});

it("a refusal is shown in the host's own words, and nothing closes over it", async () => {
  await act(async () => { render(<TemplateShelf agents={AGENTS} />); });
  fireEvent.click(screen.getByText("manager-shape"));
  await act(async () => {});
  fireEvent.click(screen.getByText("spawn an agent from this"));
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "taken" } });
  await act(async () => { fireEvent.click(screen.getByText(/create — def only/)); });
  expect(hostAgents.createAgent).toHaveBeenCalledWith(expect.objectContaining({ template: "manager-shape", id: "second", projectCode: "taken" }));
  expect(screen.getByText(/already has its agent/)).toBeInTheDocument();
  // the form is still open — a refusal never silently resets the answers
  expect(screen.getByPlaceholderText(/lowercase, dashes/).value).toBe("second");
});

it("a successful spawn clears the form and tells the page", async () => {
  hostAgents.createAgent.mockResolvedValue({ ok: true, id: "second" });
  const onSpawned = jest.fn();
  await act(async () => { render(<TemplateShelf agents={AGENTS} onSpawned={onSpawned} />); });
  fireEvent.click(screen.getByText("manager-shape"));
  await act(async () => {});
  fireEvent.click(screen.getByText("spawn an agent from this"));
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "fresh" } });
  await act(async () => { fireEvent.click(screen.getByText(/create — def only/)); });
  expect(onSpawned).toHaveBeenCalled();
  expect(screen.queryByPlaceholderText(/lowercase, dashes/)).not.toBeInTheDocument();
});
