import React from "react";
import { render } from "@testing-library/react";
import Ring from "./Ring";

// THE RING CARRIES TWO ANSWERS AND MUST NOT CONFLATE THEM. The inner arc is the DOCUMENT's state —
// how much is done, or how much of its life is left. The outer band is HIS — whether he has looked.
// `reviewMark.js` says it plainly: the day those are drawn as one thing, the page starts lying
// about one of them, so what this file mostly pins is that they stay independent.

const ring = (props) => render(<Ring {...props} />).container;

describe("the review band on a ring", () => {
  it("draws nothing when he has not marked it — an unmarked ring is the ring it always was", () => {
    const c = ring({ ratio: 0.5, hue: "red" });
    expect(c.querySelector(".dbb-ring__band")).toBeNull();
    expect(c.querySelector(".dbb-ring__track")).not.toBeNull();
    expect(c.querySelector(".dbb-ring__fill")).not.toBeNull();
  });

  it("reviewed is a CLOSED band — shape carries it, not only colour", () => {
    const band = ring({ ratio: 0.5, hue: "red", review: "seen" }).querySelector(".dbb-ring__band");
    expect(band).not.toBeNull();
    expect(band.classList.contains("dbb-ring__band--seen")).toBe(true);
    expect(band.getAttribute("stroke-dasharray")).toBeNull();
  });

  it("flagged is a BROKEN band, so the two never rely on colour to differ", () => {
    const band = ring({ ratio: 0.5, hue: "red", review: "flag" }).querySelector(".dbb-ring__band");
    expect(band.classList.contains("dbb-ring__band--flag")).toBe(true);
    expect(band.getAttribute("stroke-dasharray")).toBeTruthy();
  });

  it("an unknown mark draws no band rather than a broken one", () => {
    expect(ring({ ratio: 0.5, hue: "red", review: "sideways" }).querySelector(".dbb-ring__band")).toBeNull();
  });

  // THE TWO AXES ARE INDEPENDENT — this is the claim the whole design rests on.
  it("the band sits OUTSIDE the track and never moves the fill", () => {
    const plain = ring({ ratio: 0.42, hue: "red" });
    const marked = ring({ ratio: 0.42, hue: "red", review: "flag" });
    const dash = (c) => c.querySelector(".dbb-ring__fill").getAttribute("stroke-dasharray");
    expect(dash(marked)).toBe(dash(plain));
    const r = (c, sel) => Number(c.querySelector(sel).getAttribute("r"));
    expect(r(marked, ".dbb-ring__band")).toBeGreaterThan(r(marked, ".dbb-ring__track"));
  });

  // A RING WITH NO PROGRESS still takes a mark — "I looked at it" is true of a document that has
  // nothing to report, and that is exactly the one he is most likely to be tracking.
  it("a ratio-less ring still shows that he has been through it", () => {
    const c = ring({ ratio: null, hue: "red", review: "seen" });
    expect(c.querySelector(".dbb-ring__fill")).toBeNull();
    expect(c.querySelector(".dbb-ring__track").classList.contains("is-none")).toBe(true);
    expect(c.querySelector(".dbb-ring__band--seen")).not.toBeNull();
  });
});
