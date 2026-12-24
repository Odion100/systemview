import React from "react";
import { render, screen } from "@testing-library/react";
import Ontology from "./Ontology";
import Concept, { BaselineConcept, splitList } from "./Concept";
import Relation from "./Relation";
import Uses from "./Uses";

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

describe("<concept> — the card", () => {
  it("draws label, id, body, and both provenance kinds as chips", () => {
    render(
      <Concept attrs={{ id: "client", docs: "corpus:systemlynx:README#quick-start", from: "RFC-078|buapi:G-91" }} label="Client" kind="container">
        <p>Loads a Service by name.</p>
      </Concept>
    );
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("client")).toBeInTheDocument();
    expect(screen.getByText("Loads a Service by name.")).toBeInTheDocument();
    expect(screen.getByText("corpus:systemlynx:README#quick-start")).toBeInTheDocument();
    expect(screen.getByText("RFC-078")).toBeInTheDocument();
    expect(screen.getByText("buapi:G-91")).toBeInTheDocument();
  });

  it("a leaf concept still draws its heading — the leaf-label defect class", () => {
    // with no label the heading falls back to the id, so "run" renders twice: heading + id chip
    const { container } = render(<BaselineConcept attrs={{ id: "run" }} label="" kind="leaf" />);
    expect(container.querySelector(".md-concept__label")).toHaveTextContent("run");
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
