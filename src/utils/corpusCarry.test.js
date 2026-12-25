import { corpusSlotOf, audienceCarries, carriedCorpora } from "./corpusCarry";

// THE GUARD THAT MAKES THE GREEN MEAN ANYTHING: every assertion below is over a collection, and an
// assertion over a collection is silent about the collection being empty. So each case that expects
// rows also pins the count.
const CORPORA = [
  { name: "how-we-work", agents: "everyone", files: 16, chunks: 188, stale: 0 },
  { name: "autobot-docs", agents: ["autobot", "systemview-test"], files: 12, chunks: 106, stale: 14 },
  { name: "buapi-docs", agents: ["buapi", "buapp"], files: 21, chunks: 247, stale: 0 },
  { name: "spec-corpus", kind: "working", agents: ["systemview-test"], files: 1, chunks: 20, stale: 0 },
];

describe("the slot a corpus audience is matched against", () => {
  it("is the projectCode when there is one — corpora are audienced by project, not by agent id", () => {
    expect(corpusSlotOf({ id: "systemview-84", projectCode: "systemview-test" })).toBe("systemview-test");
  });
  it("falls back to the id, so an agent with no projectCode still matches its own name", () => {
    expect(corpusSlotOf({ id: "work-manager" })).toBe("work-manager");
  });
  it("is an empty STRING and never undefined, so `includes` can never be asked about undefined", () => {
    expect(corpusSlotOf({})).toBe("");
    expect(corpusSlotOf()).toBe("");
  });
});

describe("whether a corpus's own audience reaches a slot", () => {
  it("everyone reaches anybody", () => {
    expect(audienceCarries({ agents: "everyone" }, "anyone")).toBe(true);
  });
  it("a named list reaches only the names on it", () => {
    expect(audienceCarries({ agents: ["autobot", "systemview-test"] }, "systemview-test")).toBe(true);
    expect(audienceCarries({ agents: ["autobot"] }, "systemview-test")).toBe(false);
  });
  it("AN EMPTY SLOT MATCHES NOTHING — otherwise a template with no identity would read as carrying every scoped corpus", () => {
    expect(audienceCarries({ agents: ["systemview-test"] }, "")).toBe(false);
  });
  it("is false for a missing corpus rather than throwing", () => {
    expect(audienceCarries(null, "systemview-test")).toBe(false);
  });
});

describe("the carried set — audience ∪ pin", () => {
  const def = { id: "systemview-84", projectCode: "systemview-test" };

  it("takes the audience half, and says the arrival was by audience", () => {
    const rows = carriedCorpora(CORPORA, def);
    expect(rows.length).toBe(3); // how-we-work (everyone), autobot-docs + spec-corpus (named)
    expect(rows.map((r) => r.name)).toEqual(["how-we-work", "autobot-docs", "spec-corpus"]);
    expect(rows.every((r) => r.via === "audience")).toBe(true);
  });

  it("LEAVES OUT a corpus audienced at other slots — the half that makes the filter mean anything", () => {
    expect(carriedCorpora(CORPORA, def).map((r) => r.name)).not.toContain("buapi-docs");
  });

  it("keeps the whole corpus object, counts and staleness included, because the reader came for those", () => {
    const row = carriedCorpora(CORPORA, def).find((r) => r.name === "autobot-docs");
    expect(row.files).toBe(12);
    expect(row.chunks).toBe(106);
    expect(row.stale).toBe(14);
  });

  it("adds a PIN the audience would not have reached, and marks how it arrived", () => {
    const rows = carriedCorpora(CORPORA, { ...def, corpora: ["buapi-docs"] });
    expect(rows.length).toBe(4);
    const pinned = rows.find((r) => r.name === "buapi-docs");
    expect(pinned.via).toBe("pin");
    expect(pinned.chunks).toBe(247); // still the real record, not a stub
  });

  it("does not double-count a pin that the audience already carried — audience wins the `via`", () => {
    const rows = carriedCorpora(CORPORA, { ...def, corpora: ["how-we-work"] });
    expect(rows.filter((r) => r.name === "how-we-work").length).toBe(1);
    expect(rows.find((r) => r.name === "how-we-work").via).toBe("audience");
  });

  it("SURFACES a pin the store does not know rather than dropping it — a pin pointing at nothing is the thing worth seeing", () => {
    const rows = carriedCorpora(CORPORA, { ...def, corpora: ["ghost-corpus"] });
    const ghost = rows.find((r) => r.name === "ghost-corpus");
    expect(ghost).toBeTruthy();
    expect(ghost.unknown).toBe(true);
    expect(ghost.via).toBe("pin");
  });

  it("answers an empty list for no corpora and no def, instead of throwing", () => {
    expect(carriedCorpora(null, {})).toEqual([]);
    expect(carriedCorpora([], {})).toEqual([]);
    expect(carriedCorpora(CORPORA, {})).toEqual([{ ...CORPORA[0], via: "audience" }]); // only `everyone`
  });
});
