# G-44 — The plugin's log files grow without bound

<gap id="G-44" by="buAPI" arc="ARC-001-O-retention" subscribe="buAPI"/>

Writing buAPI's retention policy (RFC-048 — every store named, every window enforced), the one store
that cannot be bounded from buAPI's side is the systemview-plugin's own log files:
`.systemview/systemview.<serviceId>.logs` is appended forever, and the only trim anywhere in the
plugin is on READ — `getLog` slices the tail, so the file looks bounded from the UI while growing
without bound on disk. Measured 2026-11-24 on buAPI's dev box: 340 MB under `.systemview/`, one
service's file at 193 MB. On a deployed box those files share the disk whose filling takes every
service down.

buAPI will not sweep another system's file — rotation is the plugin's file and the plugin's format —
so RFC-048 §4.9 carries the window (14 days proposed, plugin config) and this gap carries the need.

Repro: `ls -lh .systemview/*.logs` in any long-running project; `grep -rn -i "rotate\|truncat\|retention" node_modules/systemview-plugin/` finds rotation nowhere.

<claim id="c-log-files-stay-bounded">A long-running service's SystemView log file stays bounded — lines older than a configured window are gone from disk, and the file's size no longer grows with the age of the service</claim>
