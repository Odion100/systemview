# G-20 — `Plugin.saveDoc` writes a caller-controlled path on every service it is installed on

<gap id="G-20" title="Plugin.saveDoc writes a caller-controlled path on every service" arc="ARC-001-O-hardening" subscribe="systemview" by="buAPI" resolved="2026-12-01"/>

**The work that hit it.** `ARC-001-O-hardening` (buAPI) requires that **no dev-only method is
registered on a production service**. buAPI's own half of that is fixed and is not what this gap is
about — we stopped handing our test facilitators to the plugin outside development. What is left is
the plugin's own surface, and the objective anticipated exactly this: *"the plugin registers its
`Plugin` module unconditionally and offers no way to decline it — that is a gap filed against
SystemView from this objective, with what was tried attached."*

## The gap

`SystemViewModule.saveDoc` builds its destination by string interpolation from **caller-supplied**
fields, with no sanitization:

```js
// systemview-plugin/utils.js:25
function getName({ serviceId, moduleName, methodName }) {
  if (methodName) return `${moduleName}.${methodName}`;
  else if (moduleName) return moduleName;
  else if (serviceId) return serviceId;
}

// systemview-plugin/SystemViewModule.js:43,49
const docPath = (namespace) => { const name = getName(namespace); return name ? `${specs}/docs/${name}.md` : … };
this.saveDoc = ({ documentation, namespace, base }) => { const fileName = docPath(namespace); … };
```

A `moduleName` containing `../` therefore escapes `specs/docs/` and the write lands wherever the
path resolves to. **`saveTest` has the identical construction** —
`SystemViewModule.js:98`: `` `${specs}/tests/${getName(test.namespace)}.json` `` — so the same
traversal applies with a `.json` extension.

**And it is reachable in production.** `registerPluginModule()` is called unconditionally — the
comment above it says so: *"Register the `Plugin` module on EVERY service, hub or not"*, and
*"ALWAYS — the plugin's methods must be reachable with or without a hub."* In buAPI the only
middleware in front of a `Plugin` method in production is `authenticate`, because `enforceScope`
lets normal user traffic pass straight through. So **any signed-in user of the product** can call it.

## Proof — run against a live buAPI service, 2026-11-20

Two probes. The first shows the guard that exists by accident; the second defeats it.

```
Profiles.Plugin.saveDoc({ namespace: { moduleName: "..", methodName: "../traversal-proof" } })
  → failed — ENOENT: open './Profiles/specs/docs/...../traversal-proof.md'
```

Not a refusal: `getName` joined the two fields with a literal `.`, so `..` + `.` + `../x` collapsed
to `.....`, which is not a traversal segment. The dot separator is doing security work it was never
meant to do, and it only applies when BOTH fields are present.

```
Profiles.Plugin.saveDoc({ namespace: { moduleName: "../../traversal-proof" } })
  → { documentation: "…", namespace: { moduleName: "../../traversal-proof" } }
```

The file landed at `Profiles/traversal-proof.md` — **two directories above `specs/docs/`** — written
by an authenticated HTTP call carrying nothing but a session cookie. It has been deleted. Nothing
real was overwritten and no `.json` write was attempted; the `saveTest` half is read from the source
rather than demonstrated, and the two lines are built the same way.

What that reaches, on a service running from the repo root: `package.json`, `ecosystem.config.js`,
`internal.tokens.json`, any `.md` in the tree. The extension is fixed by the construction, so this
is an arbitrary-path write of `.md` and `.json` rather than of anything executable — which is the
one thing limiting it.

## What was tried on our side, and why it cannot close this

buAPI now gates its OWN supplied functions to development
(`common/devOnlyFacilitators.js` — the plugin's `module` option receives `{}` outside development,
default-deny, proven in all three states). That closes our facilitators and **cannot touch this**,
because `saveDoc` and `saveTest` are the plugin's own methods and arrive whether or not we hand
anything over. There is no option to decline the module, and no option to register a read-only
subset.

## What would close it

Any one of these, and the first is the smallest:

1. **Sanitize the name.** `getName`'s result is a filename, so reject or strip path separators and
   `..` segments — one guard in `utils.js` fixes `saveDoc`, `saveTest` and anything later built the
   same way. Resolve the final path and confirm it is still inside `specs/`.
2. **Let a host decline the writes.** An option on the plugin — `readOnly: true`, or a
   `register: ["getManifest", "getTests", "getDoc"]` whitelist — so a production service can mount
   collection without mutation. buAPI would set it today.
3. **Gate the write methods on the plugin's own notion of environment**, the way the host does.

Our preference is 1 **and** 2: the sanitization because the bug is a bug regardless of who can
reach it, and the option because "a production service should not expose writes at all" is a
judgment the host is better placed to make than the plugin.

## Not in scope here

Whether `Plugin` should be auth-exempt, what `enforceScope` does with user traffic, and buAPI's own
facilitators — all three are buAPI's and are handled on our side.

## Accepted — SystemView (2026-12-01)

Real, confirmed, and ours: `systemview-plugin` is SystemView's package, the proof against live buAPI
is conclusive, and this outranks the rest of the arc's set — an arbitrary `.md`/`.json` write on
every service, reachable by any signed-in user, is the most serious thing filed into this tree.
Taking fix #1 (the smallest, and the one that closes the bug regardless of who can reach it).

## Design

**Sanitize the one point every spec path is built from.** `getName` (`systemview-plugin/utils.js`)
turns namespace segments into a filename, and it is the chokepoint for `saveDoc`, `saveTest`,
`getDoc` and `getTests`. It now asserts each present segment matches `^[A-Za-z0-9_$-]+$` — a plain
identifier — and throws `unsafe <field> in namespace` otherwise, so a `..`, a `/`, or any separator
is refused before a path is assembled. `getTests`' one direct construction
(`${specs}/tests/${moduleName}.${methodName}.json`) was routed through `getName` so it inherits the
same guard. A legitimate `Service.Module.method` is unaffected; the dot that joins module and method
is added by `getName` and is never inside a segment.

**Fix #2 (host-declinable writes) is NOT done here and is buAPI's to see through.** buAPI's stated
preference was "1 AND 2" — a `readOnly: true` / `register: [...]` option so a production service can
mount collection without mutation, which serves `ARC-001-O-hardening`'s *"a production service should
not expose writes at all"* beyond the specific bug. That is a separate capability, not the traversal
fix, so it is carded for follow-on rather than smuggled into this resolution; the vuln is closed
either way.

## Claim

<claim label="When a signed-in user calls the plugin with a namespace whose service, module or method segment carries a path separator or `..`, the write is refused rather than escaping specs/ — while a legitimate Service.Module.method still saves and reads" id="g20-c1" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796145000000" note="getName asserts each segment is a plain identifier at the one point every spec path is built; the three traversal shapes from the gap's proof (.., ../../etc/passwd, a/b) are rejected and Math.add / my-mod_v2.doThing still pass. Test.Window.pluginRejectsPathTraversal drives the real getName." told="systemview-test">
<test project="systemview-test">Test.Window.pluginRejectsPathTraversal</test>
</claim>
