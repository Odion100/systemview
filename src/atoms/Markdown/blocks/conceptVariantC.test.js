import React from "react";
import { render, screen } from "@testing-library/react";
import ConceptVariantC, { OntologySkinC, textOf } from "./conceptVariantC";
import Concept from "./Concept";
import Relation from "./Relation";
import { setVariant } from "./conceptVariants";

// VARIATION C — the lexicon entry. The card draws label, id, body, the Why prominent (elevated in
// place), and docs=/from= provenance as pressable chips, one per |-separated element.

const attrs = {
  id: "client",
  docs: "corpus:systemlynx:README#quick-start|corpus:systemlynx:README#services",
  from: "RFC-078|buapi:G-91",
};

describe("conceptVariantC — the card", () => {
  it("draws the headword, the id, and the body", () => {
    const { container } = render(
      <ConceptVariantC attrs={attrs} label="Client" kind="container">
        <p>Loads a Service by name and hands back every Module.</p>
      </ConceptVariantC>
    );
    expect(container.querySelector(".md-cvc-label")).toHaveTextContent("Client");
    expect(container.querySelector(".md-cvc-id")).toHaveTextContent("client");
    expect(screen.getByText(/Loads a Service by name/)).toBeInTheDocument();
  });

  it("elevates the Why in place — the bold-led Why paragraph lands in the amber panel, prose stays out", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name.</p>
        <p>
          <strong>Why:</strong> so client-to-service communication is the framework's job.
        </p>
      </ConceptVariantC>
    );
    const why = container.querySelector(".md-cvc-why");
    expect(why).toBeInTheDocument();
    expect(why).toHaveTextContent(/so client-to-service communication is the framework's job/);
    // the mark names the panel
    expect(why.querySelector(".md-cvc-why-mark")).toHaveTextContent("why");
    // ordinary prose is NOT pulled into the panel
    expect(why).not.toHaveTextContent(/Loads a Service by name/);
  });

  it("keeps authored order — a relation written after the Why stays after it", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "client" }} label="Client" kind="container">
        <p>
          <strong>Why:</strong> the reason.
        </p>
        <Relation attrs={{ verb: "loaded-by", to: "concept:service", relationship: "the one door" }} kind="leaf" />
      </ConceptVariantC>
    );
    const body = container.querySelector(".md-cvc-body");
    const kids = Array.from(body.children).map((el) => el.className);
    expect(kids[0]).toContain("md-cvc-why");
    expect(kids[1]).toContain("md-relation");
  });

  it("renders every docs= and from= element as its own chip, in two labelled groups", () => {
    const { container } = render(
      <ConceptVariantC attrs={attrs} label="Client" kind="container">
        <p>body</p>
      </ConceptVariantC>
    );
    const docs = container.querySelectorAll(".md-cvc-chip--docs");
    const from = container.querySelectorAll(".md-cvc-chip--from");
    expect(Array.from(docs).map((b) => b.textContent)).toEqual([
      "corpus:systemlynx:README#quick-start",
      "corpus:systemlynx:README#services",
    ]);
    expect(Array.from(from).map((b) => b.textContent)).toEqual(["RFC-078", "buapi:G-91"]);
    // pressable — real buttons, not decorated text
    docs.forEach((b) => expect(b.tagName).toBe("BUTTON"));
    from.forEach((b) => expect(b.tagName).toBe("BUTTON"));
    expect(screen.getByText("documented in")).toBeInTheDocument();
    expect(screen.getByText("decided by")).toBeInTheDocument();
  });

  it("with no provenance there is no footer rail at all", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "run" }} label="Run" kind="container">
        <p>body</p>
      </ConceptVariantC>
    );
    expect(container.querySelector(".md-cvc-prov")).not.toBeInTheDocument();
  });

  it("a leaf with no label still draws a headword — the id is the fallback", () => {
    const { container } = render(<ConceptVariantC attrs={{ id: "run" }} label="" kind="leaf" />);
    expect(container.querySelector(".md-cvc-label")).toHaveTextContent("run");
  });

  it("registers itself as variant C on the switcher", () => {
    setVariant("C");
    const { container } = render(
      <Concept attrs={{ id: "client" }} label="Client" kind="container">
        <p>body</p>
      </Concept>
    );
    expect(container.querySelector(".md-cvc")).toBeInTheDocument();
  });
});

describe("conceptVariantC — the ontology skin", () => {
  it("wears label, scope, and holds its children", () => {
    const { container } = render(
      <OntologySkinC attrs={{ scope: "project:systemlynx" }} label="SystemLynx" kind="container">
        <div>child-concept</div>
      </OntologySkinC>
    );
    expect(container.querySelector(".md-cvc-ont-label")).toHaveTextContent("SystemLynx");
    expect(screen.getByText("project:systemlynx")).toBeInTheDocument();
    expect(screen.getByText("child-concept")).toBeInTheDocument();
  });

  it("a derived= ontology says it is projected, naming its source", () => {
    render(<OntologySkinC attrs={{ scope: "system", derived: "src/atoms/Markdown/registry.js" }} label="blocks" />);
    expect(screen.getByText(/projected from/)).toBeInTheDocument();
    expect(screen.getByText("src/atoms/Markdown/registry.js")).toBeInTheDocument();
  });
});

describe("textOf — the Why detector's flattener", () => {
  it("flattens nested elements to their text", () => {
    expect(
      textOf(
        <p>
          <strong>Why:</strong> because <em>reasons</em>
        </p>
      )
    ).toBe("Why: because reasons");
  });
});
