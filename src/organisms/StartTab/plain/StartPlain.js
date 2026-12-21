import React, { useEffect, useRef } from "react";
import { browseSplit, browseJoin } from "../../CenterTabs/browse";

// THE BASELINE — the popup's own behaviour, standing on a page instead of in a 300px bubble.
//
// It exists so the `+` is never a dead door while the three candidate pages are being built, and
// so there is something honest to compare them AGAINST: this is exactly what he had, with nothing
// added. If a candidate does not beat this, it has not earned the switch.
//
// Everything here comes off the shared door, so there is no second answer about what resolving a
// path means — see StartSwitch.

export default function StartPlain({ door }) {
  const { path, setPath, err, recents, submit, found, sel, setSel, pick, setOpen } = door;
  const input = useRef(null);

  // The door's listing effect is gated on `open`, because it was written for a popup that is
  // mostly shut. On a page the door is always open — said once, here, rather than loosening the
  // gate and changing what the popup does.
  useEffect(() => {
    setOpen(true);
    return () => setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  // THE POPUP'S OWN KEYS, CARRIED OVER RATHER THAN REINVENTED — arrows wrap, Tab COMPLETES
  // without opening (a directory descends, a file's name lands in the box), Enter commits. The
  // bubble is gone and its craft is not: losing Tab-completion would have been a quiet downgrade
  // sold as a bigger page.
  const n = found.length;
  const onKey = (e) => {
    if (e.key === "ArrowDown" && n) { e.preventDefault(); setSel((sel + 1) % n); return; }
    if (e.key === "ArrowUp" && n) { e.preventDefault(); setSel((sel - 1 + n) % n); return; }
    if (e.key === "Tab" && n) {
      e.preventDefault();
      const f = found[Math.min(sel, n - 1)];
      if (f.dir) pick(f);
      else setPath(browseJoin(browseSplit(path).dir, f.name));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (n) pick(found[Math.min(sel, n - 1)]);
      else submit(path);
    }
  };

  return (
    <div className="start-plain">
      <input
        ref={input}
        className="start-plain__input"
        value={path}
        placeholder="Open a file by path — any path on this machine (~ works)"
        onChange={(e) => setPath(e.target.value)}
        onKeyDown={onKey}
      />
      {err ? <div className="start-plain__err">{err}</div> : null}
      {found.length > 0 ? (
        <ul className="start-plain__list">
          {found.map((entry, i) => (
            <li key={entry.name}>
              <button
                type="button"
                className={`start-plain__row${i === sel ? " is-on" : ""}${entry.dir ? " is-dir" : ""}`}
                onMouseEnter={() => setSel(i)}
                onClick={() => pick(entry)}
              >
                {entry.dir ? `${entry.name}/` : entry.name}
              </button>
            </li>
          ))}
        </ul>
      ) : recents.length > 0 ? (
        <>
          <div className="start-plain__head">Recent</div>
          <ul className="start-plain__list">
            {recents.map((r) => (
              <li key={r}>
                <button type="button" className="start-plain__row" onClick={() => submit(r)}>
                  {r}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
