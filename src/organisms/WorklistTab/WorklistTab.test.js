import React from "react";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import WorklistTab from "./WorklistTab";
import { FIELDS } from "../AgentChat/nudgeSettings";

// RFC-084 c-worklist-tab — the worklist tab in the agent context window carries the per-job/skill
// settings in full, beside the same nudge knobs the chat band's cog has.
//
// THE DOORS ARE THE SHELL'S, so `window.systemview` is the one thing stubbed. This panel imports
// only data modules (nudgeSettings, skillSources, the host wrappers) and no markdown renderer, so
// it mounts in jest — the same rung BandSettings' own suite stands on.

const SKILL_TEXT = [
  "---",
  "description: close the books",
  "nudgeIdleMin: 45",
  "loopContext:",
  "  domain: quickbooks.intuit.com",
  "---",
  "# tuned-skill",
].join("\n");

let writes = [];
const doors = ({
  nudge = true,
  picks,
  chaser = {},
  agents = [{ id: "systemview-test", projectCode: "SV" }, { id: "blink", projectCode: "BU" }],
  skills = [
    { name: "tuned-skill", where: "user", text: SKILL_TEXT, path: "/skills/tuned-skill/SKILL.md" },
    { name: "plain-skill", where: "user", text: "# nothing declared" },
  ],
  jobs = [{ id: "nightly", name: "nightly", dir: "/jobs/nightly", doc: "---\nremindAtObjectives: true\n---\n# nightly" }],
} = {}) => {
  writes = [];
  const api = {};
  if (nudge)
    api.nudge = {
      read: async () => ({
        ok: true,
        settings: { on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 10, sources: ["job:"], ...chaser },
        ...(picks !== undefined ? { picks } : {}),
      }),
      write: async (patch) => {
        writes.push(patch);
        return { ok: true, settings: { on: true, idleMin: 25, cooldownMin: 30, giveUpAfter: 10, sources: ["job:"] } };
      },
    };
  api.agent = {
    defs: async () => agents,
    skills: async () => skills,
  };
  api.jobs = { list: async () => jobs };
  window.systemview = api;
};

afterEach(() => {
  delete window.systemview;
});

describe("the nudge knobs — every field, from the stubbed door (c-worklist-tab, the 'in full' half)", () => {
  it("renders every field nudgeSettings declares, plus the summary foot", async () => {
    doors();
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText("nudge unfinished runs")).toBeInTheDocument());
    for (const f of FIELDS) expect(screen.getAllByText(f.label).length).toBeGreaterThan(0);
    // the one-line summary reads the SETTINGS the door answered with
    expect(screen.getByText(/nudge — jobs after 20m quiet/)).toBeInTheDocument();
  });

  it("a changed field round-trips: one write with one key, and the re-read is what is shown", async () => {
    doors();
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText("quiet first")).toBeInTheDocument());
    const input = screen.getAllByRole("spinbutton")[0]; // FIELDS order: idleMin is the first number
    fireEvent.change(input, { target: { value: "25" } });
    await waitFor(() => expect(writes).toEqual([{ idleMin: 25 }]));
    // the panel keeps no copy — the value drawn is the one the WRITE's answer carried
    await waitFor(() => expect(screen.getByText(/after 25m quiet/)).toBeInTheDocument());
  });

  it("an unchanged value writes nothing — patchFor's null is respected", async () => {
    doors();
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText("quiet first")).toBeInTheDocument());
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "20" } });
    await new Promise((r) => setTimeout(r, 20));
    expect(writes).toEqual([]);
  });

  it("states its own absence when the shell has no nudge door", async () => {
    doors({ nudge: false });
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText(/no nudge door yet/i)).toBeInTheDocument());
  });
});

describe("the per-skill/job table — front matter parsed off the real documents", () => {
  it("shows a declared key's value with its unit, and — for the undeclared", async () => {
    doors();
    render(<WorklistTab projectCode="SV" agentId="systemview-test" />);
    const tuned = (await screen.findByText("tuned-skill")).closest("tr");
    expect(within(tuned).getByText("45 min")).toBeInTheDocument();
    expect(within(tuned).getByText("(block)")).toBeInTheDocument();
    const plain = screen.getByText("plain-skill").closest("tr");
    // nothing declared — all four cells say the defaults apply
    expect(within(plain).getAllByText("—")).toHaveLength(4);
    const job = screen.getByText("nightly").closest("tr");
    expect(within(job).getByText("true")).toBeInTheDocument();
  });

  it("clicking a skill row opens the skill's own document through the page's door", async () => {
    doors();
    const opened = [];
    render(<WorklistTab projectCode="SV" agentId="systemview-test" onOpenDoc={(d) => opened.push(d)} />);
    fireEvent.click((await screen.findByText("tuned-skill")).closest("tr"));
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ kind: "skill", name: "tuned-skill", where: "user", path: "/skills/tuned-skill/SKILL.md" });
    expect(opened[0].text).toBe(SKILL_TEXT);
  });

  it("clicking a job row opens the job document as the file it is", async () => {
    doors();
    const opened = [];
    render(<WorklistTab projectCode="SV" agentId="systemview-test" onOpenDoc={(d) => opened.push(d)} />);
    fireEvent.click((await screen.findByText("nightly")).closest("tr"));
    expect(opened[0]).toMatchObject({ kind: "job", jobId: "nightly", path: "/jobs/nightly/job.md" });
  });

  it("with no agent selected it says whose skills these would be, rather than guessing an agent", async () => {
    doors();
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText(/select an agent on the Agents & context tab/i)).toBeInTheDocument());
  });

  it("a harness that cannot answer the skills door is said, not drawn as an empty list", async () => {
    doors();
    delete window.systemview.agent.skills; // old harness: the door itself is missing
    render(<WorklistTab projectCode="SV" agentId="systemview-test" />);
    await waitFor(() => expect(screen.getByText(/cannot answer the skills door/i)).toBeInTheDocument());
  });
});

describe("live runs — only what a door really answers", () => {
  it("shows the chaser's pick for the agent's own project when the door sends one", async () => {
    doors({ picks: { SV: { owner: "run:r1", source: "job:nightly", dueAt: Date.now() + 60000 } } });
    render(<WorklistTab projectCode="SV" agentId="systemview-test" />);
    await waitFor(() => expect(screen.getByText("job:nightly")).toBeInTheDocument());
    expect(screen.getByText(/nudge due in ~\d+s/)).toBeInTheDocument();
  });

  it("a picks map with nothing picked here says so — no run is invented", async () => {
    doors({ picks: {} });
    render(<WorklistTab projectCode="SV" agentId="systemview-test" />);
    await waitFor(() => expect(screen.getByText(/picks no run in SV right now/i)).toBeInTheDocument());
  });

  it("an older shell with no picks map gets the honest absence, never a fake list", async () => {
    doors(); // read() carries no picks key at all
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() => expect(screen.getByText(/predates the picks map/i)).toBeInTheDocument());
  });

  it("with no nudge door at all, the section states the absence of any live-runs door", async () => {
    doors({ nudge: false });
    render(<WorklistTab projectCode="SV" agentId={null} />);
    await waitFor(() =>
      expect(screen.getByText(/no door in this shell lists live worklist runs/i)).toBeInTheDocument(),
    );
  });
});
