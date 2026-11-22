import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { stateOf, LifecycleTrail } from "./lifecycle";
import { MarkdownMembersProvider, MarkdownWriteProvider } from "../context";
import { setHub } from "../../../utils/hub";

// RFC-075 — THE TRAIL READS STATE, IT NEVER TESTIFIES. These guard the two rules that matter: the
// current state is the registry's derivation in the kind's vocabulary, and a document with no row
// shows nothing — absence stated beats a trail invented.

afterEach(() => setHub(null));

const withRegistry = (rows) =>
  setHub({ Agent: { documentsRegistry: async () => rows }, SystemView: {} });

const mount = (kind, id) =>
  render(
    <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "" }}>
      <LifecycleTrail kind={kind} id={id} />
    </MarkdownMembersProvider>,
  );

describe("stateOf — the registry's derivation in the kind's vocabulary", () => {
  it("an rfc walks draft → approved → built → settled → retired", () => {
    expect(stateOf("rfc", { state: {} })).toBe("draft");
    expect(stateOf("rfc", { state: { verdict: "approved" } })).toBe("approved");
    expect(stateOf("rfc", { state: { verdict: "approved", built: true } })).toBe("built");
    expect(stateOf("rfc", { state: { verdict: "approved", built: true, settled: true  } })).toBe("settled");
    expect(stateOf("rfc", { state: { verdict: "approved", built: true, retired: true  } })).toBe("retired");
    // AND A DECLINED VERDICT IS NOT A SIXTH WORD — it leaves the plan in draft (his ruling).
    expect(stateOf("rfc", { state: { verdict: "rejected" } })).toBe("draft");
  });
  it("arc, gap and report each speak their own", () => {
    // The arc runs the approval flow and derives UPWARD (RFC-076 §2) — the hand-ticked done flag
    // decides nothing, and the fold's counts on the row are what the word is read from.
    expect(stateOf("arc", { state: { done: true } })).toBe("draft");
    expect(stateOf("arc", { state: { verdict: "approved", objectives: { total: 2, planned: 1, complete: 0 } } })).toBe("approved");
    expect(stateOf("arc", { state: { verdict: "approved", objectives: { total: 2, planned: 2, complete: 1 } } })).toBe("inProgress");
    expect(stateOf("arc", { state: { verdict: "approved", objectives: { total: 2, planned: 2, complete: 2 } } })).toBe("settled");
    expect(stateOf("gap", { state: {} })).toBe("open");
    expect(stateOf("gap", { state: { done: true } })).toBe("resolved");
    expect(stateOf("report", { state: {} })).toBe("filed");
  });
});

describe("the trail — read, never invented", () => {
  it("lights the current station off the registry row", async () => {
    withRegistry([{ id: "RFC-073", state: { verdict: "approved", built: true } }]);
    mount("rfc", "RFC-073");
    const built = await screen.findByText("built");
    expect(built.closest(".sv-trail__st").className).toContain("is-at");
    expect(screen.getByText("draft").closest(".sv-trail__st").className).not.toContain("is-at");
    expect(screen.getByText("retired").closest(".sv-trail__st").className).not.toContain("is-at");
  });

  it("no registry row → no trail at all; the leaf stays the label it was", async () => {
    withRegistry([{ id: "RFC-999", state: {} }]);
    const { container } = mount("rfc", "RFC-073");
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector(".sv-trail")).toBeNull();
  });

  it("no hub at all → nothing, no error", async () => {
    const { container } = mount("rfc", "RFC-073");
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector(".sv-trail")).toBeNull();
  });

  // A REJECTED RFC KEEPS ITS SHAPE and marks the ending it took — the drawing used to swap to two
  // stations, so the whole lifecycle vanished under the press that rejected it.
  // HIS RULING, 2026-11-07: *"why does an RFC go to rejected? I will never reject an RFC — I would
  // just delete it or leave it where it is."* So a declined approval draws no station of its own:
  // the plan stands in draft with its whole lifecycle ahead of it, and the verdict and its reason
  // live on the approval block where the reviewer wrote them. A gap keeps its fork — a gap really
  // is declined on purpose.
  it("a declined RFC draws no rejected station — it stands in draft", async () => {
    withRegistry([{ id: "RFC-050", state: { verdict: "rejected" } }]);
    mount("rfc", "RFC-050");
    expect(await screen.findByText("draft")).toBeTruthy();
    expect(screen.queryByText("rejected")).toBeNull();
    expect(screen.queryByText("approved")).toBeTruthy();
    expect(document.querySelector(".sv-trail__col--split")).toBeNull();
  });
});

// THE STATIONS ARE PRESSABLE (his: *"just give me the ability to click and change it"*). What these
// guard is that a press WRITES THE DOCUMENT rather than storing a state of its own — the file is
// the single source, so the click has to come out as `setAttr` on the leaf's own line.
// `attrs` is the LEAF'S OWN LINE and it is not optional here: the leaf is authoritative for the
// stations it declares, so a test that mounts a row saying `settled` without a leaf saying it is
// testing a document that does not exist.
const mountWritable = (kind, id, write, attrs = {}) =>
  render(
    <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "" }}>
      <MarkdownWriteProvider value={{ editable: true, appendEnd: jest.fn(), ...write }}>
        <LifecycleTrail kind={kind} id={id} line={3} attrs={attrs} />
      </MarkdownWriteProvider>
    </MarkdownMembersProvider>,
  );

describe("pressing a station", () => {
  it("writes the declaration onto the leaf's own line", async () => {
    withRegistry([{ id: "RFC-1", kind: "rfc", state: { verdict: "approved", built: true } }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-1", { setAttr });
    const btn = await screen.findByRole("button", { name: "settled" });
    fireEvent.click(btn);
    expect(setAttr).toHaveBeenCalledTimes(1);
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(3);
    expect(pairs.settled).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pairs.retired).toBe(null);
  });

  it("going BACK clears the declaration instead of storing a new state", async () => {
    withRegistry([{ id: "RFC-2", kind: "rfc", state: { verdict: "approved", built: true, settled: true  } }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-2", { setAttr }, { id: "RFC-2", settled: "2026-10-27" });
    fireEvent.click(await screen.findByRole("button", { name: "built" }));
    // RFC-076 §4.2 — a cleared `retired=` takes its reason and its pointer with it, in the same
    // write, so no document is ever left standing while saying why it was put down.
    expect(setAttr.mock.calls[0][1]).toEqual({ settled: null, retired: null, retiredAs: null, supersededBy: null });
  });

  // `built` is the one station no leaf attribute declares — the claims bar already writes it as a
  // dated STATUS heading, so the press uses the same door.
  it("approved → built appends the STATUS heading rather than inventing an attribute", async () => {
    withRegistry([{ id: "RFC-3", kind: "rfc", state: { verdict: "approved" } }]);
    const appendEnd = jest.fn();
    mountWritable("rfc", "RFC-3", { setAttr: jest.fn(), appendEnd });
    fireEvent.click(await screen.findByRole("button", { name: "built" }));
    expect(appendEnd).toHaveBeenCalledWith(expect.stringMatching(/^## STATUS — built \d{4}-\d{2}-\d{2}$/));
  });

  // A dead button teaches the surface lies. A station a press cannot reach says why, out loud.
  it("a station that comes from somewhere else is REFUSED and says where from", async () => {
    withRegistry([{ id: "RFC-4", kind: "rfc", state: { verdict: "approved", built: true } }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-4", { setAttr });
    fireEvent.click(await screen.findByRole("button", { name: "approved" }));
    expect(setAttr).not.toHaveBeenCalled();
    // c21 — it names the HEADING, which is what actually blocks going back. It used to name the
    // verdict, which is true of going forward and beside the point here.
    expect(await screen.findByRole("status")).toHaveTextContent(/cannot unwrite the ## STATUS heading/);
  });

  it("an arc's settled is refused — it folds up from the plans", async () => {
    withRegistry([
      { id: "ARC-9", kind: "arc", state: { verdict: "approved", objectives: { total: 2, planned: 2, complete: 1 } } },
    ]);
    const setAttr = jest.fn();
    mountWritable("arc", "ARC-9", { setAttr });
    fireEvent.click(await screen.findByRole("button", { name: "settled" }));
    expect(setAttr).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(/plans being settled/);
  });
  it("the in-flight station wears the fold's numbers — complete over total", async () => {
    withRegistry([
      { id: "ARC-10", kind: "arc", state: { verdict: "approved", objectives: { total: 3, planned: 3, complete: 1 } } },
    ]);
    mountWritable("arc", "ARC-10", { setAttr: jest.fn() });
    expect(await screen.findByText("in progress 1/3")).toBeTruthy();
  });

  // A READ-ONLY SURFACE STAYS A READ. No buttons at all where there is nothing to save to.
  it("draws plain text, not controls, where the document cannot be written", async () => {
    withRegistry([{ id: "RFC-5", kind: "rfc", state: { verdict: "approved", built: true  } }]);
    mount("rfc", "RFC-5");
    expect(await screen.findByText("built")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

// HIS BUG, AT THE CONTROL. *"Didn't update automatically when you changed it."* The row is a cache
// of the last parse; the leaf is the document on screen. When they disagree the leaf wins, so a
// `settled=` removed from the file leaves the trail on `built` and the settled station PRESSABLE —
// rather than lit and answering "already settled", which is what a dead button looks like.
describe("the leaf beats a stale registry row", () => {
  it("draws the station the LEAF says, not the one the cached row says", async () => {
    withRegistry([{ id: "RFC-6", kind: "rfc", state: { verdict: "approved", built: true, settled: true } }]);
    mountWritable("rfc", "RFC-6", { setAttr: jest.fn() }, { id: "RFC-6" });
    const built = await screen.findByRole("button", { name: "built" });
    expect(built.closest(".sv-trail__st").className).toMatch(/is-at/);
    expect((await screen.findByRole("button", { name: "settled" })).className).not.toMatch(/--now/);
  });

  it("and pressing settled WRITES, instead of refusing against the cache", async () => {
    withRegistry([{ id: "RFC-7", kind: "rfc", state: { verdict: "approved", built: true, settled: true } }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-7", { setAttr }, { id: "RFC-7" });
    fireEvent.click(await screen.findByRole("button", { name: "settled" }));
    expect(setAttr).toHaveBeenCalledTimes(1);
    expect(setAttr.mock.calls[0][1].settled).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

// ─── RFC-076 §4.3 — THE REASON MENU IS WHAT THE GATE BECAME ────────────────────────────────────
//
// These are the claims you check with a control under your finger: pressing retire OPENS something
// instead of refusing (c15), the words offered change with where you stand (c16), and the one
// reason that needs a pointer asks for it rather than writing a retirement nobody can follow back.
//
// What makes this worth testing at the render level rather than only in `lifecycleState`: the rule
// lives in the pure module, but *whether the button asks at all* lives here — and a press that
// silently wrote `retired=` with no reason would pass every pure test in the file.

describe("retiring asks why — the menu, not a refusal", () => {
  it("c15 · pressing retire on a DRAFT opens the reasons instead of writing anything", async () => {
    withRegistry([{ id: "RFC-10", kind: "rfc", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-10", { setAttr }, { id: "RFC-10" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    // The press is a question, so nothing has been written yet — this is the half that would be
    // silently wrong if the menu were only decoration over an immediate write.
    expect(setAttr).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: /why is this being retired/i })).toBeTruthy();
  });

  it("c16 · from draft the words are cancelled, not out of service", async () => {
    withRegistry([{ id: "RFC-11", kind: "rfc", state: {} }]);
    mountWritable("rfc", "RFC-11", { setAttr: jest.fn() }, { id: "RFC-11" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    expect(screen.getByRole("button", { name: "cancelled" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "out of service" })).toBeNull();
  });

  it("c16 · and from settled it is the other way round", async () => {
    withRegistry([{ id: "RFC-12", kind: "rfc", state: { verdict: "approved", built: true, settled: true } }]);
    mountWritable("rfc", "RFC-12", { setAttr: jest.fn() }, { id: "RFC-12", settled: "2026-10-27" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    expect(screen.getByRole("button", { name: "out of service" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "cancelled" })).toBeNull();
  });

  it("choosing a reason writes the retirement AND the reason, in one write", async () => {
    withRegistry([{ id: "RFC-13", kind: "rfc", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-13", { setAttr }, { id: "RFC-13" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    fireEvent.click(screen.getByRole("button", { name: "cancelled" }));
    expect(setAttr).toHaveBeenCalledTimes(1);
    const [, pairs] = setAttr.mock.calls[0];
    expect(pairs.retired).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pairs.retiredAs).toBe("cancelled");
  });

  it("c7 · superseded with nothing named asks what replaced it, and writes nothing", async () => {
    withRegistry([{ id: "RFC-14", kind: "rfc", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-14", { setAttr }, { id: "RFC-14" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    fireEvent.click(screen.getByRole("button", { name: "superseded" }));
    expect(setAttr).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(/superseded by what/i);
  });

  it("c7 · name the document and the pointer lands on the leaf's own line", async () => {
    withRegistry([{ id: "RFC-15", kind: "rfc", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-15", { setAttr }, { id: "RFC-15" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    // The pointer field is SUMMONED by the reason that needs it — pressing superseded with no
    // document named opens the field instead of writing (his, 2026-10-29: a standing field beside
    // every reason read as a mystery).
    fireEvent.click(screen.getByRole("button", { name: "superseded" }));
    fireEvent.change(screen.getByLabelText("superseded by"), { target: { value: "RFC-081" } });
    fireEvent.click(screen.getByRole("button", { name: "superseded" }));
    const [line, pairs] = setAttr.mock.calls[0];
    expect(line).toBe(3); // the leaf's line — the document's own first line, not a side table
    expect(pairs.retiredAs).toBe("superseded");
    expect(pairs.supersededBy).toBe("RFC-081");
  });

  // Backing out has to be possible, or the menu is a trap: pressing retire would commit you to
  // retiring something the moment you wanted to look at the words.
  it("never mind closes the menu and writes nothing", async () => {
    withRegistry([{ id: "RFC-16", kind: "rfc", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("rfc", "RFC-16", { setAttr }, { id: "RFC-16" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    fireEvent.click(screen.getByRole("button", { name: "never mind" }));
    expect(screen.queryByRole("group", { name: /why is this being retired/i })).toBeNull();
    expect(setAttr).not.toHaveBeenCalled();
  });

  // Every kind, because the gate used to be per-kind and the menu must not be.
  it("a gap and an arc both get the menu, from their own first state", async () => {
    withRegistry([{ id: "G-12", kind: "gap", state: {} }]);
    mountWritable("gap", "G-12", { setAttr: jest.fn() }, { id: "G-12" });
    fireEvent.click(await screen.findByRole("button", { name: "retired" }));
    expect(screen.getByRole("button", { name: "cancelled" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "shelf" })).toBeTruthy();
  });
});

// ─── RFC-076 §4.5 — THE GAP'S FORK AND ITS PROOF, AT THE CONTROL ───────────────────────────────

describe("a gap's two endings, under your finger", () => {
  it("from open, both endings are offered — the fork is a press, not a hidden path", async () => {
    withRegistry([{ id: "G-1", kind: "gap", state: {} }]);
    mountWritable("gap", "G-1", { setAttr: jest.fn() }, { id: "G-1" });
    expect(await screen.findByRole("button", { name: "resolved" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "rejected" })).toBeTruthy();
  });

  // c18 · THE REFUSAL THAT IS A STEP. Pressing resolved on a gap with no evidence must not just
  // say no — it offers the block, because the gap is one block away from being true.
  it("c18 · pressing resolved with no proof offers to attach one instead of refusing", async () => {
    withRegistry([{ id: "G-2", kind: "gap", state: {} }]);
    const setAttr = jest.fn();
    const appendEnd = jest.fn();
    mountWritable("gap", "G-2", { setAttr, appendEnd }, { id: "G-2" });
    fireEvent.click(await screen.findByRole("button", { name: "resolved" }));
    expect(setAttr).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(/evidence, not by saying so/);
    const offer = screen.getByRole("button", { name: "add a proof block" });
    fireEvent.click(offer);
    expect(appendEnd).toHaveBeenCalledWith(expect.stringContaining(":::cmd"));
  });

  it("with a proof on the row, the same press writes resolved=", async () => {
    withRegistry([{ id: "G-3", kind: "gap", state: { hasProof: true } }]);
    const setAttr = jest.fn();
    mountWritable("gap", "G-3", { setAttr }, { id: "G-3" });
    fireEvent.click(await screen.findByRole("button", { name: "resolved" }));
    const [, pairs] = setAttr.mock.calls[0];
    expect(pairs.resolved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("pressing rejected asks why, and writes nothing until it is answered", async () => {
    withRegistry([{ id: "G-4", kind: "gap", state: {} }]);
    const setAttr = jest.fn();
    mountWritable("gap", "G-4", { setAttr }, { id: "G-4" });
    fireEvent.click(await screen.findByRole("button", { name: "rejected" }));
    expect(setAttr).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: /why is this being declined/i })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("why this is declined"), { target: { value: "wontfix" } });
    fireEvent.click(screen.getByRole("button", { name: "decline it" }));
    const [, pairs] = setAttr.mock.calls[0];
    expect(pairs.rejected).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pairs.why).toBe("wontfix");
    expect(pairs.resolved).toBe(null); // the fork — it cannot read as both
  });

  // An RFC's rejection is its approval block's verdict, so the control must NOT offer a reason
  // field there — that would be an affordance for a write that cannot land.
  // A REASON FIELD IS A GAP'S. An rfc has no rejected station at all now, so there is nothing to
  // press and nothing to ask — which is the stronger version of what this claim used to guard.
  it("an rfc offers no rejected station to press", async () => {
    withRegistry([{ id: "RFC-90", kind: "rfc", state: { verdict: "rejected" } }]);
    mountWritable("rfc", "RFC-90", { setAttr: jest.fn() }, { id: "RFC-90" });
    // draft is where a declined RFC STANDS, and it is derived — so it draws as the station you are
    // on, not as a button (c22's rule reaches every kind); the stations ahead stay pressable.
    expect(await screen.findByText("draft")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "draft" })).toBeNull();
    expect(screen.getByRole("button", { name: "approved" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "rejected" })).toBeNull();
  });

  // THE SHAPE NEVER CHANGES ON AN ENDING (his ruling): the fork stays drawn after a resolve — the
  // accent lights the road taken and the untaken ending reads grey, not gone. The press jump this
  // kills: rejecting a gap used to swap the four-station drawing for a three-station one under his
  // finger.
  it("a resolved gap still draws the whole lifecycle — the other ending stays, unlit", async () => {
    withRegistry([{ id: "G-5", kind: "gap", state: { hasProof: true, done: true } }]);
    mountWritable("gap", "G-5", { setAttr: jest.fn() }, { id: "G-5", resolved: "2026-10-28" });
    expect(await screen.findByRole("button", { name: "resolved" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "rejected" })).toBeTruthy();
  });
});

// c6's document half — a retired leaf with a reason nobody put on the list SAYS so in the render,
// read-only included. It was a hover title only the editable render carried, which is a surface
// keeping a fact to itself; the drawer said it and the document did not.
describe("an unreadable retirement reason is said in the document", () => {
  // The leaf is authoritative for the stations it declares, so the fixture carries the real
  // document shape: `retired=` on the leaf, the reason on the row.
  const mountReadOnly = (id, state, attrs) =>
    render(
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "" }}>
        <LifecycleTrail kind="rfc" id={id} attrs={attrs} />
      </MarkdownMembersProvider>,
    );
  it("renders the line visibly on a read-only trail", async () => {
    withRegistry([{ id: "RFC-80", kind: "rfc", state: { verdict: "approved", retired: true, retiredAs: "binned" } }]);
    mountReadOnly("RFC-80", null, { retired: "2026-10-28" });
    expect(await screen.findByRole("note")).toHaveTextContent(/binned — not a reason anything can read/);
  });
  it("and says nothing when the reason is on the list", async () => {
    withRegistry([{ id: "RFC-81", kind: "rfc", state: { verdict: "approved", retired: true, retiredAs: "shelf" } }]);
    mountReadOnly("RFC-81", null, { retired: "2026-10-28" });
    await screen.findByText("retired");
    expect(screen.queryByRole("note")).toBeNull();
  });
});

// ─── C22 — a settled arc's station is not a button, and the panel says why ──────────────────────
// `settled` on an arc is derived upward (every plan settled, in its own document), so the station
// you are standing on has no press that could mean anything — it used to be an enabled button
// whose click silently returned, with the explanation living only in a hover title.
describe("a settled arc (c22)", () => {
  const SETTLED_ARC_ROWS = [
    {
      id: "ARC-7",
      kind: "arc",
      state: { verdict: "approved", objectives: { total: 1, planned: 1, complete: 1 } },
    },
    { id: "RFC-71", kind: "rfc", arc: "ARC-7-O1", state: { verdict: "approved", settled: "2026-10-30" } },
    { id: "RFC-72", kind: "rfc", arc: "ARC-7-O1", state: { verdict: "approved", settled: "2026-11-05" } },
  ];

  it("the settled station is NO BUTTON AT ALL — a span, with the derivation in its title", async () => {
    withRegistry(SETTLED_ARC_ROWS);
    mountWritable("arc", "ARC-7", { setAttr: jest.fn() }, { id: "ARC-7" });
    const st = await screen.findByText("settled");
    expect(screen.queryByRole("button", { name: "settled" })).toBeNull();
    expect(st.closest(".sv-trail__btn").tagName).toBe("SPAN");
    expect(st.closest(".sv-trail__btn").title).toMatch(/comes from every objective's plans being settled/);
    // the stations a press can still REACH stay live
    expect(screen.getByRole("button", { name: "retired" })).toBeEnabled();
  });

  it("the panel SAYS an arc settles when its plans do, naming the last plan that closed", async () => {
    withRegistry(SETTLED_ARC_ROWS);
    mountWritable("arc", "ARC-7", { setAttr: jest.fn() }, { id: "ARC-7" });
    expect(await screen.findByRole("note")).toHaveTextContent(
      "an arc settles when its plans do — RFC-72 (settled 2026-11-05) was the last to close"
    );
  });

  // C19's trigger is OPENING the document — the naming stands with no press required. The source
  // carries the objectives; the registry says which are served.
  it("c19 · OPENING an approved arc with an unplanned objective names it, standing — address and title, no press", async () => {
    withRegistry([
      { id: "ARC-9", kind: "arc", state: { verdict: "approved", objectives: { total: 2, planned: 1, complete: 0 } } },
      { id: "RFC-91", kind: "rfc", arc: "ARC-9-O1", state: { verdict: "approved" } },
    ]);
    const SOURCE = [
      ":::objective{id=O1 title=\"the served half\"}",
      "x",
      ":::",
      ":::objective{id=O2 title=\"the second half\"}",
      "x",
      ":::",
    ].join("\n");
    render(
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: SOURCE }}>
        <MarkdownWriteProvider value={{ editable: true, appendEnd: jest.fn(), setAttr: jest.fn() }}>
          <LifecycleTrail kind="arc" id="ARC-9" line={3} attrs={{ id: "ARC-9" }} />
        </MarkdownWriteProvider>
      </MarkdownMembersProvider>,
    );
    expect(await screen.findByRole("note")).toHaveTextContent(
      "1 objective with no plan attached — ARC-9-O2 (the second half)"
    );
  });

  it("an arc still moving wears no sentence — the ladder and its steps are the surface there", async () => {
    withRegistry([
      { id: "ARC-8", kind: "arc", state: { verdict: "approved", objectives: { total: 1, planned: 1, complete: 0 } } },
      { id: "RFC-81", kind: "rfc", arc: "ARC-8-O1", state: { verdict: "approved", built: true } },
    ]);
    mountWritable("arc", "ARC-8", { setAttr: jest.fn() }, { id: "ARC-8" });
    await screen.findByText(/in progress/);
    expect(screen.queryByRole("note")).toBeNull();
  });
});

describe("the leaf re-reads its row when the DOCUMENT is written, not only when the trail is pressed", () => {
  it("a verdict landing in an approval block elsewhere moves the leaf without a remount", async () => {
    // The row the registry answers with changes between the two reads, the way the shell's parse
    // rewrites it after a document write. Nothing about the TRAIL is pressed here — the press was
    // in an approval block, which is a different component writing the same file.
    let rows = [{ id: "RFC-900", kind: "rfc", state: {} }];
    setHub({ Agent: { documentsRegistry: async () => rows }, SystemView: {} });

    const { rerender } = render(
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "before the press" }}>
        <LifecycleTrail kind="rfc" id="RFC-900" />
      </MarkdownMembersProvider>,
    );
    await act(async () => {});
    // THE LIT STATION IS THE ASSERTION, not the presence of the word — every station's label
    // renders in the trail, so matching text proves nothing about what is current.
    expect(document.querySelector(".sv-trail__st.is-at").textContent).toMatch(/draft/i);

    rows = [{ id: "RFC-900", kind: "rfc", state: { verdict: "approved" } }];
    rerender(
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "after the press — a verdict landed" }}>
        <LifecycleTrail kind="rfc" id="RFC-900" />
      </MarkdownMembersProvider>,
    );
    await act(async () => {});
    expect(document.querySelector(".sv-trail__st.is-at").textContent).toMatch(/approved/i);
  });

  it("AND AN UNCHANGED DOCUMENT DOES NOT RE-ASK — the source is the signal, not the render", async () => {
    let asks = 0;
    setHub({
      Agent: {
        documentsRegistry: async () => {
          asks += 1;
          return [{ id: "RFC-901", kind: "rfc", state: { verdict: "approved" } }];
        },
      },
      SystemView: {},
    });
    const tree = (
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "unchanged" }}>
        <LifecycleTrail kind="rfc" id="RFC-901" />
      </MarkdownMembersProvider>
    );
    const { rerender } = render(tree);
    await act(async () => {});
    const afterFirst = asks;
    rerender(tree);
    await act(async () => {});
    expect(asks).toBe(afterFirst);
  });
});

describe("the trail follows the LEAF'S OWN attributes — every declared one, not a hand-picked list", () => {
  it("a gap pressed to accepted moves without a remount, and back", async () => {
    // THE ROW NEVER CHANGES in this test, deliberately — the host that derives it can predate the
    // station (measured live 2026-11-22: a shell older than the accepted derivation). The leaf's
    // own attribute is the live half, and the memo that reads it keyed on a hand-typed list that
    // `accepted` never joined: the press wrote the file and the trail held the old station, in
    // both directions, with no refusal to say why.
    withRegistry([{ id: "G-900", kind: "gap", state: {} }]);
    const at = () => document.querySelector(".sv-trail__st.is-at").textContent;
    const gapAt = (attrs, source) => (
      <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
        <LifecycleTrail kind="gap" id="G-900" attrs={attrs} />
      </MarkdownMembersProvider>
    );
    const { rerender } = render(gapAt({}, "an open gap"));
    await act(async () => {});
    expect(at()).toMatch(/open/i);

    rerender(gapAt({ accepted: "2026-11-22" }, "pressed to accepted"));
    await act(async () => {});
    expect(at()).toMatch(/accepted/i);

    // AND BACK — everywhere is goable, and the back-press CLEARS the attribute
    rerender(gapAt({}, "pressed back to open"));
    await act(async () => {});
    expect(at()).toMatch(/open/i);
  });
});
