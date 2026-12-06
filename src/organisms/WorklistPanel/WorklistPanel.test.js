import React from "react";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import WorklistPanel from "./WorklistPanel";
import { FIELDS } from "../AgentChat/nudgeSettings";

// THE WORKLIST PAGE — RFC-084 c-worklist-tab's window half: the complete interface, same fields,
// same validation, same door as the chat band's cog. The doors are the shell's, so
// `window.systemview` is the one thing stubbed — the panel draws what the harness said and sends
// one changed field back, keeping no copy of its own (the BandSettings discipline, same reasons).

let writes = [];

const SKILL_DOC = `---
name: web-checkout
description: drive a checkout flow
loopContext: domain
nudgeIdleMin: 12
remindAtObjectives: true
---

# web-checkout
the procedure
`;

const PLAIN_SKILL_DOC = `---
name: plain
description: sets nothing
---
body
`;

const JOB_DOC = `---
requires:
  - subject
nudgeCooldownMin: 45
---

# nightly-sweep
`;

const doors = ({
  nudge = true,
  picks,
  agents = ["manager", "systemview-test"],
  skills = [
    { name: "web-checkout", where: "user", path: "/Users/x/.claude/skills/web-checkout/SKILL.md", text: SKILL_DOC },
    { name: "plain", where: "user", path: "/Users/x/.claude/skills/plain/SKILL.md", text: PLAIN_SKILL_DOC },
  ],
  jobs = [{ id: "nightly-sweep", name: "nightly-sweep", dir: "/Users/x/.autobot/jobs/nightly-sweep", doc: JOB_DOC }],
} = {}) => {
  writes = [];
  const api = {};
  if (nudge)
    api.nudge = {
      read: async () => ({
        ok: true,
        settings: { on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 10, sources: ["job:", "skill:"] },
        ...(picks !== undefined ? { picks } : {}),
      }),
      write: async (patch) => {
        writes.push(patch);
        return { ok: true, settings: { on: true, idleMin: 25, cooldownMin: 30, giveUpAfter: 10, sources: ["job:"] } };
      },
    };
  api.agent = {
    defs: async () => agents.map((id) => ({ id })),
    skills: async () => skills,
    saveSkill: async (id, name, where, text) => {
      defWrites.push({ door: "skill", id, name, where, text });
      return { ok: true };
    },
  };
  if (jobs)
    api.jobs = {
      list: async () => jobs,
      save: async (rec) => {
        defWrites.push({ door: "job", ...rec });
        return { ok: true };
      },
    };
  window.systemview = api;
};

let defWrites = [];
beforeEach(() => {
  defWrites = [];
});

// The panel is tabbed now — a section renders only when its tab is active. The chaser is the
// default, so it needs no switch; per-definition and live-runs do.
const openTab = (name) => fireEvent.click(screen.getByRole("tab", { name }));

afterEach(() => {
  delete window.systemview;
});

describe("the section tabs — chips-as-tabs, one at a time", () => {
  it("defaults to the chaser and switches on click, hiding the other sections", async () => {
    doors({ picks: {} });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    // chaser is live from the start; the runs body (not just its tab) is not yet shown
    await screen.findByText("nudge unfinished runs");
    expect(screen.queryByText(/nothing picked/i)).toBeNull();
    // switch to runs — the chaser knobs go, the runs section comes
    openTab("Live runs");
    await screen.findByText(/nothing picked/i);
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });

  it("groups the chaser knobs — managers under its own 'who may assign' heading, not mid-cadence", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    // exact match — the group labels, not the help prose that reuses the phrase
    expect(screen.getByText("Who may assign work")).toBeInTheDocument();
    expect(screen.getByText("Your own top-level list")).toBeInTheDocument();
  });
});

describe("the chaser's knobs — in full, from the door", () => {
  it("renders EVERY field nudgeSettings declares, valued from the stubbed read", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    // every field, not a curated subset — the page is the COMPLETE interface
    FIELDS.forEach((f) => expect(screen.getAllByText(f.label).length).toBeGreaterThan(0));
    // the values are the harness's, not defaults of the panel's own
    const numbers = screen.getAllByRole("spinbutton");
    expect(numbers.some((n) => n.value === "20")).toBe(true); // idleMin
    expect(numbers.some((n) => n.value === "30")).toBe(true); // cooldownMin
  });

  it("a changed field round-trips: one patch out, the door's answer becomes the value", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    const idle = screen.getAllByRole("spinbutton")[0]; // FIELDS order: idleMin first number
    fireEvent.change(idle, { target: { value: "25" } });
    await waitFor(() => expect(writes).toEqual([{ idleMin: 25 }]));
    // the panel keeps no copy — it shows what the write's response said
    await waitFor(() => expect(screen.getAllByRole("spinbutton")[0].value).toBe("25"));
  });

  it("an unchanged value writes nothing — patchFor's null is respected", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "20" } });
    await new Promise((r) => setTimeout(r, 0));
    expect(writes).toEqual([]);
  });

  it("states its own absence when the shell has no nudge door", async () => {
    doors({ nudge: false });
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText(/no nudge door yet/i);
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });
});

describe("per-skill / per-job settings — parsed from each definition's own front matter", () => {
  it("lists the agent's skills and the machine's jobs with the four keys as live controls, seeded from front matter", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-definition");
    await screen.findByText("web-checkout");
    // the four columns exist
    ["loop context", "remind at objectives"].forEach((h) => expect(screen.getByText(h)).toBeInTheDocument());
    // web-checkout's row reflects SKILL_DOC: loopContext domain ON, nudgeIdleMin 12, remind ON
    const skillRow = screen.getByRole("row", { name: /web-checkout/ });
    const boxes = skillRow.querySelectorAll('input[type="checkbox"]');
    expect(boxes[0].checked).toBe(true); // loopContext = domain
    expect(boxes[boxes.length - 1].checked).toBe(true); // remindAtObjectives = true
    expect(skillRow.querySelector('input[type="number"]').value).toBe("12"); // nudgeIdleMin
    // the job's cooldown, out of JOB_DOC — and its nested `requires:` list did not leak into a cell
    const jobRow = screen.getByRole("row", { name: /nightly-sweep/ });
    const jobNums = jobRow.querySelectorAll('input[type="number"]');
    // nudgeCooldownMin is the second minutes column; it carries 45
    expect([...jobNums].some((n) => n.value === "45")).toBe(true);
    // a definition that sets nothing has every control empty/off, and is not marked --set
    const plainRow = screen.getByRole("row", { name: /plain/ });
    expect([...plainRow.querySelectorAll('input[type="number"]')].every((n) => n.value === "")).toBe(true);
    expect([...plainRow.querySelectorAll('input[type="checkbox"]')].every((b) => !b.checked)).toBe(true);
    expect(plainRow.className).not.toContain("--set");
  });

  it("the 'open' affordance opens the full document through the page's own door", async () => {
    doors();
    const opened = [];
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" onOpenDoc={(d) => opened.push(d)} />);
    openTab("Per-definition");
    await screen.findByText("web-checkout");
    const skillRow = screen.getByRole("row", { name: /web-checkout/ });
    fireEvent.click(within(skillRow).getByRole("button", { name: /open/i }));
    expect(opened).toHaveLength(1);
    expect(opened[0].kind).toBe("skill");
    expect(opened[0].name).toBe("web-checkout");
    expect(opened[0].path).toBe("/Users/x/.claude/skills/web-checkout/SKILL.md");
    const jobRow = screen.getByRole("row", { name: /nightly-sweep/ });
    fireEvent.click(within(jobRow).getByRole("button", { name: /open/i }));
    expect(opened[1].kind).toBe("job");
    expect(opened[1].jobId).toBe("nightly-sweep");
    expect(opened[1].path).toBe("/Users/x/.autobot/jobs/nightly-sweep/job.md");
  });

  it("setting a per-skill worklist value writes it into THAT definition's own front matter", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-definition");
    await screen.findByText("plain");
    const plainRow = screen.getByRole("row", { name: /plain/ });
    // turn on the loop-context (domain) for the 'plain' skill, which had set nothing
    const domainBox = plainRow.querySelectorAll('input[type="checkbox"]')[0];
    fireEvent.click(domainBox);
    await waitFor(() => expect(defWrites).toHaveLength(1));
    const w = defWrites[0];
    expect(w.door).toBe("skill");
    expect(w.name).toBe("plain");
    expect(w.text).toMatch(/^---[\s\S]*loopContext: domain[\s\S]*---/); // written into the front matter
    // and the control reflects the saved state without a re-fetch
    await waitFor(() => expect(screen.getByRole("row", { name: /plain/ }).querySelectorAll('input[type="checkbox"]')[0].checked).toBe(true));
  });

  it("a read-only (shipped) kit is shown but its controls are disabled — edited at source, not here", async () => {
    doors({
      skills: [{ name: "kit-skill", where: "synced", path: "/syn/kit-skill/SKILL.md", text: "---\nname: kit-skill\nloopContext: domain\n---\nbody", writable: false }],
      jobs: null,
    });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-definition");
    await screen.findByText("kit-skill");
    const row = screen.getByRole("row", { name: /kit-skill/ });
    expect([...row.querySelectorAll("input")].every((i) => i.disabled)).toBe(true);
    expect(within(row).getByText(/read-only/i)).toBeInTheDocument();
    // clicking a disabled control writes nothing
    fireEvent.click(row.querySelector('input[type="checkbox"]'));
    expect(defWrites).toHaveLength(0);
  });

  it("with no agent picked it says so, and the jobs still list — they are the machine's", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    openTab("Per-definition");
    await screen.findByText("nightly-sweep");
    expect(screen.getByText(/no agent picked/i)).toBeInTheDocument();
    expect(screen.queryByText("web-checkout")).toBeNull();
  });
});

describe("live runs — honest about what the window can read", () => {
  it("with no picks map it says runs are read in the chat band, instead of faking rows", async () => {
    doors(); // read sends no `picks` at all — an older shell
    render(<WorklistPanel projectCode="svt" />);
    openTab("Live runs");
    await screen.findByText(/no window door for runs yet/i);
  });

  it("with picks it shows the chaser's next pick per project", async () => {
    doors({ picks: { svt: { owner: "run:abc", source: "skill:rfc-execution", dueAt: Date.now() + 90000 } } });
    render(<WorklistPanel projectCode="svt" />);
    openTab("Live runs");
    await screen.findByText("skill:rfc-execution");
    expect(screen.getByText("run:abc")).toBeInTheDocument();
    expect(screen.getByText(/~\d+s/)).toBeInTheDocument();
  });

  it("an empty picks map is 'nothing chased', not an absence of the door", async () => {
    doors({ picks: {} });
    render(<WorklistPanel projectCode="svt" />);
    openTab("Live runs");
    await screen.findByText(/nothing picked/i);
  });
});
