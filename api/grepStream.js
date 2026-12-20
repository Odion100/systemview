const { spawn } = require("child_process");

// ─── GREP WITHOUT SWALLOWING THE REPO ──────────────────────────────────────────────────────────
//
// `git grep` through `execFile` BUFFERS THE WHOLE ANSWER, and one matching line here can be a
// megabyte: `build/static/js/main.*.js` is a minified bundle on ONE line, and `.map` files are
// bigger. `-I` skips binaries, and a bundle is text — so searching a common word blew the 20MB
// buffer, `git()` answered `{ok:false, out:""}`, and the search reported NOTHING FOUND.
//
// THAT IS THE FAILURE WORTH NAMING: not that it broke, but that it broke into a confident lie. A
// search for "good" in a repo containing 84 of them said "nothing contains that text". Measured
// 2026-12-19 from his report — he typed `goo`, saw no rows, and asked whether he had imagined
// asking for the feature.
//
// So it STREAMS and cuts each line as it arrives: bounded memory whatever a line turns out to be,
// and the process is killed once the ceiling is reached rather than read to the end. An error is
// returned AS an error — exit 1 is git's "no matches" and is the only non-zero that means empty.
// WHAT A SEARCH IS NEVER LOOKING FOR. Generated output is not an answer: the source it was built
// from is in the same repo, so a hit here is always a duplicate of a hit he already has, wearing a
// path he cannot act on. Measured 2026-12-19 once the type chips made it visible — searching
// "callout" returned `.map 2` and `.css 1` alongside the real `.js 25`, every one of them under
// `build/`.
//
// NARROW ON PURPOSE, because "generated" is a guess and a wrong guess here hides real files:
//   - `*.map` is a SOURCE MAP. Nothing writes one by hand, in any project, ever.
//   - `build/static/` is create-react-app's output directory, which this repo commits.
// A pathspec that matches nothing costs nothing, so a project without either is unaffected.
const NEVER_SEARCHED = [":!*.map", ":!build/static", ":!build.next", ":!build.check"];

// HOW THE QUERY IS READ, and two of these three were decided by accident rather than chosen.
//
// CASE. The NAME half of this search lowercases both sides, and `markTerm` in the window highlights
// case-insensitively — only the CONTENT half was case-sensitive, because nothing passed `-i`. So
// `usestate` found 0 files out of 131 and the panel said "nothing contains that text". Measured
// 2026-12-19. That is the same confident lie the buffer bug made, reached by a different road, so
// insensitive is the default now and exactness is the thing you ask for.
//
// LITERAL. Nothing passed `-F` either, so the box has silently been a basic regular expression.
// Typing `textHits[` — on the way to `textHits[0]` — answers `fatal: brackets ([ ]) not balanced`
// and the search does not run at all. Literal is the default now; regex is `-P`, not `-E`, because
// on this build `-E` LOSES `\s` and `\b` (measured: `\bset\b` → 940 under the old default and `-P`,
// 0 under `-E`) while gaining only alternation.
const GREP_FLAGS = ({ matchCase, regex, wholeWord }) => [
  ...(matchCase ? [] : ["-i"]),
  ...(regex ? ["-P"] : ["-F"]),
  ...(wholeWord ? ["-w"] : []),
];

function gitGrepLines(
  cwd,
  query,
  {
    maxLines = 20000,
    maxLineChars = 400,
    matchCase = false,
    regex = false,
    wholeWord = false,
    deadlineMs = 15000,
  } = {},
) {
  return new Promise((resolve) => {
    const child = spawn(
      "git",
      [
        "grep",
        "-n",
        "-I",
        "--untracked",
        ...GREP_FLAGS({ matchCase, regex, wholeWord }),
        "-e",
        String(query),
        "--",
        ".",
        ...NEVER_SEARCHED,
      ],
      { cwd },
    );
    const lines = [];
    let rest = "";
    let truncated = false;
    let timedOut = false;
    let stderr = "";
    let done = false;
    // A DEADLINE, because `-i` on a very long line has no ceiling of its own. Case-insensitive
    // matching case-folds the buffer instead of taking git's fast literal path, and on a 24MB
    // single line that costs minutes: measured 2026-12-20, `-F` answered in 0s and `-i -F` was
    // still running at 45s on the same file. Every engine behaves the same way with `-i` (`-P`
    // and basic regex were both killed at 40s), so the cost is the fold, not the matcher — which
    // is why this is a deadline rather than a different flag. The partial answer is kept and
    // flagged; a searcher who gets 200 of 300 rows and is told so is better off than one whose
    // search never returns and whose machine is a core down until the process is found by hand.
    const deadline = setTimeout(() => {
      timedOut = true;
      truncated = true;
      try { child.kill("SIGKILL"); } catch {}
    }, deadlineMs);
    const finish = (error) => {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      resolve({ lines, truncated, timedOut, error: error || "" });
    };
    const take = (line) => {
      if (lines.length >= maxLines) {
        truncated = true;
        try { child.kill(); } catch {}
        return;
      }
      lines.push(line.length > maxLineChars ? line.slice(0, maxLineChars) : line);
    };
    child.stdout.on("data", (buf) => {
      rest += buf.toString("utf8");
      const parts = rest.split("\n");
      rest = parts.pop();
      // A line longer than the cut is thrown away past the cut rather than held — the whole reason
      // this streams is that `rest` must never be allowed to become the file.
      if (rest.length > maxLineChars * 4) rest = rest.slice(0, maxLineChars);
      for (const l of parts) if (l) take(l);
    });
    child.stderr.on("data", (b) => { if (stderr.length < 400) stderr += b.toString("utf8"); });
    child.on("error", (e) => finish(String(e.message || e)));
    child.on("close", (code) => {
      if (rest) take(rest);
      // 0 = matches, 1 = none (an answer, not a fault), anything else is a real failure. A kill we
      // asked for arrives as a null code and is not a failure either.
      if (code !== 0 && code !== 1 && code !== null && !truncated) return finish(stderr.trim() || `git grep exited ${code}`);
      finish("");
    });
  });
}

module.exports = { gitGrepLines, GREP_FLAGS };
