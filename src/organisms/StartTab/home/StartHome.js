import React, { useEffect, useMemo, useRef, useState } from "react";
import { projectCodes } from "../../../utils/searchEverywhere";
import "./styles.scss";

// THE NEW TAB, MOSTLY EMPTY — which is the whole brief.
//
// His words, 2026-12-21: *"I don't want to hold another dashboard. I just want… mostly empty page
// because the background is nice anyway."* Three rounds of candidates filled this screen with the
// machine's state — projects ranked by time, commit subjects, unfinished documents — and every one
// of them painted over the thing he likes about it. So this page shows almost nothing: a box, and a
// short line of ways in. The background does the rest of the work.
//
// AND THERE IS NO SEPARATE SEARCH PAGE. *"You seem to think that there's a separate search page
// besides the project page. There never was. There's the project page where you got searching, then
// they got the navigation through files."* Two destinations, not four — a project, and the files.
// The Dashboard and the handbook are tabs of their own and are reached as tabs; this page does not
// hold a copy of either.
//
// WHAT THE BOX DOES is decided by what you type, not by a mode: a project code goes to that
// project, and anything with a slash or a `~` is an address and OPENS through the shared door.
// Nothing is searched from here, because searching is something you do INSIDE a project.

export default function StartHome({ door, onPickProject = () => {}, onNavigate = () => {} }) {
  const [typed, setTyped] = useState("");
  const [codes, setCodes] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    if (box.current) box.current.focus();
  }, []);

  // THE PROJECT LIST IS READ, BUT IT IS NOT DRAWN UNTIL IT IS ASKED FOR. It is here so typing can
  // resolve a code and so the list has something to show when you want it — not so the page can
  // open as a directory of twelve repositories.
  useEffect(() => {
    let live = true;
    projectCodes().then(
      (cs) => live && setCodes(cs),
      () => live && setCodes([]),
    );
    return () => {
      live = false;
    };
  }, []);

  const q = typed.trim();
  const addressy = q.startsWith("/") || q.startsWith("~") || q.includes("/");
  const matches = useMemo(() => {
    if (!q || addressy || !codes) return [];
    const needle = q.toLowerCase();
    return codes.filter((c) => c.toLowerCase().includes(needle)).slice(0, 8);
  }, [q, addressy, codes]);

  const go = () => {
    if (!q) return;
    // A PATH GOES THROUGH THE SHARED DOOR, which is the thing that already resolves and opens an
    // address. Handing it to the navigator would mean giving the navigator a prop it does not have,
    // and inventing props is where every door nobody asked for came from.
    if (addressy) return door && door.submit ? door.submit(q) : undefined;
    const hit = matches[0] || (codes || []).find((c) => c.toLowerCase() === q.toLowerCase());
    if (hit) return onPickProject(hit);
    return undefined;
  };

  return (
    <div className="start-home">
      <div className="start-home__mid">
        <input
          ref={box}
          className="start-home__box"
          value={typed}
          placeholder="A project, or a path"
          aria-label="Open a project, or a path on this machine"
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              go();
            }
            if (e.key === "Escape" && typed) {
              e.preventDefault();
              setTyped("");
            }
          }}
        />

        {/* THE ONLY TWO DESTINATIONS, AND THEY ARE A LINE RATHER THAN A PANEL. Two tiles would be a
            launcher, which is the thing a mostly-empty page stops being the moment you add one. */}
        <div className="start-home__ways">
          <button type="button" className="start-home__way" onClick={() => onNavigate("files")}>
            Walk the files
          </button>
          <span className="start-home__dot">·</span>
          <button type="button" className="start-home__way" onClick={() => setTyped(typed ? typed : " ")}>
            {codes && codes.length ? `${codes.length} projects` : "Projects"}
          </button>
        </div>

        {/* MATCHES APPEAR ONLY WHILE YOU TYPE, and a blank-but-asked box shows the whole list —
            which is what the `Projects` press does. Nothing is listed on arrival. */}
        {typed && !addressy ? (
          <ul className="start-home__hits">
            {(q ? matches : codes || []).slice(0, 10).map((c) => (
              <li key={c}>
                <button type="button" className="start-home__hit" onClick={() => onPickProject(c)}>
                  {c}
                </button>
              </li>
            ))}
            {/* ABSENCE STATED. An empty list after a read that DIED is not a machine with no
                projects, and a query that matched nothing is not either. */}
            {codes && !codes.length ? (
              <li className="start-home__none">No projects came back — either none are registered or the list did not read.</li>
            ) : null}
            {q && codes && codes.length && !matches.length ? (
              <li className="start-home__none">Nothing here is called that. A slash or a ~ makes the same box a path.</li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
