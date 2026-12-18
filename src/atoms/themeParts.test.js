import fs from "fs";
import path from "path";
import { PARTS, isPart, partsFor, partAppliesIn, partsAttr } from "./themeParts";
import { THEMES } from "./themes";

const SRC = path.join(__dirname, "..");
const scss = () =>
  ["pages/SystemView/styles.scss", "sass/themes.scss", "organisms/AgentChat/styles.scss"]
    .map((f) => {
      try { return fs.readFileSync(path.join(SRC, f), "utf8"); } catch { return ""; }
    })
    .join("\n");

// A part's `id` is the ONLY coupling between this list and the cascade. A typo produces a switch
// that changes nothing — which looks exactly like a switch that is off.
describe("every part is wired to a rule that actually exists", () => {
  it("there is at least one part, or this registry is theatre", () => {
    expect(PARTS.length).toBeGreaterThan(0);
  });

  it.each(PARTS.map((p) => [p.id, p]))("%s has a rule keyed on its own id", (id) => {
    expect(scss()).toContain(`[data-sv-parts~="${id}"]`);
  });

  it.each(PARTS.map((p) => [p.id, p]))("%s names themes that exist", (id, p) => {
    expect(p.themes.length).toBeGreaterThan(0);
    for (const t of p.themes) expect(THEMES.map((x) => x.id)).toContain(t);
  });

  it.each(PARTS.map((p) => [p.id, p]))("%s says which halves it may be worn in", (id, p) => {
    expect(p.modes.length).toBeGreaterThan(0);
    for (const m of p.modes) expect(["light", "dark"]).toContain(m);
  });

  it.each(PARTS.map((p) => [p.id, p]))("%s says what it is for", (id, p) => {
    expect(p.label).toBeTruthy();
    expect(String(p.blurb).length).toBeGreaterThan(40);
  });
});

// HIS ONE DEFINITE INSTRUCTION about the part that started this: not in light.
describe("a part's modes are a refusal, not a preference", () => {
  it("the header sky can be worn at night and never in daylight", () => {
    expect(partAppliesIn("header-sky", true)).toBe(true);
    expect(partAppliesIn("header-sky", false)).toBe(false);
  });

  it("an id nobody registered applies nowhere", () => {
    expect(partAppliesIn("not-a-part", true)).toBe(false);
    expect(isPart("not-a-part")).toBe(false);
  });
});

describe("the attribute only ever carries ids that mean something", () => {
  it("drops anything unregistered rather than writing it through", () => {
    expect(partsAttr(["header-sky", "made-up"])).toBe("header-sky");
  });

  it("sorts, so the attribute does not churn when a set is rebuilt in another order", () => {
    expect(partsAttr(["header-sky"])).toBe(partsAttr(new Set(["header-sky"])));
  });

  it("is empty for nothing, so absence can mean off", () => {
    expect(partsAttr([])).toBe("");
  });
});

describe("parts belong to themes, and a theme with none shows none", () => {
  it("the header sky belongs to nebula", () => {
    expect(partsFor("nebula").map((p) => p.id)).toContain("header-sky");
  });

  it("a theme that offers nothing gets an empty list, not every part", () => {
    const bare = THEMES.map((t) => t.id).find((id) => !PARTS.some((p) => p.themes.includes(id)));
    expect(bare).toBeTruthy();
    expect(partsFor(bare)).toEqual([]);
  });
});
