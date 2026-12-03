import { defineElement } from "./boundary";

// <sv-frame> — RFC-083 §2.2. THE GENERAL CROSS-APP COMPONENT TRANSPORT, not a chat feature (Odion,
// 2026-12-03: "there needs to be a draggable frame for injection, in general… it could be like a
// component itself that takes attributes"). It wraps WHATEVER is summoned, carries the one drag
// handle and the one close, measures its own content, and emits the three locked seam events
// (`sv:footprint`, `sv:drag`, `sv:dismiss`) that autobot's in-frame shim relays home. The component
// inside emits NOTHING about chrome — the redirect is exactly that the chat must not hand the frame a
// drag. sv-frame is same-origin with the component it wraps, so it measures directly rather than
// being told, and it FORCES `hosted` on the inner so the inner renders in flow with no chrome of its
// own (one handle, one close, one thing that positions — the shell).
//
// TWO MOUNT SHAPES:
//   attribute — <sv-frame component="sv-agent-chat" agent="systemview-test" open>  (the menu mints this)
//   slot      — <sv-frame><sv-thing …></sv-thing></sv-frame>                        (the escape hatch)
//
// ATTRIBUTE NAMESPACE: `component`/`title`/`closable`/`movable` are the frame's own; `hosted` is the
// frame's and is FORCED onto the inner, never passed from outside. EVERYTHING ELSE passes through to
// the inner (so `agent`, `open`, `x`, … reach the chat) and stays in sync as it changes.

const RESERVED = new Set(["component", "title", "closable", "movable", "hosted"]);

const STYLES = `
  :host { display: inline-block; }
  /* The frame lays out at its NATURAL size — never width:100% of anything — so what the
     ResizeObserver measures is the real content size and the host simply follows it. A width ceiling
     here would reintroduce the size→relayout→size loop §2.2 is at pains to keep open. */
  .sv-frame {
    display: inline-flex; flex-direction: column;
    max-width: 100vw; max-height: 100vh;
    background: var(--sv-surface, var(--sv-bg, #fff));
    color: var(--sv-text, #46506a);
    border: 1px solid var(--sv-border, #d7dbe6);
    border-radius: 10px; overflow: hidden;
    box-shadow: 0 10px 34px rgba(26, 32, 51, 0.22);
  }
  .sv-frame__bar {
    display: flex; align-items: center; gap: 8px;
    padding: 6px 8px 6px 11px;
    background: var(--sv-surface-2, var(--sv-surface, #f5f6fa));
    border-bottom: 1px solid var(--sv-border, #d7dbe6);
    font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    /* The handle carries the WHOLE gesture — it must not lose the pointer stream to a native drag or
       a text selection, which stop moves silently with every listener still attached (§2.2 trap). */
    cursor: grab; user-select: none; -webkit-user-select: none; -webkit-user-drag: none;
    touch-action: none;
  }
  .sv-frame__bar.sv-frame__bar--dragging { cursor: grabbing; }
  .sv-frame__bar, .sv-frame__bar * { -webkit-user-drag: none; user-select: none; -webkit-user-select: none; }
  .sv-frame__title { flex: 1 1 auto; color: var(--sv-text, #46506a); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sv-frame__close {
    flex: 0 0 auto; width: 20px; height: 20px; padding: 0; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center;
    border: 0; border-radius: 6px; background: transparent;
    color: var(--sv-text-dim, #8b93a7); font: 500 15px/1 system-ui, sans-serif;
  }
  .sv-frame__close:hover { background: var(--sv-border, #e4e7f0); color: var(--sv-text, #46506a); }
  /* The inner renders in flow at its natural size; it owns no chrome and does not self-position. */
  .sv-frame__content { display: flex; min-width: 0; min-height: 0; }
  .sv-frame__content > * { flex: 1 1 auto; min-width: 0; }
`;

const isOff = (v) => v === "false" || v === "0" || v === "no"; // present/"" /"true" all mean ON

// Emit a locked seam event on window — the same channel the boundary's footprint uses, so autobot's
// in-frame shim listens in one place. The host page cannot see these: the frame is cross-origin to it.
const emit = (name, detail) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
};

function mountFrame(container, props) {
  // The host custom element, reached through the shadow root — the mount signature hands us the inner
  // container, but pass-through needs every attribute on the element itself, so walk up to the host.
  const host = container.getRootNode && container.getRootNode().host;
  // Tell the inner's boundary to stay out of footprint: sv-frame measures its content from the
  // outside, so the wrapped component must not also emit sv:footprint (two emitters would race).
  if (host) host._svMeasuresContent = true;

  const root = document.createElement("div");
  root.className = "sv-frame";

  const bar = document.createElement("div");
  bar.className = "sv-frame__bar";
  const titleEl = document.createElement("span");
  titleEl.className = "sv-frame__title";
  const closeEl = document.createElement("button");
  closeEl.className = "sv-frame__close";
  closeEl.type = "button";
  closeEl.setAttribute("aria-label", "Dismiss");
  closeEl.textContent = "×"; // ×
  bar.appendChild(titleEl);
  bar.appendChild(closeEl);

  const content = document.createElement("div");
  content.className = "sv-frame__content";

  root.appendChild(bar);
  root.appendChild(content);
  container.appendChild(root);

  // ---- the inner component ---------------------------------------------------------------------
  // Slot form: a child already present on the host IS the inner (the escape hatch). Attribute form:
  // mint the tag `component` names. Either way the frame FORCES `hosted` so the inner drops its chrome.
  let inner = null;
  const slotted = host && Array.from(host.children).find((c) => c.nodeType === 1);
  const wireInner = (el) => {
    if (!el) return;
    el.setAttribute("hosted", ""); // one thing that positions is the shell; the inner renders in flow
    content.appendChild(el);
    inner = el;
  };

  const passThrough = (el) => {
    if (!el || !host || !host.getAttributeNames) return;
    for (const name of host.getAttributeNames()) {
      if (RESERVED.has(name)) continue;
      el.setAttribute(name, host.getAttribute(name));
    }
    el.setAttribute("hosted", ""); // never let a stale hosted get cleared off the inner
  };

  if (slotted) {
    wireInner(slotted);
    passThrough(slotted);
  } else if (props.component) {
    const el = document.createElement(props.component);
    passThrough(el);
    wireInner(el);
  }

  // ---- chrome config ---------------------------------------------------------------------------
  const applyConfig = (p) => {
    titleEl.textContent = p.title || (inner && inner.tagName ? inner.tagName.toLowerCase() : "");
    const movable = !isOff(p.movable);
    const closable = !isOff(p.closable);
    bar.style.display = movable || closable || p.title ? "flex" : "none";
    closeEl.style.display = closable ? "inline-flex" : "none";
    bar.style.cursor = movable ? "grab" : "default";
    bar._movable = movable;
  };
  applyConfig(props);

  // ---- close → sv:dismiss ----------------------------------------------------------------------
  // The affordance means REMOVE, never "collapse content" (that was the reported bug — an X that left
  // an empty frame). The component may emit freely: the shell owns the actual teardown and a dismiss
  // for a frame already gone is a no-op, so no existence check here.
  const onClose = (e) => {
    e.preventDefault();
    e.stopPropagation();
    emit("sv:dismiss", {});
  };
  closeEl.addEventListener("click", onClose);

  // ---- drag → sv:drag {phase, dx, dy} ----------------------------------------------------------
  // The handle carries the WHOLE gesture. Native pointer capture binds the stream to the element that
  // got the pointerdown, so moves keep firing with coordinates well OUTSIDE the tiny frame's rect —
  // and we must never bounds-check or bail when the pointer leaves, which kills the drag a few px in
  // and reads as jank (§2.2, measured by autobot). dx/dy are DELTAS since the last point; the shell is
  // the authority on absolute position. `end` fires on release AND on cancel/blur, so the shell can
  // settle a frame dragged off the viewport edge back inside it.
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let pointerId = null;

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    bar.classList.remove("sv-frame__bar--dragging");
    if (pointerId != null && bar.releasePointerCapture) {
      try { bar.releasePointerCapture(pointerId); } catch (_) {}
    }
    pointerId = null;
    emit("sv:drag", { phase: "end", dx: 0, dy: 0 });
  };

  const onPointerDown = (e) => {
    if (!bar._movable || (e.button != null && e.button !== 0)) return;
    // The close lives IN the bar, so its pointerdown bubbles here — but pressing close must dismiss,
    // not drag. Starting a drag would capture the pointer and swallow the close's own click.
    if (e.target && e.target.closest && e.target.closest(".sv-frame__close")) return;
    dragging = true;
    // SCREEN coordinates, not client. The delta reference must be the PHYSICAL screen because the
    // thing that moves in response to our delta is the FRAME itself: in a summon the component lives
    // in an iframe, clientX is relative to THAT iframe's viewport, so when the shell shifts the frame
    // by our delta the pointer's client position relative to the frame stops changing and every next
    // delta collapses to 0 — the frame travels one step and sticks (autobot's integration test caught
    // this; a headless harness with no moving frame cannot, because there the feedback never happens).
    // screenX/screenY are unaffected by the frame's own movement, so the deltas stay true.
    lastX = e.screenX;
    lastY = e.screenY;
    pointerId = e.pointerId;
    bar.classList.add("sv-frame__bar--dragging");
    if (bar.setPointerCapture && pointerId != null) {
      try { bar.setPointerCapture(pointerId); } catch (_) {}
    }
    emit("sv:drag", { phase: "start", dx: 0, dy: 0 });
    e.preventDefault();
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    // SCREEN coords — see onPointerDown: the frame moves with our delta, so a frame-relative
    // reference (clientX) self-cancels. screenX/screenY stay true across the frame's own movement.
    const dx = e.screenX - lastX;
    const dy = e.screenY - lastY;
    lastX = e.screenX;
    lastY = e.screenY;
    // No bounds check, ever: the pointer is expected to leave the frame's own box mid-drag.
    emit("sv:drag", { phase: "move", dx, dy });
  };
  // A handle holding an image or selectable text can lose the stream to a NATIVE drag — stop it dead.
  const onDragStart = (e) => e.preventDefault();

  bar.addEventListener("pointerdown", onPointerDown);
  bar.addEventListener("pointermove", onPointerMove);
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);
  bar.addEventListener("lostpointercapture", endDrag);
  bar.addEventListener("dragstart", onDragStart);
  // blur settles a gesture the shell may need to pull back inside the viewport.
  const onWinBlur = () => endDrag();
  if (typeof window !== "undefined") window.addEventListener("blur", onWinBlur);

  // ---- footprint → sv:footprint {width, height} ------------------------------------------------
  // Measure the WHOLE frame (chrome + content) at its natural size and report it so the shell sizes
  // the iframe to it. Dedupe identical sizes so a no-op relayout does not spam the channel.
  let lastW = -1;
  let lastH = -1;
  const reportFootprint = () => {
    if (typeof root.getBoundingClientRect !== "function") return;
    const r = root.getBoundingClientRect();
    const width = Math.ceil(r.width);
    const height = Math.ceil(r.height);
    if (!width && !height) return; // nothing laid out yet — don't report a zero footprint
    if (width === lastW && height === lastH) return;
    lastW = width;
    lastH = height;
    emit("sv:footprint", { width, height });
  };
  let ro = null;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(() => reportFootprint());
    ro.observe(root);
  }
  reportFootprint();

  return {
    // sv-frame reports its own footprint — keep the boundary's hosted machinery out of the way so the
    // two never both measure (and so sv-frame works whether or not `hosted` is set on the frame itself).
    ownsFootprint: true,
    update(next) {
      applyConfig(next);
      if (inner) passThrough(inner);
      reportFootprint();
    },
    unmount() {
      closeEl.removeEventListener("click", onClose);
      bar.removeEventListener("pointerdown", onPointerDown);
      bar.removeEventListener("pointermove", onPointerMove);
      bar.removeEventListener("pointerup", endDrag);
      bar.removeEventListener("pointercancel", endDrag);
      bar.removeEventListener("lostpointercapture", endDrag);
      bar.removeEventListener("dragstart", onDragStart);
      if (typeof window !== "undefined") window.removeEventListener("blur", onWinBlur);
      if (ro) ro.disconnect();
      ro = null;
      if (container.contains(root)) container.removeChild(root);
    },
  };
}

defineElement("sv-frame", {
  mount: mountFrame,
  styles: STYLES,
  props: {
    component: { type: "string", default: "", label: "Component", description: "the tag to mount inside (e.g. sv-agent-chat); omit to wrap a slotted child instead" },
    title: { type: "string", default: "", label: "Title", description: "label shown on the drag bar" },
    closable: { type: "boolean", default: true, label: "Closable", description: "show a close that asks to be removed (sv:dismiss)" },
    movable: { type: "boolean", default: true, label: "Movable", description: "the bar is a drag handle emitting sv:drag" },
  },
});

export default mountFrame;
