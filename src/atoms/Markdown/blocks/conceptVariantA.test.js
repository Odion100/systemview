import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptDeclaration, { OntologySkinA } from "./conceptVariantA";
import Relation from "./Relation";
import Uses from "./Uses";

// VARIATION A — THE DECLARATION. A concept drawn the way a type is drawn: `concept <id> : <base> {`,
// the record's members in `name · type · value` columns, closing brace. The two things a card could
// not do are what these tests pin:
//   · the members that are DECLARED AND UNSET are counted on the face and reachable in one press
//     (measured: aliases 0/52, uses 0/52, every relation's why null — all unpopulated because no
//     surface admitted they existed)
//   · an EDGE is a thing with its own four attributes, and expands into its own declaration
//
// The edges arrive as sibling children (leaf directives), so they are partitioned out of `children`
// by their attribute bag and re-seated as typed members — the tests mount them both bare and inside
// the pipeline's `div.md-block` wrapper, because both shapes reach this component for real.
const wrap = (node, name) => (
  <div className="md-block" data-md-name={name} key={name + Math.random()}>
    {node}
  </div>
);

const keyOf = (el) => el.querySelector(".md-cva__mkey").textContent;
const keys = (container, sel = ".md-cva__members:not(.md-cva__members--unset) .md-cva__m") =>
  [...container.querySelectorAll(sel)].map(keyOf);

describe("conceptVariantA — the declaration line", () => {
  it("reads `concept <id> {` — the id is the declared name, never a chip beside a headword", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name.</p>
      </ConceptDeclaration>
    );
    expect(container.querySelector(".md-cva__kw")).toHaveTextContent("concept");
    expect(container.querySelector(".md-cva__name")).toHaveTextContent("client");
    expect(container.querySelectorAll(".md-cva__op--brace")).toHaveLength(2); // { … }
    // and it is NOT a card: no bordered surface, no header band
    expect(container.querySelector(".md-cva-card, .md-cvb, .md-cva-head")).toBeNull();
  });

  it("an is-a edge becomes the signature's base clause — the kinship read as a type extends", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "rfc" }} label="RFC" kind="container">
        <p>A design argued out before the code.</p>
        {wrap(<Relation attrs={{ verb: "is-a", to: "concept:registered-document", relationship: "registers by its leaf" }} kind="leaf" />, "relation")}
        {wrap(<Relation attrs={{ verb: "has-part", to: "concept:claim", relationship: "reduced to claims" }} kind="leaf" />, "relation")}
      </ConceptDeclaration>
    );
    const bases = [...container.querySelectorAll(".md-cva__base")].map((b) => b.textContent);
    expect(bases).toEqual(["registered-document"]);
    // has-part is kinship DOWN — it is a member, never a base
    expect(bases).not.toContain("claim");
  });

  it("the id falls back to a slug of the label, so a declaration always has a name", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{}} label="registered document" kind="container">
        <p>body</p>
      </ConceptDeclaration>
    );
    expect(container.querySelector(".md-cva__name")).toHaveTextContent("registered-document");
  });
});

describe("conceptVariantA — the members, with their types", () => {
  it("declares label, body and why as typed members, each carrying its type beside its name", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>Loads a Service by name and hands back every Module.</p>
        <p>
          <strong>Why:</strong> so client-to-service communication is the framework's job.
        </p>
      </ConceptDeclaration>
    );
    expect(keys(container)).toEqual(["label", "body", "why"]);
    const types = [...container.querySelectorAll(".md-cva__members:not(.md-cva__members--unset) .md-cva__mtype")].map((t) => t.textContent);
    expect(types).toEqual(["string", "prose", "intent"]);
    expect(screen.getByText(/hands back every Module/)).toBeInTheDocument();
  });

  it("the why is lifted out of the body as its own member, and says its intent once", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>The definition.</p>
        <p>
          <strong>Why:</strong> so client-to-service communication is the framework's job.
        </p>
      </ConceptDeclaration>
    );
    const why = container.querySelector(".md-cva__prose--why");
    expect(why).toHaveTextContent("so client-to-service communication is the framework's job.");
    // the lead-in word is the member's KEY now, so the value never repeats it
    expect(why.textContent).not.toMatch(/Why:/);
    // and the body keeps only the definition
    expect(container.querySelector(".md-cva__prose:not(.md-cva__prose--why)")).toHaveTextContent("The definition.");
  });

  it("a bold lead that is not a Why stays in the body — the why member reads unset", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>
          <strong>Note:</strong> two doors look alike.
        </p>
      </ConceptDeclaration>
    );
    expect(container.querySelector(".md-cva__prose--why")).toBeNull();
    expect(keys(container)).toEqual(["label", "body"]);
  });

  it("renders docs= and from= as indexed array elements, each one a pressable address", () => {
    const { container } = render(
      <ConceptDeclaration
        attrs={{
          id: "client",
          docs: "corpus:systemlynx:README.md#Quick Start|corpus:meta-ontology:grammar.md#The span rule",
          from: "RFC-078|buAPI:G-91",
        }}
        label="Client"
        kind="container"
      >
        <p>body</p>
      </ConceptDeclaration>
    );
    // the type says how many, the way an array type does
    const typeOf = (k) =>
      [...container.querySelectorAll(".md-cva__m")].find((m) => keyOf(m) === k).querySelector(".md-cva__mtype").textContent;
    expect(typeOf("docs")).toBe("corpus.address[2]");
    expect(typeOf("from")).toBe("document.ref[2]");
    expect(screen.getByText("corpus:systemlynx:README.md#Quick Start")).toBeInTheDocument();
    expect(screen.getByText("buAPI:G-91")).toBeInTheDocument();
    expect(container.querySelectorAll(".md-cva__addr--docs")).toHaveLength(2);
    expect(container.querySelectorAll(".md-cva__addr--from")).toHaveLength(2);
    // every element is indexed — [0] [1] per array
    expect([...container.querySelectorAll(".md-cva__el .md-cva__mi")].map((n) => n.textContent)).toEqual(["[0]", "[1]", "[0]", "[1]"]);
  });

  it("an attribute the model does not declare is still shown, never dropped", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client", invented: "something" }} label="Client" kind="container">
        <p>body</p>
      </ConceptDeclaration>
    );
    expect(keys(container)).toContain("invented");
    expect(screen.getByText('"something"')).toBeInTheDocument();
  });

  it("a leaf concept declares its name and no body — its children ARE its label", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "run" }} label="" kind="leaf">
        run
      </ConceptDeclaration>
    );
    expect(container.querySelector(".md-cva__name")).toHaveTextContent("run");
    expect(container.querySelector(".md-cva__prose")).toBeNull();
  });
});

describe("conceptVariantA — the members that are declared and UNSET", () => {
  // The half a card cannot draw, and the answer to "is this all the possibilities that can show?"
  it("counts the unset members on the face and names them all on one press", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "registered-document" }} label="registered document" kind="container">
        <p>A document that says what it is on its own first line.</p>
      </ConceptDeclaration>
    );
    const more = container.querySelector(".md-cva__more");
    expect(more).toHaveTextContent("declared, unset");
    expect(container.querySelector(".md-cva__members--unset")).toBeNull();

    fireEvent.click(more);
    const hidden = keys(container, ".md-cva__members--unset .md-cva__m");
    // every member of the record the block does not carry — including the three nothing ever showed
    expect(hidden).toEqual(expect.arrayContaining(["scope", "why", "docs", "from", "relations", "uses", "aliases", "observations", "at", "home"]));
    expect(container.querySelector(".md-cva__count")).toHaveTextContent(String(hidden.length));
  });

  it("an unset member says so with ∅ rather than by being absent", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "bare" }} label="Bare" kind="container">
        <p>body</p>
      </ConceptDeclaration>
    );
    fireEvent.click(container.querySelector(".md-cva__more"));
    const unsetRows = [...container.querySelectorAll(".md-cva__members--unset .md-cva__m")];
    const aliases = unsetRows.find((m) => keyOf(m) === "aliases");
    expect(aliases.querySelector(".md-cva__mtype")).toHaveTextContent("string[0]");
    expect(aliases.querySelector(".md-cva__nil")).toHaveTextContent("∅");
  });

  it("scope is INHERITED from the enclosing ontology — populated in the store, shown by no card", () => {
    const { container } = render(
      <div className="md-ontology">
        <div className="md-ontology__head">
          <code className="md-ontology__scope">project:systemlynx</code>
        </div>
        <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
          <p>body</p>
        </ConceptDeclaration>
      </div>
    );
    const scope = [...container.querySelectorAll(".md-cva__m")].find((m) => keyOf(m) === "scope");
    expect(scope.querySelector(".md-cva__lit")).toHaveTextContent("project:systemlynx");
    expect(scope.querySelector(".md-cva__from")).toHaveTextContent("inherited");
    // and it is a SET member now, not one of the hidden ones
    expect(keys(container)).toContain("scope");
  });

  it("an explicit scope= on the block wins, and wears no inherited marker", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client", scope: "system" }} label="Client" kind="container">
        <p>body</p>
      </ConceptDeclaration>
    );
    const scope = [...container.querySelectorAll(".md-cva__m")].find((m) => keyOf(m) === "scope");
    expect(scope.querySelector(".md-cva__lit")).toHaveTextContent("system");
    expect(scope.querySelector(".md-cva__from")).toBeNull();
  });
});

describe("conceptVariantA — an edge is a thing with its own attributes", () => {
  const withEdges = (extra = {}) =>
    render(
      <ConceptDeclaration attrs={{ id: "rfc", ...extra }} label="RFC" kind="container">
        <p>A design argued out before the code.</p>
        {wrap(<Relation attrs={{ verb: "has-part", to: "concept:claim", relationship: "the design is reduced to claims" }} kind="leaf" />, "relation")}
        <Uses attrs={{ ref: "concept:system:run", relationship: "opens one" }} kind="leaf" />
      </ConceptDeclaration>
    );

  it("seats relations and uses as their own typed members, out of the body prose", () => {
    const { container } = withEdges();
    expect(keys(container)).toEqual(["label", "body", "relations", "uses"]);
    const typeOf = (k) =>
      [...container.querySelectorAll(".md-cva__m")].find((m) => keyOf(m) === k).querySelector(".md-cva__mtype").textContent;
    expect(typeOf("relations")).toBe("relation[1]");
    expect(typeOf("uses")).toBe("reference[1]");
    // the body keeps the prose and nothing else
    expect(container.querySelector(".md-cva__prose")).toHaveTextContent("A design argued out before the code.");
    expect(container.querySelector(".md-cva__prose .md-cva__edge")).toBeNull();
  });

  it("the edge row reads verb → target — predicate, and expands into its four attributes", () => {
    const { container } = withEdges();
    const row = container.querySelector(".md-cva__edgeHead");
    expect(row.querySelector(".md-cva__verb")).toHaveTextContent("has-part");
    expect(row.querySelector(".md-cva__target")).toHaveTextContent("claim");
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector(".md-cva__edgeBody")).toBeNull();

    fireEvent.click(row);
    const body = container.querySelector(".md-cva__edgeBody");
    expect([...body.querySelectorAll(".md-cva__mkey")].map((n) => n.textContent)).toEqual(["verb", "to", "relationship", "why"]);
    expect(body).toHaveTextContent("concept:claim");
  });

  it("an edge's own why= is DECLARED even when every live relation leaves it null", () => {
    const { container } = withEdges();
    fireEvent.click(container.querySelector(".md-cva__edgeHead"));
    const why = [...container.querySelectorAll(".md-cva__edgeBody .md-cva__m")].find((m) => keyOf(m) === "why");
    expect(why).toHaveClass("md-cva__m--unset");
    expect(why.querySelector(".md-cva__nil")).toHaveTextContent("∅");
    expect(why.querySelector(".md-cva__mkey")).toHaveAttribute("title", expect.stringContaining("NEITHER endpoint"));
  });

  it("a why= that IS written renders as the edge's value", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "basketball" }} label="Basketball" kind="container">
        <p>body</p>
        <Relation attrs={{ verb: "is-a", to: "concept:ball", relationship: "a kind of", why: "ruled in o16" }} kind="leaf" />
      </ConceptDeclaration>
    );
    fireEvent.click(container.querySelector(".md-cva__edgeHead"));
    const why = [...container.querySelectorAll(".md-cva__edgeBody .md-cva__m")].find((m) => keyOf(m) === "why");
    expect(why).not.toHaveClass("md-cva__m--unset");
    expect(why).toHaveTextContent("ruled in o16");
  });

  it("a uses= reference declares ref rather than to, and has no verb of its own", () => {
    const { container } = withEdges();
    const rows = container.querySelectorAll(".md-cva__edgeHead");
    fireEvent.click(rows[1]);
    const body = container.querySelector(".md-cva__edgeBody");
    expect([...body.querySelectorAll(".md-cva__mkey")].map((n) => n.textContent)).toEqual(["ref", "relationship", "why"]);
    expect(body).toHaveTextContent("concept:system:run");
  });

  it("a to= that is not a concept address draws the SHARED refusal, never a quiet edge", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>body</p>
        {wrap(<Relation attrs={{ verb: "documented-by", to: "docs/API.md#events", relationship: "…" }} kind="leaf" />, "relation")}
      </ConceptDeclaration>
    );
    // Relation.js owns the refusal — one rule, one place — so it is rendered untouched here
    expect(screen.getByText("not an edge")).toBeInTheDocument();
    expect(container.querySelector(".md-cva__edge--refused .md-relation--refused")).not.toBeNull();
    expect(container.querySelector(".md-cva__edgeHead")).toBeNull();
  });

  it("a paragraph is never mistaken for an edge, however its inline blocks are attributed", () => {
    // The defect this guards: an inline chip inside a paragraph legitimately carries `attrs.ref`,
    // and a blind descent would classify the whole paragraph as an edge and delete it from the
    // body. `data-md-name` is the only thing that decides — and it decides against, here.
    const Chip = ({ attrs }) => <span className="md-chip">{attrs.ref}</span>;
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "client" }} label="Client" kind="container">
        <p>
          the definition, citing <Chip attrs={{ ref: "concept:service" }} />
        </p>
        <div className="md-block" data-md-name="file">
          <span>a file embed, not an edge</span>
        </div>
      </ConceptDeclaration>
    );
    const prose = container.querySelector(".md-cva__prose");
    expect(prose).toHaveTextContent("the definition, citing");
    expect(prose).toHaveTextContent("a file embed, not an edge");
    expect(keys(container)).toEqual(["label", "body"]);
  });

  it("finds the edges however the pipeline wraps a paragraph — element type is never the test", () => {
    // In the live window every paragraph renders through the comment wrapper, so a body
    // paragraph's element type is a FUNCTION and not the string "p". Matching on type would have
    // lost the why and kept the edges; this mounts that shape on purpose.
    const Para = ({ children }) => <p>{children}</p>;
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "rfc" }} label="RFC" kind="container">
        <Para>A design argued out before the code.</Para>
        <Para>
          <strong>Why:</strong> so what was agreed is checkable later.
        </Para>
        {wrap(<Relation attrs={{ verb: "is-a", to: "concept:registered-document", relationship: "by its leaf" }} kind="leaf" />, "relation")}
      </ConceptDeclaration>
    );
    expect(keys(container)).toEqual(["label", "body", "why", "relations"]);
    expect(container.querySelector(".md-cva__prose--why")).toHaveTextContent("so what was agreed is checkable later.");
    expect(container.querySelector(".md-cva__base")).toHaveTextContent("registered-document");
  });
});

describe("conceptVariantA — expand all", () => {
  it("one press opens every unset member and every edge's attributes, and closes them again", () => {
    const { container } = render(
      <ConceptDeclaration attrs={{ id: "rfc", docs: "corpus:how-we-work:rfcs.md#What makes a document an RFC" }} label="RFC" kind="container">
        <p>A design argued out before the code.</p>
        {wrap(<Relation attrs={{ verb: "is-a", to: "concept:registered-document", relationship: "registers by its leaf" }} kind="leaf" />, "relation")}
        {wrap(<Relation attrs={{ verb: "has-part", to: "concept:claim", relationship: "reduced to claims" }} kind="leaf" />, "relation")}
      </ConceptDeclaration>
    );
    const all = container.querySelector(".md-cva__all");
    expect(all).toHaveTextContent("expand all");

    fireEvent.click(all);
    expect(container.querySelectorAll(".md-cva__edgeBody")).toHaveLength(2);
    expect(container.querySelector(".md-cva__members--unset")).not.toBeNull();
    expect(all).toHaveTextContent("collapse");

    fireEvent.click(all);
    expect(container.querySelectorAll(".md-cva__edgeBody")).toHaveLength(0);
    expect(container.querySelector(".md-cva__members--unset")).toBeNull();
  });
});

describe("conceptVariantA — the ontology namespace skin", () => {
  it("wears its scope and label, and holds its declarations", () => {
    render(
      <OntologySkinA attrs={{ scope: "project:systemlynx" }} label="SystemLynx">
        <div>child-concept</div>
      </OntologySkinA>
    );
    expect(screen.getByText("ontology")).toBeInTheDocument();
    expect(screen.getByText("project:systemlynx")).toBeInTheDocument();
    expect(screen.getByText("child-concept")).toBeInTheDocument();
  });

  it("a derived= ontology reads visibly projected, naming its source", () => {
    const { container } = render(
      <OntologySkinA attrs={{ scope: "system", derived: "src/atoms/Markdown/registry.js" }} label="blocks" />
    );
    expect(screen.getByText(/projected from/)).toBeInTheDocument();
    expect(screen.getByText("src/atoms/Markdown/registry.js")).toBeInTheDocument();
    expect(container.querySelector(".md-cva-ns--derived")).not.toBeNull();
  });
});
