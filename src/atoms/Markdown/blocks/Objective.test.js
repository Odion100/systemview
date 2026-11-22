import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import Objective from "./Objective";
import { MarkdownMembersProvider, MarkdownWriteProvider } from "../context";
import { rollup, toneOf, wordOf, worstStation } from "../../PlanLedger/PlanLedger";
import { getAgent } from "../../../utils/hub";
import { askProofs } from "../../../utils/proofsBus";
import { openAddress } from "../openRef";

// THE LEDGER ROW, ON THE CARD — these guards moved here WITH the behavior (2026-11-15: the arc
// ledger's per-objective rows became the objective cards' own detail; `::progress` slimmed to the
// roll-up). Same assertions, new seat: the plans serving an objective, each with its own station,
// name and counts; the arc-qualified run address; each plan running and opening its OWN document.

jest.mock("../../../utils/hub", () => ({ getAgent: jest.fn() }));
jest.mock("../../../utils/proofsBus", () => ({
  askProofs: jest.fn(),
  clear: jest.fn(),
  subscribe: jest.fn(() => () => {}),
}));
jest.mock("../openRef", () => ({ openAddress: jest.fn() }));

const SOURCE = [
  "::arc{id=ARC-9 owner=systemview-test title=\"a test arc\"}",
  "",
  ":::objective{id=O1 owner=alpha state=open title=\"first\"}",
  "the body",
  ":::",
].join("\n");

// A registry row the shape `plansByObjective` keys on — the plan points at the objective by its
// ARC-QUALIFIED address on its own leaf, never the bare id.
const rfcRow = (over = {}) => ({
  id: "RFC-2",
  title: "every document walks a lifecycle",
  arc: "ARC-9-O1",
  project: "p",
  path: "a.md",
  state: { claims: { met: 2, total: 2 } },
  specs: [{ line: 9, kind: "run", title: "the walk" }],
  ...over,
});

const mountWith = (rows, { attrs = { id: "O1", owner: "alpha", state: "open", title: "first" } } = {}) => {
  getAgent.mockReturnValue({
    documentsRegistry: ({ kind }) => Promise.resolve(kind === "rfc" ? rows : []),
  });
  return render(
    <MarkdownMembersProvider value={{ source: SOURCE, projectCode: "systemview-test" }}>
      <MarkdownWriteProvider value={{ editable: false, setAttr: jest.fn() }}>
        <Objective attrs={attrs} line={3} />
      </MarkdownWriteProvider>
    </MarkdownMembersProvider>,
  );
};

describe("the objective card shows the plans serving it", () => {
  it("each plan with its own station, NAME and counts — never only the objective's roll-up", async () => {
    const { container } = mountWith([rfcRow()]);
    await screen.findByText("RFC-2");
    expect(screen.getByText("every document walks a lifecycle")).toBeInTheDocument();
    expect(container.querySelector(".pl__plan .pl__station").textContent).toBe("draft");
    expect([...container.querySelectorAll(".pl__plan .pl__n")].map((e) => e.textContent)).toEqual(["c2/2", "1"]);
    // the stopper is gone — a planned objective owes no "no plan attached"
    expect(screen.queryByText(/no plan attached/)).toBeNull();
  });

  it("shows a plan that lives in ANOTHER repo — the read must NOT be scoped to the arc's project", async () => {
    // The real failure, modeled: an arc's plans are cross-repo, and a project-scoped registry read
    // excludes a row whose project is not the arc's. The arc here is systemview-test; the plan's
    // project is "p". The mock answers only an UNSCOPED read, so if the hook ever reattaches the
    // arc's projectCode, RFC-2 never arrives and the objective renders as a hole it is not.
    getAgent.mockReturnValue({
      documentsRegistry: ({ kind, projectCode }) =>
        Promise.resolve(kind === "rfc" && !projectCode ? [rfcRow()] : []),
    });
    render(
      <MarkdownMembersProvider value={{ source: SOURCE, projectCode: "systemview-test" }}>
        <MarkdownWriteProvider value={{ editable: false, setAttr: jest.fn() }}>
          <Objective attrs={{ id: "O1", owner: "alpha", state: "open", title: "first" }} line={3} />
        </MarkdownWriteProvider>
      </MarkdownMembersProvider>,
    );
    await screen.findByText("RFC-2");
    expect(screen.queryByText(/no plan attached/)).toBeNull();
  });

  it("the objective's run is ARC-QUALIFIED — `O1` alone matches nothing; plans point at ARC-9-O1", async () => {
    const { container } = mountWith([rfcRow()]);
    await screen.findByText("RFC-2");
    fireEvent.click(container.querySelector(".md-objective__counts .pl__play"));
    expect(askProofs).toHaveBeenCalledWith("systemview-test", { kind: "objective", id: "ARC-9-O1" });
  });

  it("each plan row runs its OWN document, and opens it", async () => {
    const { container } = mountWith([rfcRow()]);
    await screen.findByText("RFC-2");
    fireEvent.click(container.querySelector(".pl__plan .pl__play"));
    expect(askProofs).toHaveBeenCalledWith("systemview-test", { kind: "document", id: "RFC-2" });
    fireEvent.click(container.querySelector(".pl__plan-open"));
    expect(openAddress).toHaveBeenCalledWith(expect.objectContaining({ projectCode: "p", path: "a.md" }));
  });

  it("a plan that has agreed NO claims reads quiet, never as a score it did not get", async () => {
    const { container } = mountWith([rfcRow({ state: { claims: { met: 0, total: 0 } }, specs: [] })]);
    await screen.findByText("RFC-2");
    expect(container.querySelector(".pl__plan .pl__n").className).toContain("is-none");
    // nothing to run, no control — a button that can do nothing is a lie
    expect(container.querySelector(".pl__plan .pl__play")).toBeNull();
  });

  it("every count wears its NOUN and its mark — a card is read, not scanned", async () => {
    const { container } = mountWith([rfcRow()]);
    await screen.findByText("RFC-2");
    const counts = [...container.querySelectorAll(".md-objective__counts > .pl__n")];
    expect(counts.map((e) => e.textContent)).toEqual(["plans1", "claimsc2/2", "specs1"]);
    expect(counts[0].querySelector(".pl__doc")).not.toBeNull();
    expect(counts[1].querySelector(".pl__kind").textContent).toBe("c");
  });

  it("the state is an INDICATOR, not a button — the derived word, in its tone, nothing to press", async () => {
    const { container } = mountWith([rfcRow()]);
    await screen.findByText("RFC-2");
    const state = container.querySelector(".md-objective__state");
    expect(state.tagName).toBe("SPAN"); // a press on a derived state is a hand overruling a derivation
    expect(state.textContent).toBe("ready"); // claims met, plans not settled, nobody said done
    expect(state.className).toContain("md-objective__state--ready");
    // the card's spine wears the same derivation
    expect(container.querySelector(".md-objective").className).toContain("md-objective--ready");
  });
});

describe("the roll-up rule — one control speaking for many", () => {
  it("PART-RUN IS NOT RUNNING: a group only partly answered has not all passed and is not going", () => {
    expect(rollup(["a", "b"], { a: "pass" })).toBe("");
    expect(rollup(["a", "b"], { a: "pass", b: "pass" })).toBe("pass");
    expect(rollup(["a", "b"], { a: "pass", b: "fail" })).toBe("fail");
    expect(rollup(["a", "b"], { a: "running", b: "pass" })).toBe("running");
    expect(rollup(["a"], {})).toBe("");
  });
});

describe("the colours say what is true", () => {
  it("THE DISAGREEMENT OUTRANKS READY — written done over unsettled plans is a conflict, not a green word", () => {
    // written done, plans not settled, claims all met: the old order said "ready" in green beside
    // an amber "written done, but…" — two signals fighting (his catch)
    expect(wordOf({ saysDone: true, ready: true, state: "doing" })).toBe("in progress");
    expect(toneOf({ saysDone: true, ready: true, state: "doing" })).toBe("doing");
    // ready still fires when nobody has pressed done
    expect(wordOf({ ready: true, state: "open" })).toBe("ready");
  });

  it("a met need is a MARK, and a mark can be unproved — written done over unsettled plans wears the amber tick", async () => {
    // O1 needs O2; O2 is written done but its plan is a draft — met on somebody's word
    const src = [
      "::arc{id=ARC-9}",
      "",
      ":::objective{id=O1 owner=alpha state=open title=\"first\" needs=ARC-9-O2}",
      ":::",
      ":::objective{id=O2 owner=beta state=done title=\"second\"}",
      ":::",
    ].join("\n");
    getAgent.mockReturnValue({
      documentsRegistry: ({ kind }) =>
        Promise.resolve(kind === "rfc" ? [rfcRow({ arc: "ARC-9-O2", state: { claims: { met: 0, total: 2 } } })] : []),
    });
    const { container } = render(
      <MarkdownMembersProvider value={{ source: src, projectCode: "systemview-test" }}>
        <MarkdownWriteProvider value={{ editable: false, setAttr: jest.fn() }}>
          <Objective attrs={{ id: "O1", owner: "alpha", state: "open", title: "first", needs: "ARC-9-O2" }} />
        </MarkdownWriteProvider>
      </MarkdownMembersProvider>,
    );
    await screen.findByText(/ARC-9-O2/);
    const need = container.querySelector(".md-objective__need");
    expect(need.className).toContain("md-objective__need--said");
    expect(need.textContent).toContain("✓"); // the mark still counts — it is testimony, not nothing
  });

  it("the plan-count mark wears the WORST station under it — green only when every plan earned it", () => {
    expect(worstStation([{ station: "draft" }, { station: "settled" }])).toBe("draft");
    expect(worstStation([{ station: "approved" }, { station: "settled" }])).toBe("approved");
    // AN ACCEPTED GAP RANKS WITH AN APPROVED PLAN — it is the gap's first movement, and the whole
    // reason the station exists is that an objective served by a gap could not otherwise colour
    // the way one served by an approved RFC does.
    //
    // THE ASSERTION THAT DISCRIMINATES is the pair against `approved`: at the same rank neither
    // displaces the other, so the group keeps `approved`. Rank accepted with `open` instead and
    // this flips — which is the first version of this test, and it passed either way.
    expect(worstStation([{ station: "approved" }, { station: "accepted" }])).toBe("approved");
    expect(worstStation([{ station: "accepted" }, { station: "settled" }])).toBe("accepted");
    // And it still ranks ABOVE open — a filed gap nobody took on is not progress on it.
    expect(worstStation([{ station: "open" }, { station: "accepted" }])).toBe("open");
    expect(worstStation([{ station: "settled" }, { station: "settled" }])).toBe("settled");
  });
});
