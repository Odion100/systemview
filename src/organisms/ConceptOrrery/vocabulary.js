// THE VOCABULARY THE DIAL DRAWS WITH — verbs, and where each of the thirteen fields is rendered.
//
// `verb=` carries only DIRECTION in the grammar (`is-a` up, `has-part` down, the lateral set
// sideways), so direction is what the edge's drawing carries: an UP edge and a DOWN edge between
// the same two nodes must not look the same, because reversing one of them is the mistake the
// grammar spends a whole chapter on ("a proxy is NOT an is-a").
//
// An unknown verb is not a failure. The lateral set is extensible in the meta-ontology, so a verb
// this table has never met still draws — as a lateral, named — rather than vanishing.
export const VERBS = {
  "is-a": { axis: "up", tone: "kin", reads: "is a kind of" },
  "kind-of": { axis: "up", tone: "kin", reads: "is a kind of" },
  "has-part": { axis: "down", tone: "part", reads: "has part" },
  "governed-by": { axis: "lateral", tone: "govern", reads: "is governed by" },
  "applies-to": { axis: "lateral", tone: "govern", reads: "applies to" },
  uses: { axis: "lateral", tone: "call", reads: "reaches for" },
  "loaded-by": { axis: "lateral", tone: "call", reads: "is loaded by" },
  "opened-by": { axis: "lateral", tone: "call", reads: "is opened by" },
  "proved-by": { axis: "lateral", tone: "call", reads: "is proved by" },
  mirrors: { axis: "both", tone: "mirror", reads: "mirrors" },
  proxies: { axis: "lateral", tone: "proxy", reads: "proxies" },
  "proxied-by": { axis: "lateral", tone: "proxy", reads: "is proxied by" },
  mentions: { axis: "lateral", tone: "weak", reads: "mentions" },
  // `ref` IS THE LEGACY SPELLING AND IT STAYS. A `<uses ref=…>` leaf now builds an edge whose verb
  // is `uses` — the word the author wrote — but a stored row or an older record may still carry
  // `ref`, and a verb this table has never met would draw as an unnamed lateral. Resolving it
  // costs one line; dropping it would silently reclassify old data.
  ref: { axis: "lateral", tone: "weak", reads: "references (untyped)" },
};

export const verbOf = (verb) => VERBS[verb] || { axis: "lateral", tone: "lateral", reads: verb };

// THE RANK A VERB SORTS AT, so a concept's edges read in the grammar's own order — up first, then
// down, then the laterals — instead of in whatever order an author happened to type them.
const AXIS_RANK = { up: 0, down: 1, both: 2, lateral: 3 };
export const verbRank = (verb) => AXIS_RANK[verbOf(verb).axis];

// THE FIELD RING — six fields a node wears as a ring of arc segments around itself, LIT when the
// field carries something and FAINT when it is empty.
//
// The faint segment is the whole point and it is the answer to "is this all the possibilities that
// can show?": an empty field still draws, so a concept with no provenance is visibly a concept
// MISSING provenance rather than a concept the surface declined to ask about. The door ships
// `fields` for exactly this reason — "a field that exists and is empty can still be shown as
// existing."
export const RING_FIELDS = [
  { key: "why", label: "Why", note: "operational intent" },
  { key: "docs", label: "docs", note: "what documents it" },
  { key: "from", label: "from", note: "what decided it" },
  { key: "uses", label: "uses", note: "untyped references" },
  { key: "aliases", label: "aliases", note: "other names for one door" },
  { key: "observations", label: "observations", note: "notes filed against it" },
];

export const fieldCount = (node, key) => {
  const v = node ? node[key] : null;
  if (Array.isArray(v)) return v.length;
  return v === null || v === undefined || v === "" ? 0 : 1;
};

// WHERE EVERY FIELD THE DOOR SHIPS IS DRAWN. Rendered as a legend, so the surface declares its own
// coverage instead of leaving him to guess which of the thirteen it decided to show.
export const FIELD_HOME = {
  id: "the address, under the label",
  scope: "which ring the concept sits on",
  label: "the node's name",
  body: "the bloom's prose",
  why: "marked in the bloom · field ring",
  docs: "field ring · bloom chip, each address listed",
  from: "field ring · bloom chip, each decision listed",
  uses: "field ring · drawn as dotted untyped edges",
  aliases: "field ring · 'also answers to' in the bloom, and searchable",
  relations: "every edge on the dial, verb by verb",
  observations: "field ring · bloom chip, each note id listed",
  at: "the age beside the home file",
  home: "the file named in the bloom",
};

export const AGES = [
  [60e3, "just now"],
  [3600e3, (ms) => `${Math.round(ms / 60e3)}m ago`],
  [86400e3, (ms) => `${Math.round(ms / 3600e3)}h ago`],
  [2592000e3, (ms) => `${Math.round(ms / 86400e3)}d ago`],
];

export function age(at) {
  const t = Number(at);
  if (!t) return "";
  const ms = Date.now() - t;
  if (ms < 0) return "ahead of the clock";
  for (const [limit, how] of AGES) if (ms < limit) return typeof how === "function" ? how(ms) : how;
  return `${Math.round(ms / 2592000e3)}mo ago`;
}
