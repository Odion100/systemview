import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { Walkthrough, parseSteps, renderInline } from "./Walkthrough";
import { createChatMessageRenderer } from "../../../organisms/AgentChat/chatMessage";

// The human-facing GUIDED WALK (sibling of :::instructions). A SINGLE self-parsing container block —
// it reads its raw body (`src`) and turns each line into a step — so it renders in the CHAT, whose
// parser only reaches 2–3 colons and can't carry nested step directives. The step NUMBER is a CSS
// counter (not computed in jsdom), so the suite pins the parse, the destination link, the click-to-
// tick behaviour, the progress tally, AND that the chat parser actually renders it.

describe("parseSteps", () => {
  it("parses a markdown-link step into label + url + note", () => {
    const [s] = parseSteps("[Point the domain](https://cloudflare.com) add an A record");
    expect(s).toEqual({ label: "Point the domain", url: "https://cloudflare.com", cta: "", note: "add an A record" });
  });

  it("takes the link TITLE as the button cta", () => {
    const [s] = parseSteps('[Flip billing](https://stripe.com "Open Stripe") go live');
    expect(s.cta).toBe("Open Stripe");
    expect(s.url).toBe("https://stripe.com");
    expect(s.note).toBe("go live");
  });

  it("strips a leading separator dash from the note", () => {
    const [s] = parseSteps("[x](https://x.com) — a caveat");
    expect(s.note).toBe("a caveat");
  });

  it("a line with no link is a plain instruction step", () => {
    const [s] = parseSteps("Call the bank to confirm the payout");
    expect(s).toEqual({ label: "Call the bank to confirm the payout", url: "", cta: "", note: "" });
  });

  it("tolerates a leading list marker and skips blank lines", () => {
    const steps = parseSteps("- [a](https://a.com)\n\n2. [b](https://b.com)");
    expect(steps.map((s) => s.label)).toEqual(["a", "b"]);
    expect(steps.map((s) => s.url)).toEqual(["https://a.com", "https://b.com"]);
  });
});

describe("renderInline (inside a step — the copyable values)", () => {
  const html = (nodes) => {
    const { container } = render(<div>{nodes}</div>);
    return container;
  };
  it("renders `code` as a code span (the thing to copy), keeping the value and dropping the backticks", () => {
    const c = html(renderInline("host `@`, value `smtp.google.com.`"));
    const codes = c.querySelectorAll("code.md-walk__code");
    expect(codes.length).toBe(2);
    expect(codes[0].textContent).toBe("@");
    expect(codes[1].textContent).toBe("smtp.google.com.");
    expect(c.textContent).not.toContain("`"); // no literal backticks left
  });
  it("keeps spaces and symbols inside a code value (a real DNS record)", () => {
    const c = html(renderInline("TXT: `v=spf1 include:_spf.google.com ~all`"));
    expect(c.querySelector("code.md-walk__code").textContent).toBe("v=spf1 include:_spf.google.com ~all");
  });
  it("renders **bold** and *italic*", () => {
    const c = html(renderInline("press **Start authentication** then *wait*"));
    expect(c.querySelector("strong").textContent).toBe("Start authentication");
    expect(c.querySelector("em").textContent).toBe("wait");
  });
});

describe(":::walkthrough (component)", () => {
  const SRC = '[Point the domain](https://dash.cloudflare.com "Open Cloudflare") add an A record\nCall the bank';

  it("renders a title, a subtitle, and a progress tally", () => {
    const { container } = render(<Walkthrough label="Launch day" attrs={{ sub: "in order" }} src={SRC} />);
    expect(container.querySelector(".md-walk__title").textContent).toBe("Launch day");
    expect(container.querySelector(".md-walk__sub").textContent).toBe("in order");
    expect(container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
  });

  it("renders a step's instruction, note, and a destination link that opens in a new tab", () => {
    const { container } = render(<Walkthrough src={SRC} />);
    const steps = container.querySelectorAll(".md-walk__step");
    expect(steps.length).toBe(2);
    expect(steps[0].querySelector(".md-walk__head").textContent).toBe("Point the domain");
    expect(steps[0].querySelector(".md-walk__content").textContent).toBe("add an A record");
    const link = steps[0].querySelector(".md-walk__go");
    expect(link.getAttribute("href")).toBe("https://dash.cloudflare.com");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.querySelector(".md-walk__go-label").textContent).toBe("Open Cloudflare");
    // The link-less step has no destination button.
    expect(steps[1].querySelector(".md-walk__go")).toBeNull();
  });

  it("labels a link with no title by its bare hostname", () => {
    const { container } = render(<Walkthrough src="[s](https://www.stripe.com/settings)" />);
    expect(container.querySelector(".md-walk__go-label").textContent).toBe("stripe.com");
  });

  it("renders a copy-link icon beside the destination that copies the url (not navigate)", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { container } = render(<Walkthrough src="[Open DO DNS](https://cloud.digitalocean.com/x)" />);
    const copy = container.querySelector(".md-walk__copy");
    expect(copy).toBeTruthy();
    expect(copy.tagName).toBe("BUTTON"); // copies, it is not an <a> that navigates
    fireEvent.click(copy);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://cloud.digitalocean.com/x"));
    await waitFor(() => expect(copy.className).toContain("md-walk__copy--copied"));
  });

  it("a step with no link has no destination and no copy icon", () => {
    const { container } = render(<Walkthrough src="Call the bank to confirm the payout" />);
    expect(container.querySelector(".md-walk__dest")).toBeNull();
    expect(container.querySelector(".md-walk__copy")).toBeNull();
  });

  it("clicking a step's badge ticks it off, dims it, and advances the tally", () => {
    const { container } = render(<Walkthrough src={SRC} />);
    const step = container.querySelector(".md-walk__step");
    fireEvent.click(step.querySelector(".md-walk__num"));
    expect(step.className).toContain("md-walk__step--done");
    expect(container.querySelector(".md-walk__progress").textContent).toBe("1 of 2 done");
    fireEvent.click(step.querySelector(".md-walk__num"));
    expect(container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
  });
});

describe(":::walkthrough through the CHAT parser", () => {
  // The whole point is that it renders in the chat. Drive the real chat block parser with walkthrough
  // in its registry and prove a `:::walkthrough` message becomes a rendered walk, not raw text.
  const parseAttrs = (s = "") => {
    const o = {};
    const re = /(\w+)="([^"]*)"/g;
    let m;
    while ((m = re.exec(s))) o[m[1]] = m[2];
    return o;
  };
  const SvChatBlock = ({ name, attrs, label, src, BLOCKS }) => {
    const entry = BLOCKS[name];
    if (!entry) return null;
    const C = entry.Component;
    return <C attrs={attrs} label={label} src={src} />;
  };
  const BLOCKS = { walkthrough: { Component: Walkthrough } };
  const { renderChatMessage } = createChatMessageRenderer({
    renderInline: (t) => t,
    parseAttrs,
    BLOCKS,
    SvChatBlock: (props) => <SvChatBlock {...props} BLOCKS={BLOCKS} />,
  });

  it("parses a :::walkthrough container and renders its steps (not raw text)", () => {
    const msg = [
      ':::walkthrough{title="Launch"}',
      "[Point the domain](https://cloudflare.com) add an A record",
      "[Flip billing](https://stripe.com)",
      ":::",
    ].join("\n");
    const { container } = render(<div>{renderChatMessage(msg)}</div>);
    expect(container.querySelector(".md-walk")).toBeTruthy(); // it rendered as a block, not a paragraph
    expect(container.querySelector(".md-walk__title").textContent).toBe("Launch");
    expect(container.querySelectorAll(".md-walk__step").length).toBe(2);
    expect(container.querySelector(".md-walk__go").getAttribute("href")).toBe("https://cloudflare.com");
    // And the raw directive text is NOT sitting in the output as a literal line.
    expect(container.textContent).not.toContain(":::walkthrough");
  });
});
