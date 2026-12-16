import React from "react";
import { render, screen } from "@testing-library/react";
import ServiceContext from "../../ServiceContext";
import DashboardB from "./DashboardB";

// THE COMPONENT IS A WIRE — every number it shows is proven in dashboardB.data.test.js, so what is
// left to prove here is that it mounts, and that the two answers it must never get wrong are the
// ones it gives: an unmeasured nothing is not a nothing, and a hub with no registry door says so.

const mount = (SystemViewService) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService }}>
      <DashboardB />
    </ServiceContext.Provider>,
  );

describe("the floor mounts on real doors only", () => {
  // A ZERO OVER DOCUMENTS NOBODY COULD READ IS NOT A ZERO. An empty state that reads as "nothing to
  // do" when it means "nothing was read" is the lie this whole system exists to stop.
  it("refuses to call an empty registry a clear floor", async () => {
    mount({ Agent: { documentsRegistry: async () => [] }, SystemView: { projectRoots: async () => ({ a: "/a" }) } });
    await screen.findByText(/nothing is registered in any project — the registry is empty/);
    // and it names the project it could see but found nothing in, rather than drawing a blank page
    expect(screen.getByText(/1 project the hub knows with no registered documents/)).toBeInTheDocument();
  });

  it("says so when the hub has no registry door at all", async () => {
    mount({ Agent: {}, SystemView: {} });
    await screen.findByText(/no document registry door/);
  });

  // THE PRESS IS NEVER HERE. Every control on this page opens a document; nothing on it signs,
  // resolves, retires or ticks anything — the control lives in the document, which is where the
  // facilitation ladder and the clock's keep-or-let-go already are.
  it("offers no verdict control of its own", async () => {
    mount({ Agent: { documentsRegistry: async () => [] }, SystemView: { projectRoots: async () => ({}) } });
    await screen.findByText("The floor");
    const words = screen.getAllByRole("button").map((b) => b.textContent.toLowerCase());
    expect(words.some((w) => /approve|reject|resolve|retire|sign/.test(w))).toBe(false);
  });
});

// ─── THE HOVER CARD ────────────────────────────────────────────────────────────────────────────
//
// His ask: the table he uses for where everything is standing should show the document's
// information on hover, the way the ringed marks do — a card, not the browser's own tooltip.
describe("a bead says what it is on hover", () => {
  const DOC = {
    id: "RFC-200",
    kind: "rfc",
    path: "RFCs/RFC-200.md",
    project: "alpha",
    at: Date.now(),
    state: { verdict: "approved", parsed: Date.now() },
  };

  it("carries a card rather than a native title, and the card names the document", async () => {
    mount({
      Agent: { documentsRegistry: async () => [DOC] },
      SystemView: { projectRoots: async () => ({ alpha: "/repos/alpha" }) },
    });
    await screen.findByText("where everything is standing");
    const bead = document.querySelector(".dbb-bead");
    expect(bead).not.toBeNull();
    // THE NATIVE TOOLTIP IS GONE — two tooltips for one bead is one too many, and the browser's
    // cannot show the ring's reading as anything but more text.
    expect(bead.getAttribute("title")).toBeNull();

    const card = bead.querySelector(".dbb-card");
    expect(card).not.toBeNull();
    expect(card.querySelector(".dbb-card__id").textContent).toContain("RFC-200");
    expect(card.querySelector(".dbb-card__project").textContent).toBe("alpha");
    // decorative: the bead names itself, so the card's words must not become part of that name
    expect(card.getAttribute("aria-hidden")).toBe("true");
    expect(bead.getAttribute("aria-label")).toMatch(/^open RFC-200/);
  });
});

// ─── HOLDING THE ARCS ──────────────────────────────────────────────────────────────────────────
//
// His question: when the arcs are filtered, do the gaps ON those arcs filter with them? They did
// not — every document already carried the arc it is planned into and nothing read the field.
describe("holding the arcs narrows the other trails to what serves one", () => {
  const NOW = Date.now();
  const ARC = { id: "ARC-001", kind: "arc", path: "arcs/a.md", project: "alpha", at: NOW, state: { parsed: NOW } };
  const ON_ARC = { id: "G-10", kind: "gap", path: "gaps/on.md", project: "alpha", arc: "ARC-001-O1", at: NOW, state: { parsed: NOW } };
  const OFF_ARC = { id: "G-11", kind: "gap", path: "gaps/off.md", project: "alpha", at: NOW, state: { parsed: NOW } };
  const PLAN = { id: "RFC-010", kind: "rfc", path: "RFCs/r.md", project: "alpha", arc: "ARC-001-O1", at: NOW, state: { verdict: "approved", parsed: NOW } };

  const ids = (kind) =>
    [...document.querySelectorAll(`.dbb-track--${kind} .dbb-bead__id`)].map((e) => e.textContent);

  it("keeps the gaps on the arc and drops the ones that serve none", async () => {
    mount({
      Agent: { documentsRegistry: async () => [ARC, ON_ARC, OFF_ARC, PLAN] },
      SystemView: { projectRoots: async () => ({ alpha: "/repos/alpha" }) },
    });
    await screen.findByText("where everything is standing");

    // nothing held: both gaps are on the trail
    expect(ids("gap")).toEqual(expect.arrayContaining(["G-10", "G-11"]));

    document.querySelector(".dbb-track--arc .dbb-track__name").click();

    // THE GAP ON THE ARC SURVIVES, the one serving nothing does not
    expect(ids("gap")).toEqual(["G-10"]);
    // and so does the plan that serves it — the same relation, the same answer
    expect(ids("rfc")).toEqual(["RFC-010"]);
    // the arcs themselves are untouched
    expect(ids("arc")).toEqual(["ARC-001"]);
    // AND THE OTHER TRAILS ARE NOT DIMMED AWAY — dimming would hide what the hold just selected
    expect(document.querySelector(".dbb-track--gap").className).not.toContain("is-dimmed");
  });
});
