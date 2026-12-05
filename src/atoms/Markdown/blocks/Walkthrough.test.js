import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { Walkthrough, WalkStep, parseSteps, renderInline } from "./Walkthrough";
import { createChatMessageRenderer } from "../../../organisms/AgentChat/chatMessage";

// The human-facing GUIDED WALK (sibling of :::instructions). TWO forms: TERSE, a self-parsing
// container that turns each `src` body line into a step; and NESTED, where the body is `::::walkstep`
// blocks that each carry a destination AND arbitrary nested markdown (a `:::cmd`, a `:::callout`) —
// buildable since the chat parser went depth-aware. The step NUMBER is a CSS counter (not computed in
// jsdom), so the suite pins the parse, the destination link, the click-to-tick behaviour, the
// progress tally, the nested form hosting a real block, AND that the chat parser renders both.

// Progress now PERSISTS in localStorage (keyed by the walk's content), so clear it between tests or
// one test's ticks bleed into the next walk that shares a title+src.
beforeEach(() => window.localStorage.clear());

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

describe(":::walkthrough progress PERSISTS + reset + bar", () => {
  const SRC = '[Point the domain](https://dash.cloudflare.com) add an A record\nCall the bank';

  it("a tick survives unmount and remount (same walk restores its progress)", () => {
    const first = render(<Walkthrough label="Launch day" src={SRC} />);
    fireEvent.click(first.container.querySelector(".md-walk__num"));
    expect(first.container.querySelector(".md-walk__progress").textContent).toBe("1 of 2 done");
    first.unmount();
    // A fresh mount of the SAME walk (same title+src) reads the stored progress — "close app, reopen".
    const second = render(<Walkthrough label="Launch day" src={SRC} />);
    expect(second.container.querySelector(".md-walk__progress").textContent).toBe("1 of 2 done");
    expect(second.container.querySelector(".md-walk__step").className).toContain("md-walk__step--done");
  });

  it("reset clears every tick and wipes the stored progress", () => {
    const { container } = render(<Walkthrough label="Launch day" src={SRC} />);
    fireEvent.click(container.querySelector(".md-walk__num"));
    expect(Object.keys(window.localStorage).length).toBe(1); // stored
    fireEvent.click(container.querySelector(".md-walk__reset"));
    expect(container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
    expect(container.querySelector(".md-walk__reset")).toBeNull(); // nothing ticked → no reset button
    expect(Object.keys(window.localStorage).length).toBe(0); // storage wiped on empty
  });

  it("the progress BAR fill reflects how much is done", () => {
    const { container } = render(<Walkthrough label="Launch day" src={SRC} />);
    const fill = container.querySelector(".md-walk__bar i");
    expect(fill.style.width).toBe("0%");
    fireEvent.click(container.querySelector(".md-walk__num"));
    expect(container.querySelector(".md-walk__bar i").style.width).toBe("50%"); // 1 of 2
  });

  it("editing a step's TEXT keeps progress (key is title + step count, not full body)", () => {
    const a = render(<Walkthrough label="Launch day" src={SRC} />);
    fireEvent.click(a.container.querySelector(".md-walk__num")); // tick step 0
    a.unmount();
    // Same title, still two steps, but a step's note was edited — the regression he hit.
    const edited = "[Point the domain](https://dash.cloudflare.com) add a CNAME as well\nCall the bank now";
    const b = render(<Walkthrough label="Launch day" src={edited} />);
    expect(b.container.querySelector(".md-walk__progress").textContent).toBe("1 of 2 done"); // kept
    expect(b.container.querySelector(".md-walk__step").className).toContain("md-walk__step--done");
  });

  it("renaming the walk, or changing the number of steps, starts fresh", () => {
    const a = render(<Walkthrough label="Launch day" src={SRC} />);
    fireEvent.click(a.container.querySelector(".md-walk__num"));
    a.unmount();
    const renamed = render(<Walkthrough label="Teardown day" src={SRC} />); // same steps, new title
    expect(renamed.container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
  });

  it("an explicit id survives ANY content edit — title and steps both change", () => {
    const a = render(<Walkthrough label="Launch day" attrs={{ id: "launch" }} src={SRC} />);
    fireEvent.click(a.container.querySelector(".md-walk__num"));
    a.unmount();
    const b = render(
      <Walkthrough label="Completely different title" attrs={{ id: "launch" }} src="[only one](https://x.com)" />
    );
    expect(b.container.querySelector(".md-walk__step").className).toContain("md-walk__step--done"); // kept by id
  });

  it("two different walks do not share progress (keyed by content)", () => {
    const a = render(<Walkthrough label="A" src="[x](https://a.com)" />);
    fireEvent.click(a.container.querySelector(".md-walk__num"));
    a.unmount();
    const b = render(<Walkthrough label="B" src="[y](https://b.com)" />);
    expect(b.container.querySelector(".md-walk__progress").textContent).toBe("0 of 1 done"); // B is untouched
  });
});

describe(":::walkthrough NESTED walksteps (the component)", () => {
  // The nested form: `src` carries the `::::walkstep` markers (so the component picks nested mode),
  // and `children` are the real rendered WalkStep elements — exactly how both renderers call it.
  const NESTED_SRC = "::::walkstep[Build it]{to=https://a.com}\n::::\n::::walkstep[Ship it]\n::::";
  const nested = (ui) =>
    render(
      <Walkthrough label="Deploy" src={NESTED_SRC}>
        {ui}
      </Walkthrough>
    );

  it("renders each walkstep's body, a destination from to=, and counts registered steps", () => {
    const { container } = nested([
      <WalkStep key="a" attrs={{ to: "https://a.com", cta: "Open CI" }} label="Build it">
        <p className="body-a">run the build</p>
      </WalkStep>,
      <WalkStep key="b" attrs={{}} label="Ship it">
        <p className="body-b">press deploy</p>
      </WalkStep>,
    ]);
    const steps = container.querySelectorAll(".md-walk__step");
    expect(steps.length).toBe(2);
    expect(steps[0].querySelector(".md-walk__head").textContent).toBe("Build it");
    expect(steps[0].querySelector(".body-a")).toBeTruthy(); // the nested body rendered inside the step
    const go = steps[0].querySelector(".md-walk__go");
    expect(go.getAttribute("href")).toBe("https://a.com");
    expect(go.querySelector(".md-walk__go-label").textContent).toBe("Open CI");
    // The destination-less step has its body but no go button.
    expect(steps[1].querySelector(".body-b")).toBeTruthy();
    expect(steps[1].querySelector(".md-walk__go")).toBeNull();
    // Both steps registered up to the header's tally.
    expect(container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
  });

  it("ticking a nested step advances the walkthrough's tally (upward registration works)", () => {
    const { container } = nested([
      <WalkStep key="a" attrs={{}} label="One" />,
      <WalkStep key="b" attrs={{}} label="Two" />,
    ]);
    const step = container.querySelector(".md-walk__step");
    fireEvent.click(step.querySelector(".md-walk__num"));
    expect(step.className).toContain("md-walk__step--done");
    expect(container.querySelector(".md-walk__progress").textContent).toBe("1 of 2 done");
  });

  it("a lone WalkStep outside a walkthrough still renders and ticks itself (degrades)", () => {
    const { container } = render(
      <WalkStep attrs={{ to: "https://x.com" }} label="Solo">
        <span>body</span>
      </WalkStep>
    );
    const step = container.querySelector(".md-walk__step");
    expect(step).toBeTruthy();
    expect(step.querySelector(".md-walk__go").getAttribute("href")).toBe("https://x.com");
    fireEvent.click(step.querySelector(".md-walk__num"));
    expect(step.className).toContain("md-walk__step--done");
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

describe(":::::walkthrough NESTED through the CHAT parser (the whole point)", () => {
  // A command block inside a walk step inside a walkthrough, rendered in the CHAT. This is what the
  // depth-aware parser bought: before, a walk had to be one self-parsing line and could never hold a
  // `:::cmd`. The stub forwards children (as the real SvChatBlock does) so the walkthrough's steps and
  // each step's nested body actually mount.
  const parseAttrs = (s = "") => {
    const o = {};
    const re = /(\w+)="([^"]*)"/g;
    let m;
    while ((m = re.exec(s))) o[m[1]] = m[2];
    return o;
  };
  const Cmd = ({ src }) => <pre className="t-cmd">{src}</pre>;
  const BLOCKS = { walkthrough: { Component: Walkthrough }, walkstep: { Component: WalkStep }, cmd: { Component: Cmd } };
  const SvChatBlock = ({ name, attrs, label, src, children }) => {
    const entry = BLOCKS[name];
    if (!entry) return null;
    const C = entry.Component;
    return (
      <C attrs={attrs} label={label} src={src}>
        {children}
      </C>
    );
  };
  const { renderChatMessage } = createChatMessageRenderer({
    renderInline: (t) => t,
    parseAttrs,
    BLOCKS,
    SvChatBlock,
  });

  it("parses walkthrough > walkstep > cmd and renders the command INSIDE the step", () => {
    const msg = [
      ':::::walkthrough{title="Deploy"}',
      '::::walkstep[Build it]{to="https://ci.example.com" cta="Open CI"}',
      "Run the build:",
      ":::cmd",
      "yarn build",
      ":::",
      "::::",
      "::::walkstep[Ship it]",
      "Press deploy.",
      "::::",
      ":::::",
    ].join("\n");
    const { container } = render(<div>{renderChatMessage(msg)}</div>);
    expect(container.querySelector(".md-walk")).toBeTruthy();
    expect(container.querySelector(".md-walk__title").textContent).toBe("Deploy");
    const steps = container.querySelectorAll(".md-walk__step");
    expect(steps.length).toBe(2);
    // The destination came off to=/cta= on the step.
    expect(steps[0].querySelector(".md-walk__go").getAttribute("href")).toBe("https://ci.example.com");
    expect(steps[0].querySelector(".md-walk__go-label").textContent).toBe("Open CI");
    // The CMD rendered INSIDE the first step — the thing that was impossible before.
    const cmd = steps[0].querySelector(".t-cmd");
    expect(cmd).toBeTruthy();
    expect(cmd.textContent).toContain("yarn build");
    // Second step: no destination, just its body.
    expect(steps[1].querySelector(".md-walk__go")).toBeNull();
    // The tally saw both steps register.
    expect(container.querySelector(".md-walk__progress").textContent).toBe("0 of 2 done");
    // No raw directive text leaked.
    expect(container.textContent).not.toContain("walkstep");
  });
});
