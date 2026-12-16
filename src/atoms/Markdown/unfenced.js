import { tagsToFences } from "../../shared/tagGrammar";

// A FENCED BLOCK IS A QUOTATION, NOT A DECLARATION — one definition, because three line scanners
// need it and two of them had their own copy.
//
// It was learned the hard way by `objectives.js`: the first real arc document also EXPLAINED the
// vocabulary, so it carried a ```markdown example of an `::objective` — and the line scan counted
// the example. `::progress` read 8 where `::timeline` read 7. `claims.js` carried the identical
// four lines, and `facilitation.js`'s approval scan carried none at all, which is why a document
// teaching `:::approval` inside a fence would have read as a document holding a decision. This
// repo's RFCs quote their own vocabulary constantly, so that is not a hypothetical.
//
// BLANKED, NEVER REMOVED, and that is the whole reason this is not a filter: a press writes back by
// LINE NUMBER, so every line has to stay exactly where it was. The fenced lines keep their
// newlines and lose their content.
// AND A BLOCK IS WRITTEN EITHER WAY — `::claim[…]{…}` or `<claim …>…</claim>`. The window converts
// tags to fences before it renders, so anything scanning the SOURCE has to do the same or it sees
// only the fenced half. Measured on RFC-073: 50 claims as tags, 6 as fences — the rendered document
// counted 56 and the dashboard counted 6. Four scanners had the bug (claims, objectives, decisions,
// facilitation, owed), so it is done HERE, where none of them can miss it.
//
// The conversion is line-for-line, which is what makes it safe beside the blank-never-remove rule
// above: checked across 42 documents carrying tags, zero changed their line count.
const FENCED = /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm;

export const unfenced = (src) =>
  tagsToFences(String(src || "")).replace(FENCED, (m) => m.replace(/[^\n]/g, ""));

export default unfenced;
