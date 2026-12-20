import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CommitBlock from "./CommitBlock";
import { useCapability, useCapabilityState } from "../capabilities";
import { useMarkdownScope, useMarkdownWrite, useDocMembers } from "../context";

// A COMMIT RECORD ARRIVES MINIMIZED — that is the whole point of the posture: several records in
// one reply at full height is a wall. Which makes every way IN to a record load-bearing, and there
// are two: the chevron in the corner and the sha. The sha used to set the log tab underneath a
// hidden body, so the press did everything except the one thing you could see.
jest.mock("../capabilities", () => ({
  useCapability: jest.fn(),
  useCapabilityState: jest.fn(),
}));
jest.mock("../context", () => ({
  useMarkdownScope: jest.fn(),
  useMarkdownWrite: jest.fn(() => ({})),
  useDocMembers: jest.fn(() => ({})),
}));
// `useBlockFailure` RETURNS THE REPORTER ITSELF, not an object holding one — mocking the
// shape wrong here would have failed the same way the real block fails when a hub door
// changes shape under it, which is the bug class this file exists for.
jest.mock("../blockFailure", () => ({ useBlockFailure: () => async () => {} }));
jest.mock("../docSend", () => ({ sendUpdateTo: async () => {} }));

// jsdom has no scrollIntoView, and the record's log-row focus calls it. Until the mock above was
// the right shape no record ever loaded, so this path was never reached and the gap never showed.
Element.prototype.scrollIntoView = jest.fn();

const SHA = "ac23f999";
const OLD_SHA = "0000dead";

// The hub, answering the three things a record asks for: the commit itself, the repo's state, and
// a log. Shaped like the real doors — inventing a field here is how a suite stays green while the
// window renders nothing.
// `useCapability("git")` hands back a FUNCTION of the project code — `git(code)` IS the bridge.
// Shaped as the bridge itself, every record read throws "git is not a function", the block catches
// it and reports a failure, and the suite stays green having never read a record.
const hub = (log) => () => ({
    commitRecord: async (sha) => ({
      ok: true,
      sha,
      subject: "fix(voice): a voiced chip says it is voiced",
      body: "",
      author: "odion",
      at: Date.now(),
      files: [{ path: "src/a.js", added: 3, removed: 1 }],
      ahead: 0,
      behind: 0,
    }),
  gitState: async () => ({ repo: true, branch: "main", ahead: 0, behind: 0, staged: [], unstaged: [], log }),
});

const mount = ({ sha = SHA, log = [{ sha: SHA, subject: "fix(voice)" }] } = {}) => {
  useMarkdownScope.mockReturnValue({ projectCode: "systemview-test" });
  useCapability.mockReturnValue(hub(log));
  useCapabilityState.mockReturnValue({ ready: true });
  useDocMembers.mockReturnValue({});
  useMarkdownWrite.mockReturnValue({ editable: false, setAttr: () => {} });
  return render(<CommitBlock attrs={{ sha }} line={1} />);
};

describe("a commit record's two ways in", () => {
  it("arrives minimized — the body is not on screen", async () => {
    mount();
    await screen.findByText(SHA);
    expect(screen.queryByRole("button", { name: /^log$/ })).toBeNull();
  });

  it("the sha OPENS it, the way the chevron does", async () => {
    mount();
    const stamp = await screen.findByText(SHA);
    fireEvent.click(stamp);
    await waitFor(() => expect(screen.getByRole("button", { name: /^log$/ })).toBeTruthy());
  });

  // A PRESS THAT CANNOT JUMP STILL OPENS. The log is the last forty commits, so a record older
  // than that has no row to land on — which is a reason to skip the jump and never a reason to
  // refuse the press. Disabled, it read as a dead control on exactly the records that are hardest
  // to find by hand.
  it("opens even when the commit is older than the log", async () => {
    mount({ sha: OLD_SHA, log: [{ sha: "ffff1111", subject: "something else" }] });
    const stamp = await screen.findByText(OLD_SHA);
    expect(stamp.closest("button").disabled).toBe(false);
    fireEvent.click(stamp);
    await waitFor(() => expect(screen.getByRole("button", { name: /^log$/ })).toBeTruthy());
  });
});

// WHAT THE REPORT SAYS IS THE ONLY THING THE WRITER EVER SEES. The block renders its error to a
// reader who cannot fix it; the fault report reaches the agent who can, and it is the only part of
// this loop that lands at the moment it is actionable. A good sha addressed to the wrong repo is
// the commonest way this block dies, and "no such commit" sends the writer hunting a sha that is
// real — so the report carries the diagnosis.
describe("the fault report for a record that does not resolve", () => {
  // `useCapability("git")` hands back a FUNCTION of the project code, not the bridge itself —
  // `git(projectCode)` IS the Plugin. Mocking it as the bridge makes every record read throw
  // "git is not a function", which this block catches and reports as a failure, so a suite shaped
  // that way goes green while never once exercising the path it claims to cover.
  const bridge = (commitRecord) => () => ({
    commitRecord,
    gitState: async () => ({ repo: true, branch: "main", staged: [], unstaged: [], log: [] }),
  });
  const dead = bridge(async () => ({ ok: false, error: "no commit by that name in this repo" }));
  const offline = bridge(async () => {
    throw new Error("could not reach the service to read this commit — it may be offline");
  });

  const reported = [];
  const mountWith = (hubImpl, attrs) => {
    reported.length = 0;
    jest.spyOn(require("../blockFailure"), "useBlockFailure").mockReturnValue(async (r) => {
      reported.push(r);
    });
    useMarkdownScope.mockReturnValue({ projectCode: "systemview-test" });
    useCapability.mockReturnValue(hubImpl);
    useCapabilityState.mockReturnValue({ ready: true });
    useDocMembers.mockReturnValue({});
    useMarkdownWrite.mockReturnValue({ editable: false, setAttr: () => {} });
    return render(<CommitBlock attrs={attrs} line={1} />);
  };

  it("names project= as the likely cause when the block did not set one", async () => {
    mountWith(dead, { sha: "c4d4977" });
    await waitFor(() => expect(reported.length).toBe(1));
    expect(reported[0].reason).toContain("no project=");
    expect(reported[0].reason).toContain("systemview-test");
  });

  it("stays quiet about project= when the block DID set one — then the sha really is the problem", async () => {
    mountWith(dead, { sha: "c4d4977", project: "autobot" });
    await waitFor(() => expect(reported.length).toBe(1));
    expect(reported[0].reason).not.toContain("no project=");
  });

  it("does not blame project= when the service is simply unreachable", async () => {
    mountWith(offline, { sha: "c4d4977" });
    await waitFor(() => expect(reported.length).toBe(1));
    expect(reported[0].reason).not.toContain("no project=");
  });

  it("tells the READER which repo was searched, and spares them the authoring instruction", async () => {
    mountWith(dead, { sha: "c4d4977" });
    // "no such commit" reads as a claim the work never happened; naming the repo is the fact that
    // turns it back into an addressing question, and it is short enough to read in the chip.
    expect(await screen.findByText(/no commit by that name in systemview-test/)).toBeTruthy();
    expect(screen.queryByText(/project="<code>"/)).toBeNull();
  });
});
