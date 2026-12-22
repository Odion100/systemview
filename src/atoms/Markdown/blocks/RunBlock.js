import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import loadServiceWithHeaders from "../../../utils/loadService";
import ServiceContext from "../../../ServiceContext";
import { SavedTestItem } from "../../../organisms/SavedTests/SavedTests";
import { useMarkdownScope, useDocMembers } from "../context";
import { routeResult } from "../docSend";
import { resolveNamespace } from "../nsResolve";
import validationOptions from "../../../molecules/ValidationInput/ValidationOptions";

// `::run`, in two forms, and the difference matters:
//
//   AD-HOC (the point):  steps written ON THE FLY in the document, for you to press Run on.
//     :::run{title="Seed and chain"}
//     Seed a sum, then chain it — the second call reads the first.   ← PROSE: EXPLAIN THE SEQUENCE.
//     - Math.add { "a": 2, "b": 3 }
//     - use: seedSum                                   ← pull a saved action in as a step
//     - Math.chainUse { "base": tv(test.main[0].results.sum) }
//     :::
//
//   THE LEADING LINES, up to the first `-` step, EXPLAIN THE SEQUENCE — not steps themselves. A run
//   is usually several calls, and a line or two on what the sequence does spares a claim's reader
//   from reconstructing it. `code` spans render; a blank line is a paragraph break.
//
//   SAVED (a reference):  ::run[seedSum] — replays a saved action by name, unchanged.
//
// Neither is a new engine. Both build the same step list a saved test carries and hand it to the
// SAME `SavedTestItem` the Test Panel and story panes run, so evaluations, `tv(…)` references and
// result rendering are identical wherever a run happens.

// STEP GRAMMAR — a method takes as many arguments as a real function does, so the call form is the
// primary one and the bare-object form is the shorthand:
//
//   - Math.combine(2, "two", [3], { "k": 1 })          ← FOUR arguments, positional
//   - Math.add { "a": 1, "b": 2 }                      ← shorthand: one object argument
//   - TestService.Math.add(1, 2)                       ← name the service
//   - systemview-test.TestService.Math.add(1, 2)       ← name the project too
//   - use: seedSum                                     ← a SHARED ACTION, kept as an action
//
// A namespace is 2–4 segments; whatever you leave off comes from the document's own scope, so a doc
// filed on a service can say `Math.add` and a doc that isn't can spell the whole path.
//
// ASSERTIONS hang under their step as a NESTED LIST — the ordinary markdown way to say "these things
// must be true about that call", and the form to reach for:
//
//   - Math.combine({ "a": 2 }, { "b": 3 })
//     - results.sum = 5                              ← plain nested bullet
//     - expect results.inputs.a.label = "first"       ← `expect` / `assert` read fine too
//     - ✓ results.ok = true                           ← ✓ is ACCEPTED, never required
//
// (`✓` was the original form. It reads well in a rendered document but nobody wants to type it, so
// the parser takes any of them and the docs lead with the plain bullet.)
import { parseSteps, splitProse } from "./runSteps";
export { parseSteps };

// Split on TOP-LEVEL commas only: quotes, braces, brackets and nested parens (a `tv(…)` reference is
// full of them) must not be split through.
export function splitArgs(text) {
  const out = [];
  let depth = 0, quote = null, buf = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      buf += c;
      if (c === quote && text[i - 1] !== "\\") quote = null;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; buf += c; continue; }
    if (c === "{" || c === "[" || c === "(") depth++;
    if (c === "}" || c === "]" || c === ")") depth--;
    if (c === "," && depth === 0) { out.push(buf.trim()); buf = ""; continue; }
    buf += c;
  }
  if (buf.trim()) out.push(buf.trim());
  return out.filter((a) => a !== "");
}

// A `tv(…)` reference is NOT just a string in the payload — the engine resolves it from an argument's
// `targetValues`, each entry pointing at where in the input the value belongs (`source_map`). So an
// authored reference has to be lifted out of the JSON exactly the way the Test Panel stores it:
//   whole value   → input holds the bare namespace, targetValues records it at that path
//   embedded      → the string stays, targetValues records `tv(…)` plus its offset in the string
function liftRefs(value, path, out) {
  if (typeof value === "string") {
    const whole = value.match(/^tv\((.+)\)$/);
    if (whole) {
      out.push({ target_namespace: whole[1], source_map: path, source_index: 0 });
      return whole[1];
    }
    const at = value.indexOf("tv(");
    if (at >= 0) {
      const inner = value.slice(at).match(/^tv\(([^)]*)\)/);
      if (inner) out.push({ target_namespace: `tv(${inner[1]})`, source_map: path, source_index: at });
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((v, i) => liftRefs(v, [...path, String(i)], out));
  if (value && typeof value === "object") {
    const o = {};
    Object.entries(value).forEach(([k, v]) => {
      o[k] = liftRefs(v, [...path, k], out);
    });
    return o;
  }
  return value;
}

// `tv(…)` is written bare, the way you'd say it — quote it before parsing so the payload stays JSON.
const quoteRefs = (text) => text.replace(/(^|[^"'\w])(tv\([^)]*\))/g, (m, pre, ref) => `${pre}"${ref}"`);

// The engine roots every reference at `test.` — a saved test IS the thing being run there, so
// `test.before[0]` reads fine. In a DOCUMENT that word is just noise ("why is everything scoped
// under test?"), so the `test.` is optional here: write `tv(steps[0].results.sum)` or
// `tv(seedSum[0].results.sum)` and it's normalised to what the engine wants. Both forms work.
export const normalizeRefs = (text) => String(text).replace(/tv\(\s*(?!test\.)(?=[A-Za-z_])/g, "tv(test.");

// One argument's literal → the shape the runner wants. Anything that isn't JSON stays a STRING, which
// is what makes `"user-random(6)@test.com"` work: the engine resolves those at run time.
function toArg(raw) {
  const text = normalizeRefs(raw);
  let input = text;
  let type = "string";
  try {
    input = JSON.parse(quoteRefs(text));
    type = Array.isArray(input) ? "array" : input === null ? "string" : typeof input;
  } catch {
    input = text.replace(/^["']|["']$/g, "");
    type = "string";
  }
  const targetValues = [];
  input = liftRefs(input, ["input"], targetValues);
  return {
    name: "argument:",
    input,
    input_type: type === "object" ? "object" : type,
    data_type: "",
    targetValues,
  };
}

// `project.Service.Module.method` → as much as was written; the rest comes from scope.
function toNamespace(ns, scope) {
  const segs = ns.split(".").filter(Boolean);
  if (segs.length >= 4)
    return { projectCode: segs[0], serviceId: segs[1], moduleName: segs[2], methodName: segs.slice(3).join(".") };
  if (segs.length === 3)
    return { projectCode: scope.projectCode, serviceId: segs[0], moduleName: segs[1], methodName: segs[2] };
  if (segs.length === 2)
    return { projectCode: scope.projectCode, serviceId: scope.serviceId, moduleName: segs[0], methodName: segs[1] };
  return null;
}

// `✓ results.total = 5` · `expect results.label = "first-second"` · `✓ results.ok = true`
// · `✓ results.name ~ ser_` (a regex-ish "is like") · `✓ results.count >= 1` and `<= 10` (bounds).
// Evaluations are what make a RUN legible: you see pass/fail per step instead of squinting at a
// response body.
//
// THE BOUNDS EXIST FOR A NARROW CASE AND IT IS WORTH NAMING, because `=` is otherwise the right
// answer: a count that comes out of the document itself is HARD-CODED and the spec goes red until
// somebody ups the number — that is a living spec working, not a fragility. A bound is for a value
// that grows with every run of the thing being claimed, where "there is at least one" is the whole
// claim and any exact number would be noise. `min` and `max` are the validator's own inclusive
// bounds, so `>=` and `<=` map straight onto them; `>` and `<` are deliberately absent rather than
// faked with value±1, which would be wrong for everything that is not an integer.
const BOUNDS = { ">=": "min", "<=": "max" };

// TWO FORMS, ONE ENGINE. A run block and a saved spec are the same machinery: everything below
// compiles into the `{namespace, expected_type, validations, save}` shape a saved spec's JSON
// carries, lands in the same `savedEvaluations` field, and is validated by the same validators.
//
// So any validator the authoring picker offers can be named directly — `✓ results.items lengthEquals
// 3` — while the symbols stay a shorthand for the common ones, because `= 5` is the right way to say
// that. The names are the ones already in the agent guide, so the named form adds no vocabulary to
// learn and no punctuation to remember.
//
// THE TABLE IS DERIVED FROM THE PICKER, never listed here. `ValidationOptions` is what the window
// offers a human choosing a validation, so deriving from it means this grammar can never accept a
// name the picker does not know, and a validator added there reaches documents for free.
const NAME_TYPES = (() => {
  const byName = {};
  ["string", "number", "array", "date", "boolean"].forEach((type) =>
    ((validationOptions[type] || {}).values || []).forEach((name) => {
      (byName[name] = byName[name] || []).push(type);
    })
  );
  return byName;
})();

// FOUR NAMES ARE LEGAL ON TWO TYPES, so the name alone cannot settle `expected_type` — and it has to
// be settled, because `mixed` skips the type check entirely: a missing field would then assert
// nothing and the step would go green, which is the vacuous pass this engine has been bitten by
// twice. Guessing is not available either; a wrong `expected_type` is a typeError about a shape
// nobody asserted.
//
// So the three LENGTH validators are not guessed, they are TRANSLATED. `path minLength 2` on a
// string means exactly `min 2` on `path.length`, and the path parser resolves `.length` for strings
// AND arrays (measured) — so rewriting to the numeric form is the same assertion with the ambiguity
// removed, and it reds correctly on a missing field because `undefined` is not a number.
const LENGTH_TO_NUMERIC = { lengthEquals: "numEquals", minLength: "min", maxLength: "max" };

// `isOneOf` is the one genuine read-off-the-values case: the validator splits a comma list either
// way, so the values themselves say whether this is the number or the string variant.
const NUMERIC_VALUES = ["min", "max", "numEquals"];
function typeForName(name, rhs) {
  const types = NAME_TYPES[name];
  if (!types) return null;
  if (types.length === 1) return types[0];
  const parts = String(rhs).split(",").map((v) => v.trim()).filter(Boolean);
  return parts.length && parts.every((v) => Number.isFinite(Number(v))) ? "number" : "string";
}

export function toEvaluations(checks = []) {
  return checks
    .map((raw) => {
      const line = normalizeRefs(raw);
      const named = line.match(/^(\S+)\s+([A-Za-z][A-Za-z0-9]*)\s+(.+)$/);
      if (named && NAME_TYPES[named[2]]) {
        const [, path, written, rawValue] = named;
        // A length assertion becomes a numeric one about `path.length` — same claim, no ambiguity.
        const name = LENGTH_TO_NUMERIC[written] || written;
        const ns = LENGTH_TO_NUMERIC[written] ? `${path}.length` : path;
        const expected_type = typeForName(name, rawValue);
        let value = rawValue.trim().replace(/^["']|["']$/g, "");
        if (NUMERIC_VALUES.includes(name)) {
          const num = Number(value);
          if (!Number.isFinite(num)) return null;
          value = num;
        } else if (name === "boolEquals") {
          if (value !== "true" && value !== "false") return null;
          value = value === "true";
        }
        return { namespace: ns, expected_type, validations: [{ name, value }], save: true };
      }
      const m = line.match(/^(\S+)\s*(>=|<=|==|=|~)\s*(.+)$/);
      if (!m) return null;
      const [, ns, op, rhs] = m;
      let value = rhs.trim();
      let type = "string";
      let name = "strEquals";
      if (BOUNDS[op]) {
        const num = Number(value);
        if (!Number.isFinite(num)) return null;
        return {
          namespace: ns,
          expected_type: "number",
          validations: [{ name: BOUNDS[op], value: num }],
          save: true,
        };
      }
      if (op === "~") {
        name = "isLike";
        value = value.replace(/^["']|["']$/g, "");
      } else {
        try {
          const parsed = JSON.parse(value);
          if (typeof parsed === "number") { type = "number"; name = "numEquals"; value = parsed; }
          else if (typeof parsed === "boolean") { type = "boolean"; name = "boolEquals"; value = parsed; }
          else { value = String(parsed); }
        } catch {
          // Not JSON — a bare string, or a tv() reference the engine resolves at run time.
          value = value.replace(/^["']|["']$/g, "");
          if (/^tv\(/.test(value)) { type = "number"; name = "numEquals"; }
        }
      }
      return { namespace: ns, expected_type: type, validations: [{ name, value }], save: true };
    })
    .filter(Boolean);
}

export function toStep(parsed, scope, services) {
  let namespace = toNamespace(parsed.ns, scope);
  if (!namespace || !namespace.methodName) return null;
  // A two-segment step in a document with no service in scope (a PROJECT doc, the hub, a help topic)
  // has to find its service the way an `:ns[…]` chip does — by asking the live connection tree which
  // service in the project actually has that Module.method. Without this the step ran with an empty
  // serviceId and failed silently with "connection data" in the console.
  if (!namespace.serviceId && services) {
    const found = resolveNamespace(namespace, services);
    if (!found) return null;
    namespace = { ...namespace, ...found };
  }
  const rest = (parsed.rest || "").trim();
  let args = [];
  if (rest.startsWith("(")) {
    // Call form: everything inside the outermost parens, split into positional arguments.
    const inner = rest.slice(1, rest.lastIndexOf(")") > 0 ? rest.lastIndexOf(")") : undefined);
    args = splitArgs(inner).map(toArg);
  } else if (rest) {
    args = [toArg(rest)];
  }
  const shown = args.length ? `(${args.map((a) => JSON.stringify(a.input)).join(", ").slice(0, 70)})` : "()";
  const savedEvaluations = toEvaluations(parsed.checks);
  // An assertion the parser couldn't read used to disappear, which reads as "it passed". Count them
  // so the block can say what it dropped.
  const dropped = (parsed.checks || []).length - savedEvaluations.length;
  // THE AUTHOR'S LABEL WINS. Without one the call signature stands in, which is honest but tells a
  // reader nothing — and the signature is still visible in the step's own response either way.
  return { title: parsed.title || `${parsed.ns}${shown}`, namespace, args, savedEvaluations, dropped };
}

// `main` IS WHAT AN AUTHOR WRITES, SO `main` HAS TO RESOLVE — the reference root is re-pointed at
// the run's own section.
//
// buapi-a9 measured a divergence 2026-12-22 and it was read twice as something it was not (a tv
// object-property bug, then a stale compiled block). Reproduced side by side in ONE document, one
// press, one bundle: `tv(main[0].results.verifyToken)` → `undefined`, `tv(steps[0].…)` → the token.
// The cause is the ROOT. Headless `runProofs` runs the spec as a SAVED test, whose section really is
// `main`; the window runs the same markdown as an AD-HOC run, whose section is named `steps`. One
// document, two shapes, the root valid in only one of them — and the engine answered `undefined`
// without a word, on the proof for a claim he was walking.
//
// AND THE AD-HOC NAME IS INTERNAL, which is why the document must not have to know it: `ownKey` is
// `steps` normally and silently becomes `written-here` the moment the author defines a `steps`
// section of their own, so a reference would change meaning on an edit that never touched it.
//
// ALIASING THE SECTION CANNOT WORK, and this is worth recording because it is the obvious first fix:
// `initializeSavedTests` builds each section through `initSteps`, which CLONES every step into a new
// Test — so the same array under two keys becomes two independent sets of steps, the run fills one
// and references read the other. Measured: the alias changed nothing. The reference is what moves.
//
// BOTH HALVES MOVE OR NEITHER DOES. `liftRefs` leaves the bare namespace in the input AND records it
// in `targetValues`, and `Argument.value()` only substitutes when the two still agree
// (`value.indexOf(nsp) === source_index`, its guard against a reference clobbering a typed-over
// value). Rewriting one and not the other turns the reference into a literal string instead.
const REF_ROOT = /^test\.main(?=[.[])/;
const reroot = (v, to) => (typeof v === "string" ? v.replace(REF_ROOT, `test.${to}`) : v);
const rerootValue = (v, to) =>
  Array.isArray(v)
    ? v.map((x) => rerootValue(x, to))
    : v && typeof v === "object"
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rerootValue(x, to)]))
    : reroot(v, to);

export function rerootRefs(steps, to) {
  if (!to || to === "main") return steps;
  return (steps || []).map((st) => {
    if (!st || !st.args || !st.args.some((a) => (a.targetValues || []).some((t) => REF_ROOT.test(t.target_namespace || "")))) return st;
    return {
      ...st,
      args: st.args.map((a) => ({
        ...a,
        input: rerootValue(a.input, to),
        targetValues: (a.targetValues || []).map((t) => ({ ...t, target_namespace: reroot(t.target_namespace, to) })),
      })),
    };
  });
}

// `storyRef` — THE HANDLE OUT. The block already holds one internally so `act` can press its play
// remotely; forwarding it lets a LIST of run blocks be driven the way the saved-test area drives its
// rows (run all in sequence, clear all). Without it the Proofs panel would have had to grow its own
// runner for blocks that already know how to run — which is the duplication this reuse exists to
// avoid. Optional: a block inside a document passes nothing and behaves exactly as before.
// THE EXPLANATION IS RENDERED SAFELY and small: backtick `code` spans — the one bit of markdown a
// sequence note actually reaches for (`seedSum` feeds `chainUse`) — and everything else is a plain
// text node, which React escapes. No markdown pipeline is pulled in: RunBlock is imported BY the
// markdown registry, so importing the renderer back would be a cycle. A blank line starts a new
// paragraph; single newlines are soft breaks within one.
function renderRunProse(text) {
  // MARKDOWN SEMANTICS: a blank line is a paragraph break; a SINGLE newline is just source wrapping
  // and collapses to a space. Getting this wrong was the "doesn't stretch across the component"
  // bug — every source line break became a `<br>`, so hard-wrapped prose broke where the author's
  // lines ended instead of flowing to the container edge. Collapse singles, keep the blanks.
  const paras = String(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);
  return paras.map((para, pi) => (
    <p key={pi}>
      {para.split(/(`[^`]+`)/).map((seg, si) =>
        seg.startsWith("`") && seg.endsWith("`") && seg.length > 1 ? (
          <code key={si}>{seg.slice(1, -1)}</code>
        ) : (
          <React.Fragment key={si}>{seg}</React.Fragment>
        ),
      )}
    </p>
  ));
}

const RunBlock = ({ kind, label, attrs = {}, src, storyRef }) => {
  const scope = useMarkdownScope();
  // HOST VOCABULARY, not a capability (his cutback): running a saved action is SystemView's own
  // idea, so this reads SystemView's own context. What SURVIVES from the capability round:
  const { connectedServices = [] } = useContext(ServiceContext);
  // NO MORE `firstProject`. This fell back to `connectedServices[0].projectCode` — an arbitrary
  // entry off the connected list, related to nothing, varying with connection ORDER and with what
  // happens to be up. A `::run` that EXECUTES against a project nobody named is the confident-wrong
  // shape this seam exists to end: it changes when a service restarts, with nothing he did.
  const projectCode = attrs.project || scope.projectCode;
  const { docPath = "" } = useDocMembers() || {};
  const savedName = (label || attrs.use || attrs.action || "").trim();
  const inline = kind === "container";
  // THE LEADING PROSE OF AN AD-HOC RUN is an explanation, not steps — rendered under the head, so a
  // claim's run block can say what the sequence is FOR without the reader reverse-engineering it
  // from the calls. Only the inline form has a body to carry one.
  const prose = inline ? splitProse(src).prose : "";

  const [actions, setActions] = useState(null);
  // SavedTestItem shows pass/fail from a `status` prop its PARENT owns (the scratchpad keeps a results
  // map). Without it a run completes silently, so the block keeps its own one-test result.
  const [status, setStatus] = useState(null);
  const recordedRef = useRef({ main: null, rec: null }); // see `recorded` below
  const services = connectedServices.filter((s) => s.projectCode === projectCode);

  // Saved actions are needed for BOTH forms: the saved form replays one, the ad-hoc form can pull one
  // in as a step via `use:`.
  useEffect(() => {
    let dead = false;
    (async () => {
      if (!services.length) return;
      const all = [];
      for (const s of services) {
        try {
          const svc = loadServiceWithHeaders(s.system.connectionData, s.headers, s.credentials);
          const got = svc && svc.Plugin ? await svc.Plugin.getActions({}) : [];
          (got || []).forEach((a) => a && all.push(a));
        } catch {
          /* no plugin here — fine */
        }
      }
      if (!dead) setActions(all);
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode, services.map((s) => s.serviceId).join(",")]);

  // Build the SAME shape a saved test has: inline steps become Main, and every `use:` becomes a NAMED
  // SECTION holding a `{ use }` reference — so a shared action renders and behaves exactly as it does
  // in the Scratch Pad (its own titled section), instead of being flattened into anonymous steps.
  const { main, sections, order, problems, stepCount, reaches } = useMemo(() => {
    const mainSteps = [];
    const sectionMap = {};
    const pre = [];
    const post = [];
    const bad = [];
    if (inline) {
      parseSteps(src).forEach((p) => {
        if (p.use) {
          const key = sectionMap[p.use] ? `${p.use}_${Object.keys(sectionMap).length + 1}` : p.use;
          sectionMap[key] = { use: p.use };
          (mainSteps.length ? post : pre).push(key);
          if (actions && !actions.find((a) => a.name === p.use)) bad.push(`no saved action "${p.use}"`);
          return;
        }
        const st = toStep(p, scope, services);
        if (st) {
          if (st.dropped > 0)
            bad.push(`${st.dropped} assertion${st.dropped > 1 ? "s" : ""} under "${p.ns}" couldn't be read — write path = value, path ~ text, path >= n, or name the validator: path lengthEquals 3`);
          if (p.hasResult) st.recordedResponse = p.result;
          mainSteps.push(st);
        }
        else if (toNamespace(p.ns, scope))
          bad.push(`no connected service in ${projectCode} has "${p.ns}" — name the service, e.g. Service.${p.ns}`);
        else bad.push(`can't read "${p.ns}" — write Module.method(args) or Service.Module.method(args)`);
      });
    } else if (savedName) {
      sectionMap[savedName] = { use: savedName };
      pre.push(savedName);
      if (actions && !actions.find((a) => a.name === savedName)) bad.push(`no saved action "${savedName}"`);
    } else {
      bad.push("name an action — ::run[seedSum] — or write steps inside a :::run block");
    }
    const ord = [...pre, ...(mainSteps.length ? ["main"] : []), ...post];
    const count =
      mainSteps.length +
      Object.values(sectionMap).reduce((n, v) => {
        const act = (actions || []).find((a) => a.name === v.use);
        return n + ((act && act.steps && act.steps.length) || 0);
      }, 0);
    // WHICH SERVICES THIS RUN ACTUALLY REACHES. A test chip says `Profiles.Devices.register`, so
    // the service is read off the namespace; a run has no namespace of its own and its steps each
    // carry their own, so the block never said where it was pointed. His catch, 2026-12-22: *"the
    // run blocks probably should show which project they're connected to, which service they're
    // connected to, because it's not implicit like it is on a test."* Distinct, in the order the
    // steps name them, because a run that crosses two services is the case worth seeing.
    const reaches = [...new Set(mainSteps.map((st) => st.namespace && st.namespace.serviceId).filter(Boolean))];
    return { main: mainSteps, sections: sectionMap, order: ord, problems: bad, stepCount: count, reaches };
    // `services` is in the deps by identity string — steps can't resolve until connections land, so a
    // block rendered before they do has to rebuild when they arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, src, savedName, actions, scope, projectCode, services.map((s) => s.serviceId).join(",")]);

  // RFC-029 `act` — the agent can press THIS block's play by its title (`systemview act <pc> run
  // "<title>"`): same run, same visible stepping, pressed remotely.
  const actRef = useRef(null);
  useEffect(() => {
    const myTitle = attrs.title || (inline ? "steps" : savedName);
    const onAct = (e) => {
      const d = (e && e.detail) || {};
      if (d.kind !== "run" || !d.target) return;
      if (String(d.target).toLowerCase() !== String(myTitle || "").toLowerCase()) return;
      if (actRef.current) {
        if (actRef.current.expand) actRef.current.expand();
        if (actRef.current.run) actRef.current.run();
      }
    };
    window.addEventListener("sv:act", onAct);
    return () => window.removeEventListener("sv:act", onAct);
  }, [attrs.title, inline, savedName]);

  if (!projectCode) return <div className="md-embed md-embed--dead">::run — no project in scope</div>;

  const title = attrs.title || (inline ? "steps" : savedName);
  // Sections carry `{ use }` REFERENCES, so they resolve through the same path a saved test uses and
  // the shared action keeps its identity in the UI.
  const resolvedSections = {};
  Object.entries(sections).forEach(([key, val]) => {
    const act = (actions || []).find((a) => a.name === val.use);
    resolvedSections[key] = act ? act.steps || [] : [];
  });
  // An ad-hoc run is NOT a test: there is no Main, no Before/After, nothing being saved under a
  // namespace. It's a list of steps, the same thing a shared action is — so its steps go in a NAMED
  // section (`steps`) alongside any `use:` action, and nothing in the UI says "Main". The engine runs
  // named sections as peers of the built-ins, so this needs no special case.
  // The built-in SECTION of a run, exactly like `main` is the built-in section of a test — and like
  // any section, its name is the reference root: `tv(steps[0].results.sum)`, beside `tv(seedSum[0]…)`
  // for a shared action pulled in by name. Nothing about the engine's reference logic changed here.
  const ownKey = sections.steps ? "written-here" : "steps";
  if (inline && main.length) resolvedSections[ownKey] = rerootRefs(main, ownKey);
  const runOrder = inline ? order.map((n) => (n === "main" ? ownKey : n)) : order;
  const test = {
    title,
    namespace: (main[0] && main[0].namespace) || {},
    Main: inline ? [] : main,
    sections: resolvedSections,
    sectionRefs: Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v.use])),
    run: runOrder.length ? runOrder : [inline ? ownKey : "main"],
  };
  const ready = actions != null || (inline && !Object.keys(sections).length);
  // ALREADY RAN, FROM THE DOCUMENT ITSELF. When every step carries a `=` result the block hydrates
  // the same way a `::test{ran=…}` does from a run file — the record is keyed by the run's own
  // section so the story finds it (`recSections[ownKey]`).
  // Plain computation, not a hook — this sits below an early return. `main` is itself memoised,
  // so the record's identity only changes when the steps do (the story hydrates once per record).
  const recorded = recordedRef.current && recordedRef.current.main === main
    ? recordedRef.current.rec
    : (recordedRef.current = { main, rec: (() => {
        if (!inline || !main.length || !main.every((st) => "recordedResponse" in st)) return null;
        const steps = main.map((st) => ({ status: "passed", response: st.recordedResponse }));
        return { ranAt: null, [ownKey]: steps, Main: steps };
      })() }).rec;

  return (
    <div className={`md-embed md-embed--run${inline ? " md-embed--run-adhoc" : ""}`}>
      {/* AN AD-HOC RUN IS ONE CARD, NOT A CARD INSIDE A BAND.
          His instruction, 2026-12-22: *"the run blocks don't need to be wrapped, they have an extra
          wrapper that's unnecessary. The test blocks have that extra wrapper because you can have
          multiple tests in one block. But each run block has one [runnable] in it."* Measured
          before: a closed run was 96px — an 18px RUN band stacked above a 38px card — against a
          test block's single card.
          AND THE SENTENCE GETS ITS OWN LINE, which is the other half of "display it like a test
          block". The row read `▸ ACTIONS 2a — send one real message to an inbox a person can open
          ▶ Run`: badge, whole sentence and the Run button competing for one line, with nowhere to
          wrap. A test puts its namespace on that row and its sentence below, and that is the shape
          he is pointing at.
          THIS REVERSES AN EARLIER CALL OF HIS and the old comment is gone rather than annotated:
          the name used to sit beside the badge on purpose. He has looked at it since. */}
      {inline ? null : (
        <div className="md-embed__head">
          <span className="md-embed__kind">saved action</span>
          {recorded && <span className="md-embed__ran">recorded run</span>}
          <span className="md-embed__scope">
            from specs/actions · {stepCount} step{stepCount === 1 ? "" : "s"}
            {Object.keys(sections).length ? ` · ${Object.keys(sections).length} shared action${Object.keys(sections).length === 1 ? "" : "s"}` : ""}
          </span>
        </div>
      )}
      {prose ? <div className="md-embed__explain">{renderRunProse(prose)}</div> : null}
      {!ready ? (
        <div className="report-chart-empty">loading…</div>
      ) : stepCount || main.length ? (
        <SavedTestItem
          test={test}
          index={0}
          storyRef={(el) => {
            actRef.current = el;
            if (typeof storyRef === "function") storyRef(el);
          }}
          // The card inside the block — the slot where a saved test says "test". It holds the
          // sections (`steps`, plus any shared action by name), so it's badged ACTIONS, in its own
          // colour, and carries NO namespace: a run is filed nowhere.
          // ONE BADGE NOW. "actions" existed only so the inner card would not repeat the outer
          // band's word; with the band gone for an ad-hoc run there is nothing to disagree with,
          // and the block in the document is a RUN.
          kindLabel={inline ? "run" : "action"}
          kindTone={inline ? "run" : "action"}
          // THE SCOPE TAKES THE NAMESPACE'S SLOT. A run is filed nowhere, so that slot sat empty and
          // the title was pushed into it. What actually belongs there is the same identifying line
          // the band used to carry — "written here · 2 steps" — which frees the sentence to drop to
          // its own row exactly as a saved test's does. `nsLabel` non-null is also what tells the
          // card to draw that row at all.
          nsLabel={
            inline
              ? `${projectCode}${reaches.length ? ` · ${reaches.join(" + ")}` : ""} · ${stepCount} step${stepCount === 1 ? "" : "s"}${
                  Object.keys(sections).length
                    ? ` · ${Object.keys(sections).length} shared action${Object.keys(sections).length === 1 ? "" : "s"}`
                    : ""
                }`
              : savedName
          }
          showTitle
          status={status}
          onResult={(_i, st) => {
            const next = st === undefined ? _i : st;
            setStatus(next);
            // RFC-073 slice 8 — a finished run is routed to whoever the block names; "running" and
            // "pending" are not endings and route nothing (c56).
            if (next === "pass" || next === "fail" || next === "error")
              routeResult({ subscribe: attrs.subscribe, project: projectCode, docPath, summary: `${attrs.title || savedName || "run"} — ${next}` });
          }}
          connectedServices={connectedServices}
          recorded={recorded}
          // CLOSED, ALWAYS. His instruction, 2026-12-22: *"they look neat when they're closed now.
          // They're supposed to start off closed. You expand them when you need. That's the point."*
          //
          // THIS REVERSES AN EARLIER CALL OF HIS, and it reverses it because the PREMISE changed
          // rather than the logic. `!!recorded || stepCount === 1` came from *"there's only one
          // section — it shouldn't be minimized"*, which was true when a collapsed run was a band
          // over a card and showed nothing worth reading. The closed card now carries `RUN ·
          // written here · N steps` and the run's own sentence on its own row, so closing it hides
          // the steps and nothing else — which is what a fold is for.
          autoExpand={false}
        />
      ) : (
        <div className="report-chart-empty">{problems[0] || "no steps"}</div>
      )}
      {problems.length && (stepCount || main.length) ? (
        <div className="md-embed__problems">{problems.join(" · ")}</div>
      ) : null}
    </div>
  );
};

export default RunBlock;
