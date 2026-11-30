import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createChatInline } from "./chatInline";

// THE INLINE RENDERER, PROVEN WITHOUT THE HUB'S WEIGHT.
//
// This is what the extraction bought: `renderInline` used to live in AgentChat.js, which no test can
// import (its chain reaches react-markdown). The factory takes the two deps that would drag that in —
// `ColorSwatch` and the chip `REF_BLOCKS` — so the test hands stubs and nothing heavy loads. G-21 is
// the case these exist for: a link or a chip wrapped in bold, italic or strike used to render as dead
// literal text because emphasis content never reached the link pass.

const Chip = ({ label }) => <span data-testid="chip">{label}</span>;
const REF_BLOCKS = { file: Chip, report: Chip, ns: Chip };
const ColorSwatch = () => null;

const { renderInline } = createChatInline({ REF_BLOCKS, ColorSwatch });

const show = (text) => render(<MemoryRouter>{renderInline(text, "t")}</MemoryRouter>);

describe("renderInline — a link or chip inside emphasis renders live (G-21)", () => {
  it("a bare link renders as a link", () => {
    show("[open](http://x.test)");
    expect(screen.getByRole("link")).toHaveAttribute("href", "http://x.test");
  });

  it("a link inside **bold** still reaches the link pass, inside the emphasis", () => {
    show("**[open](http://x.test)**");
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "http://x.test");
    expect(link.closest("strong")).not.toBeNull();
    expect(screen.queryByText(/\*\*\[open\]/)).toBeNull(); // the literal markdown is not shown
  });

  it("a link inside *italic* still reaches the link pass", () => {
    show("*[open](http://x.test)*");
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "http://x.test");
    expect(link.closest("em")).not.toBeNull();
  });

  it("a link inside ~~strike~~ still reaches the link pass", () => {
    show("~~[open](http://x.test)~~");
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "http://x.test");
    expect(link.closest("del")).not.toBeNull();
  });

  it("a reference chip inside **bold** reaches the chip pass", () => {
    show("**:file[Profiles/x.js]**");
    expect(screen.getByTestId("chip")).toBeInTheDocument();
    expect(screen.queryByText(/:file\[/)).toBeNull();
  });

  it("a backticked url stays literal — code is terminal, by design", () => {
    show("`http://x.test`");
    expect(screen.queryByRole("link")).toBeNull();
  });
});
