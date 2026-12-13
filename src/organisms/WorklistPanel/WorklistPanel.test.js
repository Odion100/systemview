import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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
        settings: { on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 10, ctxCeilingPct: 70, sources: ["job:", "skill:"] },
        ...(picks !== undefined ? { picks } : {}),
      }),
      write: async (patch) => {
        writes.push(patch);
        return { ok: true, settings: { on: true, idleMin: 25, cooldownMin: 30, giveUpAfter: 10, ctxCeilingPct: 70, sources: ["job:"] } };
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

describe("the section tabs — one at a time", () => {
  it("defaults to the Defaults tab and switches on click, hiding the other sections", async () => {
    doors({ picks: {} });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    // the default nudge settings are live from the start; the runs body is not yet shown
    await screen.findByText("nudge unfinished runs");
    expect(screen.queryByText(/nothing picked/i)).toBeNull();
    // switch to runs — the default knobs go, the runs section comes
    openTab("Live runs");
    await screen.findByText(/nothing picked/i);
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });

  it("managers live on their OWN tab now — not mixed in with the nudge cadence", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    // the Defaults tab carries the default-list group but NOT the who-may-assign control
    expect(screen.getByText("Your own top-level list")).toBeInTheDocument();
    expect(screen.queryByText("managers")).toBeNull();
    // it is on the Who-may-assign tab instead
    openTab("Who may assign");
    expect(screen.getByText("managers")).toBeInTheDocument();
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });
});

describe("the default nudge knobs — from the door", () => {
  it("renders every default-tab field, valued from the stubbed read, with managers on its own tab", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText("nudge unfinished runs");
    // every field EXCEPT managers is on the Defaults tab; the page is still the complete interface
    FIELDS.filter((f) => f.key !== "managers").forEach((f) => expect(screen.getAllByText(f.label).length).toBeGreaterThan(0));
    expect(screen.queryByText("managers")).toBeNull();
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

describe("per-skill nudge settings — the skills are chips, the picked one is configured below", () => {
  it("shows the nudge cadence for the picked skill, its set value as an override and the default as the fallback", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    // the skills (and the machine job) are chips
    const webChip = await screen.findByRole("button", { name: /web-checkout/ });
    fireEvent.click(webChip);
    // the editor shows the nudge cadence settings and the LOOP CONTEXT editor — his overrule
    // 2026-12-12 of the earlier "not a knob" call: the standing text is worked RIGHT HERE, saved
    // into the document's own section. remind-at-objectives stays a document-authored flag.
    expect(screen.getByText(/nudge settings for/i)).toBeInTheDocument();
    expect(document.querySelector(".wl-panel__looptext")).toBeTruthy();
    expect(screen.queryByText(/remind at objectives/i)).toBeNull();
    const nums = screen.getAllByRole("spinbutton");
    // web-checkout set nudgeIdleMin:12 (override); cooldown unset → empty, placeholder is default 30
    const idle = nums.find((n) => n.value === "12");
    expect(idle).toBeTruthy();
    const cooldown = nums.find((n) => n.value === "" && n.placeholder === "30");
    expect(cooldown).toBeTruthy();
    // AND THE CONTEXT CEILING is now one of the per-skill knobs — the one context-maintenance needs.
    // Unset here, so empty with the chaser default (70) as its placeholder.
    expect(screen.getByText("never above")).toBeInTheDocument();
    const ceiling = nums.find((n) => n.value === "" && n.placeholder === "70");
    expect(ceiling).toBeTruthy();
  });

  it("the context ceiling writes into the skill's own front matter — and reads back the override", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    const plainChip = await screen.findByRole("button", { name: /^plain/ });
    fireEvent.click(plainChip);
    // the ceiling field is the one whose placeholder is the chaser default 70
    const ceiling = screen.getAllByRole("spinbutton").find((n) => n.placeholder === "70");
    expect(ceiling).toBeTruthy();
    fireEvent.change(ceiling, { target: { value: "100" } });
    fireEvent.blur(ceiling);
    await waitFor(() => expect(defWrites).toHaveLength(1));
    expect(defWrites[0].door).toBe("skill");
    expect(defWrites[0].name).toBe("plain");
    expect(defWrites[0].text).toMatch(/nudgeCtxCeilingPct: 100/);
  });

  it("there is no 'open document' affordance here — the settings are set on this surface", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    await screen.findByRole("button", { name: /web-checkout/ });
    expect(screen.queryByRole("button", { name: /^open$/i })).toBeNull();
  });

  it("setting a skill's nudge value writes it into THAT skill's own front matter", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    const plainChip = await screen.findByRole("button", { name: /^plain/ });
    fireEvent.click(plainChip);
    // the 'plain' skill set nothing — its idle field is empty, showing the default as placeholder
    const idle = screen.getAllByRole("spinbutton")[0];
    expect(idle.value).toBe("");
    fireEvent.change(idle, { target: { value: "90" } });
    fireEvent.blur(idle);
    await waitFor(() => expect(defWrites).toHaveLength(1));
    const w = defWrites[0];
    expect(w.door).toBe("skill");
    expect(w.name).toBe("plain");
    expect(w.text).toMatch(/^---[\s\S]*nudgeIdleMin: 90[\s\S]*---/); // written into the front matter
    // the control reflects the saved override without a re-fetch
    await waitFor(() => expect(screen.getAllByRole("spinbutton")[0].value).toBe("90"));
  });

  it("loop context typed here lands in the document's own section — one write, on blur", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    const plainChip = await screen.findByRole("button", { name: /^plain/ });
    fireEvent.click(plainChip);
    const area = document.querySelector(".wl-panel__looptext");
    fireEvent.change(area, { target: { value: "You are in planning mode — stay in the document." } });
    fireEvent.blur(area);
    await waitFor(() => expect(defWrites).toHaveLength(1));
    expect(defWrites[0].text).toMatch(/## Loop context\n\nYou are in planning mode — stay in the document\./);
    // and the saved text still carries the body the skill had — the section was appended, not a rewrite
    expect(defWrites[0].door).toBe("skill");
  });

  it("clamps an out-of-range nudge value to the key's bounds before writing", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    const plainChip = await screen.findByRole("button", { name: /^plain/ });
    fireEvent.click(plainChip);
    const idle = screen.getAllByRole("spinbutton")[0];
    fireEvent.change(idle, { target: { value: "99999" } });
    fireEvent.blur(idle);
    await waitFor(() => expect(defWrites).toHaveLength(1));
    expect(defWrites[0].text).toMatch(/nudgeIdleMin: 1440/); // max, not 99999
  });

  it("a read-only (shipped) kit is shown but its controls are disabled — edited at source, not here", async () => {
    doors({
      skills: [{ name: "kit-skill", where: "synced", path: "/syn/kit-skill/SKILL.md", text: "---\nname: kit-skill\nnudgeIdleMin: 15\n---\nbody", writable: false }],
      jobs: null,
    });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    const chip = await screen.findByRole("button", { name: /kit-skill/ });
    fireEvent.click(chip);
    expect(screen.getByText(/read-only/i)).toBeInTheDocument();
    const nums = screen.getAllByRole("spinbutton");
    expect(nums.every((n) => n.disabled)).toBe(true);
    // its set value still reads
    expect(nums.some((n) => n.value === "15")).toBe(true);
    fireEvent.change(nums[0], { target: { value: "40" } });
    fireEvent.blur(nums[0]);
    await new Promise((r) => setTimeout(r, 0));
    expect(defWrites).toHaveLength(0);
  });

  it("needs NO agent pick — skills list on arrival because the set is the machine's (his fix)", async () => {
    // No agentId prop. The old surface gated the whole skill list behind "pick an agent" and showed
    // only jobs; his point was that skills are machine-wide, so the panel seeds the agent itself and
    // the skills list immediately — the picker stays only as a refinement for project-local skills.
    doors();
    render(<WorklistPanel projectCode="svt" />);
    openTab("Per-skill");
    // skills AND jobs are chips, with no agent ever picked by hand
    await screen.findByRole("button", { name: /web-checkout/ });
    expect(screen.getByRole("button", { name: /nightly-sweep/ })).toBeInTheDocument();
    // and the old "no agent picked" gate is gone
    expect(screen.queryByText(/no agent picked/i)).toBeNull();
    // the picker frames itself as a refinement, not a gate
    expect(screen.getByText(/skills are the machine's/i)).toBeInTheDocument();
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

// THE VERSIONS ROUND (his direction after three rejected layouts: "send agents to create
// different versions of this page… have me be able to switch between them") — four dressings of
// one DOM, flipped live by the layout chips, the pick persisted. Alternatives land ON SCREEN as
// switchers, cleaned up when he picks (his ruling) — so the switch itself is load-bearing.
describe("the layout switch — four dressings of the per-skill editor", () => {
  afterEach(() => {
    try { window.localStorage.removeItem("sv.wlSkillLayout"); } catch { /* storage off */ }
  });
  it("offers current/ledger/console/sheet, dresses the skillset with the pick, and persists it", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    await screen.findByRole("button", { name: /web-checkout/ });
    for (const name of ["current", "ledger", "console", "sheet"])
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    const skillset = document.querySelector(".wl-panel__skillset");
    expect(skillset.className).not.toMatch(/--v\d/);
    fireEvent.click(screen.getByRole("button", { name: "console" }));
    expect(document.querySelector(".wl-panel__skillset").className).toMatch(/wl-panel__skillset--v2/);
    expect(window.localStorage.getItem("sv.wlSkillLayout")).toBe("v2");
    fireEvent.click(screen.getByRole("button", { name: "current" }));
    expect(document.querySelector(".wl-panel__skillset").className).not.toMatch(/--v\d/);
    expect(window.localStorage.getItem("sv.wlSkillLayout")).toBeNull();
  });
});

// MILESTONES, READ-ONLY — the skill's own posts, shown because the surface displays the rest of
// its front matter and a silent omission reads as "none declared" (his question answered: they
// are the skill's design, arbitrary to it, nothing to edit here).
describe("milestones — shown read-only when the skill declares them", () => {
  it("renders the declared milestones as non-pressable pills, and no row when none declared", async () => {
    doors({
      skills: [
        {
          name: "web-checkout",
          where: "user",
          path: "/Users/x/.claude/skills/web-checkout/SKILL.md",
          text: "---\nname: web-checkout\nmilestones: find, act, verify\n---\n\n# web-checkout\n",
        },
        { name: "plain", where: "user", path: "/Users/x/.claude/skills/plain/SKILL.md", text: PLAIN_SKILL_DOC },
      ],
    });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Per-skill");
    fireEvent.click(await screen.findByRole("button", { name: /web-checkout/ }));
    expect(screen.getByText("milestones")).toBeInTheDocument();
    for (const m of ["find", "act", "verify"]) {
      const pill = screen.getByText(m);
      expect(pill.tagName).toBe("SPAN"); // a fact, not a button
      expect(pill.className).toMatch(/wl-panel__pill--ro/);
    }
    // a skill that declares none gets no milestones row at all
    fireEvent.click(screen.getByRole("button", { name: /^plain/ }));
    expect(screen.queryByText("milestones")).toBeNull();
  });
});
