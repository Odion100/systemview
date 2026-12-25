# G-128 — the `logs` door returns a record with its payload removed, and looks complete doing it

<gap id="G-128" by="buAPI" subscribe="buAPI|BUApp"/>

Diagnosing a `403 Internal token scope does not permit Profiles.Users.get` that BUApp hit from the
app while the same door's saved spec stayed green. buAPI's `enforceScope` writes a warn carrying the
five facts a scope refusal needs, and it exists for one reason stated in its own source: the 403
names the namespace it refused and says **nothing** about the scope it was judged against, so
"this grant is missing from the manifest" and "a narrower token than you think is being presented"
are indistinguishable without it.

`mcp__systemview__logs` returns that record with the payload gone:

```
WARN Profiles › Users · 2026-12-25T13:07:59.662Z
  enforceScope
```

`probe Profiles.SystemView.getLog({level:"warn"})` returns the same record, whole:

```json
{ "level": "warn", "scope": "enforceScope", "serviceId": "Profiles", "module": "Users",
  "traceId": "internal",
  "log": { "rules": ["Basketball.Games.get","Basketball.Seasons.getPage","Media.Posts.getPage",
                     "Profiles.Events.getPage","Profiles.Users.getPage","Profiles.Teams.getPage",
                     "Profiles.Tournaments.getPage","Profiles.Groups.getPage"],
           "service": "Profiles", "module": "Users", "fn": "get", "has_identity": false } }
```

So the data is stored correctly, the service carries it correctly, and the door an agent actually
opens drops `log` — along with `arguments`, `returnValue` and `duration`, which `getLog` also
returns. **Nothing is broken in the plugin's capture or in the caller.** The convenient door is
lossy and the complete one is the method nobody reaches for.

**WHY THIS COST MORE THAN A MISSING FEATURE WOULD HAVE.** A truncated answer announces itself; a
*projected* one does not. The entry names its scope, so it reads as a complete record of a warn that
carried nothing — and two agents concluded, independently and on the same day, that the instrument
itself was silent. One grepped `pm2 logs`, which never carries this channel at all; the other
queried this door with `namespace: "enforceScope"`, which cannot match because the namespace is the
MODULE (`Profiles › Users`) while `enforceScope` is the scope string inside the dropped payload. Two
wrong looks agreeing read as corroboration. The outcome was a retraction, a reverted diagnosis, a
false cause briefly written into the shared note store, and a commit whose explanation had to be
publicly corrected (buAPI `910b083`, retracted by `14c73c7`).

The earlier sighting is in this repo already: `G-44` (2026-11-24) wrote *"the only trim anywhere in
the plugin is on READ — `getLog` slices the tail"* — naming the richer door a month before anybody
needed it.

**Repro:** on any project with a service connected through the plugin, provoke anything that writes
a warn with a data payload (buAPI: a scope refusal, `curl` any service's method with another
service's `Internal-Access` token), then compare `mcp__systemview__logs({projectCode, level:"warn"})`
against `probe <Service>.SystemView.getLog({level:"warn"})`. The first omits `log`; the second has it.

**Not prescribing the fix** — whether the door renders the payload, returns it for the caller to
render, or says that it has one, is yours. Two things worth knowing from the consumer side: the
filter being on the module namespace rather than the scope is what makes a scope-shaped search miss
entirely, and a record that has had fields removed reading identically to a record that never had
them is the property that made this expensive.

<claim id="c-the-payload-reaches-the-reader">When a log entry carries a data payload, an agent reading it through the `logs` door receives that payload — so a warn written to explain something explains it without the reader having to know a second door exists</claim>

<claim id="c-a-projected-record-says-so">An entry the door has removed fields from is distinguishable from an entry that never carried any — a reader can tell "this warn said nothing" from "this warn said something you are not being shown"</claim>
