import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import StudioSwitch, { loadStudio, saveStudio, STUDIOS } from "./StudioSwitch";

describe("the agent studio switcher", () => {
  beforeEach(() => window.localStorage.clear());

  test("reads as B when nothing has been picked — the switcher arriving does not change the surface", () => {
    expect(loadStudio()).toBe("b");
  });

  test("a stored pick comes back", () => {
    saveStudio("c");
    expect(loadStudio()).toBe("c");
    expect(window.localStorage.getItem("sv.ctx.studio")).toBe("c");
  });

  test("a stored value naming no studio reads as B rather than blanking the surface", () => {
    window.localStorage.setItem("sv.ctx.studio", "z");
    expect(loadStudio()).toBe("b");
  });

  test("both studios are offered, and the held one says so to a screen reader", () => {
    render(<StudioSwitch pick="b" onPick={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(STUDIOS.length);
    const [b, c] = screen.getAllByRole("button");
    expect(b).toHaveAttribute("aria-pressed", "true");
    expect(c).toHaveAttribute("aria-pressed", "false");
  });

  test("pressing one reports the pick, so the page owns the state and the switch owns nothing", () => {
    const onPick = jest.fn();
    render(<StudioSwitch pick="b" onPick={onPick} />);
    fireEvent.click(screen.getAllByRole("button")[1]);
    expect(onPick).toHaveBeenCalledWith("c");
  });

  test("the held one is NOT held by a fill — the state is weight and an edge", () => {
    render(<StudioSwitch pick="c" onPick={() => {}} />);
    const [b, c] = screen.getAllByRole("button");
    expect(c.className).toContain("is-on");
    expect(b.className).not.toContain("is-on");
  });
});
