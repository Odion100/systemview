import React, { useEffect, useState } from "react";
import { listJobs, saveJob, hasHostJobs } from "../../../utils/hostJobs";
import "./JobsSection.scss";

// THE AIM is a job's opening sentence — the first real line of its document past the front matter
// and any heading scaffolding. The jobs listing shows an agent exactly this, so one reader of the
// document reads the same words here. Ported from AgentProfile so the two surfaces never drift.
const aimOf = (job = {}) => {
  const raw = String(job.doc || "");
  const body = /^\s*---\s*\n/.test(raw)
    ? (() => {
        const end = raw.indexOf("\n---", raw.indexOf("\n") + 1);
        return end === -1 ? raw : raw.slice(end + 4);
      })()
    : raw;
  const lines = body.split("\n").map((l) => l.trim());
  const scaffolding = (l) => !l || l.startsWith("#") || /^[-*>|]/.test(l) || l.startsWith("```");
  let i = lines.findIndex((l) => !scaffolding(l));
  if (i === -1) return "(no aim stated — its document opens with no sentence)";
  const para = [];
  for (; i < lines.length && !scaffolding(lines[i]); i += 1) para.push(lines[i]);
  const one = para.join(" ").replace(/[*_`]/g, "");
  const cut = one.search(/[.!?](\s|$)/);
  const said = cut > 0 ? one.slice(0, cut + 1) : one;
  return said.length > 200 ? said.slice(0, 199).trimEnd() + "…" : said;
};

// THE SHAPE OF A JOB, not a job — every heading a reader has to find at 3am. `requires:` is front
// matter because that is the only place the harness reads it from; leaving it out ships a job
// un-assignable. What is seeded is the SHAPE; `job-authoring` is what fills it in well.
const seedJobDoc = (id) =>
  [
    "---",
    "requires: []",
    "optional: []",
    "---",
    "",
    `# ${id}`,
    "",
    "One sentence: what this produces, and for whom. A job hands over a DELIVERABLE — if it only",
    "changes something and leaves no artifact, it is a skill, not a job.",
    "",
    "## Running this job",
    "",
    "**The worklist is how this job starts, advances and finishes.** A job may run with nobody",
    "watching, so the list is the only thing that says it was executed rather than merely named.",
    "",
    `1. **Before step 1**, put your plan on the worklist with \`source: "job:${id}"\`.`,
    "2. **Mark one active** as you reach it and **done** as you finish it.",
    "3. **Every item is work you do.** Human confirmation is not on it.",
    "4. **If you stop early, leave the list where it stopped.** Do not tidy it.",
    "",
    "## 1 · The aim",
    "",
    "## 2 · What it must be given",
    "",
    "List each input above and say here what it is for. `requires:` must be supplied — a missing",
    "one is a refusal, not a guess. `optional:` may be supplied, and a blank one refuses nothing.",
    "",
    "## 3 · The procedure",
    "",
    "## 4 · The handover",
    "",
    "What a third party can check without asking the agent anything.",
    "",
    "## 5 · The bounds",
    "",
    "**Never:**",
    "",
    "**When unsure** — say what to do instead of stopping.",
    "",
    "## 6 · The report",
    "",
  ].join("\n");

// JOBS BOARD for the agent-definition dossier — LIST, OPEN, CREATE only. A job's run history and
// ratings are per-agent CONTEXT, not definition, so they live on the context surface, not here.
export default function JobsSection({ onOpenDoc }) {
  const [jobs, setJobs] = useState([]);
  const [newName, setNewName] = useState(null); // null = not naming; "" or text = inline input open
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const list = await listJobs();
      if (live) setJobs(Array.isArray(list) ? list : []);
    })();
    return () => {
      live = false;
    };
  }, []);

  const canOpen = typeof onOpenDoc === "function";

  // A JOB OPENS IN THE RIGHT PANEL exactly as an agent doc or a skill does — the caller lifts it and
  // renders it as the markdown file it is. Same payload AgentProfile passes, so both open identically.
  const openJob = (j) => {
    if (!canOpen) return;
    onOpenDoc({
      kind: "job",
      jobId: j.id,
      path: j.dir ? `${j.dir}/job.md` : "",
      label: j.name && j.name !== j.id ? `${j.name} (${j.id})` : j.id,
      text: j.doc || "",
      orig: j.doc || "",
    });
  };

  const createJob = async () => {
    const slug = String(newName || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!slug) {
      setErr("A job id is lowercase letters, digits and dashes.");
      return;
    }
    const r = await saveJob({ id: slug, doc: seedJobDoc(slug) });
    // THE HOST'S OWN WORDS, not a guess at them — `jobs.save` refuses an empty document by name.
    if (r && r.error) {
      setErr(`The job was not written: ${r.error}`);
      return;
    }
    setErr("");
    setNewName(null);
    const list = await listJobs();
    setJobs(Array.isArray(list) ? list : []);
    const made = (Array.isArray(list) ? list : []).find((j) => j.id === slug);
    if (made) openJob(made);
  };

  // ABSENCE AND BLINDNESS ARE DIFFERENT SENTENCES. A surface without the `jobs:read` grant cannot
  // SEE whether jobs exist — that is not an empty list, and saying "no jobs" would be a lie.
  if (!hasHostJobs()) {
    return (
      <div className="tsb-jobs">
        <div className="tsb__quiet">
          This surface cannot see jobs — the shell has not granted it <code>jobs:read</code>.
        </div>
      </div>
    );
  }

  return (
    <div className="tsb-jobs">
      <div className="tsb__hint">
        A job is a <b>skill with the job parts</b>, and it is <b>not injected</b> — it runs only when
        something names it. It lives at <code>~/.autobot/jobs/&lt;id&gt;/</code>, belongs to no agent,
        and declares what it <b>must be given</b>. Written by an agent following <code>job-authoring</code>.
      </div>

      <div className="tsb-jobs__list">
        {jobs.map((j) => (
          <div className={`tsb-jobs__row${j.enabled === false ? " tsb-jobs__row--off" : ""}`} key={j.id}>
            <div className="tsb-jobs__main">
              <span className="tsb-jobs__name">{j.name || j.id}</span>
              <span className="tsb-jobs__id">{j.id}</span>
              {(j.requires || []).length ? (
                <span className="tsb-jobs__needs">needs {(j.requires || []).join(", ")}</span>
              ) : (
                <span className="tsb-jobs__needs tsb-jobs__needs--none">declares no inputs</span>
              )}
              {j.enabled === false && <span className="tsb-jobs__flag">parked</span>}
              {/* OPEN is its own gesture — the arrow lifts the whole document into the side panel,
                  where every other doc on this surface opens. */}
              <button
                type="button"
                className="tsb__tick-open tsb-jobs__open"
                title="Read the whole job document"
                disabled={!canOpen}
                onClick={() => openJob(j)}
              >
                ›
              </button>
            </div>
            <div className="tsb-jobs__aim">{aimOf(j)}</div>
          </div>
        ))}
      </div>

      {!jobs.length && <div className="tsb__quiet">No jobs exist yet. One is written with you by job-authoring.</div>}

      {err && <div className="tsb__err">{err}</div>}

      {newName === null ? (
        <button type="button" className="tsb__btn tsb-jobs__new" onClick={() => { setErr(""); setNewName(""); }}>
          ＋ new job
        </button>
      ) : (
        <div className="tsb-jobs__newrow">
          <input
            autoFocus
            placeholder="job id — lowercase, dashes for spaces"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") { setNewName(null); setErr(""); }
              if (e.key === "Enter") createJob();
            }}
          />
          <button type="button" className="tsb__btn tsb__btn--go" onClick={createJob}>create</button>
          <button type="button" className="tsb__btn" onClick={() => { setNewName(null); setErr(""); }}>cancel</button>
        </div>
      )}
    </div>
  );
}
