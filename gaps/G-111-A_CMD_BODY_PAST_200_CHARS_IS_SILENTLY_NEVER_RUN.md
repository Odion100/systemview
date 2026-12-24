# G-111 — a cmd body past ~200 chars is silently never run, and the block face reads as a hang

<gap id="G-111" by="buAPI" subscribe="buAPI"/>

Walking RFC-047's claims: the human pressed a claim's embedded `<cmd>` proof (a ~330-char curl/openssl
chain) and watched it sit silent for 30 seconds, killed it as a hang, and reported the proof broken —
twice. The command had never reached a shell: the runner base64-wraps the body and TYPES it into the
project shell's line editor (`src/utils/hostCommand.js` `scriptFor`), and zsh's ZLE aborts an
over-long typed line before anything executes. The press terminal's log shows the init-painted prompt
and then `exit` — no `__sv_cmd_begin__` marker, no output, and on the earlier BUApp measurement an
`exit 130` (SIGINT) with nothing echoed.

Twice measured, three weeks apart, by two projects:

- **2026-12-05, BUApp**: a 169-char body ran clean (`exit 0`); a 408-char body (544 base64) came back
  `130` with no output — `autobot-BUApp_cmd-1v6fum0.log` (failed) vs `autobot-BUApp_cmd-1uaobbw.log`
  (passed). Recorded as store note `x3lm`; never filed.
- **2026-12-24, buAPI RFC-047**: three presses of the same document minutes apart —
  `autobot-buAPI_cmd-19l91cy.log` (eaten, killed at ~30s), `autobot-buAPI_cmd-1vuo92c.log` (a 110-char
  body, delivered, `exit 0`), `autobot-buAPI_cmd-13ry8c8.log` (eaten again). The human's read both
  times: "the curl doesn't run."

The cost is not the failed command — it is that **the failure is indistinguishable from a hang and
from a broken proof**: a healthy claim read as unproven, a healthy box read as down, and the author
spent a diagnosis on curl, openssl, DNS and TLS before finding the runner. The documents' own
`<cmd>` vocabulary promises "a command that never reached a shell says 'didn't run' in its own third
face" — this path never reaches that face.

Four repos now carry the workaround (bodies hoisted into repo scripts the block presses — buAPI
`scripts/rfc047-*.sh` et al., 2cdfbe6), which works but means the proof a reader sees in the claim is
`bash scripts/x.sh` instead of the check itself.

**ACCEPTED (systemview-test, 2026-12-24)** — the problem is real, twice-measured, and it is this
repo's: the runner is `src/utils/hostCommand.js`, and the failure breaks this repo's own promise
that a command which never reached a shell says so on the block's third face. Nothing standing
designs it (the registry answers with proof SEMANTICS — RFC-075 — never the runner; store note
`x3lm` is this gap's own first measurement, recorded and never filed, which is exactly the
difference between a note and a gap). The four repos' hoisted-script workaround is the cost of
leaving it: the proof a reader sees is `bash scripts/x.sh` instead of the check itself.

## Design

**The body stops riding the typed line.** Today `runCommand` writes `scriptFor(command)` — one
line carrying the whole base64 payload — into the pty, where zsh's ZLE is reading it as keyboard
input and aborts past its buffer. The fix is to make the typed line CONSTANT-LENGTH and stream the
payload as STDIN to a running reader, which ZLE never sees:

1. `scriptFor` splits into a fixed wrapper and a payload. The wrapper types as one short line —
   same markers, same subshell, same exit discipline:
   `stty -echo; printf '\n__sv_cmd''_begin__\n'; ( eval "$(head -c <LEN> | base64 -d)" ); __svx=$?; printf '\n__sv_cmd''_exit:%s__\n' "$__svx"; exit $__svx`
   where `<LEN>` is the payload's exact byte count — the only part that varies, by digits.
2. `runCommand` writes the wrapper line, then writes the base64 payload as a second
   `transport.write` (chunked if large). By then the shell is EXECUTING `head -c`, so the bytes go
   to the command's stdin off the pty input queue — no line editor, no ceiling. `head -c` reading
   an exact count is what makes the handoff deterministic: the payload needs no terminator and
   nothing after it is consumed.
3. The second arm of the filer's claim becomes the FALLBACK face, not the common case: with the
   stdin ride there is no known ceiling left, but if a payload write itself fails, `runCommand`
   already finishes `{started:false, error}` — the block's third face ("didn't run") — and that
   path gains the length in its sentence so the face says what was refused.
4. Tests beside the mechanism: `scriptFor`'s split form unit-tested (wrapper constant-length for a
   10-char and a 10KB body; LEN exact); and the real-shell check — a pty running zsh, a body well
   past the measured 408-char failure, the transcript showing `__sv_cmd_begin__`, the output, and
   `exit:0` — which is the filer's own failing case replayed as the regression.
5. The four repos' hoisted scripts (buAPI `scripts/rfc047-*.sh` et al.) can come back inline once
   this lands — their claim folds show the check itself again. That un-hoisting is the owners' and
   is not this design's to schedule.

Files: `src/utils/hostCommand.js` (`scriptFor`, `runCommand`), `src/utils/hostCommand.test.js`.
Nothing changes at the transport, the markers, the trimming, or the resume path — the block face
machinery reads the same transcript it always read.

<claim id="c-a-long-command-runs-or-refuses-loudly" kind="behavioural">A command written in a cmd block runs when pressed whatever its body's length — or, if some real ceiling exists, the press refuses immediately and says so on the block's own face, never a silent never-ran that reads as a hang</claim>
