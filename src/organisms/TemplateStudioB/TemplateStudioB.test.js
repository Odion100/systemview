import React from "react";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import TemplateStudioB, { fingerprintOf, choreView, subParts } from "./TemplateStudioB";

// THE PROFILE DOSSIER — the contract under test: the rail wears honest fingerprints, the open
// profile maps as sections, every editor touches only the field it owns and the WHOLE record goes
// back through saveTemplate (unknown fields survive), the spawn makes a def only and every refusal
// is the host's own words with nothing reset. hostAgents is mocked at the module seam.

// The house renderer drags an ESM chain Jest cannot parse — these tests assert the dossier's
// behaviour, not markdown rendering, so the atom is a passthrough.
jest.mock("../../atoms/Markdown/Markdown", () => ({ children }) =>
  require("react").createElement("div", { "data-testid": "roledoc" }, children));

jest.mock("../../utils/hostAgents", () => ({
  hasTemplates: jest.fn(),
  listTemplates: jest.fn(),
  getTemplate: jest.fn(),
  saveTemplate: jest.fn(),
  createTemplate: jest.fn(),
  removeTemplate: jest.fn(),
  createAgent: jest.fn(),
  listDefs: jest.fn(),
  getDef: jest.fn(),
  saveDef: jest.fn(),
  removeDef: jest.fn(),
  listHooks: jest.fn(),
  listSkills: jest.fn(),
  listSkillSources: jest.fn(),
  createSkill: jest.fn(),
  listTools: jest.fn(),
  listDocs: jest.fn(),
  listHelp: jest.fn(),
  docsList: jest.fn(),
}));
jest.mock("../AgentProfile/skillSources", () => ({
  skillDoc: (agentId, s) => ({ kind: "skill", agentId, name: s.name, where: s.where, path: s.path, text: s.text }),
}));
// JobsSection reads hostJobs directly — keep it deterministic here (its own suite covers its behavior)
jest.mock("../../utils/hostJobs", () => ({
  hasHostJobs: () => true,
  listJobs: () => Promise.resolve([{ id: "proactive-development", name: "Proactive development", requires: [], doc: "---\n---\n# Proactive development\n\nFind and do the work nobody assigned." }]),
  saveJob: () => Promise.resolve({ ok: true }),
}));
const hostAgents = require("../../utils/hostAgents");

// A record carrying fields NO editor here owns — top-level and inside the def — so the round-trip
// test can prove a save never drops what it does not understand.
const REC = {
  template: true,
  id: "",
  name: "",
  projectCode: "",
  cwd: "",
  futureTop: "kept",
  def: {
    description: "run the fleet",
    prompt: "# The manager\n\nrole doc body",
    hooks: ["context-retrieval"],
    chores: [{ what: "walk the specs", period: "weekly" }],
    subscriptions: [{ what: "note:some-slug@agent:manager", when: ["session-start"], until: { untilTs: 9999999999999 } }],
    tools: ["Bash"],
    mystery: { x: 1 },
  },
  permissionMode: "bypassPermissions",
};

// CRA sets resetMocks, which strips implementations before each test — everything is armed HERE.
beforeEach(() => {
  try { localStorage.clear(); } catch { /* jsdom always has it */ } // the last-opened selection persists across tests otherwise
  // HooksEditor asks the shell directly whether the hooks door exists (it can't tell "no door" from
  // "empty library" through listHooks alone) — stub it so the unified hook list renders in tests.
  window.systemview = { agent: { hooks: () => {} } };
  hostAgents.hasTemplates.mockReturnValue(true);
  hostAgents.listTemplates.mockResolvedValue([{ name: "manager-shape", description: "run the fleet" }]);
  hostAgents.getTemplate.mockImplementation(async () => JSON.parse(JSON.stringify(REC)));
  hostAgents.saveTemplate.mockResolvedValue({ ok: true });
  hostAgents.createTemplate.mockResolvedValue({ ok: true });
  hostAgents.removeTemplate.mockResolvedValue({ ok: true });
  hostAgents.createAgent.mockResolvedValue({ ok: true });
  hostAgents.listDefs.mockResolvedValue([{ id: "manager", name: "manager", projectCode: "manager", def: { description: "the auditor", prompt: "# manager", hooks: ["context-retrieval"] } }]);
  hostAgents.getDef.mockImplementation(async (id) => ({
    id,
    name: id,
    projectCode: id,
    cwd: "/x",
    permissionMode: "default",
    def: { description: "the auditor", prompt: "# manager\n\nthe disinterested reader", hooks: ["context-retrieval"], secretField: "survives" },
  }));
  hostAgents.saveDef.mockResolvedValue({ ok: true });
  hostAgents.removeDef.mockResolvedValue({ ok: true });
  hostAgents.listHooks.mockResolvedValue({
    hooks: [{ name: "context-retrieval", on: "session-start" }, { name: "perf-watch", on: "perf.hot" }],
    events: [],
    ambient: [],
  });
  hostAgents.docsList.mockResolvedValue({
    corpora: [
      { name: "how-we-work", agents: "everyone" },
      { name: "manager-doc-registry", agents: ["manager"] },
      { name: "buapi-docs", agents: ["buapi"] },
    ],
  });
  hostAgents.listSkills.mockResolvedValue([
    { name: "delegation", where: "user" },
    { name: "rfc-authoring", where: "user" },
  ]);
  hostAgents.listSkillSources.mockResolvedValue([
    { name: "user", writable: true, count: 2, pattern: "~/.claude/skills" },
    { name: "project", writable: false, count: 0, unresolved: true },
  ]);
  hostAgents.createSkill.mockResolvedValue({ ok: true, skill: { name: "new-skill", where: "user", path: "/u/new-skill/SKILL.md", text: "# new-skill\n\n" } });
  hostAgents.listTools.mockResolvedValue({
    selectable: ["Bash", "Read", "Write", "Task", "mcp__systemview__act"],
    always: ["mcp__worklist__wl", "mcp__context__remember"],
    source: "sdk",
  });
  hostAgents.listDocs.mockResolvedValue([
    { key: "agentdoc", label: "manager (the doc)", where: "/x/manager.md", text: "# manager" },
    { key: "claude", label: "CLAUDE.md", where: "/x/CLAUDE.md", text: "# rules" },
  ]);
  hostAgents.listHelp.mockResolvedValue([
    { key: "presence", label: "Presence", where: "/p/presence.md", text: "# presence", side: "agent" },
    { key: "system", label: "System context", where: "/p/system.md", text: "# system", side: "agent" },
    { key: "defining", label: "Defining an agent", where: "/p/def.md", text: "# def", side: "human" },
  ]);
});

// autoSelect off by default in the controlled tests, so a mount lands on a blank dossier and each
// test opens exactly what it means to. The land-on-default behaviour has its own test below.
const mount = async (props) => {
  await act(async () => {
    render(<TemplateStudioB autoSelect={false} {...(props || {})} />);
  });
};
const openProfile = async () => {
  await mount();
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
};
const expand = async (label) => {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
};

it("the rail wears an honest fingerprint and the dossier maps as numbered sections", async () => {
  await openProfile();
  // the fingerprint counted off the def, absent lists absent — scoped to the profile card, since the
  // live agents in the rail wear their own fingerprints now
  const card = within(document.querySelector(".tsb__rail")).getByText("manager-shape").closest("button");
  expect(within(card).getByText("1 hook")).toBeInTheDocument();
  expect(within(card).getByText("1 chore")).toBeInTheDocument();
  expect(within(card).queryByText(/0 corpora/)).not.toBeInTheDocument();
  // the table of contents — every section of the shape is on screen
  ["Role document", "Loop context", "Description", "Corpora", "Hooks", "Skills", "Tools", "Chores", "Jobs", "Subscriptions", "Permissions", "Thinking", "MCP servers", "Spawn an agent"].forEach(
    (s) => expect(screen.getByText(s)).toBeInTheDocument(),
  );
  // the role doc is open by default and rendered by the house renderer
  expect(screen.getByTestId("roledoc")).toHaveTextContent("role doc body");
});

it("the save affordance is present the moment a profile opens — before any edit, so editing visibly persists", async () => {
  await openProfile();
  // clean profile: the bar says edits save, and the control exists but is nothing to press yet
  expect(screen.getByText(/edits to any section save to manager-shape/)).toBeInTheDocument();
  expect(screen.queryByText(/unsaved edits/)).not.toBeInTheDocument();
  expect(screen.getByText("saved")).toBeDisabled();
});

it("an edit saves the WHOLE record back — fields no editor owns survive untouched", async () => {
  await openProfile();
  await expand("Description");
  fireEvent.change(screen.getByPlaceholderText(/one line/), { target: { value: "steers the fleet" } });
  expect(screen.getByText(/unsaved edits to manager-shape/)).toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  expect(hostAgents.saveTemplate).toHaveBeenCalledTimes(1);
  const [name, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(name).toBe("manager-shape");
  expect(body.def.description).toBe("steers the fleet");
  // the blanks stay blank, the unknowns stay whole
  expect(body).toMatchObject({ template: true, id: "", name: "", projectCode: "", cwd: "", futureTop: "kept", permissionMode: "bypassPermissions" });
  expect(body.def.tools).toEqual(["Bash"]);
  expect(body.def.mystery).toEqual({ x: 1 });
  expect(body.def.subscriptions).toHaveLength(1);
  // saved — the bar goes away
  expect(screen.queryByText(/unsaved edits/)).not.toBeInTheDocument();
});

it("ticking a hook line carries it onto the def (the unified hook list)", async () => {
  await openProfile();
  await expand("Hooks");
  // HooksEditor loads its library async on expand — wait for the row, then tick its checkbox
  const row = await screen.findByText("perf-watch");
  fireEvent.click(row.closest("label").querySelector("input"));
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.hooks).toEqual(["context-retrieval", "perf-watch"]);
});

it("unticking the only carried hook removes the key instead of leaving an empty husk", async () => {
  await openProfile();
  await expand("Hooks");
  const row = await screen.findByText("context-retrieval");
  fireEvent.click(row.closest("label").querySelector("input")); // the only carried hook goes off
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect("hooks" in body.def).toBe(false);
});

it("the Tools section groups by SERVER — claude's built-ins one row like everybody — and ticks into def.tools", async () => {
  await openProfile();
  await expand("Tools");
  // THE ROW IS THE SERVER (his design): tools hide until their server row is expanded
  expect(screen.queryByText("Bash")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("claude").closest("button"));
  // the carried tool is ticked; a selectable one it does not carry is not
  expect(screen.getByText("Bash").closest("label").querySelector("input").checked).toBe(true);
  const read = screen.getByText("Read").closest("label").querySelector("input");
  expect(read.checked).toBe(false);
  // an MCP selectable sits under ITS server's row
  fireEvent.click(screen.getByText("systemview").closest("button"));
  expect(screen.getByText("act")).toBeInTheDocument();
  // the harness tools that ride regardless are shown, not tickable
  expect(screen.getByText(/always on/)).toBeInTheDocument();
  expect(screen.getByText(/remember/)).toBeInTheDocument();
  // tick Read in — the allowlist grows, nothing else disturbed
  fireEvent.click(read);
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.tools).toEqual(["Bash", "Read"]);
});

it("the skill row's ARROW opens the skill in the panel (the tick stays carry) via onOpenDoc", async () => {
  const onOpenDoc = jest.fn();
  await act(async () => {
    render(<TemplateStudioB autoSelect={false} onOpenDoc={onOpenDoc} />);
  });
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
  await expand("Skills");
  const arrow = screen.getAllByTitle("open this skill in the panel")[0];
  fireEvent.click(arrow);
  expect(onOpenDoc).toHaveBeenCalledWith(expect.objectContaining({ kind: "skill", name: "delegation" }));
  // the carry list was NOT touched by opening it
  expect(hostAgents.saveTemplate).not.toHaveBeenCalled();
});

it("opening an AGENT loads its doc stack; the Documents section opens each in the panel", async () => {
  const onOpenDoc = jest.fn();
  await act(async () => {
    render(<TemplateStudioB autoSelect={false} onOpenDoc={onOpenDoc} />);
  });
  await act(async () => {
    fireEvent.click(screen.getByText("manager"));
  });
  expect(hostAgents.listDocs).toHaveBeenCalledWith("manager");
  await expand("Loop context");
  // every-agent docs (side==="agent") and this agent's docs, each a row; the human-side help is NOT here
  expect(screen.getByText("Presence")).toBeInTheDocument();
  expect(screen.getByText("System context")).toBeInTheDocument();
  expect(screen.getByText("CLAUDE.md")).toBeInTheDocument();
  expect(screen.queryByText("Defining an agent")).not.toBeInTheDocument();
  // opening presence lifts it as a help doc
  fireEvent.click(screen.getByText("Presence").closest(".tsb__doc-row").querySelector(".tsb__tick-open"));
  expect(onOpenDoc).toHaveBeenCalledWith(expect.objectContaining({ kind: "help", key: "presence" }));
});

it("a template's Documents section says n/a — no identity, no doc stack", async () => {
  await openProfile();
  await expand("Loop context");
  expect(screen.getByText(/a template has no identity or cwd/)).toBeInTheDocument();
});

it("lands on the top agent by default — never a blank page", async () => {
  await act(async () => {
    render(<TemplateStudioB autoSelect />);
  });
  // defs[0] is "manager" → its dossier opens itself, the save bar names it (not manager-shape)
  expect(await screen.findByText(/save to manager —/)).toBeInTheDocument();
});

it("the Corpora section shows the TRUE carry — store audience, not just def.corpora", async () => {
  await mount();
  await act(async () => {
    fireEvent.click(screen.getByText("manager"));
  });
  await expand("Corpora");
  const sec = screen.getByText("Corpora").closest(".tsb__sec");
  // carried via the store — the everyone-scoped and the one scoped to this agent's slot
  expect(within(sec).getByText("how-we-work")).toBeInTheDocument();
  expect(within(sec).getByText("manager-doc-registry")).toBeInTheDocument();
  expect(within(sec).getByText("everyone")).toBeInTheDocument();
  expect(within(sec).getByText("scoped")).toBeInTheDocument();
  // a corpus scoped to a DIFFERENT agent is not carried — it sits in the pinnable list
  expect(within(sec).getByText("buapi-docs")).toBeInTheDocument();
});

it("spawning from an AGENT is a full clone — cuts a working template, spawns from it, removes it", async () => {
  await mount();
  await act(async () => {
    fireEvent.click(screen.getByText("manager"));
  });
  await expand("Spawn an agent");
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "manager-two" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "newproj" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/create — def only/));
  });
  // a working template is cut FROM this agent, spawned from, then removed — full shape, no leftover
  expect(hostAgents.createTemplate).toHaveBeenCalledWith(expect.stringMatching(/^clone-manager-/), "manager");
  const tmp = hostAgents.createTemplate.mock.calls[0][0];
  expect(hostAgents.createAgent).toHaveBeenCalledWith(expect.objectContaining({ template: tmp, id: "manager-two", projectCode: "newproj" }));
  expect(hostAgents.removeTemplate).toHaveBeenCalledWith(tmp);
});

it("the Skills section shows its sources and creates a new skill into the user source, then opens it", async () => {
  const onOpenDoc = jest.fn();
  await mount({ onOpenDoc });
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
  await expand("Skills");
  // sources are shown in their own right — the resolved user source and the unresolved project one
  const sec = screen.getByText("Skills").closest(".tsb__sec");
  expect(within(sec).getByText("sources")).toBeInTheDocument();
  // make one, named in place
  fireEvent.click(screen.getByText("+ new skill"));
  fireEvent.change(screen.getByPlaceholderText(/skill name/), { target: { value: "new-skill" } });
  await act(async () => {
    fireEvent.click(screen.getByText("create"));
  });
  expect(hostAgents.createSkill).toHaveBeenCalledWith("manager", "new-skill", "user", expect.stringContaining("# new-skill"));
  // and it opens to write
  expect(onOpenDoc).toHaveBeenCalledWith(expect.objectContaining({ kind: "skill", name: "new-skill" }));
});

it("the Jobs section lists jobs and opens one in the panel", async () => {
  const onOpenDoc = jest.fn();
  await mount({ onOpenDoc });
  await act(async () => {
    fireEvent.click(screen.getByText("manager-shape"));
  });
  await expand("Jobs");
  const sec = screen.getByText("Jobs").closest(".tsb__sec");
  expect(within(sec).getByText("Proactive development")).toBeInTheDocument();
  fireEvent.click(within(sec).getByTitle(/Read the whole job document/));
  expect(onOpenDoc).toHaveBeenCalledWith(expect.objectContaining({ kind: "job", jobId: "proactive-development" }));
});

it("the MCP servers section wires a server into def.mcpServers — url=remote, else command", async () => {
  await openProfile();
  await expand("MCP servers");
  const sec = screen.getByText("MCP servers").closest(".tsb__sec");
  await act(async () => {
    fireEvent.change(within(sec).getByPlaceholderText("name"), { target: { value: "weather" } });
    fireEvent.change(within(sec).getByPlaceholderText(/^url \(http/), { target: { value: "https://w.example/mcp" } });
  });
  await act(async () => {
    fireEvent.click(within(sec).getByText("wire it"));
  });
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.mcpServers).toEqual([{ name: "weather", url: "https://w.example/mcp" }]);
});

it("the Thinking section stages def.thinking — a budget at/above the 1024 floor, dropped below it", async () => {
  await openProfile();
  await expand("Thinking");
  const budget = screen.getByPlaceholderText("adaptive");
  fireEvent.change(budget, { target: { value: "2048" } });
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  let [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.thinking).toEqual({ budget: 2048 });
});

it("Auto-compaction shows the LIVE system defaults, draws the bar at them, and stages an override", async () => {
  // the same door the chat panel reads — the harness owns the numbers, nothing here bakes 60/85
  window.systemview.compaction = { read: async () => ({ ok: true, settings: { on: true, softPct: 55, hardPct: 90 } }) };
  await openProfile();
  await expand("Auto-compaction");
  // the defaults are VISIBLE numbers, not the word "default" in an empty field (his catch 2026-12-12)
  expect(screen.getByPlaceholderText("55 — system default")).toBeInTheDocument();
  expect(screen.getByPlaceholderText("90 — system default")).toBeInTheDocument();
  expect(screen.getByText(/soft 55%/)).toBeInTheDocument(); // the bar's soft mark sits at the live default
  // an override moves the staged record; blanks stay the system's
  fireEvent.change(screen.getByPlaceholderText("55 — system default"), { target: { value: "40" } });
  // off is a pill, not a menu a card can clip
  fireEvent.click(screen.getByText("off for this agent"));
  await act(async () => {
    fireEvent.click(screen.getByText("save the template"));
  });
  const [, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(body.def.compaction).toEqual({ softPct: 40, on: false });
});

it("a spawn refusal is shown in the host's own words, and nothing closes or resets over it", async () => {
  hostAgents.createAgent.mockResolvedValue({
    ok: false,
    error: 'project "taken" already has its agent: manager. One agent per project — a spawn claims an UNOWNED one',
  });
  await openProfile();
  await expand("Spawn an agent");
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "second" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "taken" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/create — def only/));
  });
  expect(hostAgents.createAgent).toHaveBeenCalledWith(
    expect.objectContaining({ template: "manager-shape", id: "second", projectCode: "taken", cloneFrom: undefined }),
  );
  expect(screen.getByText(/already has its agent/)).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/lowercase, dashes/).value).toBe("second");
});

it("a successful spawn clears the blanks and says created, not running", async () => {
  await openProfile();
  await expand("Spawn an agent");
  fireEvent.change(screen.getByPlaceholderText(/lowercase, dashes/), { target: { value: "fresh-agent" } });
  fireEvent.change(screen.getByPlaceholderText(/must resolve/), { target: { value: "freshproj" } });
  await act(async () => {
    fireEvent.click(screen.getByText(/create — def only/));
  });
  expect(screen.getByText(/created fresh-agent/)).toHaveTextContent("not running");
  expect(screen.getByPlaceholderText(/lowercase, dashes/).value).toBe("");
});

it("duplicate makes a new profile from the SAVED record, through saveTemplate", async () => {
  await openProfile();
  await act(async () => {
    fireEvent.click(screen.getByText("duplicate"));
  });
  fireEvent.change(screen.getByPlaceholderText("template name"), { target: { value: "manager-two" } });
  await act(async () => {
    fireEvent.click(screen.getByText("create it"));
  });
  const [name, body] = hostAgents.saveTemplate.mock.calls[0];
  expect(name).toBe("manager-two");
  expect(body.def.prompt).toBe(REC.def.prompt);
  expect(body.futureTop).toBe("kept");
});

it("without the harness bridge the surface says so instead of rendering empty", async () => {
  hostAgents.hasTemplates.mockReturnValue(false);
  await mount();
  expect(screen.getByText(/harness bridge is not here/)).toBeInTheDocument();
});

it("an empty shelf says so and still offers the live agents to cut a template from", async () => {
  hostAgents.listTemplates.mockResolvedValue([]);
  await mount();
  expect(screen.getByText(/No templates yet/)).toBeInTheDocument();
  // the Agents section is the first derivation now — the roster is always there to cut from
  expect(screen.getByText("Agents")).toBeInTheDocument();
  expect(screen.getByText("manager")).toBeInTheDocument();
});

// A LIVE AGENT opens the same dossier, loaded through getDef and saved through saveDef — the
// configure-an-existing-agent path, and the whole record (fields no editor owns) round-trips.
it("opening an agent loads its def and an edit saves the WHOLE record through saveDef", async () => {
  await mount();
  await act(async () => {
    fireEvent.click(screen.getByText("manager"));
  });
  expect(hostAgents.getDef).toHaveBeenCalledWith("manager");
  // the save bar names the agent, and saves route to it, not to a template
  expect(screen.getByText(/edits to any section save to manager /)).toBeInTheDocument();
  // edit the description (expand its section first), save — saveDef gets the whole record
  await expand("Description");
  const desc = screen.getByPlaceholderText(/one line/);
  fireEvent.change(desc, { target: { value: "the fleet auditor" } });
  await act(async () => {
    fireEvent.click(screen.getByText("update the agent"));
  });
  expect(hostAgents.saveDef).toHaveBeenCalledTimes(1);
  const saved = hostAgents.saveDef.mock.calls[0][0];
  expect(saved.def.description).toBe("the fleet auditor");
  expect(saved.def.secretField).toBe("survives");
  expect(saved.id).toBe("manager");
});

// HOW MUCH THE AGENT SAYS — his ask 2026-12-17. The load-bearing half is the BLANK: choosing
// "unset" must leave `verbosity` ABSENT rather than an empty string or a level somebody did not
// pick, so an agent defined before this control existed keeps doing exactly what it did.
it("saves the chosen verbosity onto the def, and saves UNSET as absent", async () => {
  await mount();
  await act(async () => {
    fireEvent.click(screen.getByText("manager"));
  });
  await expand("Verbosity");
  // SvSelect is a button + menu, not a native select — press it open, then press the option
  const open = () => fireEvent.click(document.querySelector(".tsb__verbosity .sv-select__btn"));
  const choose = (re) => fireEvent.click(screen.getByText(re));
  expect(document.querySelector(".tsb__verbosity .sv-select__btn")).not.toBeNull();
  open();
  choose(/terse — as few words/);
  await act(async () => {
    fireEvent.click(screen.getByText("update the agent"));
  });
  expect(hostAgents.saveDef.mock.calls[0][0].def.verbosity).toBe("terse");

  // and back to unset — absent, not ""
  open();
  choose(/unset — say nothing about length/);
  await act(async () => {
    fireEvent.click(screen.getByText("update the agent"));
  });
  const last = hostAgents.saveDef.mock.calls[hostAgents.saveDef.mock.calls.length - 1][0];
  expect("verbosity" in last.def && last.def.verbosity !== undefined).toBe(false);
});

// the pure readers — the fingerprint counts honestly, both chore shapes read, a sub address parses
it("fingerprintOf, choreView and subParts read the record shapes honestly", () => {
  expect(fingerprintOf(REC)).toEqual(["6-word doc", "1 hook", "1 chore", "1 sub"]);
  expect(fingerprintOf({ def: {} })).toEqual([]);
  expect(choreView("walk the specs")).toEqual({ what: "walk the specs", period: "weekly" });
  expect(choreView({ what: "x", period: "daily" })).toEqual({ what: "x", period: "daily" });
  expect(subParts({ what: "note:some-slug@agent:manager" })).toEqual({ kind: "note", slug: "some-slug", scope: "agent:manager" });
});
