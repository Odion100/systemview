import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ErrorBoundary from "../../ErrorBoundary/ErrorBoundary";
import { useAppDark } from "../../appTheme";
import { identOf } from "../inlineBlock";

// THE CHIP EVERY BLOCK DEGRADES TO MID-SENTENCE — and, since 2026-12-21, the chip you can OPEN.
//
// One component, drawn by both the document renderer and the chat's parser, so a
// `<commit sha="…"/>` written inside a sentence reads the same in a report and in a bubble.
//
// ─── WHY IT IS NO LONGER INERT ──────────────────────────────────────────────────────────────────
//
// His ask: *"the ones that are in line should still have all the same functionality as the ones
// that don't… You gotta click it to bring it up or something, and then when you click out of it, it
// goes away."* The chip previously named a block and pressed nothing, on the reasoning that a click
// it could not honour would be worse than the raw source it replaced. That reasoning was right about
// INVENTING a destination and wrong about the block itself: the block is right there in the
// registry, so the honest click is not a navigation, it is the block.
//
// THE FOUR LINK CHIPS ARE NOT THIS, and they are deliberately untouched — `ns`, `file`, `ui` and
// `help` keep their own components (`INLINE_OWN`). His ruling: *"those don't need [it] because
// they're just rendering in line with the same functionality. They're just a link."* A link's whole
// functionality IS its click; there is nothing a popover would add.
//
// ─── WHY CLICK AND NOT HOVER ────────────────────────────────────────────────────────────────────
//
// Hover was the other candidate and it loses on what is INSIDE these blocks. A `::commit` is a press
// with a consequence, a `:::run` executes, and a `::test` chip loads every case live — one drew 13
// rows and a "Run all 13" button. A surface that can vanish because the pointer drifted is the wrong
// container for a press somebody has already started. Click opens, click-out or Escape closes, and
// focus comes back to the chip so the keyboard is not stranded.
//
// ─── IT HAS TO BE A PORTAL, AND THAT IS MEASURED, NOT PREFERRED ─────────────────────────────────
//
// The first build positioned the panel absolutely inside the chip's own span, which is the obvious
// shape and is clipped to nothing. Measured 2026-12-21 in a real browser: `.markdown`'s PARAGRAPH
// carries `overflow: auto` — the paragraph around the chip was 32px tall, the panel 197px, and what
// painted was a 3px sliver. `code-pane` and `system-viewer` are `overflow: hidden` above it, so
// there is no single rule to relax; a chip can be written inside any of them.
//
// So the panel is portalled to `document.body` and positioned from the chip's own rect, which is
// the only way out of a clipper you do not control. The cost is that `fixed` does not travel with
// a scroll, so it is re-anchored on scroll and resize, and FLIPS above the chip when there is not
// enough room beneath it.
//
// ─── ONE REGISTRY, NEVER A SECOND RENDERING ─────────────────────────────────────────────────────
//
// The popover draws the REAL component, handed in as `Block` by whoever resolved the name — the
// document renderer has it as `entry.Component`, the chat has it off the same `BLOCKS` import. The
// chip never imports the registry itself, which would be circular (the registry imports the blocks)
// and would be a second copy of the resolution rule besides. WITHOUT a `Block` the chip is exactly
// what it was: inert, and saying so in its title. That is the honest degradation — a caller that
// cannot resolve the name must not grow a press that opens nothing.
// ONE PANEL AT A TIME, ACROSS EVERY CHIP ON THE PAGE. Without this each chip only knew its own
// state, so opening a second left the first standing — and a document can hold dozens of them. His
// words for what that looked like: *"you just created random pop-ups?"* A module-level token and a
// window event is the whole mechanism: whoever opens last broadcasts, and everyone else closes.
const POP_EVENT = "sv:chipPopOpened";
let popToken = 0;

const InlineChip = ({ name, label, attrs = {}, Block = null, children = null }) => {
  const ident = identOf({ label, attrs });
  const extras = Object.keys(attrs || {}).filter((k) => k !== "render" && attrs[k] != null);
  const detail = extras.length ? ` · ${extras.map((k) => `${k}=${attrs[k]}`).join(" ")}` : "";
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(null);
  // THE SCOPE TRAVELS WITH THE PORTAL, and forgetting it is why the first build drew nothing he
  // recognised. Every block's CSS is written INSIDE `.markdown { }` — `.md-commit` sits at depth 1
  // of it — so a block rendered on `document.body` gets none of its styling and lands as raw
  // markup. His read of it was exactly right: *"that's not how commit blocks look at all… maybe the
  // styling ain't getting to it."* The portal escaped the clipping paragraph AND the stylesheet.
  //
  // Copied off the chip's own `.markdown` ancestor rather than rebuilt, so the dark variant and
  // anything else the host put there comes with it — the document pane and the chat bubble both
  // wrap in `markdown`/`markdown--dark`, and this works for whichever one the chip was written in.
  //
  // AND THE FALLBACK IS THE APP'S REAL STATE, NEVER A HARDCODED HALF. There is frequently no
  // `.markdown` ancestor to copy: the chat's prose renders as `chat-md__p` and friends, so a chip
  // written in a bubble finds nothing — and defaulting to the bare `markdown` class meant a LIGHT
  // panel opening over his dark window every time. Measured from his screenshot: dark document,
  // white panel.
  //
  // The THEME needs nothing here, and that is worth saying so nobody adds it: `sv-dark` and
  // `data-sv-theme` are written on `<html>` by `appTheme.js`, so every token reaches a portal on
  // the body already. `markdown--dark` is the separate axis — the markdown's OWN styling, not the
  // app's tokens — which is the only one that has to be carried by hand.
  const [appDark] = useAppDark();
  const [scope, setScope] = useState(null);
  const wrapRef = useRef(null);
  const chipRef = useRef(null);
  const panelRef = useRef(null);

  // ANCHOR IT TO THE CHIP, in viewport coordinates, because the panel is portalled to the body and
  // no longer inherits the chip's position. Three things this has to get right, all of them a
  // visible fault when it does not:
  //   · FLIP — below the chip by default, above it when the room beneath is less than the panel
  //     needs, so a chip in the last line of a pane does not open into nothing
  //   · CLAMP — a chip near the right edge would otherwise open a panel running off the window
  //   · FOLLOW — `fixed` does not travel with a scroll, so this re-runs on scroll and resize
  const place = useCallback(() => {
    const chip = chipRef.current;
    if (!chip) return;
    // The host wins when there is one — a pane deliberately rendering light inside a dark window
    // should open a light panel, because the block belongs to that pane and not to the app.
    const host = chip.closest && chip.closest(".markdown");
    setScope(host && host.className ? String(host.className) : null);
    const r = chip.getBoundingClientRect();
    const vw = window.innerWidth || 0;
    const vh = window.innerHeight || 0;
    const w = Math.min(560, Math.max(0, vw - 24));
    const h = (panelRef.current && panelRef.current.offsetHeight) || 0;
    const below = vh - r.bottom - 12;
    const flip = h > 0 && below < h && r.top > below;
    setAt({
      left: Math.max(12, Math.min(r.left, vw - w - 12)),
      top: flip ? Math.max(12, r.top - h - 4) : r.bottom + 4,
      width: w,
      maxHeight: Math.max(120, (flip ? r.top : vh - r.bottom) - 20),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setAt(null);
      return undefined;
    }
    place();
    // `capture` so a scroll in ANY ancestor scroller re-anchors it — the document pane scrolls, the
    // chat scrolls, and a scroll event on an inner element does not bubble.
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  const close = useCallback((refocus) => {
    setOpen(false);
    if (refocus && chipRef.current) chipRef.current.focus();
  }, []);

  // CLICK-OUT AND ESCAPE, bound only while it is open — a document can hold dozens of these chips
  // and binding a window listener per chip up front is a cost every reader pays for a panel nobody
  // opened. `mousedown` rather than `click` so a press that begins outside closes before the thing
  // under it reacts.
  // Announce on open, and stand down when somebody else announces.
  useEffect(() => {
    if (!open) return undefined;
    const mine = ++popToken;
    window.dispatchEvent(new CustomEvent(POP_EVENT, { detail: { token: mine } }));
    const yield_ = (e) => {
      if (!e || !e.detail || e.detail.token !== mine) setOpen(false);
    };
    window.addEventListener(POP_EVENT, yield_);
    return () => window.removeEventListener(POP_EVENT, yield_);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    // THE PANEL IS NOT INSIDE THE CHIP ANY MORE, so "outside" has to mean outside BOTH of them.
    // Checking only the chip's wrapper would close the panel on every press of a control inside it
    // — which is every control the block has, and the reason opening it exists at all.
    const away = (e) => {
      const inChip = wrapRef.current && wrapRef.current.contains(e.target);
      const inPanel = panelRef.current && panelRef.current.contains(e.target);
      if (!inChip && !inPanel) setOpen(false);
    };
    const key = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open, close]);

  const title = Block
    ? `A ${name} block, written in a sentence — click to open it here.${detail}`
    : `A ${name} block, written in a sentence — it renders in full on a line of its own.${detail}`;

  // NO `Block` TO OPEN: the original span, unchanged. Not a disabled button — a control that cannot
  // act should not be a control.
  if (!Block) {
    return (
      <span className="md-chip md-chip--block" title={title}>
        <span className="md-chip__kind">{name}</span>
        {ident}
      </span>
    );
  }

  return (
    <span className="md-chip-pop" ref={wrapRef}>
      <button
        type="button"
        ref={chipRef}
        className={`md-chip md-chip--block md-chip--opens${open ? " is-open" : ""}`}
        title={title}
        aria-expanded={open}
        aria-label={`open the ${name} block${ident ? ` — ${ident}` : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="md-chip__kind">{name}</span>
        {ident}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            // BOUNDED, AND IT SCROLLS ITSELF. Some of these are documents — a `::file` embed is a
            // whole file — so the panel takes a reading width and a height it cannot exceed rather
            // than growing until it is taller than the window and unreachable at both ends.
            <div
              className={`md-chip-pop__panel ${scope || `markdown${appDark ? " markdown--dark" : ""}`}`}
              ref={panelRef}
              role="dialog"
              aria-label={`${name} block`}
              style={at}
            >
              {/* NO CHROME. There is no title bar and no × — those were invented here and he
                  struck them: *"what are these random fucking pop-ups… I told you I wanted to be
                  able to interact with the same ELEMENT, even if it's a chip."* What appears is the
                  block, on a ground that makes it readable over the text beneath it, and nothing
                  else. A header naming the block would be this surface describing what is already
                  on screen. Escape and a press outside close it; the chip itself toggles it. */}
              <div className="md-chip-pop__body">
                {/* `kind="leaf"` — it is on its own now, inside the panel, so it draws at block
                    weight exactly as it would on a line of its own. That is the point of opening
                    it. */}
                <ErrorBoundary label={`The ${name} block`} quiet>
                  <Block name={name} kind="leaf" attrs={attrs} label={label}>
                    {children}
                  </Block>
                </ErrorBoundary>
              </div>
            </div>,
            document.body
          )
        : null}
    </span>
  );
};

export default InlineChip;
