// THE PICK IS THE MOST DESTRUCTIVE FACT THIS SWITCH HOLDS — the losers get DELETED on it — so these
// cases are about whether it can be READ BACK honestly, not about which variation wins.
import { getVariant, setVariant, getVariantAt, wasPressed, VARIANTS } from "./conceptVariants";

// The module caches `current`, so each case re-imports to get a clean read of storage.
const fresh = () => {
  jest.resetModules();
  // eslint-disable-next-line global-require
  return require("./conceptVariants");
};

beforeEach(() => {
  window.localStorage.clear();
  jest.resetModules();
});

describe("what the switch can say about an UNPRESSED control", () => {
  it("reads A, because something has to render — but does NOT claim it was pressed", () => {
    const m = fresh();
    expect(m.getVariant()).toBe("A");
    expect(m.wasPressed()).toBe(false);
    expect(m.getVariantAt()).toBe(null);
  });

  it("DOES NOT WRITE on a read — which is the whole reason the letter's presence is evidence of a press", () => {
    const m = fresh();
    m.getVariant();
    expect(window.localStorage.getItem("sv-concept-variant")).toBe(null);
  });
});

describe("what it says about a PRESSED control", () => {
  it("keeps the letter and stamps the moment", () => {
    const m = fresh();
    m.setVariant("C");
    expect(m.getVariant()).toBe("C");
    expect(m.wasPressed()).toBe(true);
    expect(typeof m.getVariantAt()).toBe("number");
    expect(m.getVariantAt()).toBeGreaterThan(0);
  });

  it("the stamp MOVES on a second press, so the date is the latest pick and not the first", () => {
    const m = fresh();
    m.setVariant("B");
    const first = m.getVariantAt();
    window.localStorage.setItem("sv-concept-variant-at", String(first - 5000));
    m.setVariant("C");
    expect(m.getVariantAt()).toBeGreaterThan(first - 5000);
  });

  it("refuses a letter that is not a variation, and leaves the stored pick alone", () => {
    const m = fresh();
    m.setVariant("B");
    const at = m.getVariantAt();
    m.setVariant("Z");
    expect(m.getVariant()).toBe("B");
    expect(m.getVariantAt()).toBe(at);
  });
});

describe("THE AMBIGUOUS CASE THIS EXISTS FOR — a press made before the stamp shipped", () => {
  it("reads as PRESSED-BUT-UNDATABLE, never as never-pressed", () => {
    window.localStorage.setItem("sv-concept-variant", "A"); // a letter with no stamp beside it
    const m = fresh();
    expect(m.wasPressed()).toBe(true); // he did press something
    expect(m.getVariantAt()).toBe(null); // and we cannot say when
    expect(m.getVariant()).toBe("A");
  });

  it("A LETTER NOBODY WROTE IS NOT A PRESS — a junk value does not become evidence", () => {
    window.localStorage.setItem("sv-concept-variant", "Q");
    const m = fresh();
    expect(m.wasPressed()).toBe(false);
    expect(m.getVariant()).toBe("A"); // still renders, still unpressed
  });
});

describe("the stamp reader does not mistake a present-and-broken value for a date", () => {
  it.each([["", "empty"], ["nonsense", "not a number"], ["0", "zero"], ["-5", "negative"]])(
    "answers null for %p (%s) rather than a falsy number that formats as 1970",
    (raw) => {
      window.localStorage.setItem("sv-concept-variant", "B");
      window.localStorage.setItem("sv-concept-variant-at", raw);
      const m = fresh();
      expect(m.getVariantAt()).toBe(null);
      expect(m.wasPressed()).toBe(true);
    },
  );
});

it("the variation set is exactly the three that were built", () => {
  expect(VARIANTS).toEqual(["A", "B", "C"]);
  expect(typeof getVariant).toBe("function");
  expect(typeof setVariant).toBe("function");
  expect(typeof getVariantAt).toBe("function");
  expect(typeof wasPressed).toBe("function");
});
