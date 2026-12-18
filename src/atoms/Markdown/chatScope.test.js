import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MarkdownScopeProvider, useMarkdownScope } from "./context";

// WHICH PROJECT A CHAT BLOCK RESOLVES AGAINST, and why every chat-markdown surface owes a provider.
//
// A `::commit`, `::file` or `::diff` with no `project=` reads `scope.projectCode`. With no provider
// above it, `useMarkdownScope` falls through to the URL (`/specs/<pc>/…`) — so the block resolves
// against WHATEVER PAGE THE WINDOW IS ON, which for a chat is unrelated to the conversation.
// Measured 2026-12-18 after a commit record written in one chat was read against another project.
const Probe = () => <div data-testid="pc">{String(useMarkdownScope().projectCode)}</div>;

const at = (path, provider) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      {provider ? <MarkdownScopeProvider value={provider}><Probe /></MarkdownScopeProvider> : <Probe />}
    </MemoryRouter>,
  );

describe("a chat block's project", () => {
  test("WITHOUT a provider it is the URL's — the page, not the conversation", () => {
    at("/specs/BUApp?tab=docs");
    expect(screen.getByTestId("pc").textContent).toBe("BUApp");
  });

  test("WITHOUT a provider and off /specs entirely, it is nothing at all", () => {
    at("/");
    expect(screen.getByTestId("pc").textContent).toBe("undefined");
  });

  // This is what every chat-markdown surface must do, and what the whiteboard was missing.
  test("WITH a provider the chat's own project wins, whatever page is open", () => {
    at("/specs/BUApp?tab=docs", { projectCode: "systemview-test", chat: "main" });
    expect(screen.getByTestId("pc").textContent).toBe("systemview-test");
  });

  // The merge drops empty values so an explicit scope cannot blank a real URL segment — which also
  // means a provider handed an empty projectCode silently restores the URL fall-through.
  test("a provider carrying an EMPTY project does not override — the fall-through returns", () => {
    at("/specs/BUApp?tab=docs", { projectCode: "", chat: "main" });
    expect(screen.getByTestId("pc").textContent).toBe("BUApp");
  });
});
