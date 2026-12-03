import React from "react";
import { render, fireEvent } from "@testing-library/react";
import { Walkthrough, Goto } from "./Walkthrough";

// The human-facing GUIDED WALK (sibling of :::instructions). Blocks are mounted directly — the
// markdown renderer can't be imported in jest (react-markdown is ESM) and a block doesn't need it:
// it takes { attrs, label, children } and returns DOM. The step NUMBER is a CSS counter, not
// computed in jsdom, so the suite pins the structure the counter hangs off, the destination link,
// and the click-to-tick-off behaviour (which IS JS).

describe(":::::walkthrough", () => {
  it("draws a title and subtitle from label/attrs", () => {
    const { container } = render(<Walkthrough label="Launch checklist" attrs={{ sub: "in order" }} />);
    expect(container.querySelector(".md-walk__title").textContent).toBe("Launch checklist");
    expect(container.querySelector(".md-walk__sub").textContent).toBe("in order");
  });

  it("with no title draws no title but still renders the list the counter resets on", () => {
    const { container } = render(
      <Walkthrough>
        <div data-x="kid">a step</div>
      </Walkthrough>
    );
    expect(container.querySelector(".md-walk__title")).toBeNull();
    expect(container.querySelector(".md-walk__list [data-x='kid']").textContent).toBe("a step");
  });
});

describe("::::goto", () => {
  it("renders the instruction, the body, and a destination link that opens in a new tab", () => {
    const { container } = render(
      <Goto label="Point the domain" attrs={{ url: "https://dash.cloudflare.com/x" }}>
        add an A record
      </Goto>
    );
    expect(container.querySelector(".md-walk__head").textContent).toBe("Point the domain");
    expect(container.querySelector(".md-walk__content").textContent).toBe("add an A record");
    const link = container.querySelector(".md-walk__go");
    expect(link.getAttribute("href")).toBe("https://dash.cloudflare.com/x");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("labels the destination with the bare hostname when no cta is given", () => {
    const { container } = render(<Goto attrs={{ url: "https://www.stripe.com/settings" }} />);
    expect(container.querySelector(".md-walk__go-label").textContent).toBe("stripe.com");
  });

  it("uses an explicit cta over the hostname", () => {
    const { container } = render(<Goto attrs={{ url: "https://stripe.com", cta: "Open Stripe" }} />);
    expect(container.querySelector(".md-walk__go-label").textContent).toBe("Open Stripe");
  });

  it("a step with no url is a plain instruction — no destination link", () => {
    const { container } = render(<Goto label="Call the bank">verify the wire</Goto>);
    expect(container.querySelector(".md-walk__go")).toBeNull();
    expect(container.querySelector(".md-walk__head").textContent).toBe("Call the bank");
  });

  it("clicking the badge ticks the step off and dims it; clicking again undoes it", () => {
    const { container } = render(<Goto label="Flip billing live">do it</Goto>);
    const step = container.querySelector(".md-walk__step");
    const badge = container.querySelector(".md-walk__num");
    expect(step.className).not.toContain("md-walk__step--done");
    fireEvent.click(badge);
    expect(step.className).toContain("md-walk__step--done");
    expect(badge.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(badge);
    expect(step.className).not.toContain("md-walk__step--done");
  });

  it("seeds the done state from the done attribute", () => {
    const { container } = render(<Goto label="Already handled" attrs={{ done: "" }}>x</Goto>);
    expect(container.querySelector(".md-walk__step").className).toContain("md-walk__step--done");
  });
});
