import React from "react";
import fs from "fs";
import path from "path";
import { render } from "@testing-library/react";
import Claims from "./Claims";
import { MarkdownMembersProvider } from "../context";

// THE BAR HE REPORTED, RENDERED — not the parser underneath it.
//
// 2026-12-27: RFC-101 drew "no claims in this document yet" above seven marked claims. The cause
// was in the scan (`claims.js` required a bracketed label), and the scan has its own guard. This
// one mounts the actual component over the actual file, because the thing he was looking at is a
// SURFACE, and a parser returning 7 is not the same evidence as a bar that draws the number.
const RFC = path.join(__dirname, "../../../../RFCs/RFC-101-the-store-expires-what-nothing-reaches.md");

const mount = (source) =>
  render(
    <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
      <Claims />
    </MarkdownMembersProvider>,
  );

describe("the claims bar over a document whose claims keep their sentence in the body", () => {
  const source = fs.readFileSync(RFC, "utf8");

  it("does not draw the empty state over seven claims", () => {
    const { container } = mount(source);
    expect(container.querySelector(".md-claims--empty")).toBeNull();
    // The POPULATED bar is `.md-claims-ledger` — a different root from the empty state's
    // `.md-claims md-claims--empty`, which is why asserting the shared class proves nothing.
    expect(container.querySelector(".md-claims-ledger")).toBeTruthy();
    expect(container.textContent).not.toMatch(/no claims in this document yet/);
  });

  it("draws the counts the host derives from the same bytes — 6 met of 7, one unmet", () => {
    const { container } = mount(source);
    const text = container.textContent;
    // The bar's own phrases, not a snapshot — a snapshot goes green again the moment somebody
    // re-records it. No word boundaries: textContent runs the labels together ("met6 of 7"), and
    // a `\b` between two word characters never matches. My first pass asserted exactly that and
    // failed against a bar that was drawing the right numbers.
    expect(text).toMatch(/6 of 7 claims/);
    expect(text).toMatch(/6 of 7 spec'd/);
    expect(text).toMatch(/1 not met/);
    expect(text).toMatch(/0 of 7 reviewed/);
  });

  it("names the unmet claim, so the hole is readable from the bar", () => {
    const { container } = mount(source);
    // By NAME. A count of 1 stays right after the wrong claim becomes the unmet one.
    expect(container.textContent).toMatch(/arriving agent is told|an-arriving-agent-is-told/i);
  });

  it("still draws the empty state for a document that genuinely has none", () => {
    // The control: without this, a bar that never draws its empty state passes every case above.
    const { container } = mount("# A document\n\nNo claims here at all.\n");
    expect(container.querySelector(".md-claims--empty")).toBeTruthy();
    expect(container.textContent).toMatch(/no claims in this document yet/);
  });
});
