import { getAgent } from "../../../utils/hub";
import { openAddress } from "../openRef";

// RFC-085 slice 4 — ONE press behind every provenance chip, however many card variations draw one.
//
// A `docs=` element is a corpus address: the hub resolves it (api/corpusAddress.js — literal
// heading, fence-aware, refusals a human can read) and the file opens AT the heading's line
// through the one opener every reference chip uses. A `from=` element is a registered-document
// address (`RFC-078`, `buAPI:G-91` — project code case-sensitive): the registry row answers with
// the path and project, and the document opens where documents open.
//
// A refusal is SURFACED, never swallowed: the chip's press hands back the sentence, and the chip
// shows it. And the caveat rides the chip, not the press: resolution proves REACH, not truth —
// a resolving address can still front stale prose (the design's stale-content caveat).

export const STALE_CAVEAT = "opens what documents it — resolution proves reach, not freshness";

export async function pressDocsAddress(address) {
  const agent = getAgent();
  if (!agent || !agent.corpusAddress) return { ok: false, refusal: "the hub has no corpusAddress door (old hub?)" };
  const r = await Promise.resolve(agent.corpusAddress({ address })).catch((e) => ({ ok: false, refusal: String(e && e.message) }));
  if (!r || !r.ok) return { ok: false, refusal: (r && r.refusal) || "unresolved" };
  openAddress({ path: r.path, machine: true, language: "markdown", lines: r.line ? [r.line, r.line] : null });
  return { ok: true };
}

export async function pressFromAddress(ref) {
  const agent = getAgent();
  if (!agent || !agent.documentsRegistry) return { ok: false, refusal: "the hub has no registry door" };
  const s = String(ref || "").trim();
  // `buAPI:G-91` — the project half is informative; ids are globally unique so the id alone finds
  // the row, and a wrong-cased project half cannot hide a real document.
  const id = s.includes(":") ? s.split(":").pop() : s;
  const rows = await Promise.resolve(agent.documentsRegistry({})).catch(() => []);
  const row = (Array.isArray(rows) ? rows : []).find((r) => r && String(r.id) === id);
  if (!row || !row.path) return { ok: false, refusal: `no registered document ${s}` };
  openAddress({ projectCode: row.projectCode || row.project, path: row.path, language: "markdown" });
  return { ok: true };
}

// The one entry the cards call: kind is "docs" | "from".
export function pressProvenance(kind, value) {
  return kind === "docs" ? pressDocsAddress(value) : pressFromAddress(value);
}
