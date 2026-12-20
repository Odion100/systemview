// FIND AND REPLACE, ACROSS WHAT THE SEARCH ALREADY FOUND.
//
// His ask, after the filter caret opened onto nothing but more chips: *"You got things like find
// and replace. You got all kinds of things you could do."* The finding half already exists — the
// code search streams `git grep` and the panel knows exactly which files matched. What was missing
// is the other half, and the half that can destroy work, so it lives here rather than inline: the
// MATCHING is a pure function a suite can hold, and the writing is a thin shell around it.
//
// THE RULES IT HAS TO MATCH ARE THE SEARCH'S, not a second set. `git grep` is literal by default
// here with `-i` on and `-P` for regex (see grepStream.js), so the same three flags have to mean
// the same three things or the preview is a lie about what the write will do.

// A LITERAL QUERY IS A LITERAL QUERY, so every metacharacter is escaped. Typing `textHits[` into
// the box must replace `textHits[` and not throw, which is the exact bug the search had before `-F`
// became the default.
const escapeLiteral = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// WHOLE WORD ONLY WHERE IT MEANS ANYTHING. `\b` is defined against word characters, so wrapping a
// query that starts or ends with punctuation in `\b` silently matches nothing — `\bfoo(\b` can
// never fire. The flag is dropped on the edge that cannot carry it rather than refusing the search.
const wordWrapped = (body, query) => {
  const q = String(query);
  const lead = /^\w/.test(q) ? "\\b" : "";
  const tail = /\w$/.test(q) ? "\\b" : "";
  return `${lead}${body}${tail}`;
};

// THE ONE PLACE THE QUERY BECOMES A PATTERN. Everything above feeds this and nothing else builds
// one, so the preview and the write can never disagree about what matches.
const patternFor = (query, { matchCase = false, regex = false, wholeWord = false } = {}) => {
  const body = regex ? String(query) : escapeLiteral(query);
  const src = wholeWord ? wordWrapped(body, query) : body;
  return new RegExp(src, matchCase ? "g" : "gi");
};

// WHAT ONE FILE WOULD BECOME — pure, and the whole reason this module exists. Returns the new text
// and how many times it changed, so a caller can show a count before anything is written and can
// skip a file whose count is zero rather than rewriting it byte-identically (which would dirty the
// git status of files nobody touched).
const planFile = (text, query, replacement, flags = {}) => {
  const src = String(text == null ? "" : text);
  if (!String(query || "")) return { count: 0, out: src };
  let re;
  try {
    re = patternFor(query, flags);
  } catch (e) {
    return { count: 0, out: src, error: String((e && e.message) || e) };
  }
  let count = 0;
  const out = src.replace(re, (...args) => {
    count += 1;
    // `$1` and friends work in regex mode because the caller asked for a regex; in literal mode the
    // replacement is literal too, so a `$` in it is a `$`.
    if (!flags.regex) return String(replacement == null ? "" : replacement);
    const m = args.slice(0, -2);
    return String(replacement == null ? "" : replacement).replace(/\$(\d)/g, (_, d) => m[Number(d)] ?? "");
  });
  return { count, out };
};

// THE RUN ACROSS MANY FILES. `apply` defaults to FALSE — a caller has to say it means it, because
// the same call shape is what draws the preview, and a preview that could write by omission is a
// footgun pointed at a repo.
async function replaceInFiles(
  { readFile, writeFile },
  projectCode,
  { paths = [], query, replacement = "", apply = false, root, matchCase, regex, wholeWord, maxFiles = 500 } = {},
) {
  if (!String(query || "").trim()) return { ok: false, error: "nothing to find", files: [] };
  try {
    patternFor(query, { matchCase, regex, wholeWord });
  } catch (e) {
    return { ok: false, error: `that pattern does not compile: ${String((e && e.message) || e)}`, files: [] };
  }
  const list = [...new Set(paths)].slice(0, maxFiles);
  const files = [];
  let total = 0;
  for (const rel of list) {
    const got = await readFile(projectCode, { path: rel, root });
    if (!got || got.ok === false) {
      files.push({ path: rel, count: 0, error: (got && got.error) || "could not be read" });
      continue;
    }
    const { count, out, error } = planFile(got.content, query, replacement, { matchCase, regex, wholeWord });
    if (error) {
      files.push({ path: rel, count: 0, error });
      continue;
    }
    if (!count) continue;
    total += count;
    if (!apply) {
      files.push({ path: rel, count });
      continue;
    }
    const wrote = await writeFile(projectCode, { path: rel, content: out, root });
    files.push(wrote && wrote.ok === false ? { path: rel, count, error: wrote.error } : { path: rel, count, written: true });
  }
  return {
    ok: true,
    applied: !!apply,
    files,
    total,
    // SAID OUT LOUD RATHER THAN TRUNCATED SILENTLY — the same posture the search's line ceiling takes.
    capped: paths.length > list.length ? paths.length - list.length : 0,
  };
}

module.exports = { replaceInFiles, planFile, patternFor, escapeLiteral };
