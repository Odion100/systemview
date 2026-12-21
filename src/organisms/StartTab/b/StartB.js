import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hostFiles, machineFiles } from "../../../utils/hostFiles";
import { projectCodes } from "../../../utils/searchEverywhere";
import { browseMatch } from "../../CenterTabs/browse";
import BackHeader from "../BackHeader";
import Preview from "./Preview";
import { COLUMN_CAP, descend, focusAt, joinAt, level, levelLabel, placeRows, stepSel, visible } from "./columns";
import "./styles.scss";

// ─── NAVIGATION-FIRST: THE NEW TAB IS A VIEW OF THE TREE ───────────────────────────────────────
//
// WHAT THIS ARGUES. He said *"you don't even really have no ability to really search, to navigate
// through the file system"* — and the second half of that sentence is the one this page takes
// literally. The popup could only ever answer a question he already knew the answer to: it listed a
// directory once you had typed the directory. That is not navigation, it is autocomplete, and
// autocomplete cannot show you a project you have not memorised.
//
// So the page is a COLUMN BROWSER. Each column is one folder's contents; picking a folder opens the
// next column beside it; the trail of columns IS the path, so where you are is a thing you can see
// rather than a string you have to read. Walking it needs no prior knowledge at all — which is the
// difference between looking around and guessing.
//
// SEARCH FILTERS, IT DOES NOT REPLACE. The one input on this page narrows the column you are
// standing in and leaves every other column exactly where it was. A filter that swapped the view
// for a flat result list would put him back where he started: a box of answers with no sense of
// where any of them live. Typing `org` in the project column leaves `src/` still visible to its
// left and the breadcrumb still saying where `org` is being looked for.
//
// ONE FOCUS, FOR EVERY KEY. The filter input holds focus permanently and every key is handled
// there — arrows walk, Right and Enter descend, Left and Backspace come back out. Rows are
// `role="option"` rather than buttons on purpose: a hundred tab stops through a folder listing is
// the opposite of navigable, and the listbox is driven by `aria-activedescendant` instead.
//
// OPENING IS THE SHARED DOOR'S, ALWAYS. `door.submit` resolves and opens — project path or machine
// path, recents recorded, error reported. This page does its own LISTING (the door's listing is
// keyed to a typed string, and a column browser has no typed string) but it has no second opinion
// about what opening an address means.

// One folder's children, through whichever door owns the address. Shape-normalised to `{name, dir}`
// here so the columns never have to care which door answered.
const listOne = async (lvl, projectCode) => {
  if (lvl.machine) {
    const rows = await machineFiles().listDir({ path: lvl.dir });
    return (rows || []).map((e) => ({ name: e.name, dir: !!e.dir }));
  }
  // The LEVEL's project wins; the page's is only the fallback for a column opened before any
  // project row was picked.
  const res = await hostFiles(lvl.projectCode || projectCode).listFiles({ dir: lvl.dir, shallow: true });
  return ((res && res.entries) || []).map((e) => ({ name: e.name, dir: !!e.dir }));
};

// `scrollIntoView` is absent in jsdom and on nothing in a browser, so the guard is about the suite
// rather than about doubt — and a missing scroll must never be able to take the keyboard down.
const reveal = (el, opts) => {
  if (el && typeof el.scrollIntoView === "function") el.scrollIntoView(opts);
};

export default function StartB({ projectCode, door, onBack }) {
  const { recents, submit, err } = door;
  const input = useRef(null);
  const strip = useRef(null);
  const selRow = useRef(null);
  const [focus, setFocus] = useState(0);
  const [filter, setFilter] = useState("");

  // THE PLACES COLUMN IS BUILT ONCE. `useOpenByPath` re-reads recents from localStorage on every
  // render and hands back a fresh array each time, so deriving this column during render (or in an
  // effect that depends on it) would rebuild column zero forever and reset his selection under him.
  const [trail, setTrail] = useState(() => [
    { places: true, entries: placeRows(projectCode, recents), err: "", sel: 0 },
  ]);

  // THE OTHER PROJECTS ARRIVE AFTER THE FIRST PAINT, and column zero is rebuilt in place when they
  // do. It is read once rather than polled: the set of projects does not change while he is looking
  // at a new tab, and a column that re-sorts under his cursor is worse than one that is late.
  // The rebuild preserves his selection — this column is the one he is standing on at mount.
  useEffect(() => {
    let dead = false;
    projectCodes().then((codes) => {
      if (dead || !codes.length) return;
      setTrail((t) => {
        if (!t[0] || !t[0].places) return t;
        const next = t.slice();
        next[0] = { ...t[0], entries: placeRows(projectCode, recents, codes) };
        return next;
      });
    });
    return () => {
      dead = true;
    };
    // `recents` is a fresh array every render (localStorage is re-read), so depending on it would
    // rebuild this column forever — the same trap the comment above records for the initial build.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);

  useEffect(() => {
    if (input.current) input.current.focus();
  }, []);

  // FETCH THE FIRST UNLISTED COLUMN, one at a time — pushing a column sets `entries: null`, this
  // fills it, and the fill re-runs the effect for whatever is still empty. The write re-checks the
  // slot's address before landing, which is what makes a slow answer to a column he has since
  // walked away from a no-op instead of a listing that teleports.
  useEffect(() => {
    const i = trail.findIndex((l) => !l.places && l.entries == null && !l.err);
    if (i === -1) return undefined;
    const lvl = trail[i];
    let dead = false;
    (async () => {
      let rows = [];
      let failed = "";
      try {
        rows = await listOne(lvl, projectCode);
      } catch (e) {
        failed = String((e && e.message) || e) || "could not list that folder";
      }
      if (dead) return;
      setTrail((t) => {
        const cur = t[i];
        if (!cur || cur.dir !== lvl.dir || cur.machine !== lvl.machine || cur.projectCode !== lvl.projectCode || cur.entries != null) return t;
        const next = t.slice();
        // Sorted ONCE, on arrival, by the popup's own ranking — so a column's resting order and its
        // filtered order are produced by the same function and cannot disagree.
        next[i] = { ...cur, entries: browseMatch(rows, "", COLUMN_CAP), err: failed };
        return next;
      });
    })();
    return () => {
      dead = true;
    };
  }, [trail, projectCode]);

  const here = trail[focus] || trail[0];
  // Only the column being stood in is filtered. The others keep their full listing, because they
  // are the context that says where the filtered one sits.
  const rows = useMemo(() => visible(here, filter), [here, filter]);
  const row = rows[Math.min(here.sel, Math.max(rows.length - 1, 0))];

  // The address the selection stands for, which is also what the footer prints: a place carries its
  // own target, a recent is already an address, everything else is joined onto its column.
  const address = !row ? "" : row.raw || (row.place ? row.place.dir : joinAt(here, row.name));
  // A ROW IS OPENABLE WHEN IT RESOLVES TO A FILE: a raw recent is already an address, and anything
  // that is neither a place nor a directory is a leaf. Places and directories are walked, not
  // opened, which is the whole distinction the single-word button now rests on.
  const openable = !!row && (!!row.raw || (!row.place && !row.dir));

  const keepFocus = useCallback(() => {
    if (input.current) input.current.focus();
  }, []);

  // ACT ON A ROW: a place or a folder opens the next column, anything else is an address and goes
  // through the shared door. Column `i`'s own address cannot change underneath this (selection only
  // ever truncates to the RIGHT of it), so reading it from the render is sound; whether the child
  // column already exists is read inside the updater, where the answer is current.
  const act = (i, entry) => {
    if (!entry) return;
    if (entry.raw) {
      submit(entry.raw);
      return;
    }
    const lvl = trail[i];
    if (!lvl) return;
    if (!entry.place && !entry.dir) {
      submit(joinAt(lvl, entry.name));
      return;
    }
    const next = entry.place
      ? level(entry.place.dir, entry.place.machine, entry.place.projectCode)
      : level(joinAt(lvl, entry.name), lvl.machine, lvl.projectCode);
    setTrail((t) => {
      const already = t[i + 1];
      // STEPPING BACK INTO A COLUMN THAT IS STILL THERE MUST NOT REFETCH IT. Without this, walking
      // left and right along a trail re-lists every folder it passes and each column blinks through
      // its loading state — the tree feels like a network instead of a place.
      if (already && already.dir === next.dir && already.machine === next.machine) return t;
      return descend(t, i, next);
    });
    setFocus(i + 1);
    setFilter("");
  };

  // A CLICK ON A FOLDER GOES IN. That is the column browser's idiom and the reason the strip reads
  // as a tree at all: one press per level, the trail growing as you go. Requiring a double-click
  // would have made the mouse slower than the keyboard at the one thing this page is for. A file is
  // selected rather than opened, because opening a tab is the irreversible half.
  const clickRow = (i, idx, entry) => {
    setTrail((t) => focusAt(t, i).map((l, j) => (j === i ? { ...l, sel: idx } : l)));
    if (i !== focus) setFilter("");
    if (entry.dir || entry.place) act(i, entry);
    else setFocus(i);
    keepFocus();
  };

  const out = useCallback(() => {
    setFocus((f) => Math.max(0, f - 1));
    setFilter("");
  }, []);

  const onKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setTrail((t) => focusAt(t, focus).map((l, j) => (j === focus ? { ...l, sel: stepSel(rows.length, l.sel, delta) } : l)));
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (row && (row.dir || row.place)) act(focus, row);
      return;
    }
    if (e.key === "ArrowLeft" && !filter) {
      e.preventDefault();
      out();
      return;
    }
    if (e.key === "Backspace" && !filter) {
      e.preventDefault();
      out();
      return;
    }
    if (e.key === "Escape" && filter) {
      e.preventDefault();
      setFilter("");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      act(focus, row);
    }
  };

  // Keep the selected row and the active column in view. Both are "nearest" so a walk never yanks
  // the strip further than the one step he asked for.
  useEffect(() => {
    reveal(selRow.current, { block: "nearest" });
  }, [focus, here.sel, filter]);
  useEffect(() => {
    const col = strip.current && strip.current.children[focus];
    reveal(col, { inline: "nearest", block: "nearest" });
  }, [focus, trail.length]);

  return (
    <div className="start-b">
      <div className="start-b__intro">
        {/* THE SAME CARET, AGAINST THE SAME KIND OF SUBJECT. One answer about what "back" means
            lives in the shell; each page places it where its own title is. Drawn only when there is
            somewhere behind this page — opened directly, there is not. */}
        {/* THE SAME HEADER AS EVERY OTHER PAGE THAT GOES BACK — his theme, one component. The
            whole row is the press; the caret is the sign of one. */}
        <BackHeader onBack={onBack} title={`Look around ${projectCode || "this machine"}`} />
        <p className="start-b__say">
          Every column is a folder. Walk it with the arrows — <b>→</b> and <b>Enter</b> go in, <b>←</b> comes back out,
          and typing filters the column you are standing in. <b>Enter</b> on a file opens it here.
        </p>
      </div>

      <div className="start-b__bar">
        <nav className="start-b__crumbs" aria-label="Where you are">
          {trail.map((lvl, i) => (
            <React.Fragment key={`${lvl.places ? "places" : `${lvl.machine ? "m" : "p"}:${lvl.dir}`}`}>
              {i > 0 ? <span className="start-b__sep">/</span> : null}
              <button
                type="button"
                className={`start-b__crumb${i === focus ? " is-on" : ""}`}
                onClick={() => {
                  setFocus(i);
                  setFilter("");
                  keepFocus();
                }}
              >
                {levelLabel(lvl, projectCode)}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <input
          ref={input}
          className="start-b__filter"
          value={filter}
          aria-label={`Filter ${levelLabel(here, projectCode)}`}
          aria-activedescendant={row ? `start-b-row-${focus}-${row.name}` : undefined}
          placeholder={`Filter ${levelLabel(here, projectCode)}…`}
          onChange={(e) => {
            setFilter(e.target.value);
            // The selection indexes the VISIBLE rows, so a new filter has to put it back at the top
            // — the popup does the same, and the alternative is a highlight pointing at a row that
            // the filter has already removed.
            setTrail((t) => t.map((l, j) => (j === focus ? { ...l, sel: 0 } : l)));
          }}
          onKeyDown={onKey}
        />
      </div>

      {/* COLUMNS ON THE LEFT, WHAT IS SELECTED ON THE RIGHT. *"You can have a preview when you
          select on the file… can we get a file preview on the right?"* Selecting was already its own
          state here — a folder is walked on one press, a file is only selected — and it was a state
          that showed nothing, so finding out whether this was the file you meant cost a tab. */}
      <div className="start-b__split">
        <div className="start-b__cols" ref={strip}>
          {trail.map((lvl, i) => {
            const list = visible(lvl, i === focus ? filter : "");
            const pickIn = Math.min(lvl.sel, Math.max(list.length - 1, 0));
            return (
              <div
                key={`${lvl.places ? "places" : `${lvl.machine ? "m" : "p"}:${lvl.dir}`}`}
                className={`start-b__col${i === focus ? " is-on" : ""}`}
              >
                <div className="start-b__colhead">{levelLabel(lvl, projectCode)}</div>
                {lvl.err ? <div className="start-b__err">{lvl.err}</div> : null}
                {!lvl.places && lvl.entries == null && !lvl.err ? <div className="start-b__quiet">listing…</div> : null}
                {lvl.entries != null && list.length === 0 && !lvl.err ? (
                  <div className="start-b__quiet">{lvl.entries.length ? "nothing matches that" : "empty folder"}</div>
                ) : null}
                <ul className="start-b__list" role="listbox" aria-label={levelLabel(lvl, projectCode)}>
                  {list.map((entry, idx) => {
                    const on = i === focus && idx === pickIn;
                    return (
                      <li
                        key={entry.name}
                        id={`start-b-row-${i}-${entry.name}`}
                        ref={on ? selRow : null}
                        role="option"
                        aria-selected={on}
                        className={`start-b__row${on ? " is-on" : ""}${entry.dir ? " is-dir" : ""}${idx === pickIn && i !== focus ? " is-trail" : ""}`}
                        onClick={() => clickRow(i, idx, entry)}
                        onDoubleClick={() => act(i, entry)}
                      >
                        <span className="start-b__name">{entry.name}</span>
                        {entry.dir ? <span className="start-b__in">›</span> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        {/* THE HINT IS THE COLUMN'S OWN PROJECT, not the page's. This strip walks the machine as well
            as one repo, so the level standing under the selection is the only honest hint about which
            project a relative address belongs to. */}
        <Preview address={address} hint={here.projectCode || projectCode || ""} openable={openable} />
      </div>

      <div className="start-b__foot">
        <span className="start-b__addr">{address || "nothing selected"}</span>
        {/* THE FOOTER BUTTON OPENS A FILE, AND THAT IS ALL IT CLAIMS. It used to change its own word
            — "Go in" on a folder, "Open" on a file — which made one control stand for two different
            acts and left the user reading the button to find out what it had become. His read:
            *"It should be open 'cause you're opening a file. It only needs to be selectable when
            you're clicking a file."*

            DESCENDING STAYS ON THE ROW, deliberately and on his word — *"right now it goes into the
            next section if it's a folder, but that doesn't hurt. I ain't mad at it."* So the row,
            the chevron and the right arrow all still walk in; the footer simply stops offering a
            second way to do it.

            IT STAYS DRAWN WHILE DISABLED rather than vanishing: a control that appears and
            disappears under the cursor teaches nothing about what it is for, and the address beside
            it already says what is selected. */}
        {row ? (
          <button
            type="button"
            className="start-b__open"
            disabled={!openable}
            title={openable ? `Open ${address}` : "Select a file — a folder opens in the next column"}
            onClick={() => act(focus, row)}
          >
            Open
          </button>
        ) : null}
        {err ? <span className="start-b__err">{err}</span> : null}
      </div>
    </div>
  );
}
