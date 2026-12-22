import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import inlineParts from "../inlineText";
import { useMarkdownWrite } from "../context";

// structure blocks. These wrap markdown (container directives), so their children are
// ordinary rendered markdown — headings, code, tables, other blocks.

//   :::callout
//   This path is **untested**.
//   :::
//
// ONE LOOK, NO TYPES. It had four — info | warn | danger | success — and his verdict on them was
// that they were "a block of design with no purpose": nobody chose between them, so the choice was
// only ever a chance to pick wrong. It wears the same band `::ask` does, because they are the same
// move at two weights: `::ask` is the one thing needed FROM the reader, a callout is the one thing
// they need to KNOW. Both exist so a sentence that changes what someone does cannot be scrolled
// past inside a paragraph.
//
// `type=` is still accepted and ignored — documents written against the old vocabulary keep
// rendering rather than breaking, they just stop looking different from each other.
// A ONE-LINE CALLOUT RENDERED AN EMPTY BOX, which is the whole of his report: *"the callout block
// is not showing text when you guys are dropping it in the chat."*
//
// `<callout>text</callout>` on ONE LINE translates to `::callout[text]` — the LABEL form — while a
// multi-line one becomes the container `:::callout`. This component only ever read `children`, so
// the container form worked and the label form drew the `!` mark beside nothing. Both renderers
// pass `label`, so the fix is to read it when there are no children.
//
// THE LABEL IS A STRING, so the small inline markdown an attribute can carry is what it gets —
// bold and code, the two things somebody writing one sentence reaches for. A label wanting more
// than that wants to be the container form, which already renders everything.
// `type=` WAS DOCUMENTED AND READ BY NOTHING. The handbook teaches
// `<callout type="info|warn|danger|success">` in both forms, and this component took
// `({ label, children })` — no `attrs` at all — so every callout rendered the neutral note whatever
// it declared. Found 2026-12-20 by the attribute diff across 780 documents in 14 repos: 30 writes,
// zero reads. The same shape as the three blocks that shipped empty the week before.
//
// A STYLESHEET BLOCK FOR `.md-callout--warn|danger|success` already existed and was reachable from
// no renderer in either repo, which is what made the feature look built. It is not wired here: its
// warn, danger and success cases carry hardcoded light-mode backgrounds with no dark step, and a
// callout renders in the chat as well as the fixed-light document pane. So the tone lands the way
// `--do` already does — the left rule and the mark, no fill — and the GLYPH carries it too, so the
// tone survives for a reader who cannot separate the colours.
const TONES = { info: "info", note: "info", warn: "warn", danger: "danger", success: "success" };
const TONE_MARK = { info: "i", warn: "!", danger: "!", success: "\u2713" };

// The label's own inline spans — bold, code, line breaks — as React, so a label can be drawn
// wherever it lands rather than only as a fallback for an empty body.
const labelParts = (label) =>
  inlineParts(label).map((lineParts, i) => (
    <React.Fragment key={`l${i}`}>
      {i ? <br /> : null}
      {lineParts.map((part) =>
        part.strong ? (
          <strong key={part.key}>{part.strong}</strong>
        ) : part.code ? (
          <code key={part.key}>{part.code}</code>
        ) : (
          <React.Fragment key={part.key}>{part.text}</React.Fragment>
        ),
      )}
    </React.Fragment>
  ));

export const Callout = ({ label, kind = "container", attrs = {}, children }) => {
  const tone = TONES[String(attrs.type || "").trim().toLowerCase()] || "";
  // A LABEL AND A BODY ARE NOT ALTERNATIVES. `<callout>the lead sentence` folds that sentence into
  // the label and leaves the rest as children, so reading one OR the other dropped the author's
  // opening line with nothing on the page to show it had gone. Measured 2026-12-20: two documents
  // on disk, and every callout written with its lead on the opener from here on.
  //
  // EXCEPT ON A LEAF, WHERE THEY ARE THE SAME TEXT. `::callout[x]` has no body — remark-directive
  // parses the bracket content into the node's CHILDREN, and `label` is that same content
  // flattened, so drawing both drew it twice: a bold lead above an identical paragraph. Measured
  // 2026-12-22 by photographing the real render path, on `ask`, `callout` and `instructions` at
  // once; jest could not have seen any of them, because mounting the component directly and
  // passing a label with no children IS the container shape.
  const body = kind === "container" && React.Children.count(children);
  const hasLabel = String(label || "").trim().length > 0;
  return (
  <div className={`md-ask md-ask--note${tone ? ` md-ask--tone-${tone}` : ""}`} role="note">
    <span className="md-ask__mark" aria-hidden="true">
      {TONE_MARK[tone] || "!"}
    </span>
    <div className="md-ask__body">
      {body && hasLabel ? <div className="md-ask__lead">{labelParts(label)}</div> : null}
      <div className="md-ask__more">{body ? children : labelParts(label)}</div>
    </div>
  </div>
  );
};

//   :::details{summary="Why this is bounded"}
//   …
//   :::
// Deliberately NOT <details>/<summary>: the native element can't be styled consistently across the
// light document and the dark one, and we want the same open/closed affordance the rest of the UI uses.
export const Details = ({ attrs = {}, children }) => {
  const [open, setOpen] = useState(attrs.open === "true" || attrs.open === "");
  return (
    <div className={`md-details${open ? " md-details--open" : ""}`}>
      <button type="button" className="md-details__head" onClick={() => setOpen((o) => !o)}>
        <span className="md-details__caret">{open ? "▾" : "▸"}</span>
        {attrs.summary || "Details"}
      </button>
      {open ? <div className="md-details__body">{children}</div> : null}
    </div>
  );
};

//   ::::columns{split=60}
//   :::col
//   left column markdown
//   :::
//   :::col
//   right column markdown
//   :::
//   ::::
// A lead sitting NEXT TO the thing it leads into — the same instinct as a lead pane beside its
// evidence, but inside one document. Note the colon count: the outer block takes one MORE colon than
// the `col`s inside it (that's how container directives nest).
// RESIZABLE: drag the boundary between the two columns; on release the split writes back
// into the source as `split=NN` — the document is the state, same as a slider or a question. On a
// read-only surface the drag still works, it just doesn't persist. Double-click resets to 50/50.
export const Columns = ({ attrs = {}, line, children }) => {
  const kids = React.Children.toArray(children).filter((k) => React.isValidElement(k));
  const { editable, setAttr } = useMarkdownWrite();
  const [split, setSplit] = useState(() => Number(attrs.split) || 50);
  useEffect(() => {
    setSplit(Number(attrs.split) || 50);
  }, [attrs.split]);
  const ref = useRef(null);

  const clamp = (v) => Math.min(85, Math.max(15, v));
  const pctAt = (clientX) => {
    const r = ref.current.getBoundingClientRect();
    return clamp(((clientX - r.left) / r.width) * 100);
  };
  const onDown = (e) => {
    e.preventDefault();
    const move = (ev) => ref.current && setSplit(pctAt(ev.clientX));
    // Commit ON RELEASE, never per-pixel — a drag must not write the file fifty times.
    const up = (ev) => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (!ref.current) return;
      const v = Math.round(pctAt(ev.clientX));
      setSplit(v);
      if (editable && setAttr) setAttr(line, "split", v === 50 ? null : v);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };
  const reset = () => {
    setSplit(50);
    if (editable && setAttr) setAttr(line, "split", null);
  };

  // minmax(0, …) everywhere: a bare `Nfr` track has an AUTO minimum and refuses to shrink below
  // its content, so one wide embed would make the whole document scroll sideways.
  if (kids.length === 2)
    return (
      <div
        ref={ref}
        className="md-columns md-columns--resizable"
        style={{
          gridTemplateColumns: `minmax(0, ${split}fr) 18px minmax(0, ${100 - split}fr)`,
        }}
      >
        {kids[0]}
        <div
          className="md-columns__divider"
          title="Drag to resize · double-click resets — the split saves into the document"
          onMouseDown={onDown}
          onDoubleClick={reset}
        />
        {kids[1]}
      </div>
    );

  const authored = Number(attrs.split);
  return (
    <div
      className="md-columns"
      style={
        authored
          ? { gridTemplateColumns: `minmax(0, ${authored}fr) minmax(0, ${100 - authored}fr)` }
          : undefined
      }
    >
      {kids}
    </div>
  );
};

export const Col = ({ children }) => <div className="md-columns__col">{children}</div>;

// ── tabs ────────────────────────────────────────────────────────────────────────────────────────
//   ::::tabs
//   :::tab{label="CLI"}
//   …
//   :::
//   :::tab{label="UI"}
//   …
//   :::
//   ::::
// NOTE THE COLON COUNT: a container directive nests by giving the OUTER one more colons. Four for
// `tabs`, three for each `tab`.
//
// A tab can't be read from above (its label lives in a child's props, behind the block dispatch), so
// each Tab REGISTERS itself with the parent on mount and the bar is built from that registry. The
// registration is keyed by document order, so it survives re-renders.
const TabsCtx = createContext(null);

export const Tabs = ({ children }) => {
  const [labels, setLabels] = useState([]);
  const [active, setActive] = useState(0);
  const ctx = useMemo(
    () => ({
      register: (index, label) =>
        setLabels((cur) => {
          if (cur[index] === label) return cur;
          const next = [...cur];
          next[index] = label;
          return next;
        }),
      active,
    }),
    [active]
  );
  // Children arrive in document order; index by position so a tab knows which slot it owns.
  const kids = React.Children.toArray(children).filter((k) => React.isValidElement(k));
  return (
    <TabsCtx.Provider value={ctx}>
      <div className="md-tabs">
        <div className="md-tabs__bar" role="tablist">
          {labels.map((l, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={`md-tabs__tab${i === active ? " md-tabs__tab--on" : ""}`}
              onClick={() => setActive(i)}
            >
              {l || `Tab ${i + 1}`}
            </button>
          ))}
        </div>
        <div className="md-tabs__body">
          {kids.map((k, i) => (
            <TabSlot key={i} index={i}>
              {k}
            </TabSlot>
          ))}
        </div>
      </div>
    </TabsCtx.Provider>
  );
};

// Passes its position down so the Tab inside can register under the right index.
const SlotCtx = createContext(0);
const TabSlot = ({ index, children }) => <SlotCtx.Provider value={index}>{children}</SlotCtx.Provider>;

export const Tab = ({ attrs = {}, children }) => {
  const ctx = useContext(TabsCtx);
  const index = useContext(SlotCtx);
  const label = attrs.label || attrs.title || "";
  useEffect(() => {
    if (ctx) ctx.register(index, label);
  }, [ctx, index, label]);
  // Outside a ::::tabs wrapper a lone :::tab is just its content — degrade, don't disappear.
  if (!ctx) return <div className="md-tabs__panel">{children}</div>;
  return ctx.active === index ? <div className="md-tabs__panel">{children}</div> : null;
};

// ── carousel ────────────────────────────────────────────────────────────────────────────────────
//   ::::carousel
//   :::slide{label="Throughput"}
//   ::chart{report=throughput range=1h}
//   :::
//   :::slide{label="Topology"}
//   ::topology
//   :::
//   ::::
// One item at a time with prev/next and dots — the story gallery's filmstrip idea, inside a document.
// Slides register their labels upward exactly like tabs do (a parent can't read a child's props
// through the block dispatch), and only the active slide is mounted, so an off-screen chart or test
// isn't fetching in the background.
const CarouselCtx = createContext(null);
const SlideSlot = createContext(0);

export const Carousel = ({ attrs = {}, children }) => {
  const [labels, setLabels] = useState([]);
  const [at, setAt] = useState(0);
  const kids = React.Children.toArray(children).filter((k) => React.isValidElement(k));
  const count = kids.length;
  const go = (d) => setAt((i) => (count ? (i + d + count) % count : 0));
  const ctx = useMemo(
    () => ({
      register: (index, label) =>
        setLabels((cur) => {
          if (cur[index] === label) return cur;
          const next = [...cur];
          next[index] = label;
          return next;
        }),
      active: at,
    }),
    [at]
  );
  return (
    <CarouselCtx.Provider value={ctx}>
      <div className="md-carousel">
        <div className="md-carousel__bar">
          <button type="button" className="md-carousel__nav" onClick={() => go(-1)} aria-label="previous">
            ‹
          </button>
          <span className="md-carousel__label">{labels[at] || attrs.label || `${at + 1} / ${count}`}</span>
          <span className="md-carousel__dots">
            {kids.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`md-carousel__dot${i === at ? " md-carousel__dot--on" : ""}`}
                onClick={() => setAt(i)}
                title={labels[i] || `slide ${i + 1}`}
              />
            ))}
          </span>
          <button type="button" className="md-carousel__nav" onClick={() => go(1)} aria-label="next">
            ›
          </button>
        </div>
        <div className="md-carousel__stage">
          {kids.map((k, i) => (
            <SlideSlot.Provider key={i} value={i}>
              {k}
            </SlideSlot.Provider>
          ))}
        </div>
      </div>
    </CarouselCtx.Provider>
  );
};

export const Slide = ({ attrs = {}, children }) => {
  const ctx = useContext(CarouselCtx);
  const index = useContext(SlideSlot);
  const label = attrs.label || attrs.title || "";
  useEffect(() => {
    if (ctx) ctx.register(index, label);
  }, [ctx, index, label]);
  if (!ctx) return <div className="md-carousel__slide">{children}</div>;
  return ctx.active === index ? <div className="md-carousel__slide">{children}</div> : null;
};
