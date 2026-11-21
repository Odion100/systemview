import React from "react";
import { render, screen } from "@testing-library/react";
import { EmbedPathProvider, useEmbedPath, useWouldCycle } from "./context";

// A DOCUMENT CANNOT QUOTE ITSELF. One fixture carried its own path as a claim's shown evidence: an
// embedded .md renders as markdown, markdown renders its `::file` blocks, and the cycle never ends.
// Measured — the renderer pegged at 120% and could not answer a single CDP metrics request in seven
// seconds, and scrolling ANY document took seconds.
//
// THE DECISION IS TESTED HERE AND NOT ON THE BLOCK because `FileEmbed` imports `Markdown`, which
// pulls in ESM react-markdown that jest cannot load — the same reason the document menu's
// conditions were moved out into `menuOffers`. The guard is a context, so the guard is testable.
const Probe = ({ path }) => {
  const seen = useEmbedPath();
  return (
    <div>
      <span data-testid="seen">{seen.join(" > ") || "(top)"}</span>
      <span data-testid="cycle">{useWouldCycle(path) ? "refused" : "ok"}</span>
    </div>
  );
};

describe("the embed cycle guard — an ancestor set, not a depth limit", () => {
  it("is empty at the top of a document, where nothing is quoted yet", () => {
    render(<Probe path="a.md" />);
    expect(screen.getByTestId("seen").textContent).toBe("(top)");
    expect(screen.getByTestId("cycle").textContent).toBe("ok");
  });

  it("REFUSES the file that is already open above it — the self-embed case", () => {
    render(
      <EmbedPathProvider path="RFCs/proofs/self.md">
        <Probe path="RFCs/proofs/self.md" />
      </EmbedPathProvider>,
    );
    expect(screen.getByTestId("cycle").textContent).toBe("refused");
  });

  it("lets a DIFFERENT file through at the same nesting — the guard is the path, never the depth", () => {
    render(
      <EmbedPathProvider path="RFCs/proofs/self.md">
        <Probe path="RFCs/proofs/other.md" />
      </EmbedPathProvider>,
    );
    expect(screen.getByTestId("cycle").textContent).toBe("ok");
  });

  it("catches a cycle that closes through a THIRD document — a quotes b quotes a", () => {
    render(
      <EmbedPathProvider path="a.md">
        <EmbedPathProvider path="b.md">
          <Probe path="a.md" />
        </EmbedPathProvider>
      </EmbedPathProvider>,
    );
    expect(screen.getByTestId("seen").textContent).toBe("a.md > b.md");
    expect(screen.getByTestId("cycle").textContent).toBe("refused");
  });

  it("nests deeply without refusing anything, so legitimate quoting is never capped", () => {
    render(
      <EmbedPathProvider path="a.md">
        <EmbedPathProvider path="b.md">
          <EmbedPathProvider path="c.md">
            <EmbedPathProvider path="d.md">
              <Probe path="e.md" />
            </EmbedPathProvider>
          </EmbedPathProvider>
        </EmbedPathProvider>
      </EmbedPathProvider>,
    );
    expect(screen.getByTestId("cycle").textContent).toBe("ok");
  });
});
