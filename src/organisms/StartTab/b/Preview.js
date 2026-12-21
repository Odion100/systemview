import React, { useEffect, useRef, useState } from "react";
import { resolveRef } from "../../../utils/resolveRef";
import { hostFiles } from "../../../utils/hostFiles";
import { iconFor } from "../../../utils/fileIcons";
import "./preview.scss";

// THE FILE UNDER THE SELECTION — what the right-hand half of the navigator is for.
//
// HIS ASK, 2026-12-21: *"you can make the file navigator have a [preview] on the right. It has
// plenty of space… you can have a preview when you select on the file, because you can select on the
// file as well. You got to click Open or double click it. So when you select on the file in the file
// walker, can we get a file preview on the right?"*
//
// THE GAP IT CLOSES IS SPECIFIC. Selecting is already a distinct state here — a folder is WALKED on
// one press, a file is only SELECTED, because *"opening a tab is the irreversible half."* So the
// navigator had a state that did nothing: the row went blue, the footer printed an address, and
// finding out whether it was the file you meant still cost a tab.
//
// IT READS ON A SETTLE, NOT ON EVERY SELECTION. Holding ArrowDown through a column of eighty files
// would otherwise be eighty reads of eighty files; 160ms of stillness is the difference between
// walking a list and asking about one.
//
// AND IT NEVER SPECULATES. A read that failed says so and names the address — it does not render an
// empty pane, because an empty pane and an empty file look identical and only one of them is true.

const LINES = 400;
const CHARS = 60000;

export default function Preview({ address, hint = "", openable }) {
  const [state, setState] = useState({ at: "", reading: false, text: "", err: "", where: "" });
  const ticket = useRef(0);

  useEffect(() => {
    const at = String(address || "");
    const t = ++ticket.current;
    // A FOLDER, A PROJECT ROW, OR NOTHING SELECTED has no file to show — and that is not an error.
    if (!at || !openable) {
      setState({ at: "", reading: false, text: "", err: "", where: "" });
      return undefined;
    }
    setState((s) => ({ ...s, at, reading: true, err: "" }));
    const timer = setTimeout(async () => {
      try {
        // THE SAME RESOLVER EVERY WRITTEN PATH GOES THROUGH. The navigator walks the machine as well
        // as one project, so the address may be absolute, project-relative, or a recent — and the hub
        // holds the only root map. Resolving it here rather than guessing is what keeps this pane from
        // becoming a second, worse answer about where a path points.
        const ref = await resolveRef(at, hint);
        if (ticket.current !== t) return;
        if (!ref || !ref.path) throw new Error(`nothing here resolves ${at}`);
        const f = await hostFiles(ref.projectCode).readFile({ path: ref.path });
        if (ticket.current !== t) return;
        const raw = String((f && f.content) != null ? f.content : "");
        const cut = raw.length > CHARS ? `${raw.slice(0, CHARS)}\n…` : raw;
        const lines = cut.split("\n");
        setState({
          at,
          reading: false,
          err: "",
          where: ref.projectCode || "",
          text: lines.length > LINES ? `${lines.slice(0, LINES).join("\n")}\n…` : cut,
        });
      } catch (e) {
        if (ticket.current !== t) return;
        setState({ at, reading: false, text: "", where: "", err: String((e && e.message) || e) });
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [address, hint, openable]);

  const { glyph, kind } = iconFor(address || "");
  const name = String(address || "").slice(String(address || "").lastIndexOf("/") + 1);

  return (
    <aside className="start-b__preview" aria-label="What is selected">
      {!address || !openable ? (
        // THE RESTING SENTENCE SAYS WHAT WOULD FILL THIS, rather than sitting blank. A blank half-pane
        // reads as a surface that is broken; a sentence reads as one that is waiting.
        <div className="start-b__pvquiet">
          {address ? "A folder — walk into it, or select a file to see it here." : "Select a file and it shows up here."}
        </div>
      ) : (
        <>
          <div className="start-b__pvhead">
            <span className={`start-b__pvicon start-b__pvicon--${kind}`} aria-hidden="true">
              {kind === "img" ? <img src={glyph} alt="" /> : glyph}
            </span>
            <span className="start-b__pvname" title={address}>
              {name}
            </span>
            {state.where ? <span className="start-b__pvwhere">{state.where}</span> : null}
          </div>
          {state.reading || state.at !== address ? (
            <div className="start-b__pvquiet">reading…</div>
          ) : state.err ? (
            // ABSENCE STATED, WITH THE ADDRESS IN IT. "Could not read" with no address is a sentence
            // nobody can act on.
            <div className="start-b__pverr">
              {state.err}
              <div className="start-b__pvaddr">{address}</div>
            </div>
          ) : !state.text ? (
            // AN EMPTY FILE IS A FACT, and it has to read differently from a read that never landed.
            <div className="start-b__pvquiet">This file is empty.</div>
          ) : (
            <pre className="start-b__pvbody">
              <code>{state.text}</code>
            </pre>
          )}
        </>
      )}
    </aside>
  );
}
