import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ContextCog from "./ContextCog";

// THE ◎'s OWN BEHAVIOUR, which the browser probe cannot reach: the chat band renders only for an
// ATTACHED session (`attached && !hideWork`), and a fresh headless browser has attached to nothing,
// so `tools/look-concepts-and-cliff.mjs` can draw the cliff PAGE and never press the control that
// opens it. These cases are that half, and they are deliberately about the two things that were
// actually wrong rather than about the glyph.
//
// HIS REPORT 2026-12-25 — *"So now you got a link to the cliff page. The cliff page opens and the
// cliff page is empty."* Three defects sat behind that one sentence and this file guards two:
// the control opened a DRAWER that held a link (one press became three surfaces), and its offer was
// declined by the only host that drew the kind whenever the band's project differed from the page's.
// The route itself is the dashboard's — `/specs/<pc>?tab=cliff` — and every document host draws it.

const withUrl = (href, fn) => {
  const original = window.location.href;
  window.history.replaceState({}, "", href);
  try {
    return fn();
  } finally {
    window.history.replaceState({}, "", original);
  }
};

test("ONE PRESS, AND IT OFFERS THE CLIFF FOR THIS BAND'S AGENT — no drawer in between, which is the whole of his correction", () => {
  const seen = [];
  const onKind = (e) => seen.push(e.detail);
  window.addEventListener("sv:openCenterKind", onKind);
  try {
    render(<ContextCog agent="buAPI" />);
    fireEvent.click(screen.getByRole("button"));
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ kind: "cliff", projectCode: "buAPI" });
  } finally {
    window.removeEventListener("sv:openCenterKind", onKind);
  }
});

test("IT IS NOT A TOGGLE — it takes no open state and reports none, because there is no longer a pane for it to be the switch of", () => {
  const { container } = render(<ContextCog agent="buAPI" />);
  const btn = screen.getByRole("button");
  expect(btn).not.toHaveAttribute("aria-pressed");
  expect(container.querySelector(".agent-chat__bandcog-btn--on")).toBeNull();
});

test("A HOST THAT CLAIMS IT STOPS THE NAVIGATION DEAD — offer first, and a page that drew the tab must not also have his window moved under him", () => {
  const onKind = (e) => {
    e.detail.handled = true;
  };
  window.addEventListener("sv:openCenterKind", onKind);
  try {
    withUrl("/context/systemview-test?view=concepts", () => {
      render(<ContextCog agent="systemview-test" />);
      fireEvent.click(screen.getByRole("button"));
      expect(window.location.pathname + window.location.search).toBe("/context/systemview-test?view=concepts");
    });
  } finally {
    window.removeEventListener("sv:openCenterKind", onKind);
  }
});

test("ON SILENCE THE FALLBACK TAKES THE SAME ROUTE THE DASHBOARD TAKES — `/specs/<agent>?tab=cliff`, because a document tab has ONE route and every document host draws it; a route of its own is what threw him onto another page when he closed it", () => {
  withUrl("/context/systemview-test?view=agents", () => {
    render(<ContextCog agent="buAPI" />);
    fireEvent.click(screen.getByRole("button"));
    expect(window.location.pathname).toBe("/specs/buAPI");
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("cliff");
  });
});

test("the fallback drops the LAST file's query so the cliff does not arrive carrying another tab's state", () => {
  withUrl("/specs/systemview-test?tab=docs&file=/tmp/x.js&fproj=buAPI&flang=js&rdoc=r.md", () => {
    render(<ContextCog agent="buAPI" />);
    fireEvent.click(screen.getByRole("button"));
    const p = new URLSearchParams(window.location.search);
    for (const dead of ["file", "fproj", "flang", "rdoc"]) expect(p.get(dead)).toBeNull();
  });
});

test("with no agent the fallback still lands on a document host rather than nowhere", () => {
  withUrl("/context/systemview-test?view=agents", () => {
    render(<ContextCog />);
    fireEvent.click(screen.getByRole("button"));
    expect(window.location.pathname).toBe("/specs/");
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("cliff");
  });
});

// ON THE HEAD — his ask, 2026-12-29. The head is the band's toggle, so the one thing that can go
// wrong here is a press that opens the reading AND moves the band under him. That is what these
// two guard; the placement itself is one class and not worth a test.
test("ON THE HEAD IT DOES NOT TOGGLE THE DRAWER — the header is its own toggle, so the press must die at the button", () => {
  const toggles = [];
  render(
    <div onClick={() => toggles.push(1)} role="presentation">
      <ContextCog agent="buAPI" place="head" />
    </div>
  );
  const seen = [];
  const onKind = (e) => seen.push(e.detail);
  window.addEventListener("sv:openCenterKind", onKind);
  try {
    fireEvent.click(screen.getByRole("button"));
    expect(seen).toHaveLength(1); // the reading was offered
    expect(toggles).toHaveLength(0); // and the band did not move
  } finally {
    window.removeEventListener("sv:openCenterKind", onKind);
  }
});

test("the row variant stops its click too — a guard armed in only one placement is one the next move re-breaks", () => {
  const toggles = [];
  render(
    <div onClick={() => toggles.push(1)} role="presentation">
      <ContextCog agent="buAPI" />
    </div>
  );
  fireEvent.click(screen.getByRole("button"));
  expect(toggles).toHaveLength(0);
});

test("the head wears the head's box, not the tab row's — the two rows size their children differently", () => {
  const { container, rerender } = render(<ContextCog agent="buAPI" place="head" />);
  expect(container.querySelector(".agent-chat__workband-cog-btn")).not.toBeNull();
  expect(container.querySelector(".agent-chat__bandcog-btn")).toBeNull();
  rerender(<ContextCog agent="buAPI" />);
  expect(container.querySelector(".agent-chat__bandcog-btn")).not.toBeNull();
  expect(container.querySelector(".agent-chat__workband-cog-btn")).toBeNull();
});
