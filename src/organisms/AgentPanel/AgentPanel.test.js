import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import AgentPanel from "./AgentPanel";

// THE TEMPLATE SHELF — the spawn makes a def only, and every refusal the host answers is SHOWN
// in its own words, never retried past. hostAgents is mocked at the module seam: the panel owns
// no store and these tests own no harness.

jest.mock("../../utils/hostAgents", () => ({
  hasAgents: () => true,
  hasTemplates: () => true,
  listDefs: async () => [{ id: "manager", name: "manager", projectCode: "manager" }],
  liveSessions: async () => [],
  agentRuns: async () => ({}),
  killSession: async () => {},
  listTemplates: async () => [{ name: "manager-shape", description: "run the fleet" }],
  createTemplate: async () => ({ ok: true }),
  removeTemplate: async () => ({ ok: true }),
  createAgent: jest.fn(),
}));
const hostAgents = require("../../utils/hostAgents");

// CRA sets resetMocks, which strips factory implementations before each test — so the refusal is
// armed HERE, not in the factory, or the mock answers undefined and the panel reads success.
beforeEach(() => {
  hostAgents.createAgent.mockResolvedValue({
    ok: false,
    error: 'project "taken" already has its agent: manager. One agent per project — a spawn claims an UNOWNED one',
  });
});

it("lists the templates and opens the spawn form", async () => {
  await act(async () => { render(<AgentPanel />); });
  expect(screen.getByText("manager-shape")).toBeInTheDocument();
  fireEvent.click(screen.getByText("spawn"));
  expect(screen.getByPlaceholderText(/id — lowercase/)).toBeInTheDocument();
  // created, not running — the button says what the press does
  expect(screen.getByText(/create — def only/)).toBeInTheDocument();
});

it("a refusal is shown in the host's own words, and nothing closes over it", async () => {
  await act(async () => { render(<AgentPanel />); });
  fireEvent.click(screen.getByText("spawn"));
  fireEvent.change(screen.getByPlaceholderText(/id — lowercase/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/projectCode/), { target: { value: "taken" } });
  await act(async () => { fireEvent.click(screen.getByText(/create — def only/)); });
  expect(hostAgents.createAgent).toHaveBeenCalledWith(expect.objectContaining({ template: "manager-shape", id: "second", projectCode: "taken" }));
  expect(screen.getByText(/already has its agent/)).toBeInTheDocument();
  // the form is still open — a refusal never silently resets the answers
  expect(screen.getByPlaceholderText(/id — lowercase/).value).toBe("second");
});
