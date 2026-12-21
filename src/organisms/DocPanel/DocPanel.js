import React, { useRef, useState } from "react";
import "./styles.scss";
import CodeEditor from "../../atoms/CodeView/CodeEditor";
import Markdown from "../../atoms/Markdown/Markdown";
import { InDocumentProvider } from "../../atoms/Markdown/context";
import { useAppDark } from "../../atoms/appTheme";
import CodePane from "../CodePane/CodePane";

const clampW = (v) => Math.min(60, Math.max(20, v));

// THE DOC PANEL. His design: the agents page follows the same three-panel pattern as
// Specs — nav on the left, the profile+context in the middle, and the RIGHT panel is where the
// documents open for editing. Click a doc (or a skill — a skill IS a doc) in the profile and it
// lands here, on the real machinery: CodeMirror to edit, the Markdown renderer to preview —
// not a bare textarea.
// WHERE THE PANEL SITS DECIDES HOW WIDE IT WANTS TO BE, and it is NOT one number for the window.
//
// As the window's right-hand panel, 34% of a full-width row is a reading column beside a page. In
// the reports inbox it is one half of a tile, and 34% of that is ~260px — a gutter, not something
// you can read a report in. His instruction for the inbox was explicit: *"Half the page can be your
// panel. to pull in the report."* So the share is a prop.
//
// AND THE REMEMBERED WIDTH IS KEYED BY PLACE for the same reason. One key meant dragging the
// inbox's reader wider also widened the window's side panel on every other page — two panels with
// different jobs fighting over one number, and the loser silently changes width on a surface
// nobody was touching.
const DocPanel = ({ doc, onChange, onSave, onClose, saving = false, share = 34, widthKey = "sv.docPanel.w" }) => {
  const [dark] = useAppDark();
  // Non-markdown files (the raw definition JSON) have no meaningful preview — edit only.
  const md = !doc || !doc.language || doc.language === "markdown";
  // Preview first (his call): you open a doc to READ it; edit is the deliberate second step.
  const [mode, setMode] = useState(md ? "preview" : "edit"); // "preview" | "edit"
  // Resizable by its left edge — % of the row, persisted, same clamp discipline as the other panels.
  const [w, setW] = useState(() => {
    const v = parseFloat(localStorage.getItem(widthKey));
    return isNaN(v) ? clampW(share) : clampW(v);
  });
  const panelRef = useRef(null);
  const startResize = (e) => {
    e.preventDefault();
    const row = panelRef.current && panelRef.current.parentElement;
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const move = (ev) => setW(clampW(((rect.right - ev.clientX) / rect.width) * 100));
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      setW((cur) => {
        localStorage.setItem(widthKey, String(cur));
        return cur;
      });
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };
  if (!doc) return null;
  const dirty = doc.text !== doc.orig;

  return (
    <div
      className="doc-panel"
      data-sv="doc-panel"
      ref={panelRef}
      style={{ flex: `0 0 ${w}%`, maxWidth: `${w}%` }}
    >
      <div className="doc-panel__resize" title="Drag to resize" onMouseDown={startResize} />
      <div className="doc-panel__head">
        <div className="doc-panel__title">
          <span className="doc-panel__label">{doc.label}</span>
          <span className="doc-panel__load">
            {doc.kind === "job"
              ? // A JOB IS NOT LOADED BY ANYBODY — that is what makes it a job. Saying "loads on
                // demand" would put it in the skills' category, and the whole divide is that a
                // skill is advertised to be CHOSEN while a job is only ever GIVEN.
                "never injected · given by a hook or by name · read-only"
              : doc.kind === "skill"
              ? // READ-ONLY IS SAID HERE, at the top, before anyone reads a line and plans an edit.
                // The body below is whole and unclipped — a skill you can't change is still the
                // clearest statement of what's in the kit — but there is no save control at all.
                doc.readOnly
                ? "loads on demand · read-only"
                : "loads on demand"
              : doc.kind === "def"
              ? "the definition on disk"
              : doc.kind === "file"
              ? // A code file opened from a chip is not context anybody loads — saying "loaded every
                // session" about it would be a confident lie in the one place that labels cost.
                "a file in the codebase"
              : "loaded every session"}
          </span>
        </div>
        <div className="doc-panel__actions">
          {doc.kind !== "file" && (
            <button
              className={`doc-panel__mode${mode === "edit" ? " doc-panel__mode--on" : ""}`}
              onClick={() => setMode("edit")}
              title={doc.readOnly ? "read the file as written — front matter and all; it cannot be changed from here" : undefined}
            >
              {/* The same pane, honestly named: on a read-only doc it is the SOURCE, not an edit. */}
              {doc.readOnly ? "source" : "edit"}
            </button>
          )}
          {md && doc.kind !== "file" && (
            <button
              className={`doc-panel__mode${mode === "preview" ? " doc-panel__mode--on" : ""}`}
              onClick={() => setMode("preview")}
            >
              preview
            </button>
          )}
          <button className="doc-panel__close" title="Close" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
      <div className="doc-panel__where">{doc.where}</div>
      <div className="doc-panel__body">
        {/* A CODE FILE IS *CodePane*'s JOB. I wrote a second, worse file viewer here — it decided
            "markdown" from `doc.language` alone, so a file that arrived without one rendered as
            markdown and every code document looked insane. CodePane already answers all of it:
            images, markdown preview, diffs, hunk staging, search, save. His rule, and he is right:
            one component, used in both places, not two that drift. */}
        {doc.kind === "file" ? (
          <CodePane file={{ projectCode: doc.projectCode, serviceId: doc.serviceId || null, path: doc.path, language: doc.language }} onClose={onClose} />
        ) : mode === "edit" || !md ? (
          <CodeEditor value={doc.text} language={doc.language || "markdown"} dark={dark} onChange={onChange} readOnly={!!doc.readOnly} />
        ) : (
          <div className="doc-panel__preview">
            {/* A DOCUMENT BEING READ — a reference inside it opens the next one beside it. */}
            <InDocumentProvider>
              <Markdown dark={dark}>{doc.text}</Markdown>
            </InDocumentProvider>
          </div>
        )}
      </div>
      {/* No save control on a read-only doc — the harness refuses the write, and offering a button
          that will be refused is dishonest. The editor above is read-only too, so it can't go dirty. */}
      {dirty && !doc.readOnly && (
        <div className="doc-panel__foot">
          <button className="doc-panel__save" onClick={onSave} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button className="doc-panel__revert" onClick={() => onChange(doc.orig)}>
            Revert
          </button>
        </div>
      )}
    </div>
  );
};

export default DocPanel;
