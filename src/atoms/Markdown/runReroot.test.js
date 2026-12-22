import { rerootRefs } from "./blocks/RunBlock";

// `main` IS WHAT AN AUTHOR WRITES, SO `main` HAS TO RESOLVE.
//
// buapi-a9 measured the divergence 2026-12-22 and it was read twice as something it was not — a tv
// object-property bug, then a stale compiled block. Reproduced side by side in ONE document, one
// press, one bundle: `tv(main[0].results.verifyToken)` → undefined, `tv(steps[0].…)` → the token.
// The cause is the reference ROOT: headless runProofs runs the spec as a SAVED test whose section is
// `main`, the window runs the same markdown as an AD-HOC run whose section is `steps`.
const ref = (ns, path = ["input", "token"]) => ({ target_namespace: ns, source_map: path, source_index: 0 });
const step = (input, tvs) => ({ title: "t", namespace: {}, args: [{ name: "argument:", input, input_type: "object", targetValues: tvs }] });

describe("re-rooting a run's references onto its own section", () => {
  it("moves BOTH halves — the recorded reference and the value standing in the input", () => {
    const [out] = rerootRefs([step({ token: "test.main[0].results.verifyToken" }, [ref("test.main[0].results.verifyToken")])], "steps");
    expect(out.args[0].targetValues[0].target_namespace).toBe("test.steps[0].results.verifyToken");
    expect(out.args[0].input.token).toBe("test.steps[0].results.verifyToken");
  });

  // THIS IS WHY BOTH HALVES MOVE. `Argument.value()` only substitutes while the input still matches
  // the recorded namespace (`value.indexOf(nsp) === source_index`) — its guard against a reference
  // clobbering a value typed over it. Move one and not the other and the reference becomes a
  // literal string sent to the service, which is a worse failure than the one being fixed.
  it("leaves the two in agreement, which is what the substitution guard requires", () => {
    const [out] = rerootRefs([step({ token: "test.main[0].results.verifyToken" }, [ref("test.main[0].results.verifyToken")])], "steps");
    expect(out.args[0].input.token).toBe(out.args[0].targetValues[0].target_namespace);
  });

  it("re-roots a POSITIONAL reference too — the shape that rendered as deleteAccount() with no argument", () => {
    const [out] = rerootRefs([step("test.main[4].results._id", [ref("test.main[4].results._id", ["input"])])], "steps");
    expect(out.args[0].input).toBe("test.steps[4].results._id");
  });

  it("reaches a reference nested in an array inside an object", () => {
    const [out] = rerootRefs(
      [step({ ids: [{ v: "test.main[1].results._id" }] }, [ref("test.main[1].results._id", ["input", "ids", "0", "v"])])],
      "steps",
    );
    expect(out.args[0].input.ids[0].v).toBe("test.steps[1].results._id");
  });

  // THE AD-HOC SECTION NAME IS INTERNAL — it becomes `written-here` the moment the author defines a
  // `steps` section of their own, so a document's references must not have to know which it is.
  it("re-roots onto whatever the run's own section is called", () => {
    const [out] = rerootRefs([step({ token: "test.main[0].results.x" }, [ref("test.main[0].results.x")])], "written-here");
    expect(out.args[0].input.token).toBe("test.written-here[0].results.x");
  });

  it("leaves a reference to ANOTHER section alone — a shared action keeps its own root", () => {
    const [out] = rerootRefs([step({ token: "test.seedSum[0].results.sum" }, [ref("test.seedSum[0].results.sum")])], "steps");
    expect(out.args[0].input.token).toBe("test.seedSum[0].results.sum");
  });

  // `mainline` starts with `main` and is not it. The root ends at the `[` or the `.`.
  it("does not re-root a section whose name merely STARTS with main", () => {
    const [out] = rerootRefs([step({ token: "test.mainline[0].results.x" }, [ref("test.mainline[0].results.x")])], "steps");
    expect(out.args[0].input.token).toBe("test.mainline[0].results.x");
  });

  it("is identity for a saved test, where main really is the section", () => {
    const steps = [step({ token: "test.main[0].results.x" }, [ref("test.main[0].results.x")])];
    expect(rerootRefs(steps, "main")).toBe(steps);
  });

  it("returns the step untouched when it holds no reference at all — no needless copies", () => {
    const steps = [step({ plain: "hello" }, [])];
    expect(rerootRefs(steps, "steps")[0]).toBe(steps[0]);
  });

  it("survives an empty or missing list", () => {
    expect(rerootRefs([], "steps")).toEqual([]);
    expect(rerootRefs(undefined, "steps")).toEqual([]);
  });
});
