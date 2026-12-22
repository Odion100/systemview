import { sameOrigin, routerPath, linkProps } from "./linkTarget";

// A markdown link in a report was a bare `<a href>`, so an external one navigated the whole window
// off SystemView — a lost workspace, which is the reload catastrophe by another door.
describe("where a link goes", () => {
  test("a bare path is ours", () => {
    expect(sameOrigin("/specs/systemview-test")).toBe(true);
    expect(sameOrigin("reports/a.md")).toBe(true);
    expect(sameOrigin("#anchor")).toBe(true);
  });

  test("another origin is not ours", () => {
    expect(sameOrigin("https://www.mailinator.com/v4/public/inboxes.jsp")).toBe(false);
    expect(sameOrigin("http://example.com")).toBe(false);
  });

  test("our own origin written out in full is still ours", () => {
    expect(sameOrigin(`${window.location.origin}/specs/x`)).toBe(true);
  });

  // The safe side: the cost of guessing wrong here is a new tab, and the cost of guessing wrong the
  // other way is his workspace.
  test("a malformed href reads as external rather than throwing", () => {
    expect(sameOrigin("http://")).toBe(false);
  });

  test("only external links get the new window", () => {
    expect(linkProps("https://example.com")).toEqual({ target: "_blank", rel: "noopener noreferrer" });
    expect(linkProps("/specs/x")).toEqual({});
  });

  // `history.push` with a full URL pushes a literal, unmatched route and lands on a blank page.
  test("the router is handed path, query and hash — never the origin", () => {
    expect(routerPath(`${window.location.origin}/specs/x?tab=docs#y`)).toBe("/specs/x?tab=docs#y");
  });
});
