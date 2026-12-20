import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import WorklistPanel from "./WorklistPanel";
import { FIELDS } from "../AgentChat/nudgeSettings";

// THE SUITE CONTROLS TIME, because the component does not and must not: it polls `api.read()` on a
// real 5s interval, and jest's default per-test timeout is 5000ms. That is a collision by
// construction — a test that runs long enough gets a poll landing inside its own assertions, with
// the re-render and the promise resolution that follow.
//
// Measured 2026-12-20 across five `yarn verify` runs: this suite failed in four of them, on a
// DIFFERENT test each time, always a 5000ms timeout, and passed 42/42 in isolation every time. A
// different victim each run is the tell that it is timing and not logic.
//
// FAKE TIMERS WERE THE FIRST ANSWER AND THEY ARE THE WRONG ONE: testing-library's `findBy*` waits
// on real time, so `jest.useFakeTimers()` failed all 42 at once. What is actually wrong is the
// COINCIDENCE — the poll interval and the default test timeout are the same 5000ms, so a slow test
// is guaranteed to meet a poll. Four times the interval removes the degeneracy; it is not a longer
// leash for a slow test, it is a timeout that no longer lines up with the thing it is racing.
jest.setTimeout(20000);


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


// THE HOUSE RULES ARE NO LONGER A TAB — they are the first line of the settings selector (his
// unification, 2026-12-13). Every test that used to open the Defaults or Who-may-assign tab walks
// the same way he does: into Settings, onto the house line, then to the page it wants.
const openHouse = async (page = "house") => {
  openTab("Settings");
  const line = await screen.findByRole("button", { name: /the house rules/i });
  fireEvent.click(line);
  if (page === "assign") {
    fireEvent.click(await screen.findByRole("button", { name: /who may hand work out/i }));
  }
};

describe("the section tabs — one at a time", () => {
  it("opens on Settings, where the house rules are the first line — and switches to runs on click", async () => {
    doors({ picks: {} });
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    // TWO TABS NOW: the house rules stopped being a tab of their own and became the first line of
    // the settings selector, so this asserts the walk he actually makes.
    await openHouse();
    await screen.findByText("nudge unfinished runs");
    expect(screen.queryByText(/nothing picked/i)).toBeNull();
    // switch to runs — the default knobs go, the runs section comes
    openTab("Live runs");
    await screen.findByText(/nothing picked/i);
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });

  it("who may hand work out is its own page under the house rules — never mixed into the cadence", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await openHouse();
    await screen.findByText("nudge unfinished runs");
    // the Defaults tab carries the default-list group but NOT the who-may-assign control
    expect(screen.getByRole("button", { name: /your own list/i })).toBeInTheDocument();
    // managers are a page of their own under the house rules, never a field in the cadence
    expect(screen.queryByText("managers")).toBeNull();
    // it is on its own page instead — pressed, not awaited through the helper (the helper
    // re-opens the tab, which would reset the pick this assertion depends on)
    fireEvent.click(screen.getByRole("button", { name: /who may hand work out/i }));
    expect(await screen.findByText("managers")).toBeInTheDocument();
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });
});

describe("the default nudge knobs — from the door", () => {
  it("renders every house-rules field across its pages, valued from the stubbed read", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await openHouse();
    await screen.findByText("nudge unfinished runs");
    // THE HOUSE IS THREE PAGES NOW, not one tab: the cadence, who may hand work out, and your own
    // list. The test walks them the way he does and asserts each page carries its own fields —
    // asserting one wall of them was asserting the old shape, not the behaviour.
    const CADENCE = FIELDS.filter((f) => !["managers", "planStaleMin", "planAfterCompaction", "keepHours"].includes(f.key));
    CADENCE.forEach((f) => expect(screen.getAllByText(f.label).length).toBeGreaterThan(0));
    // the values are the harness's, not defaults of the panel's own
    const numbers = screen.getAllByRole("spinbutton");
    expect(numbers.some((n) => n.value === "20")).toBe(true); // the stub's idleMin, not a panel default

    fireEvent.click(screen.getByRole("button", { name: /your own list/i }));
    await screen.findByText("default list still");

    fireEvent.click(screen.getByRole("button", { name: /who may hand work out/i }));
    await screen.findByText("managers");
  });

  it("a changed field round-trips: one patch out, the door's answer becomes the value", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" />);
    await openHouse();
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
    await openHouse();
    await screen.findByText("nudge unfinished runs");
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "20" } });
    await new Promise((r) => setTimeout(r, 0));
    expect(writes).toEqual([]);
  });

  it("states its own absence when the shell has no nudge door", async () => {
    doors({ nudge: false });
    render(<WorklistPanel projectCode="svt" />);
    await screen.findByText(/no nudge door/i, {}, { timeout: 3000 });
    expect(screen.queryByText("nudge unfinished runs")).toBeNull();
  });
});

describe("per-skill nudge settings — the skills are chips, the picked one is configured below", () => {
  it("shows the nudge cadence for the picked skill, its set value as an override and the default as the fallback", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    await openHouse();
    openTab("Settings");
    // the skills (and the machine job) are chips
    const webChip = await screen.findByRole("button", { name: /web-checkout/ });
    fireEvent.click(webChip);
    // the editor shows the nudge cadence settings and the LOOP CONTEXT editor — his overrule
    // 2026-12-12 of the earlier "not a knob" call: the standing text is worked RIGHT HERE, saved
    // into the document's own section. remind-at-objectives stays a document-authored flag.
    expect(screen.getByText(/nudge settings for/i)).toBeInTheDocument();
    // LOOP CONTEXT IS ITS OWN PAGE in the editor (the concern rail picks it), so the test walks
    // there the way he does instead of asserting a control that used to be always-rendered.
    fireEvent.click(screen.getByRole("button", { name: /^loop context/i }));
    expect(document.querySelector(".wlsv-c-focus__looptext")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^nudge/i }));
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
    openTab("Settings");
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
    openTab("Settings");
    await screen.findByRole("button", { name: /web-checkout/ });
    expect(screen.queryByRole("button", { name: /^open$/i })).toBeNull();
  });

  it("setting a skill's nudge value writes it into THAT skill's own front matter", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Settings");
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
    openTab("Settings");
    const plainChip = await screen.findByRole("button", { name: /^plain/ });
    fireEvent.click(plainChip);
    fireEvent.click(screen.getByRole("button", { name: /^loop context/i }));
    const area = document.querySelector(".wlsv-c-focus__looptext");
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
    openTab("Settings");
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
    openTab("Settings");
    const chip = await screen.findByRole("button", { name: /kit-skill/ });
    fireEvent.click(chip);
    // the mark appears on its line in the selector and again in the head — one is enough to prove
    expect(screen.getAllByText(/read-only/i).length).toBeGreaterThan(0);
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
    openTab("Settings");
    // skills AND jobs are chips, with no agent ever picked by hand
    await screen.findByRole("button", { name: /web-checkout/ });
    expect(screen.getByRole("button", { name: /nightly-sweep/ })).toBeInTheDocument();
    // and the old "no agent picked" gate is gone
    expect(screen.queryByText(/no agent picked/i)).toBeNull();
    // NO AGENT FILTER AT ALL — his ruling, said twice: per skill, never per skill per agent.
    // The eye the list is read through seeds itself; no combobox offers it.
    expect(screen.queryByRole("combobox")).toBeNull();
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
describe("no layout chips — alternatives are whole-page designs, never a re-skin of one section", () => {
  it("offers no dressing chips inside the per-skill editor (his correction: 'it should be a design')", async () => {
    doors();
    render(<WorklistPanel projectCode="svt" agentId="systemview-test" />);
    openTab("Settings");
    await screen.findByRole("button", { name: /web-checkout/ });
    for (const name of ["current", "ledger", "console", "sheet"])
      expect(screen.queryByRole("button", { name })).toBeNull();
    expect(screen.queryByText(/^layout$/)).toBeNull();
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
    openTab("Settings");
    fireEvent.click(await screen.findByRole("button", { name: /web-checkout/ }));
    fireEvent.click(screen.getByRole("button", { name: /^milestone/i }));
    // the posts are facts in the order a run passes them — never pressable
    for (const m of ["find", "act", "verify"]) {
      const post = screen.getByText(m);
      expect(post.closest("button")).toBeNull();
      expect(post.className).toMatch(/flag/);
    }
    // a definition declaring none says so in words rather than showing an empty rail
    fireEvent.click(screen.getByRole("button", { name: /^plain/ }));
    fireEvent.click(screen.getByRole("button", { name: /^milestone/i }));
    expect(screen.getByText(/declares no milestones/i)).toBeInTheDocument();
  });
});
