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

// WHAT THE FILE IS, BEFORE DECIDING HOW TO SHOW IT.
//
// His correction, 2026-12-21: *"in the file preview you didn't think I want to look at media files?
// Obviously one of the things I want to look at in file previews is media files… you should be able
// to display multiple different kinds of file formats."*
//
// THE FIRST BUILD ASSUMED TEXT, which is worse than it sounds: `readFile` hands back a PNG's bytes AS
// A STRING, so a picture rendered as a screenful of mojibake rather than as a picture or as an honest
// refusal. The bytes never had to travel that way — the hub already serves repo files and machine
// files raw, with a real content type, at /sv-file and /sv-machine. The code pane has pointed an
// <img> at that door for months; this pane just does the same for four kinds instead of one.
const KINDS = [
  ["image", /\.(png|apng|jpe?g|gif|webp|svg|ico|bmp|avif|tiff?)$/i],
  ["video", /\.(mp4|m4v|webm|mov|ogv)$/i],
  ["audio", /\.(mp3|wav|m4a|aac|oga|ogg|flac)$/i],
  ["pdf", /\.pdf$/i],
  // NOT TEXT AND NOT SHOWABLE EITHER. Named explicitly so the pane can SAY what it is holding rather
  // than printing an archive's first kilobyte as characters — the failure this list exists to stop.
  ["opaque", /\.(zip|t(ar|gz)|gz|bz2|7z|rar|woff2?|ttf|otf|eot|exe|dll|dylib|so|o|a|node|wasm|class|jar|sqlite3?|db|bin|dat|pyc|DS_Store)$/i],
];

export const kindOf = (path) => {
  for (const [kind, re] of KINDS) if (re.test(String(path || ""))) return kind;
  return "text";
};

// THE BYTE DOOR, ADDRESSED BY PROJECT WHERE THERE IS ONE. This strip walks the machine as well as one
// repo, so a file outside every project is legitimate here and goes through the machine door instead
// — the same split /sv-file and /sv-machine already make on the hub's side.
const srcFor = (ref, at) =>
  ref && ref.projectCode
    ? `/sv-file/${encodeURIComponent(ref.projectCode)}?path=${encodeURIComponent(ref.path)}`
    : `/sv-machine?path=${encodeURIComponent(at)}`;

export default function Preview({ address, hint = "", openable }) {
  const [state, setState] = useState({ at: "", kind: "", reading: false, text: "", err: "", where: "", src: "" });
  const ticket = useRef(0);

  useEffect(() => {
    const at = String(address || "");
    const t = ++ticket.current;
    // A FOLDER, A PROJECT ROW, OR NOTHING SELECTED has no file to show — and that is not an error.
    if (!at || !openable) {
      setState({ at: "", kind: "", reading: false, text: "", err: "", where: "", src: "" });
      return undefined;
    }
    setState((s) => ({ ...s, at, reading: true, err: "" }));
    const timer = setTimeout(async () => {
      try {
        const kind = kindOf(at);

        // AN ARCHIVE OR A FONT IS A FACT, NOT A FAILURE. Nothing is fetched for it at all.
        if (kind === "opaque") {
          setState({ at, kind, reading: false, text: "", err: "", where: "", src: "" });
          return;
        }
        // THE SAME RESOLVER EVERY WRITTEN PATH GOES THROUGH. The navigator walks the machine as well
        // as one project, so the address may be absolute, project-relative, or a recent — and the hub
        // holds the only root map. Resolving it here rather than guessing is what keeps this pane from
        // becoming a second, worse answer about where a path points.
        const ref = await resolveRef(at, hint);
        if (ticket.current !== t) return;
        if (!ref || !ref.path) throw new Error(`nothing here resolves ${at}`);
        // MEDIA IS POINTED AT, NEVER READ. No bytes through the service call, no base64, and the
        // browser decodes it the way it decodes any other resource.
        if (kind !== "text") {
          setState({ at, kind, reading: false, text: "", err: "", where: ref.projectCode || "", src: srcFor(ref, at) });
          return;
        }

        const f = await hostFiles(ref.projectCode).readFile({ path: ref.path });
        if (ticket.current !== t) return;
        const raw = String((f && f.content) != null ? f.content : "");
        const cut = raw.length > CHARS ? `${raw.slice(0, CHARS)}\n…` : raw;
        const lines = cut.split("\n");
        setState({
          at,
          kind,
          src: "",
          reading: false,
          err: "",
          where: ref.projectCode || "",
          text: lines.length > LINES ? `${lines.slice(0, LINES).join("\n")}\n…` : cut,
        });
      } catch (e) {
        if (ticket.current !== t) return;
        setState({ at, kind: kindOf(at), src: "", reading: false, text: "", where: "", err: String((e && e.message) || e) });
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
          ) : state.kind === "image" ? (
            <div className="start-b__pvmedia">
              {/* The alt is the address rather than a description, because nobody can describe a file
                  they have not opened — and a wrong description is worse than the path. */}
              <img className="start-b__pvimg" src={state.src} alt={address} />
            </div>
          ) : state.kind === "video" ? (
            <div className="start-b__pvmedia">
              {/* NO AUTOPLAY. A preview that starts making noise because a row was selected is a
                  surface taking an action nobody asked for. `preload="metadata"` gets the poster
                  frame and the duration without pulling the whole file down the wire. */}
              <video className="start-b__pvvideo" src={state.src} controls preload="metadata" />
            </div>
          ) : state.kind === "audio" ? (
            <div className="start-b__pvmedia">
              <audio className="start-b__pvaudio" src={state.src} controls preload="metadata" />
            </div>
          ) : state.kind === "pdf" ? (
            // THE BROWSER'S OWN PDF VIEWER, through the same byte door. An <object> degrades to its
            // children, so a renderer that cannot show one says so instead of drawing a grey box.
            <object className="start-b__pvpdf" data={state.src} type="application/pdf" aria-label={address}>
              <div className="start-b__pvquiet">This PDF cannot be shown here — Open it to read it.</div>
            </object>
          ) : state.kind === "opaque" ? (
            // SAY WHAT IT IS. Printing an archive's first kilobyte as characters is the thing this
            // branch exists to stop.
            <div className="start-b__pvquiet">
              Not a file that can be shown — it is binary, not text. Open it to hand it to whatever
              reads this kind.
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
