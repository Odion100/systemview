import { carriesSkill, nextSkills } from "./skillCarry";

const ALL = ["alpha", "beta", "gamma"];

describe("carriesSkill — empty list means carries ALL", () => {
  it("an empty or absent list carries every skill", () => {
    expect(carriesSkill([], "alpha")).toBe(true);
    expect(carriesSkill(undefined, "beta")).toBe(true);
    expect(carriesSkill(null, "gamma")).toBe(true);
  });
  it("a populated list carries only what it names", () => {
    expect(carriesSkill(["alpha"], "alpha")).toBe(true);
    expect(carriesSkill(["alpha"], "beta")).toBe(false);
  });
});

describe("nextSkills — toggling, with the collapse back to all", () => {
  it("first exclusion from carries-all materializes everything minus this one", () => {
    expect(nextSkills([], ALL, "beta")).toEqual(["alpha", "gamma"]);
  });
  it("excluding another trims the materialized list", () => {
    expect(nextSkills(["alpha", "gamma"], ALL, "gamma")).toEqual(["alpha"]);
  });
  it("re-including the last excluded one collapses back to all (undefined)", () => {
    // ["alpha"] + re-add "gamma" → ["alpha","gamma"]; add "beta" would be whole set
    expect(nextSkills(["alpha", "beta"], ALL, "gamma")).toBeUndefined();
  });
  it("excluding the final carried skill lands on all, not none (the schema has no none)", () => {
    expect(nextSkills(["alpha"], ALL, "alpha")).toBeUndefined();
  });
  it("re-including a name not yet carried adds it", () => {
    expect(nextSkills(["alpha"], ALL, "beta")).toEqual(["alpha", "beta"]);
  });
});
