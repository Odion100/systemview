import { centerKindTab, PROJECT_KINDS, AGENT_KINDS } from "./centerKind";

// THE SUITE FOR THE DEFECT HE FOUND BY LOOKING, which nothing in this repo could have found by
// running: the rule lived inline in a page jest cannot mount, so there was nowhere for a case to go.
//
// THE FIRST CASE IS HIS, REPRODUCED EXACTLY — buAPI's chat band, the systemview-test page — and it
// is the one that would have gone red before the fix. Everything after it exists so the fix cannot
// be bought by breaking the three kinds that were already right.

const PAGE = { projectCode: "systemview-test", tabsPc: "systemview-test" };

test("HIS CASE — the ◎ in buAPI's chat band, pressed on the systemview-test page, IS HANDLED HERE and opens buAPI's cliff tab; before the fix this declined and his window was pushed to /specs/buAPI", () => {
  const offer = centerKindTab({ kind: "cliff", projectCode: "buAPI" }, PAGE);
  expect(offer).toEqual({ key: "cliff:buAPI", kind: "cliff" });
});

test("TWO AGENTS ARE TWO TABS — the key carries the agent, so opening a second one cannot silently re-point the first when the band underneath it changes", () => {
  const a = centerKindTab({ kind: "cliff", projectCode: "buAPI" }, PAGE);
  const b = centerKindTab({ kind: "cliff", projectCode: "systemlynx" }, PAGE);
  expect(a.key).not.toBe(b.key);
  expect([a.key, b.key]).toEqual(["cliff:buAPI", "cliff:systemlynx"]);
});

test("a cliff offer naming NO agent falls back to the page's own tab project, which is what tabPc would answer anyway — never to a keyless tab", () => {
  expect(centerKindTab({ kind: "cliff" }, PAGE)).toEqual({ key: "cliff:systemview-test", kind: "cliff" });
  expect(centerKindTab({ kind: "cliff", projectCode: "" }, PAGE)).toEqual({ key: "cliff:systemview-test", kind: "cliff" });
});

test("with no page project AND no agent there is nothing to key a tab by, so the offer is DECLINED rather than opened as `cliff:`", () => {
  expect(centerKindTab({ kind: "cliff" }, { projectCode: "", tabsPc: "" })).toBeNull();
});

test("THE THREE PROJECT KINDS STILL DECLINE ANOTHER PROJECT'S OFFER — they are one-per-project, so a board for buAPI is buAPI's page's to draw and claiming it here would open a tab showing the wrong project", () => {
  for (const kind of PROJECT_KINDS) {
    expect(centerKindTab({ kind, projectCode: "buAPI" }, PAGE)).toBeNull();
    expect(centerKindTab({ kind, projectCode: "systemview-test" }, PAGE)).toEqual({ key: `${kind}:systemview-test`, kind });
    expect(centerKindTab({ kind }, PAGE)).toEqual({ key: `${kind}:systemview-test`, kind });
  }
});

test("A KIND THIS PAGE DOES NOT DRAW IS DECLINED — claiming one would open a tab that renders nothing, which reads as a broken door rather than an absent one", () => {
  expect(centerKindTab({ kind: "file" }, PAGE)).toBeNull();
  expect(centerKindTab({ kind: "agentdoc", projectCode: "systemview-test" }, PAGE)).toBeNull();
  expect(centerKindTab({}, PAGE)).toBeNull();
  expect(centerKindTab(null, PAGE)).toBeNull();
});

test("the two kinds of kind are DISJOINT — an entry in both lists would make the guard it replaced ambiguous all over again", () => {
  expect(AGENT_KINDS).toEqual(["cliff"]);
  expect(PROJECT_KINDS.filter((k) => AGENT_KINDS.includes(k))).toEqual([]);
});
