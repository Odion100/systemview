import React from "react";
import { render, screen } from "@testing-library/react";
import ConceptCardA, { OntologySkinA } from "./conceptVariantA";
import Relation from "./Relation";

// VARIATION A — the dictionary entry. The card draws the headword (label + id), the definition at
// full size, the Why promoted in place, and the provenance as a labeled ledger — docs= and from=
// each |-separated, each element one chip.

describe("variation A — the concept card", () => {
  it("draws label, id and body", () => {
    render(
      <ConceptCardA attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name and hands back every Module.</p>
      </ConceptCardA>
    );
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("client")).toBeInTheDocument();
    expect(screen.getByText(/hands back every Module/)).toBeInTheDocument();
  });

  it("promotes the bold-led Why paragraph — prominent, in place, the prose untouched", () => {
    const { container } = render(
      <ConceptCardA attrs={{ id: "client" }} label="Client" kind="container">
        <p>The definition.</p>
        <p>
          <strong>Why:</strong> so client-to-service communication is the framework's job.
        </p>
      </ConceptCardA>
    );
    const why = container.querySelector(".md-cva-why");
    expect(why).not.toBeNull();
    expect(why).toHaveTextContent("so client-to-service communication is the framework's job.");
    // the lead-in word is dressed as a label, and only the Why paragraph is promoted
    expect(why.querySelector(".md-cva-why__lead")).toHaveTextContent("Why:");
    expect(container.querySelectorAll(".md-cva-why")).toHaveLength(1);
  });

  it("a bold lead that is not a Why stays an ordinary paragraph", () => {
    const { container } = render(
      <ConceptCardA attrs={{ id: "client" }} label="Client" kind="container">
        <p>
          <strong>Note:</strong> two doors look alike.
        </p>
      </ConceptCardA>
    );
    expect(container.querySelector(".md-cva-why")).toBeNull();
  });

  it("renders each docs= and from= element as its own chip, under labeled ledger rows", () => {
    const { container } = render(
      <ConceptCardA
        attrs={{
          id: "client",
          docs: "corpus:systemlynx:README#quick-start|corpus:meta-ontology:grammar#the-span-rule",
          from: "RFC-078|buapi:G-91",
        }}
        label="Client"
        kind="container"
      >
        <p>body</p>
      </ConceptCardA>
    );
    // the two kinds read as WORDS, not only as hues
    expect(screen.getByText("documented by")).toBeInTheDocument();
    expect(screen.getByText("decided by")).toBeInTheDocument();
    // each |-separated element is one chip, carrying its full dialable address
    expect(screen.getByText("corpus:systemlynx:README#quick-start")).toBeInTheDocument();
    expect(screen.getByText("corpus:meta-ontology:grammar#the-span-rule")).toBeInTheDocument();
    expect(screen.getByText("RFC-078")).toBeInTheDocument();
    expect(screen.getByText("buapi:G-91")).toBeInTheDocument();
    expect(container.querySelectorAll(".md-cva-chip--docs")).toHaveLength(2);
    expect(container.querySelectorAll(".md-cva-chip--from")).toHaveLength(2);
  });

  it("draws no ledger when there is no provenance", () => {
    const { container } = render(
      <ConceptCardA attrs={{ id: "bare" }} label="Bare" kind="container">
        <p>body</p>
      </ConceptCardA>
    );
    expect(container.querySelector(".md-cva-ledger")).toBeNull();
  });

  it("a leaf concept draws its heading once and no body — its children ARE its label", () => {
    const { container } = render(
      <ConceptCardA attrs={{ id: "run" }} label="" kind="leaf">
        run
      </ConceptCardA>
    );
    // heading falls back to the id; the bracket content is not drawn a second time as a body
    expect(container.querySelector(".md-cva-label")).toHaveTextContent("run");
    expect(container.querySelector(".md-cva-body")).toBeNull();
  });

  it("carries the shared Relation rows inside its body without rebuilding them", () => {
    const { container } = render(
      <ConceptCardA attrs={{ id: "client" }} label="Client" kind="container">
        <p>definition</p>
        <Relation
          attrs={{ verb: "loaded-by", to: "concept:service", relationship: "the one door" }}
          kind="leaf"
        />
      </ConceptCardA>
    );
    expect(screen.getByText("loaded-by")).toBeInTheDocument();
    expect(screen.getByText("service")).toBeInTheDocument();
    expect(container.querySelector(".md-cva-body .md-relation")).not.toBeNull();
  });
});

describe("variation A — the ontology skin", () => {
  it("wears its label and scope and holds its children", () => {
    render(
      <OntologySkinA attrs={{ scope: "project:systemlynx" }} label="SystemLynx">
        <div>child-concept</div>
      </OntologySkinA>
    );
    expect(screen.getByText("SystemLynx")).toBeInTheDocument();
    expect(screen.getByText("project:systemlynx")).toBeInTheDocument();
    expect(screen.getByText("child-concept")).toBeInTheDocument();
  });

  it("a derived= ontology reads visibly projected, naming its source", () => {
    const { container } = render(
      <OntologySkinA attrs={{ scope: "system", derived: "src/atoms/Markdown/registry.js" }} label="blocks" />
    );
    expect(screen.getByText(/projected from/)).toBeInTheDocument();
    expect(screen.getByText("src/atoms/Markdown/registry.js")).toBeInTheDocument();
    expect(container.querySelector(".md-cva-ont--derived")).not.toBeNull();
  });
});
