import React, { useCallback, useEffect, useState } from "react";
import { getAgent } from "../../utils/hub";
import "./styles.scss";

// THE STORE'S OWN CLOCK, ON THE GENERAL PAGE — RFC-102 §C.
//
// The same number the clocks rail turns, `window` in `~/.autobot/context/staleness.json`: how many
// days a record may go unreached before the sweep takes it. One file, no agent anywhere in its
// path, every shell reading it.
//
// WHY IT IS HERE AND NOT ONLY ON THE RAIL, and the reason is the one thing §C is for. The dial was
// reached through one agent's chat and drawn on a page keyed `cliff:<agent>` — a system-wide number
// living on a per-agent surface, which is why "where is my control" had a literal answer nobody
// could guess. On a general page it is simply where it belongs, and the reason it was hard to find
// stops existing rather than being signposted.
//
// SO IT CARRIES NO EXPLAINER ROW, deliberately. §A's row exists for a REACH SURPRISE — a control
// whose setting reaches further than the surface it sits on. Here there is no surprise left to
// warn about: the page is the store, so a store-wide clock on it is not reaching past anything.
// Putting the row here anyway is the over-build he corrected on 2026-12-27 — a row on a control
// that cannot bite teaches a reader that the loud row and the quiet one are the same kind of thing.
//
// ONE CONTROL ON TWO PAGES IS A FEATURE, not a cost — his correction, and the same principle as the
// cog: you reach the thing from where you already are. Both dials write through `hub.staleness`,
// so there is one value and no copy to keep in step.

// Bounds retyped from the door (api/staleness.js WINDOW_MIN/WINDOW_MAX) exactly as the clocks rail
// retypes them, and pinned in step by the api suite — never imported, because the other end of this
// is another repo.
const WINDOW_MIN = 0;
const WINDOW_MAX = 365;
const WINDOW_DEFAULT = 0;

export default function StoreClock() {
  // NO STORED SEED — the same reasoning the clocks rail records. The window DELETES, so a seeded
  // guess would draw a clock the file may not hold: it would read "30 days" to him while the store
  // expired nothing. With the hub down it draws "?" and says so, which is the only honest thing an
  // unreachable clock can say.
  const [days, setDays] = useState(WINDOW_DEFAULT);
  const [known, setKnown] = useState(false);
  const [file, setFile] = useState("");

  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.staleness !== "function") return undefined;
    let alive = true;
    Promise.resolve(hub.staleness({}))
      .then((r) => {
        if (!alive || !r) return;
        if (typeof r.file === "string") setFile(r.file);
        // AN ABSENT KEY IS A REAL ANSWER AND IT IS ZERO — the clock ships off — but it is recorded
        // as KNOWN either way, because "the door answered and the clock is off" and "the door never
        // answered" must not draw the same.
        if (typeof r.window === "number" && Number.isFinite(r.window) && r.window >= WINDOW_MIN && r.window <= WINDOW_MAX) {
          setDays(Math.round(r.window));
          setKnown(true);
        } else if (r.reachable !== false) {
          setDays(WINDOW_DEFAULT);
          setKnown(true);
        }
      })
      .catch(() => {
        /* hub down — the "?" stands */
      });
    return () => {
      alive = false;
    };
  }, []);

  const turn = useCallback((v) => {
    const w = Math.max(WINDOW_MIN, Math.min(WINDOW_MAX, Math.round(v)));
    setDays(w);
    setKnown(true);
    const hub = getAgent();
    if (hub && typeof hub.staleness === "function") {
      Promise.resolve(hub.staleness({ window: w })).catch(() => {});
    }
  }, []);

  return (
    <div className="store-clock">
      <div className="store-clock__head">
        The store&apos;s clock
        <span className="store-clock__note">
          one file for every shell — how long a record may go unreached before the sweep takes it
        </span>
      </div>
      <div className="store-clock__dial">
        <label className="store-clock__word" htmlFor="store-clock-window">
          expires
        </label>
        <input
          id="store-clock-window"
          className="store-clock__input"
          type="range"
          min={WINDOW_MIN}
          max={WINDOW_MAX}
          step="1"
          value={days}
          aria-label="the store's expiry window, in days — 0 means no clock"
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) turn(v);
          }}
        />
        {/* ZERO IS A POSITION, NOT AN ABSENCE — drawn as the word "off" because that is what it
            means, and an unanswered door as "?" rather than a confident zero: a clock nobody can
            read must never look switched off. */}
        <span className="store-clock__value">{!known ? "?" : days === 0 ? "off" : `${days}d`}</span>
      </div>
      {file ? <div className="store-clock__file">{file}</div> : null}
    </div>
  );
}
