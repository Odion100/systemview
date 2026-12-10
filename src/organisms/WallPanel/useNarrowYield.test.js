// THE RESPONSIVE YIELD — below the breakpoint the wall panels hand the row to the document; what
// was open is remembered and given back on widen; a hand that opens one while narrow is never
// fought. Driven through a tiny harness component because the hook owns a window listener.
import React, { useState } from "react";
import { render, act } from "@testing-library/react";
import useNarrowYield from "./useNarrowYield";

const NARROW = 900;

const setWidth = (w) => {
  act(() => {
    window.innerWidth = w;
    window.dispatchEvent(new Event("resize"));
  });
};

// The harness exposes its state through a spy object the test reads and drives.
const Harness = ({ probe, initial }) => {
  const [navOpen, setNavOpen] = useState(initial.nav);
  const [scratchOpen, setScratchOpen] = useState(initial.scratch);
  probe.nav = { open: navOpen, setOpen: setNavOpen };
  probe.scratch = { open: scratchOpen, setOpen: setScratchOpen };
  useNarrowYield({
    narrowAt: NARROW,
    panels: [
      { open: navOpen, setOpen: setNavOpen },
      { open: scratchOpen, setOpen: setScratchOpen },
    ],
  });
  return null;
};

afterEach(() => setWidth(1400)); // leave the jsdom window wide for the next suite

test("crossing below the breakpoint collapses the open panels; widening gives them back", () => {
  setWidth(1400);
  const probe = {};
  render(<Harness probe={probe} initial={{ nav: true, scratch: true }} />);
  expect(probe.nav.open).toBe(true);

  setWidth(700);
  expect(probe.nav.open).toBe(false);
  expect(probe.scratch.open).toBe(false);

  setWidth(1400);
  expect(probe.nav.open).toBe(true);
  expect(probe.scratch.open).toBe(true);
});

test("a panel the user already had closed stays closed through the round trip", () => {
  setWidth(1400);
  const probe = {};
  render(<Harness probe={probe} initial={{ nav: true, scratch: false }} />);

  setWidth(700);
  expect(probe.nav.open).toBe(false);
  expect(probe.scratch.open).toBe(false);

  setWidth(1400);
  expect(probe.nav.open).toBe(true);
  expect(probe.scratch.open).toBe(false); // restore never opens what the user had closed
});

test("a hand that opens a panel while narrow wins — the yield never re-collapses it", () => {
  setWidth(1400);
  const probe = {};
  render(<Harness probe={probe} initial={{ nav: true, scratch: true }} />);

  setWidth(700);
  expect(probe.nav.open).toBe(false);

  act(() => probe.nav.setOpen(true)); // the user pulls the navigator open while narrow
  expect(probe.nav.open).toBe(true);

  setWidth(690); // another resize event while still narrow
  expect(probe.nav.open).toBe(true); // not fought

  setWidth(1400); // widen: nav was open at the crossing, stays open; restore closes nothing
  expect(probe.nav.open).toBe(true);
  expect(probe.scratch.open).toBe(true);
});

test("mounting already-narrow collapses immediately and remembers the persisted state", () => {
  setWidth(700);
  const probe = {};
  render(<Harness probe={probe} initial={{ nav: true, scratch: true }} />);
  expect(probe.nav.open).toBe(false);
  expect(probe.scratch.open).toBe(false);

  setWidth(1400);
  expect(probe.nav.open).toBe(true);
  expect(probe.scratch.open).toBe(true);
});
