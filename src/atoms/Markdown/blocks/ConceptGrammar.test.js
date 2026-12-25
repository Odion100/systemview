import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Ontology from "./Ontology";
import Concept, { splitList } from "./Concept";
import Relation from "./Relation";
import Uses from "./Uses";
import Bloom from "../../../organisms/ConceptOrrery/Bloom";
import { pressProvenance } from "./provenanceChips";

jest.mock("./provenanceChips", () => ({
  pressProvenance: jest.fn(async () => ({ ok: true })),
  STALE_CAVEAT: "caveat",
}));
const press = pressProvenance;

// RFC-085 — the four blocks render as structured surfaces, never raw tag source. Leaf and
// container forms both, because the leaf-label defect class is pinned by mounting kind="leaf".

describe("<ontology> — the container", () => {
  it("wears its label and scope, and holds its children", () => {
    render(
      <Ontology attrs={{ scope: "project:systemlynx" }} label="SystemLynx" kind="container">
        <div>child-concept</div>
      </Ontology>
    );
    expect(screen.getByText("SystemLynx")).toBeInTheDocument();
    expect(screen.getByText("project:systemlynx")).toBeInTheDocument();
    expect(screen.getByText("child-concept")).toBeInTheDocument();
  });

  it("a derived= ontology reads visibly projected, naming its source", () => {
    render(<Ontology attrs={{ scope: "system", derived: "src/atoms/Markdown/registry.js" }} label="blocks" />);
    expect(screen.getByText(/projected from/)).toBeInTheDocument();
    expect(screen.getByText("src/atoms/Markdown/registry.js")).toBeInTheDocument();
  });

  it("an authored ontology shows no projection banner", () => {
    render(<Ontology attrs={{ scope: "system" }} label="authored" />);
    expect(screen.queryByText(/projected from/)).not.toBeInTheDocument();
  });
});

// A CONCEPT IS THE DIAL'S CARD NOW — his ask 2026-12-25, with a shot of it open on
// `concept:system:rfc`: *"take that card, that exact card, and use it as the concept markdown."*
// So the assertions are about the CARD and, more importantly, about the three things only a
// document can get wrong: where the scope comes from, what happens to the relation leaves, and
// what the card must NOT invent when the whole registry is not in hand.
//
// The leaves are constructed the way the renderer hands them over — a block element carrying
// `dname` and a JSON `dattrs` — because that is the seam `stanzaParts` reads. The markdown atom
// itself cannot be mounted in jest (react-markdown is ESM), so the correspondence between a real
// `::relation{…}` line and these props is proved in the browser, not here, and that is said out
// loud rather than implied by a passing suite.
const Leaf = () => null;
const leaf = (dname, attrs) => <Leaf key={JSON.stringify(attrs)} dname={dname} dattrs={JSON.stringify(attrs)} />;
// A DOCUMENT'S CARD ARRIVES SHUT, so a test about the body, the Why or the chips has to open it
// first — and that is the point rather than a nuisance: when the fold landed, every one of those
// assertions went red, which is a free mutation proving they were reading the real surface.
const unfold = (container) => fireEvent.click(container.querySelector(".orrery-bloom__caret"));

describe("<concept> — the card the dial opens", () => {
  it("IS THE DIAL'S OWN CARD, not a card like it — same component, same classes, wearing the address built from the stanza's scope", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system", at: "1798200000000" }} label="How we work">
        <Concept attrs={{ id: "rfc", docs: "corpus:how-we-work:rfcs.md#What makes a document an RFC" }} label="RFC">
          <p>A design argued out BEFORE the code.</p>
        </Concept>
      </Ontology>,
    );
    expect(container.querySelector(".orrery-bloom")).toBeTruthy();
    expect(screen.getByText("RFC")).toBeInTheDocument();
    expect(screen.getByText("concept:system:rfc")).toBeInTheDocument();
    unfold(container);
    expect(screen.getByText("A design argued out BEFORE the code.")).toBeInTheDocument();
  });

  it("IT ARRIVES SHUT AND A CARET OPENS IT — his de-expand: the body and the Why are hidden, the header and the footer are not", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="How we work">
        <Concept attrs={{ id: "client", aliases: "createClient" }} label="Client">
          <p>Loads a Service by name.</p>
          <p>
            <strong>Why:</strong> one door.
          </p>
          {leaf("relation", { verb: "has-part", to: "concept:service" })}
        </Concept>
      </Ontology>,
    );
    // SHUT: the header, the address, the origin line, the EDGES and the tape — the row he described
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("concept:system:client")).toBeInTheDocument();
    expect(container.querySelector(".orrery-bloom__rel")).toBeTruthy();
    expect(screen.getByText("press an edge to read what it says")).toBeInTheDocument();
    // and not the body, the Why, the aliases or the provenance chips
    expect(screen.queryByText("Loads a Service by name.")).toBeNull();
    expect(container.querySelector(".orrery-bloom__why")).toBeNull();
    expect(container.querySelector(".orrery-bloom__aliases")).toBeNull();
    expect(container.querySelector(".orrery-bloom__chips")).toBeNull();

    unfold(container);
    expect(screen.getByText("Loads a Service by name.")).toBeInTheDocument();
    expect(container.querySelector(".orrery-bloom__why")).toHaveTextContent("one door.");
    expect(container.querySelector(".orrery-bloom__chips")).toBeTruthy();
  });

  it("ANYWHERE ON THE CARD OPENS IT — his correction: a folded card IS the row, so the row is the whole thing, not the header strip", () => {
    const { container } = render(
      <Concept attrs={{ id: "client" }} label="Client">
        <p>Loads a Service by name.</p>
      </Concept>,
    );
    const caret = container.querySelector(".orrery-bloom__caret");
    expect(caret.getAttribute("aria-expanded")).toBe("false");
    // the address line is not the head and not a control — it is just somewhere on the card
    fireEvent.click(container.querySelector(".orrery-bloom__addr"));
    expect(screen.getByText("Loads a Service by name.")).toBeInTheDocument();
    expect(caret.getAttribute("aria-expanded")).toBe("true");
    // and the head still does it, because the head is part of the card
    fireEvent.click(container.querySelector(".orrery-bloom__head"));
    expect(screen.queryByText("Loads a Service by name.")).toBeNull();
  });

  it("A PRESS THAT BELONGS TO A BUTTON IS NOT A PRESS ON THE CARD — an edge pill, a field chip or a provenance address does its own job and the card does not fold under it", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="x">
        <Concept attrs={{ id: "rfc", docs: "corpus:how-we-work:rfcs.md#What makes a document an RFC" }} label="RFC">
          <p>the body</p>
          {leaf("relation", { verb: "has-part", to: "concept:claim" })}
        </Concept>
      </Ontology>,
    );
    fireEvent.click(container.querySelector(".orrery-bloom__rel"));
    expect(container.querySelector(".orrery-bloom--shut")).toBeTruthy();
    expect(screen.queryByText("the body")).toBeNull();

    // open it, then press a field chip: the chip opens its list and the card stays open
    unfold(container);
    fireEvent.click(screen.getByTitle(/what documents it/));
    expect(container.querySelector(".orrery-bloom--shut")).toBeNull();
    expect(screen.getByRole("button", { name: /corpus:how-we-work/ })).toBeInTheDocument();
  });

  it("AND A PRESS THAT ENDS A TEXT SELECTION IS SOMEBODY COPYING THE DEFINITION, not asking for it to disappear", () => {
    const { container } = render(
      <Concept attrs={{ id: "client" }} label="Client">
        <p>Loads a Service by name.</p>
      </Concept>,
    );
    unfold(container);
    const real = window.getSelection;
    window.getSelection = () => ({ toString: () => "Loads a Service" });
    try {
      fireEvent.click(container.querySelector(".orrery-bloom__body"));
      expect(screen.getByText("Loads a Service by name.")).toBeInTheDocument();
    } finally {
      window.getSelection = real;
    }
  });

  it("A REFUSED EDGE IS VISIBLE EVEN SHUT — a refusal is surfaced, never forced past, so it rides with the edges and not with the prose", () => {
    const { container } = render(
      <Concept attrs={{ id: "rfc" }} label="RFC">{leaf("relation", { verb: "documented-by", to: "docs/API.md#events" })}</Concept>,
    );
    expect(container.querySelector(".orrery-bloom--shut")).toBeTruthy();
    expect(screen.getByText("refused — not a concept address")).toBeInTheDocument();
  });

  it("IN PROSE AN EDGE IS A SELECTION, NOT A HOVER — his catch: a tape that appears under the pointer reflows the page while he is reading it", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="x">
        <Concept attrs={{ id: "rfc" }} label="RFC">
          {leaf("relation", { verb: "has-part", to: "concept:claim", relationship: "an RFC reduces to claims" })}
          {leaf("relation", { verb: "governed-by", to: "concept:run", relationship: "writing one opens a run" })}
        </Concept>
      </Ontology>,
    );
    const [a, b] = container.querySelectorAll(".orrery-bloom__rel");
    // HOVER DOES NOTHING AT ALL — the document must not move under him
    fireEvent.mouseEnter(a);
    expect(screen.getByText("press an edge to read what it says")).toBeInTheDocument();
    expect(a.getAttribute("aria-pressed")).toBe("false");

    // a press SELECTS it and the tape carries its sentence
    fireEvent.click(a);
    expect(screen.getByText(/an RFC reduces to claims/)).toBeInTheDocument();
    expect(a.getAttribute("aria-pressed")).toBe("true");
    expect(a.className).toMatch("--picked");

    // the next one moves the selection rather than adding to it
    fireEvent.click(b);
    expect(screen.getByText(/writing one opens a run/)).toBeInTheDocument();
    expect(a.getAttribute("aria-pressed")).toBe("false");
    expect(b.getAttribute("aria-pressed")).toBe("true");

    // and pressing the selected one unselects it
    fireEvent.click(b);
    expect(screen.getByText("press an edge to read what it says")).toBeInTheDocument();
    expect(b.getAttribute("aria-pressed")).toBe("false");
  });

  it("THE DIAL STILL HOVERS — its tape sits in a fixed box over a graph, where a hover costs nothing and a press is the walk", () => {
    const peeked = [];
    const walked = [];
    const node = {
      key: "system:rfc", id: "rfc", scope: "system", label: "RFC", body: "a design", why: "",
      docs: [], from: [], aliases: [], uses: [], observations: [], stubs: [], in: [],
      out: [{ key: "e1", from: "system:rfc", to: "system:claim", verb: "has-part", relationship: "r", why: "" }],
    };
    const { container } = render(<Bloom node={node} onPeek={(k) => peeked.push(k)} onWalk={(k) => walked.push(k)} />);
    const rel = container.querySelector(".orrery-bloom__rel");
    fireEvent.mouseEnter(rel);
    expect(peeked).toEqual(["e1"]);
    fireEvent.mouseLeave(rel);
    expect(peeked).toEqual(["e1", null]);
    fireEvent.click(rel);
    expect(walked).toEqual(["system:claim"]);
    expect(rel.getAttribute("aria-pressed")).toBeNull();
  });

  it("THE DIAL'S CARD DOES NOT FOLD — no caret, nothing hidden; the expanding is the one thing that does not go across both instances", () => {
    const { container } = render(
      <Bloom node={{ key: "system:rfc", id: "rfc", scope: "system", label: "RFC", body: "a design", why: "", docs: [], from: [], aliases: [], uses: [], observations: [], out: [], in: [], stubs: [] }} />,
    );
    expect(container.querySelector(".orrery-bloom__caret")).toBeNull();
    expect(container.querySelector(".orrery-bloom--shut")).toBeNull();
    expect(screen.getByText("a design")).toBeInTheDocument();
  });

  it("A RELATION LEAF BECOMES AN EDGE ON THE CARD, not a sentence in the body — and pressing it says what it says", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="How we work">
        <Concept attrs={{ id: "rfc" }} label="RFC">
          <p>the body</p>
          {leaf("relation", { verb: "has-part", to: "concept:claim", relationship: "an RFC reduces to claims" })}
        </Concept>
      </Ontology>,
    );
    const rel = container.querySelector(".orrery-bloom__rel");
    expect(rel).toBeTruthy();
    expect(rel).toHaveTextContent("has-part");
    expect(rel).toHaveTextContent("claim");
    // the footer is idle until an edge is SELECTED, and then it carries the edge's own sentence
    expect(screen.getByText("press an edge to read what it says")).toBeInTheDocument();
    fireEvent.click(rel);
    expect(screen.getByText(/an RFC reduces to claims/)).toBeInTheDocument();
  });

  it("A `to=` THAT IS NOT AN ADDRESS IS A VISIBLE REFUSAL, never a quiet edge — the grammar's one refusal survives the move onto the card", () => {
    const { container } = render(
      <Concept attrs={{ id: "rfc" }} label="RFC">
        {leaf("relation", { verb: "documented-by", to: "docs/API.md#events" })}
      </Concept>,
    );
    expect(screen.getByText("refused — not a concept address")).toBeInTheDocument();
    expect(screen.getByText("docs/API.md#events")).toBeInTheDocument();
    expect(container.querySelector(".orrery-bloom__rel")).toBeNull();
  });

  it("AN EDGE POINTING AT THE CONCEPT ITSELF IS A STUB TOO — and it says which fault it is", () => {
    render(
      <Ontology attrs={{ scope: "system" }} label="x">
        <Concept attrs={{ id: "rfc" }} label="RFC">{leaf("relation", { verb: "is-a", to: "concept:rfc" })}</Concept>
      </Ontology>,
    );
    expect(screen.getByText("points at itself")).toBeInTheDocument();
  });

  it("THE WHY IS LIFTED INTO THE CARD'S OWN BAND and its bold lead is not printed twice", () => {
    const { container } = render(
      <Concept attrs={{ id: "rfc" }} label="RFC">
        <p>
          <strong>Why:</strong> so what was agreed is checkable later.
        </p>
      </Concept>,
    );
    unfold(container);
    const why = container.querySelector(".orrery-bloom__why");
    expect(why).toHaveTextContent("so what was agreed is checkable later.");
    expect(container.querySelectorAll(".orrery-bloom__why-lead")).toHaveLength(1);
    expect(why.className).not.toMatch("absent");
  });

  it("AND A CONCEPT WITH NO WHY SAYS SO — an empty field drawn as existing-and-empty, which is the whole reason the card ships every field", () => {
    const { container } = render(
      <Concept attrs={{ id: "rfc" }} label="RFC">
        <p>a body with no reason in it</p>
      </Concept>,
    );
    unfold(container);
    expect(container.querySelector(".orrery-bloom__why--absent")).toBeTruthy();
    expect(screen.getByText(/none recorded/)).toBeInTheDocument();
  });

  it("STANDING ALONE THE SCOPE READS `document` — not an invented rung, because a stanza written that way registers nothing and the card must not hide it", () => {
    render(<Concept attrs={{ id: "run" }} label="run" />);
    expect(screen.getByText("concept:document:run")).toBeInTheDocument();
  });

  it("THE IN-COUNT IS ALWAYS 0 IN A DOCUMENT, and observations are empty — in-degree and filed notes need the whole registry, and a stanza holds its own", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="x">
        <Concept attrs={{ id: "rfc" }} label="RFC">
          <p>b</p>
          {leaf("relation", { verb: "has-part", to: "concept:claim" })}
        </Concept>
      </Ontology>,
    );
    expect(container.querySelector(".orrery-bloom__deg")).toHaveTextContent("1 out / 0 in");
    unfold(container);
    expect(screen.getByTitle(/observations/)).toHaveTextContent("none");
  });

  it("A `<uses>` LEAF IS THE UNTYPED EDGE AND IT COUNTS AS ONE — the field the store fills from the same writing", () => {
    const { container } = render(
      <Ontology attrs={{ scope: "system" }} label="x">
        <Concept attrs={{ id: "rfc" }} label="RFC">{leaf("uses", { ref: "concept:system:run", relationship: "rides a run" })}</Concept>
      </Ontology>,
    );
    // AND IT SAYS `uses`, THE WORD THE AUTHOR WROTE — it said `ref`, the attribute's name, which is
    // the whole of his second catch: a stanza foot is mostly `<uses>` leaves, so the dial drew one
    // repeated word that appears in no document.
    expect(container.querySelector(".orrery-bloom__rel")).toHaveTextContent("uses");
    expect(container.querySelector(".orrery-bloom__rel")).not.toHaveTextContent("ref");
    unfold(container);
    fireEvent.click(screen.getByTitle(/untyped references/));
    expect(screen.getByText("concept:system:run")).toBeInTheDocument();
  });

  it("THE PROVENANCE ADDRESSES STAY PRESSABLE — docs= opens the chapter, and a refusal marks the press rather than failing silently", async () => {
    press.mockResolvedValueOnce({ ok: true });
    const { container } = render(
      <Concept attrs={{ id: "rfc", docs: "corpus:how-we-work:rfcs.md#What makes a document an RFC" }} label="RFC" />,
    );
    unfold(container);
    fireEvent.click(screen.getByTitle(/what documents it/));
    const btn = screen.getByRole("button", { name: /corpus:how-we-work/ });
    fireEvent.click(btn);
    await waitFor(() => expect(press).toHaveBeenCalledWith("docs", "corpus:how-we-work:rfcs.md#What makes a document an RFC"));
    expect(btn.classList.contains("is-refused")).toBe(false);

    press.mockResolvedValueOnce({ ok: false, refusal: "no such heading" });
    fireEvent.click(btn);
    await waitFor(() => expect(btn.classList.contains("is-refused")).toBe(true));
    expect(btn.title).toBe("no such heading");
    expect(container.querySelector(".orrery-bloom")).toBeTruthy();
  });

  it("AN EDGELESS CARD SAYS SO IN ITS FOOTER rather than inviting a hover that cannot happen — the fold made this strip the bottom of a row, where an impossible instruction is the whole line", () => {
    render(<Concept attrs={{ id: "lonely" }} label="lonely" />);
    expect(screen.getByText(/no edges — this concept reaches nothing/)).toBeInTheDocument();
    expect(screen.queryByText("hover an edge to read what it says")).toBeNull();
  });

  it("splitList reads |-separated provenance and drops empties", () => {
    expect(splitList("a|b | c")).toEqual(["a", "b", "c"]);
    expect(splitList("")).toEqual([]);
    expect(splitList(undefined)).toEqual([]);
  });
});

describe("<relation> — the edge reads as a sentence, and the refusal is visible", () => {
  it("a well-formed edge reads verb → target — predicate", () => {
    render(<Relation attrs={{ verb: "loaded-by", to: "concept:service", relationship: "Client.loadService is the one door" }} kind="leaf" />);
    expect(screen.getByText("loaded-by")).toBeInTheDocument();
    expect(screen.getByText("service")).toBeInTheDocument();
    expect(screen.getByText(/the one door/)).toBeInTheDocument();
  });

  it("a scope-qualified sibling target renders — the d-sibling-hop address form", () => {
    render(<Relation attrs={{ verb: "uses", to: "concept:project:systemlynx:client", relationship: "consumes" }} kind="leaf" />);
    expect(screen.getByText("project:systemlynx:client")).toBeInTheDocument();
  });

  it("a to= that is not a concept address draws a VISIBLE refusal, never a quiet edge", () => {
    render(<Relation attrs={{ verb: "documented-by", to: "docs/API.md#events", relationship: "…" }} kind="leaf" />);
    expect(screen.getByText("not an edge")).toBeInTheDocument();
    expect(screen.getByText("docs/API.md#events")).toBeInTheDocument();
    expect(screen.queryByText("documented-by")).not.toBeInTheDocument();
  });

  it("an empty to= refuses too, saying what it got", () => {
    render(<Relation attrs={{ verb: "is-a" }} kind="leaf" />);
    expect(screen.getByText("not an edge")).toBeInTheDocument();
    expect(screen.getByText("(empty)")).toBeInTheDocument();
  });

  it("the optional why= renders when present", () => {
    render(<Relation attrs={{ verb: "is-a", to: "concept:ball", relationship: "a kind of", why: "ruled in o16" }} kind="leaf" />);
    expect(screen.getByText(/ruled in o16/)).toBeInTheDocument();
  });
});

describe("<uses> — the untyped reference", () => {
  it("points at its concept with the same address grammar", () => {
    render(<Uses attrs={{ ref: "concept:system:run", relationship: "opens one" }} kind="leaf" />);
    expect(screen.getByText("system:run")).toBeInTheDocument();
    expect(screen.getByText(/opens one/)).toBeInTheDocument();
  });

  it("refuses a non-concept ref visibly", () => {
    render(<Uses attrs={{ ref: "RFC-085" }} kind="leaf" />);
    expect(screen.getByText("not a reference")).toBeInTheDocument();
  });
});
