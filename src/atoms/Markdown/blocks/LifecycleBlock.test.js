import { parseLifecycle, declarationOf } from "./LifecycleBlock";
import { readLifecycle, shapeOf } from "../../../components/lifecycle/shape";

// WHAT THESE SPECS ARE ABOUT. A lifecycle used to ride as JSON inside one attribute, which the bag
// cannot hold — but the quoting was never the real defect. The defect was the GRAMMAR: this
// vocabulary says "a thing with parts" with a container and children, and anything else makes the
// parts unaddressable. So each spec here is about a part being readable ON ITS OWN LINE, and about
// the one rule the whole block rests on — the SHAPE is derived from the edges and never asserted,
// because a label that can disagree with the graph is a label a display will lay out from.

const BODY = [
  '::state[draft]{note="argued until settled"}',
  '::state[review]{gate="he presses approve"}',
  "::state[approved]",
  '::edge{from=review to=draft kind=return label="changes asked"}',
].join("\n");

describe("the parts are read off their own lines", () => {
  it("keeps the states in declaration order, with what each one carries", () => {
    const { states } = parseLifecycle(BODY);
    expect(states.map((s) => s.id)).toEqual(["draft", "review", "approved"]);
    expect(states[0].note).toBe("argued until settled");
    expect(states[1].gate).toBe("he presses approve");
  });

  it("points each part at the document line it sits on, so a write lands on one state", () => {
    const { states, edges } = parseLifecycle(BODY, 40);
    expect(states.map((s) => s.line)).toEqual([41, 42, 43]);
    expect(edges[0].line).toBe(44);
  });

  it("reads an edge's ends and what kind of move it is", () => {
    const [e] = parseLifecycle(BODY).edges;
    expect(e).toMatchObject({ from: "review", to: "draft", kind: "return", label: "changes asked" });
  });

  it("defaults an edge with no kind to a forward move", () => {
    expect(parseLifecycle("::edge{from=a to=b}").edges[0].kind).toBe("forward");
  });

  it("reads a lap's pipe-lists, which is how this vocabulary already spells a set", () => {
    const [lap] = parseLifecycle('::lap[first time round]{n=1 done="draft|review" at=approved}').laps;
    expect(lap).toMatchObject({ label: "first time round", n: 1, done: ["draft", "review"], at: ["approved"] });
  });
});

describe("what the parse refuses, and what it leaves alone", () => {
  it("ignores prose and unknown children instead of guessing at them", () => {
    const body = ["A note to whoever reads this.", "::state[draft]", "::nonsense{x=1}", "- a list item"].join("\n");
    expect(parseLifecycle(body).states.map((s) => s.id)).toEqual(["draft"]);
  });

  it("drops a state with no id and an edge missing an end — a half-written part draws nothing", () => {
    const body = ["::state[]", "::state", "::edge{from=a}", "::edge{to=b}", "::state[real]"].join("\n");
    const { states, edges } = parseLifecycle(body);
    expect(states.map((s) => s.id)).toEqual(["real"]);
    expect(edges).toEqual([]);
  });

  it("reads a note that carries a closing brace, which the attribute form could not", () => {
    const { states } = parseLifecycle('::state[draft]{note="the bag closes with a } and that is fine"}');
    expect(states[0].note).toBe("the bag closes with a } and that is fine");
  });
});

describe("the shape is derived from the edges, never asserted", () => {
  const lcOf = (attrs, src) => readLifecycle(declarationOf({ attrs, label: "How an RFC lives", src }));

  it("is linear when nothing goes backwards", () => {
    const lc = lcOf({ at: "review" }, "::state[draft]\n::state[review]\n::state[approved]");
    expect(lc.shape).toBe("linear");
    expect(lc.name).toBe("How an RFC lives");
  });

  it("is cyclic the moment an edge returns to a state already passed", () => {
    expect(lcOf({ at: "review" }, BODY).shape).toBe("cyclic");
  });

  it("is split when `at` names more than one state at once, because `at` is a set", () => {
    const lc = lcOf({ at: "o1|o2|o3" }, "::state[o1]\n::state[o2]\n::state[o3]");
    expect(lc.at).toEqual(["o1", "o2", "o3"]);
    expect(lc.shape).toBe("split");
  });

  it("does not let a declared word decide it — there is no attribute that says 'cycle'", () => {
    const lc = lcOf({ at: "draft", shape: "cyclic" }, "::state[draft]\n::state[review]");
    expect(lc.shape).toBe("linear");
  });

  it("derives the same shape from the container as from a hand-built declaration", () => {
    const fromBlock = declarationOf({ attrs: { at: "review" }, src: BODY });
    expect(shapeOf(readLifecycle(fromBlock))).toBe("cyclic");
  });
});

// THE SEAM ITSELF. The grammar's whole value is that the declaration REACHES the renderer the
// catalogue already has — one set of displays, one stylesheet, one refusal rule. A parse that is
// correct and never arrives is the same as no block, so this is the claim that cannot be skipped.
describe("the declaration reaches the renderer the catalogue already has", () => {
  const React = require("react");
  const { render } = require("@testing-library/react");
  require("../../../components");
  const LifecycleBlock = require("./LifecycleBlock").default;

  it("places sv-lifecycle and hands it the parsed declaration as a rich prop", () => {
    const { container } = render(
      React.createElement(LifecycleBlock, { label: "How an RFC lives", attrs: { at: "review" }, line: 1, src: BODY }),
    );
    const el = container.querySelector("sv-lifecycle");
    expect(el).toBeTruthy();
    expect(el.props.lifecycle.name).toBe("How an RFC lives");
    expect(el.props.lifecycle.states.map((s) => s.id)).toEqual(["draft", "review", "approved"]);
    expect(el.props.lifecycle.at).toEqual(["review"]);
  });

  it("says out loud when it could not draw, instead of leaving an empty element", () => {
    const place = require("../../../components/place");
    const spy = jest.spyOn(place, "createPlacedElement").mockImplementation(() => {
      throw new Error("not catalogued");
    });
    const { container } = render(React.createElement(LifecycleBlock, { src: "::state[a]" }));
    expect(container.textContent).toContain("lifecycle did not draw");
    spy.mockRestore();
  });
});

// DISK SETTLES TO TAGS, so the grammar has to survive the translation both ways or a saved document
// stops being the block it was written as. The translator parks a leaf's `label=` in the LABEL slot
// (`::edge[changes asked]{from=…}`), which is why the parse falls back to the label for an edge's
// own words rather than requiring the attribute.
describe("the grammar survives the settle to tags", () => {
  const { tagsToFences } = require("../../../shared/tagGrammar");

  it("reads a lifecycle written as tags, edge label and all", () => {
    const tags = [
      '<lifecycle label="How an RFC lives" display="wheel" at="review">',
      '<state note="argued until settled">draft</state>',
      "<state>review</state>",
      '<edge from="review" to="draft" kind="return" label="changes asked"/>',
      "</lifecycle>",
    ].join("\n");
    const body = tagsToFences(tags).split("\n").slice(1, -1).join("\n");
    const { states, edges } = parseLifecycle(body);
    expect(states.map((s) => s.id)).toEqual(["draft", "review"]);
    expect(states[0].note).toBe("argued until settled");
    expect(edges[0]).toMatchObject({ from: "review", to: "draft", kind: "return", label: "changes asked" });
  });
});
