import { parseClaims, claimsOf, ordinalOf, normalizeState, normalizeKind, growProof } from "./claims";

// A claim is a statement somebody can check, and its mark is written INTO its line. These guard the
// read side: the number is its place in the document, the mark is what the attributes say, and the
// count is derived — never typed.

const DOC = [
  "# RFC-9",
  "",
  "::claims",
  "",
  "**In the window**",
  "",
  "::claim[Open the list → every row shows when it was parsed]{id=c1}",
  "",
  '::claim[Approve it → the count drops]{id=c2 state=met by=you at=1792956000000 note="pressed approve; the drawer went 4 to 3"}',
  "",
  '::claim[Reopen the window → the same number]{id=c3 state=unmet by=systemview-test at=1792956100000 note="reads 4 again after reopen; the count is painted from a folder scan"}',
  "",
  "```markdown",
  "::claim[an example in a fence, never counted]{id=x}",
  "```",
  "",
  "::claim[A claim with no attributes at all]",
].join("\n");

describe("parseClaims — the number is the place in the document", () => {
  it("numbers claims in order, skipping a fenced example, and keeps the line for the write-back", () => {
    const c = parseClaims(DOC);
    expect(c.map((x) => [x.n, x.line, x.id])).toEqual([
      [1, 7, "c1"],
      [2, 9, "c2"],
      [3, 11, "c3"],
      [4, 17, ""],
    ]);
  });

  it("reads the mark off the attributes — state, by, at, note", () => {
    const [c1, c2, c3] = parseClaims(DOC);
    expect(c1.state).toBe("");
    expect(c2).toMatchObject({ state: "met", by: "you", at: 1792956000000, note: "pressed approve; the drawer went 4 to 3" });
    expect(c3.state).toBe("unmet");
    expect(c3.by).toBe("systemview-test");
  });

  it("ordinalOf answers by line, and 0 for a line that holds no claim", () => {
    expect(ordinalOf(DOC, 9)).toBe(2);
    expect(ordinalOf(DOC, 5)).toBe(0);
  });
});

describe("claimsOf — the count is derived", () => {
  // MET IS MARKED AND PROVED — the registry row's own conjunction, mirrored, because the window
  // once said 4/7 met over a row that honestly said 2. DOC's marked claim is a bare leaf: no body,
  // nowhere for evidence to live, so it is UNPROVED and the bar says so instead of folding it in.
  it("counts met, not met, unproved and unchecked separately — a bare mark is never met", () => {
    expect(claimsOf(DOC)).toMatchObject({ total: 4, met: 0, unproved: 1, unmet: 1, unchecked: 2 });
  });
  it("an empty document has no claims, not a 100%", () => {
    expect(claimsOf("")).toMatchObject({ total: 0, met: 0, unmet: 0, unchecked: 0 });
  });
});

// RFC-075 — a claim that carries a proof is the SAME claim grown a container. The scan counts it,
// its mark reads off the opening line, and nothing inside the fold is ever a claim of its own.
describe("the container form — one claim, two or more colons", () => {
  const PROOFED = [
    "::claim[a plain leaf]{id=c1}",
    "",
    ':::claim[a proofed claim]{id=c2 state=met by=you at=5 note="saw it"}',
    "echo proof body — not a claim",
    ":::",
    "",
    "::::claim[a proof holding a cmd grows its fence]{id=c3}",
    ":::cmd",
    "true",
    ":::",
    "::::",
  ].join("\n");

  it("counts leaf and container claims alike, mark read off the opening line", () => {
    const c = parseClaims(PROOFED);
    expect(c.map((x) => x.id)).toEqual(["c1", "c2", "c3"]);
    expect(c[1]).toMatchObject({ state: "met", by: "you", note: "saw it" });
    // c2's body is prose, not a proof block — marked by the human, and still unproved until
    // something pressable sits in the fold. The mark is his word; met is his word plus evidence.
    expect(claimsOf(PROOFED)).toMatchObject({ total: 3, met: 0, unproved: 1 });
  });

  it("a quoted note naming an attribute is prose, never the attribute — the bag is tokenized", () => {
    const c = parseClaims('::claim[x]{id=c9 note="state= stays prose" by=you}');
    expect(c[0].state).toBe("");
    expect(c[0].note).toBe("state= stays prose");
    expect(c[0].by).toBe("you");
  });

  it("growProof rewrites a leaf in place — statement and mark survive, fence lands under an empty body", () => {
    const next = growProof("intro\n::claim[the statement]{id=c1 state=met by=you at=5}\nafter", 2);
    expect(next.split("\n")).toEqual([
      "intro",
      ":::claim[the statement]{id=c1 state=met by=you at=5}",
      "",
      ":::",
      "after",
    ]);
  });

  it("growProof refuses a container, a non-claim line, and a line past the end — a no-op is not a change", () => {
    expect(growProof(":::claim[already grown]{id=c1}\n\n:::", 1)).toBe(null);
    expect(growProof("just prose", 1)).toBe(null);
    expect(growProof("::claim[x]{id=c1}", 9)).toBe(null);
  });
});

// RFC-075 round two — REVIEWED is the second axis: marked is the builder's word; reviewed means
// the human signed and every declared reviewer did. His: "green is all met, but I didn't check
// off everything."
describe("the reviewed count — a mark alone never reads as done", () => {
  it("counts reviewed only where you signed and every declared reviewer signed", () => {
    const DOC2 = [
      "::claim[a]{id=c1 state=met by=sv at=1}",                                  // marked, unreviewed
      "::claim[b]{id=c2 state=met by=sv|you at=1}",                              // you signed — reviewed
      "::claim[c]{id=c3 state=met by=sv|you at=1 reviewers=buapi}",              // buapi still owes it
      "::claim[d]{id=c4 state=met by=sv|you|buapi at=1 reviewers=buapi}",        // everyone — reviewed
      "::claim[e]{id=c5}",                                                       // unchecked is never reviewed
    ].join("\n");
    const c = claimsOf(DOC2);
    // None of the four carries evidence, so none is MET — and c1 is an agent's mark with no note,
    // which never counted as a mark at all (RFC-075): it is UNCHECKED, not unproved. Reviewed stays
    // its own axis: a signature says who looked, a proof says what they looked at.
    expect(c.met).toBe(0);
    expect(c.unproved).toBe(3);
    expect(c.unchecked).toBe(2);
    expect(c.reviewed).toBe(2);
    expect(c.claims.map((x) => x.reviewed)).toEqual([false, true, false, true, false]);
  });
});

describe("normalizeState", () => {
  it("accepts met, unmet and the hyphenated spelling; anything else is unchecked", () => {
    expect(normalizeState("met")).toBe("met");
    expect(normalizeState("unmet")).toBe("unmet");
    expect(normalizeState("not-met")).toBe("unmet");
    expect(normalizeState("maybe")).toBe("");
  });
});

// A CLAIM DECLARES ITS KIND, AND SILENCE IS THE STRICT SIDE. Three kinds, differing by who answers
// and how the answer rots: CONTRACTUAL owes a test or run the system itself re-runs; PROGRAMMATIC
// owes at least a command somebody presses, true only while somebody runs it; EXPERIENTIAL is
// concluded by the human's eye and must SAY so. Absence reads contractual — the strictest — exactly
// as an unmarked claim reads unchecked: silence never buys a pass, and an author declares their way
// DOWN in a visible edit.
describe("kind, and the proof each one owes", () => {
  const DOC = [
    "# RFC-9",
    "",
    "::claim[a leaf, no body]{id=c1 state=met by=sv at=1}",
    "",
    ":::claim[a fold with a saved test]{id=c2 state=met by=sv at=1}",
    "::test[Math.chainUse]",
    ":::",
    "",
    ":::claim[a fold with an in-document walk]{id=c3 state=met by=sv at=1}",
    ":::run{title=\"the walk\"}",
    "- Math.add(1, 2)",
    ":::",
    "",
    ":::claim[a fold with only a command]{id=c4 state=met by=sv at=1}",
    ":::cmd",
    "grep -n thing file.js",
    ":::",
    "",
    ":::claim[his eye is the instrument]{id=c5 kind=experiential state=met by=you at=1}",
    "::file[RFCs/proofs/the-badge.png]",
    ":::",
    "",
    ":::claim[the project's own suite answers it]{id=c6 kind=behavioral state=met by=sv at=1}",
    ":::cmd",
    "yarn test --watchAll=false",
    ":::",
  ].join("\n");

  it("defaults to CONTRACTUAL, and reads both written declarations", () => {
    const c = parseClaims(DOC);
    expect(c.map((x) => x.kind)).toEqual([
      "contractual", "contractual", "contractual", "contractual", "experiential", "behavioral",
    ]);
  });

  it("BEHAVIOURAL IS ITS OWN KIND, spelled either way", () => {
    expect(parseClaims("::claim[x]{id=c kind=behavioral}")[0].kind).toBe("behavioral");
    expect(parseClaims("::claim[x]{id=c kind=behavioural}")[0].kind).toBe("behavioral");
  });

  it("A CMD PROVES A BEHAVIOURAL CLAIM AND NOT A CONTRACTUAL ONE — the line between the two tiers", () => {
    const c = parseClaims(DOC);
    // c4 is contractual with only a cmd: not proved. c6 is the same body declared behavioural: proved.
    expect(c[3].proved).toBe(false);
    expect(c[5].proved).toBe(true);
  });

  it("declaring DOWN is allowed, claiming UP is what the strict default prevents", () => {
    // a behavioural claim carrying a real spec is proved — a stronger proof than it owed
    const up = parseClaims([
      ":::claim[stronger than it owed]{id=cu kind=behavioral state=met by=sv at=1}",
      "::test[Math.chainUse]",
      ":::",
    ].join("\n"));
    expect(up[0].proved).toBe(true);
    // and an unknown kind reads contractual rather than inventing a fourth
    expect(parseClaims("::claim[x]{id=c kind=nonsense}")[0].kind).toBe("contractual");
  });

  it("counts a spec from ::test or :::run in the fold — and never from a cmd, whatever the kind", () => {
    const c = parseClaims(DOC);
    expect(c.map((x) => x.hasSpec)).toEqual([false, true, true, false, false, false]);
  });

  it("a leaf carries no spec by construction — it has no body to hold one", () => {
    expect(parseClaims(DOC)[0].hasSpec).toBe(false);
  });

  it("OWED is the honest gap: marked CONTRACTUAL with no defended spec behind it", () => {
    const c = parseClaims(DOC);
    // c1 (leaf, met) and c4 (cmd only, met) are owed; the two spec'd are not; c5 and c6 never
    // promised a defence, so holding them to one would be a demand nobody made
    expect(c.map((x) => x.owed)).toEqual([true, false, false, true, false, false]);
  });

  it("an UNMARKED contractual claim is not owed yet — nobody has concluded anything", () => {
    const c = parseClaims(["::claim[nobody looked]{id=c9}"].join("\n"));
    expect(c[0].kind).toBe("contractual");
    expect(c[0].owed).toBe(false);
  });

  it("claimsOf carries the third axis beside met and reviewed", () => {
    const c = claimsOf(DOC);
    expect(c.total).toBe(6);
    expect(c.contractual).toBe(4);
    expect(c.experiential).toBe(1);
    expect(c.behavioral).toBe(1);
    // COUNTED PER KIND, NOT BY SUBTRACTION — the old arithmetic absorbed every unknown kind into
    // the last one, so a third kind would have been silently counted as experiential.
    expect(c.byKind).toEqual({ contractual: 4, behavioral: 1, experiential: 1 });
    expect(c.contractual + c.behavioral + c.experiential).toBe(c.total);
    expect(c.specd).toBe(2);
    expect(c.owed).toBe(2);
  });

  it("a nested container does not confuse the body walk — the outer fence is longer", () => {
    const nested = [
      "::::claim[a fold holding a cmd]{id=c1 state=met by=sv at=1}",
      ":::cmd",
      "echo hi",
      ":::",
      "::::",
      "",
      ":::claim[the next one is clean]{id=c2}",
      "::test[Math.add]",
      ":::",
    ].join("\n");
    const c = parseClaims(nested);
    expect(c.map((x) => x.hasSpec)).toEqual([false, true]);
  });

  it("a fenced EXAMPLE of a spec block never counts as one", () => {
    const doc = [
      ":::claim[documentation, not a proof]{id=c1 state=met by=sv at=1}",
      "```markdown",
      "::test[Math.add]",
      "```",
      ":::",
    ].join("\n");
    expect(parseClaims(doc)[0].hasSpec).toBe(false);
  });
});

describe("normalizeKind", () => {
  it("reads every spelling and defaults everything else to CONTRACTUAL", () => {
    expect(normalizeKind("experiential")).toBe("experiential");
    expect(normalizeKind("Experience")).toBe("experiential");
    expect(normalizeKind("judgment")).toBe("experiential");
    expect(normalizeKind("")).toBe("contractual");
    expect(normalizeKind("nonsense")).toBe("contractual");
    expect(normalizeKind("behavioral")).toBe("behavioral");
    expect(normalizeKind("behavioural")).toBe("behavioral");
    
  });
});

// A PROOF AT THE SAME FENCE DEPTH IS EATEN — AND THAT IS NOW SAID OUT LOUD.
//
// The rule of container directives is that an outer fence must be LONGER than every fence inside
// it, and `normalizeFences` keeps that true on every write. A document hand-written in an editor
// never goes through that path, so a `:::claim` holding a `:::cmd` is genuinely ambiguous — and
// remark-directive resolves it by ending the CLAIM at the cmd's closing fence. The `::test` meant
// to be the proof falls outside the fold, and the claim read met-and-owed with no error anywhere.
//
// REPORTED, NOT REPAIRED. Re-reading the document more cleverly than the renderer does would make
// this bar disagree with the picture: the renderer draws that test chip OUTSIDE the box. The
// platform's own normalizer says it in as many words — "two parses that differ in a pre-pass are
// two parses" — so the fault is surfaced and the repair is one character in the document.
const SAME_DEPTH = [
  ':::claim[the thing works]{id=c8 state=met by=sv at=1 note="checked"}',
  ":::cmd",
  "yarn test",
  ":::",
  "::test[Math.add]",
  ":::",
].join("\n");

const NESTED = [
  '::::claim[the thing works]{id=c8 state=met by=sv at=1 note="checked"}',
  ":::cmd",
  "yarn test",
  ":::",
  "::test[Math.add]",
  "::::",
].join("\n");

describe("a fence at the claim's own depth is reported, not quietly reinterpreted", () => {
  it("says the fold closes early instead of only reporting the claim as owed", () => {
    const c = parseClaims(SAME_DEPTH)[0];
    expect(c.jammed).toBe(true);
    // the truncation itself is unchanged — this is a diagnostic, not a reparse
    expect(c.hasSpec).toBe(false);
    expect(c.owed).toBe(true);
  });

  it("counts it at the document level, so the other numbers can be read correctly", () => {
    expect(claimsOf(SAME_DEPTH).jammed).toBe(1);
    expect(claimsOf(SAME_DEPTH).owed).toBe(1);
  });

  // THE CORRECTLY NESTED DOCUMENT MUST NOT BE ACCUSED. This is the assertion that keeps the
  // detector from becoming noise: an inner fence that is genuinely shorter never trips it.
  it("never accuses a claim whose inner fences are properly shorter", () => {
    const c = parseClaims(NESTED)[0];
    expect(c.jammed).toBe(false);
    expect(c.hasSpec).toBe(true);
    expect(c.owed).toBe(false);
    expect(claimsOf(NESTED).jammed).toBe(0);
  });

  // A LEAF CLAIM HAS NO BODY, so there is no fold to close early and nothing to report.
  it("says nothing about a leaf claim, which has no body at all", () => {
    expect(parseClaims('::claim[a leaf]{id=c1 state=met by=sv at=1 note="x"}')[0].jammed).toBe(false);
  });

  // AND THE WHOLE EXISTING DOCUMENT IS CLEAN — the detector fires on a real fault and on nothing
  // else, measured against the fixture every other claim assertion in this file reads.
  it("finds no jam anywhere in a document written correctly", () => {
    expect(claimsOf(DOC).jammed).toBe(0);
  });

  // A QUOTED EXAMPLE IS A QUOTATION. A document TEACHING this vocabulary must not be reported as
  // one holding a jammed claim — the fault `unfenced` exists for in the first place.
  it("does not read a jam out of a fenced example", () => {
    const teaching = [
      "# how to write one",
      "",
      "```markdown",
      ':::claim[an example]{id=cX state=met by=sv at=1 note="x"}',
      ":::cmd",
      "yarn test",
      ":::",
      "::test[Math.add]",
      ":::",
      "```",
    ].join("\n");
    expect(parseClaims(teaching)).toEqual([]);
    expect(claimsOf(teaching).jammed).toBe(0);
  });
});

describe("owner — who owes the work, which is not who co-signs it", () => {
  it("parses owner=, and silence means the document's own project rather than a third state", () => {
    expect(parseClaims("::claim[x]{id=c owner=buapi}")[0].owner).toBe("buapi");
    expect(parseClaims("::claim[x]{id=c}")[0].owner).toBe("");
  });

  it("OWNER AND REVIEWER ARE SEPARATE AXES — naming one never names the other", () => {
    const c = parseClaims("::claim[x]{id=c owner=buapi reviewers=bustudio}")[0];
    expect(c.owner).toBe("buapi");
    expect(c.reviewers).toBe("bustudio");
    // a reviewer alone leaves the claim unowned, which means it is this document's own
    const r = parseClaims("::claim[x]{id=c reviewers=buapi}")[0];
    expect(r.owner).toBe("");
  });

  it("an owner does not satisfy the REVIEWED axis — a mark by the owner is still one signature", () => {
    const c = parseClaims('::claim[x]{id=c owner=buapi reviewers=bustudio state=met by=you|buapi at=1}')[0];
    expect(c.reviewed).toBe(false);
  });
});

// ── A BRACE IN A NOTE MADE THE WHOLE CLAIM INVISIBLE ───────────────────────────────────────────
// His screen, 2026-12-13, buAPI RFC-051: five of fifteen claims drew `no spec` over a fold holding
// their `::test`. The badge was never wrong about the spec — `claimAt` returned null, because the
// opener was matched with `/\{([^}]*)\}\s*$/` and `[^}]*` cannot cross the `}` inside
// note="…the exact entity {entity_type 'Users', entity_id the follower}…". The bag ended early,
// the end anchor failed, and the line stopped being a claim at all. The `contractual?` pill beside
// it was the tell: an unparsed claim has no declared kind either.
//
// The host read the same document correctly the whole time (`specd: 14`) because its parse goes
// through remark-directive, which handles quoted braces. Two parsers, one document, disagreeing.
describe("a quoted brace in an attribute does not hide the claim", () => {
  const BRACED = [
    ':::claim[Upon the app reading a notification, what it is about arrives as an entity type and id]' +
      '{id=c-entity-link-not-a-path owner=buAPI state=met by=buAPI|BUApp at=1796946324000 ' +
      'note="queried by the exact entity {entity_type \'Users\', entity_id the follower} finds the one document"}',
    "::test[Networking.Notifications.mine]{project=buAPI}",
    ":::",
  ].join("\n");

  it("parses the claim at all — this is the bug, and everything else follows from it", () => {
    const rows = parseClaims(BRACED);
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe("c-entity-link-not-a-path");
  });

  it("and therefore SEES the spec in its fold rather than reporting none", () => {
    const [row] = parseClaims(BRACED);
    expect(row.hasSpec).toBe(true);
    expect(row.proved).toBe(true);
    expect(row.owed).toBe(false); // `owed` is what draws the amber "no spec" chip
  });

  it("the note survives whole, braces and all", () => {
    const [row] = parseClaims(BRACED);
    expect(row.note).toContain("{entity_type 'Users', entity_id the follower}");
  });

  it("a brace in the STATEMENT is survivable too — a label may quote a block", () => {
    const rows = parseClaims(':::claim[Put a `::rfc{id=X}` leaf at the top]{id=c8 state=met}\n::test[A.b.c]\n:::');
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe("c8");
    expect(rows[0].hasSpec).toBe(true);
  });
});
