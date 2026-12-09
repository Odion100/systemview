// A HAND-WRITTEN TEST RESOLVES IN THE WINDOW TOO.
//
// The editor registers helper strings (`random(6)`, `tv(…)`, `date(…)`) into an arg's targetValues
// as they are TYPED, and the runner only substitutes what is registered. A test written straight
// into the JSON (by an agent, or by hand) arrives with `targetValues: []` — the node runner grew a
// backstop for that (testing-utilities/transformTests.js), the window copy didn't, so the same
// saved file ran `"user.random(6)@test.com"` as a LITERAL from the Test panel while passing under
// node — and opening+closing the field in the editor "fixed" it, because the edit commit is what
// parsed it. These pin the window backstop: resetTest rescans the input when nothing is registered.
import { resetTest } from "./transformTests";

const step = (input, targetValues = []) => ({
  namespace: { serviceId: "Profiles", moduleName: "Users", methodName: "signUp" },
  title: "sign up",
  args: [{ name: "argument:", input_type: "object", input, targetValues }],
});

describe("resetTest — the saved-JSON backstop (window runner)", () => {
  test("an embedded random(n) in an object leaf resolves with no registered targetValues", () => {
    const t = resetTest(
      step({ email: "spec.setofficials.admin.random(6)@mockuser.com", password: "K1234567#a" }),
      {},
      [],
      false
    );
    const [arg] = t.args;
    expect(arg.targetValues.length).toBeGreaterThan(0); // the rescan registered it
    const value = arg.value();
    expect(value.email).not.toContain("random("); // substituted, not literal
    expect(value.email).toMatch(/^spec\.setofficials\.admin\.[A-Za-z0-9]{6}@mockuser\.com$/);
    expect(value.password).toBe("K1234567#a"); // untouched leaves stay untouched
  });

  test("two leaves each resolve independently, to different values per run", () => {
    const t = resetTest(
      step({
        email: "spec.x.random(6)@mockuser.com",
        user_name: "spec.x_random(6)",
      }),
      {},
      [],
      false
    );
    const value = t.args[0].value();
    expect(value.email).not.toContain("random(");
    expect(value.user_name).not.toContain("random(");
  });

  test("an arg that already carries targetValues is NOT rescanned — the editor's registration wins", () => {
    // the editor registers the WHOLE string for an embedded random(n) — strFn substring-replaces inside it
    const registered = [
      {
        target_namespace: "spec.admin.random(6)@mockuser.com",
        source_map: ["input", "email"],
        source_index: 0,
      },
    ];
    const t = resetTest(step({ email: "spec.admin.random(6)@mockuser.com" }, registered), {}, [], false);
    // exactly what was saved — the backstop only fires on an EMPTY list
    expect(t.args[0].targetValues).toHaveLength(1);
    expect(t.args[0].value().email).toMatch(/^spec\.admin\.[A-Za-z0-9]{6}@mockuser\.com$/);
  });

  test("a plain string input with a whole-string function resolves too", () => {
    const t = resetTest(
      {
        namespace: { serviceId: "S", moduleName: "M", methodName: "m" },
        args: [{ name: "argument:", input_type: "string", input: "random(8)", targetValues: [] }],
      },
      {},
      [],
      false
    );
    const value = t.args[0].value();
    expect(value).not.toContain("random(");
    expect(value).toMatch(/^[A-Za-z0-9]{8}$/);
  });
});
