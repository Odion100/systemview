import React from "react";
import { render, act } from "@testing-library/react";
import usePresenceLease from "./presenceLease";

// A fake of the hub's Presence module: `on("holder", fn)` captures the subscriber (returns an
// unsubscribe), `holder({agentCode})` resolves the current holder once, `emit(m)` pushes a broadcast.
function makePresence(initial) {
  let cb = null;
  return {
    on: (ev, fn) => {
      if (ev === "holder") cb = fn;
      return () => {
        cb = null;
      };
    },
    holder: async () => initial,
    emit: (m) => {
      if (cb) cb(m);
    },
    get subscribed() {
      return !!cb;
    },
  };
}

function Harness({ presence, agentCode = "a", instanceId = "me" }) {
  const { isHolder, reason } = usePresenceLease({ presence, agentCode, instanceId });
  return (
    <div data-testid="h" data-holder={isHolder ? "1" : "0"} data-reason={reason || ""}>
      {isHolder ? "holder" : "muted"}
    </div>
  );
}

const flush = async () => {
  // let the holder() microtask settle
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const read = (c) => c.getByTestId("h").getAttribute("data-holder");

test("no Presence module → degrades to holder (fail-open, today's behaviour)", async () => {
  let c;
  await act(async () => {
    c = render(<Harness presence={undefined} />);
  });
  await flush();
  expect(read(c)).toBe("1");
});

test("holder() on mount: this instance is the holder → speaks; another → muted", async () => {
  const mine = makePresence({ agentCode: "a", holderInstanceId: "me", generation: 1 });
  let c1;
  await act(async () => {
    c1 = render(<Harness presence={mine} agentCode="a" instanceId="me" />);
  });
  await flush();
  expect(read(c1)).toBe("1");
  await act(async () => {
    c1.unmount();
  });

  const theirs = makePresence({ agentCode: "a", holderInstanceId: "other", generation: 1 });
  let c2;
  await act(async () => {
    c2 = render(<Harness presence={theirs} agentCode="a" instanceId="me" />);
  });
  await flush();
  expect(read(c2)).toBe("0");
});

test("a broadcast flips the holder live", async () => {
  const p = makePresence({ agentCode: "a", holderInstanceId: "me", generation: 1 });
  let c;
  await act(async () => {
    c = render(<Harness presence={p} agentCode="a" instanceId="me" />);
  });
  await flush();
  expect(read(c)).toBe("1");
  await act(async () => {
    p.emit({ agentCode: "a", holderInstanceId: "other", generation: 2, reason: "transferred" });
  });
  expect(read(c)).toBe("0");
});

test("generation ordering guard: a stale/equal broadcast never un-mutes", async () => {
  const p = makePresence({ agentCode: "a", holderInstanceId: "me", generation: 5 });
  let c;
  await act(async () => {
    c = render(<Harness presence={p} agentCode="a" instanceId="me" />);
  });
  await flush();
  // a newer broadcast mutes us at generation 6
  await act(async () => {
    p.emit({ agentCode: "a", holderInstanceId: "other", generation: 6 });
  });
  expect(read(c)).toBe("0");
  // a LATE/duplicated claim at generation 6 (and an older 4) must not resurrect us as holder
  await act(async () => {
    p.emit({ agentCode: "a", holderInstanceId: "me", generation: 6 });
    p.emit({ agentCode: "a", holderInstanceId: "me", generation: 4 });
  });
  expect(read(c)).toBe("0");
});

test("ignores broadcasts for a different agentCode", async () => {
  const p = makePresence({ agentCode: "a", holderInstanceId: "me", generation: 1 });
  let c;
  await act(async () => {
    c = render(<Harness presence={p} agentCode="a" instanceId="me" />);
  });
  await flush();
  await act(async () => {
    p.emit({ agentCode: "b", holderInstanceId: "other", generation: 99 });
  });
  expect(read(c)).toBe("1"); // untouched — not our lease
});

test("sticky: once heard, losing the Presence module HOLDS the last value (no un-mute on a blip)", async () => {
  const p = makePresence({ agentCode: "a", holderInstanceId: "other", generation: 1 });
  let c;
  await act(async () => {
    c = render(<Harness presence={p} agentCode="a" instanceId="me" />);
  });
  await flush();
  expect(read(c)).toBe("0"); // muted — other holds
  // the module vanishes (a hub blip / reconnect). Fail-open would un-mute BOTH instances; sticky must not.
  await act(async () => {
    c.rerender(<Harness presence={undefined} agentCode="a" instanceId="me" />);
  });
  expect(read(c)).toBe("0");
});

test("unsubscribes on unmount", async () => {
  const p = makePresence({ agentCode: "a", holderInstanceId: "me", generation: 1 });
  let c;
  await act(async () => {
    c = render(<Harness presence={p} agentCode="a" instanceId="me" />);
  });
  await flush();
  expect(p.subscribed).toBe(true);
  await act(async () => {
    c.unmount();
  });
  expect(p.subscribed).toBe(false);
});
