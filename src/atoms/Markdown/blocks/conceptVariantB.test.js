import React from "react";
import { render, screen } from "@testing-library/react";
import ConceptVariantB, { OntologySkinB } from "./conceptVariantB";

// Variation B — the lexicon entry. The card draws the headword (label), the address (id), the
// definition body, the Why pulled out as the intent band, and docs=/from= provenance as labeled
// ledger rows, one chip per |-separated address.

describe("concept variation B — the card", () => {
  it("draws label, id address, and the body", () => {
    render(
      <ConceptVariantB attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name and hands back every Module.</p>
      </ConceptVariantB>
    );
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("client")).toBeInTheDocument();
    expect(screen.getByText(/hands back every Module/)).toBeInTheDocument();
  });

  it("the Why paragraph is pulled out as the intent band — tagged, labeled, and alone", () => {
    const { container } = render(
      <ConceptVariantB attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name.</p>
        <p>
          <strong>Why:</strong> so client-to-service communication is the framework's job.
        </p>
        <p>Two doors look alike.</p>
      </ConceptVariantB>
    );
    const why = container.querySelector(".md-cvb-why");
    expect(why).not.toBeNull();
    expect(why).toHaveTextContent(/framework's job/);
    // the bold-led "Why:" is lifted into the band's own label
    expect(why.querySelector(".md-cvb-why-label")).toHaveTextContent(/why/i);
    // the plain paragraphs are NOT tagged — prominence means one band, not a tinted body
    expect(container.querySelectorAll(".md-cvb-why")).toHaveLength(1);
  });

  it("a bold lead that is not a Why stays ordinary prose", () => {
    const { container } = render(
      <ConceptVariantB attrs={{ id: "client" }} label="Client" kind="container">
        <p>
          <strong>Warning:</strong> not an intent.
        </p>
      </ConceptVariantB>
    );
    expect(container.querySelector(".md-cvb-why")).toBeNull();
  });

  it("docs= and from= render as grouped provenance chips, one per |-separated address", () => {
    const { container } = render(
      <ConceptVariantB
        attrs={{
          id: "client",
          docs: "corpus:systemlynx:README#quick-start|corpus:meta-ontology:grammar#span-rule",
          from: "RFC-078|buapi:G-91",
        }}
        label="Client"
        kind="container"
      >
        <p>body</p>
      </ConceptVariantB>
    );
    // each address its own chip
    expect(screen.getByText("corpus:systemlynx:README#quick-start")).toBeInTheDocument();
    expect(screen.getByText("corpus:meta-ontology:grammar#span-rule")).toBeInTheDocument();
    expect(screen.getByText("RFC-078")).toBeInTheDocument();
    expect(screen.getByText("buapi:G-91")).toBeInTheDocument();
    expect(container.querySelectorAll(".md-cvb-chip--docs")).toHaveLength(2);
    expect(container.querySelectorAll(".md-cvb-chip--from")).toHaveLength(2);
    // the two provenance kinds are labeled apart, never one pile of chips
    expect(screen.getByText("documents it")).toBeInTheDocument();
    expect(screen.getByText("decided it")).toBeInTheDocument();
  });

  it("no provenance draws no footer at all", () => {
    const { container } = render(
      <ConceptVariantB attrs={{ id: "bare" }} label="Bare" kind="container">
        <p>body</p>
      </ConceptVariantB>
    );
    expect(container.querySelector(".md-cvb-prov")).toBeNull();
  });

  it("a leaf concept draws its heading once, with no body — the leaf-label defect class", () => {
    const { container } = render(
      <ConceptVariantB attrs={{ id: "run" }} label="" kind="leaf">
        run
      </ConceptVariantB>
    );
    // heading falls back to the id; the id chip is skipped when it would only repeat the heading,
    // and the leaf's children (which ARE its label) are not drawn as a body
    expect(screen.getAllByText("run")).toHaveLength(1);
    expect(container.querySelector(".md-cvb-label")).toHaveTextContent("run");
    expect(container.querySelector(".md-cvb-body")).toBeNull();
  });

  it("relation rows arriving in children pass through untouched", () => {
    const { container } = render(
      <ConceptVariantB attrs={{ id: "client" }} label="Client" kind="container">
        <p>body</p>
        <div className="md-relation">
          <span className="md-relation__verb">loaded-by</span>
          <span className="md-relation__target">service</span>
        </div>
      </ConceptVariantB>
    );
    expect(container.querySelector(".md-cvb-body .md-relation")).not.toBeNull();
    expect(screen.getByText("loaded-by")).toBeInTheDocument();
  });
});

describe("ontology skin B — the optional container", () => {
  it("wears its label and scope and holds its children", () => {
    render(
      <OntologySkinB attrs={{ scope: "project:systemlynx" }} label="SystemLynx">
        <div>child-concept</div>
      </OntologySkinB>
    );
    expect(screen.getByText("SystemLynx")).toBeInTheDocument();
    expect(screen.getByText("project:systemlynx")).toBeInTheDocument();
    expect(screen.getByText("child-concept")).toBeInTheDocument();
  });

  it("a derived= ontology reads visibly projected, naming its source", () => {
    render(<OntologySkinB attrs={{ scope: "system", derived: "src/atoms/Markdown/registry.js" }} label="blocks" />);
    expect(screen.getByText(/projected from/)).toBeInTheDocument();
    expect(screen.getByText("src/atoms/Markdown/registry.js")).toBeInTheDocument();
  });
});
