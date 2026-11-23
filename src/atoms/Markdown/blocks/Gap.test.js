import React from "react";
import { render } from "@testing-library/react";
import Gap from "./Gap";
import { MarkdownMembersProvider } from "../context";
import { setHub } from "../../../utils/hub";

// A GAP CARRIES ITS FILER, PROMINENTLY — a message from outside names its sender, and an
// unrecorded sender renders as a visible question rather than silence.

afterEach(() => setHub(null));

const mount = (attrs) =>
  render(
    <MarkdownMembersProvider value={{ projectCode: "systemview-test", source: "" }}>
      <Gap attrs={attrs} line={1} />
    </MarkdownMembersProvider>,
  );

it("renders who filed it off the leaf's by=", () => {
  const { container } = mount({ id: "G-18", by: "BUApp" });
  const filer = container.querySelector(".md-arc__filer");
  expect(filer.textContent).toBe("filed by BUApp");
  expect(filer.className).not.toContain("unrecorded");
});

it("an unrecorded filer is a visible question, never silence", () => {
  const { container } = mount({ id: "G-18" });
  const filer = container.querySelector(".md-arc__filer");
  expect(filer.textContent).toBe("filed by ?");
  expect(filer.className).toContain("md-arc__filer--unrecorded");
});
