import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import Objectives from "./Objectives";
import Objective from "./Objective";
import { MarkdownMembersProvider, MarkdownWriteProvider } from "../context";
import { getAgent } from "../../../utils/hub";

jest.mock("../../../utils/hub", () => ({ getAgent: jest.fn() }));
// Default: no agent, so nothing attaches — the honest jsdom case every test below but the planned
// one relies on. mockReset returns getAgent to undefined between tests.
beforeEach(() => getAgent.mockReset());

// THE THIRD ROLL-UP — `::progress` in the decisions/claims shape: the bar counts and NAVIGATES,
// the objective cards carry the state. These guard the two derivations that moved in the split:
// the links' owner grouping (total, because `owner=` is required at write time — unowned is the
// finding, not the default) and the per-card ledger strip reading the SAME composition as the bar.
//
// No registry here (jsdom has no agent), which is itself the honest case: every objective reads
// unplanned, exactly what `planOf` derives when nothing attaches.

const ARC = [
  "::arc{id=ARC-9 owner=systemview-test title=\"a test arc\"}",
  "",
  ":::objective{id=O1 owner=alpha state=open title=\"first\"}",
  "the body",
  ":::",
  "",
  ":::objective{id=O2 owner=beta state=doing title=\"second\"}",
  ":::",
  "",
  ":::objective{id=O3 state=blocked blocked=\"waiting on a verdict\" title=\"third\"}",
  ":::",
  "",
  "::progress",
].join("\n");

const mount = (ui, source = ARC) =>
  render(
    <MarkdownMembersProvider value={{ source, projectCode: "systemview-test" }}>
      <MarkdownWriteProvider value={{ editable: false, setAttr: jest.fn() }}>{ui}</MarkdownWriteProvider>
    </MarkdownMembersProvider>,
  );

describe("::objectives — the roll-up counts and navigates", () => {
  it("says its name, the settled counts, and the holes", () => {
    mount(<Objectives />);
    expect(screen.getByText("objectives")).toBeTruthy();
    expect(screen.getByText("settled")).toBeTruthy();
    // nothing attaches in jsdom, so every objective is a hole — and the bar says so
    expect(screen.getByText("3 with no plan")).toBeTruthy();
    expect(screen.getByText("1 blocked")).toBeTruthy();
  });

  it("a station with a plan wears is-planned; the holes beside it stay bare", async () => {
    getAgent.mockReturnValue({
      documentsRegistry: ({ kind }) =>
        Promise.resolve(
          kind === "rfc"
            ? [{ id: "RFC-1", arc: "ARC-9-O1", project: "p", path: "a.md", state: { claims: { met: 0, total: 0 } } }]
            : [],
        ),
    });
    const { container } = mount(<Objectives />);
    const linkOf = (id) =>
      [...container.querySelectorAll(".md-objectives__link")].find((n) => n.textContent === id);
    await waitFor(() => expect(linkOf("O1").className).toContain("is-planned"));
    expect(linkOf("O2").className).not.toContain("is-planned");
    expect(linkOf("O3").className).not.toContain("is-planned");
  });

  it("groups the links by owner, unowned last, each wearing its derived tone", () => {
    const { container } = mount(<Objectives />);
    const whos = [...container.querySelectorAll(".md-objectives__who")].map((n) => n.textContent);
    expect(whos).toEqual(["alpha", "beta", "unowned"]);
    const linkOf = (id) =>
      [...container.querySelectorAll(".md-objectives__link")].find((n) => n.textContent === id);
    expect(linkOf("O1").className).toContain("md-objectives__link--open");
    // O2 is WRITTEN doing and nothing serves it — the typed word carries nothing but blocked, so
    // with no plan moving and no claim met the derivation says open (his table, 2026-11-15)
    expect(linkOf("O2").className).toContain("md-objectives__link--open");
    expect(linkOf("O3").className).toContain("md-objectives__link--blocked");
  });

  it("the bar has LAYERS, like the claims bar — pale claims-walked, solid plans-settled, amber blocked tail", () => {
    const { container } = mount(<Objectives />);
    const bar = container.querySelector(".pl__bar--layered");
    expect(bar).toBeTruthy();
    expect(bar.querySelector(".is-marked")).toBeTruthy();
    expect(bar.querySelector(".is-reviewed")).toBeTruthy();
    expect(bar.querySelector(".is-stalled")).toBeTruthy(); // O3 is blocked in the fixture
  });

  it("a document with no objectives says so instead of a 0/0 bar", () => {
    mount(<Objectives />, "just prose\n\n::progress");
    expect(screen.getByText("no objectives in this document yet")).toBeTruthy();
  });
});

describe("::objective — the card carries the ledger's detail", () => {
  it("in an arc, wears the counts and says what is stopping it — no plan attached", () => {
    const { container } = mount(
      <Objective attrs={{ id: "O1", owner: "alpha", state: "open", title: "first" }} line={3} />,
    );
    expect(container.querySelector(".md-objective__ledger")).toBeTruthy();
    expect(screen.getByText(/no plan attached/)).toBeTruthy();
    // three counts, all honestly empty — nothing attaches in jsdom
    expect(container.querySelectorAll(".md-objective__counts .pl__n.is-none").length).toBe(3);
  });

  it("says blocked ONCE — its own line, not the stopper's copy", () => {
    const { container } = mount(
      <Objective attrs={{ id: "O3", state: "blocked", blocked: "waiting on a verdict", title: "third" }} line={10} />,
    );
    expect(screen.getByText("Blocked — waiting on a verdict")).toBeTruthy();
    const why = [...container.querySelectorAll(".pl__why li")].map((n) => n.textContent);
    expect(why.some((t) => /waiting on a verdict|marked blocked/.test(t))).toBe(false);
  });

  it("outside an arc the card stays plain — no false holes in a planning document", () => {
    const { container } = mount(
      <Objective attrs={{ id: "O1", owner: "alpha", state: "open", title: "first" }} line={1} />,
      ":::objective{id=O1 owner=alpha state=open title=\"first\"}\n:::",
    );
    expect(container.querySelector(".md-objective__ledger")).toBeNull();
    expect(screen.queryByText(/no plan attached/)).toBeNull();
  });
});
