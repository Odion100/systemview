// THE GALLERY (RFC-080 slice 6) — the catalogue made BROWSABLE, as a real library browser rather
// than a wall of cards. Three panes: a SIDEBAR of every catalogued component, a STAGE that mounts
// ONE selected component live and large, and a PROPERTIES panel that reads the component's manifest
// and renders a typed control per prop (plus the `theme` system control for everything), each driving
// the live element the instant it changes. It is part of the LIBRARY, not an app's private code — the
// Component Library built-in app (gallery/) is a thin surface that calls buildGallery with the live
// catalogue. Driven entirely by the catalogue + each component's manifest, so it stays right as
// components are added — nothing here is hardcoded to a tag.
import { catalogueTags, getComponent } from "./catalogue";

const isTrue = (v) => v === "" || v === "true"; // attribute-as-boolean, same rule the components use

// The live agents the host bridge knows — the source for a control declared `optionsFrom:"agents"`
// (the chat's `agent`). This is how the gallery lets you POINT a component at a running agent rather
// than type a code. Empty where there is no bridge (dev/smoke) — the control falls back to text.
function liveAgents() {
  try {
    const a = typeof window !== "undefined" && window.systemview && window.systemview.agent;
    if (a && typeof a.sessions === "function") {
      return Promise.resolve(a.sessions())
        .then((rows) => (Array.isArray(rows) ? [...new Set(rows.map((r) => r && r.projectCode).filter(Boolean))] : []))
        .catch(() => []);
    }
  } catch {}
  return Promise.resolve([]);
}

// The merged manifest for a tag — the catalogue is the source, with the custom element's published
// manifest as a fallback (both carry system props merged in; see boundary.js).
function manifestFor(tag) {
  const entry = getComponent(tag);
  if (entry && entry.manifest) return entry.manifest;
  const cls = typeof customElements !== "undefined" ? customElements.get(tag) : null;
  return (cls && cls.manifest) || {};
}

// The human label for a tag — its manifest's own label is per-PROP, so there is no component label;
// use the tag, which is what the owner asked to see anyway ("I should see what tag it is").
function labelFor(tag) {
  return tag;
}

// THE LIVE TAG, built from the element's own attributes, so a reader sees exactly the markup the
// current controls produce and can critique it. One attribute per line (a component may carry many),
// a bare attribute for a value-less boolean. `style`/`class` are the gallery's own layout, not the
// component's configuration, so they are left out — this is the tag you would WRITE, not the DOM.
function tagString(el, tag, skip) {
  const attrs = [];
  for (const a of el.attributes) {
    if (a.name === "style" || a.name === "class") continue;
    if (skip && skip.has(a.name)) continue; // host-internal attributes (e.g. hidden x/y seeds)
    attrs.push(a.value === "" ? a.name : `${a.name}="${a.value}"`);
  }
  if (!attrs.length) return `<${tag}></${tag}>`;
  return `<${tag}\n  ${attrs.join("\n  ")}\n></${tag}>`;
}

// A prop earns a control when it is a real, driveable input: skip ALIASES (a duplicate name for
// another prop) and rich PROPERTIES (attr:false — set via el.props, not an attribute). The `theme`
// system prop has neither flag, so it is shown for every component, as required.
function controlProps(manifest) {
  return Object.keys(manifest).filter((name) => {
    const p = manifest[name] || {};
    return p.alias !== true && p.attr !== false && p.hidden !== true;
  });
}

// Build the input for one prop, wired to drive `el` on change: set the attribute, or remove it when
// the value is empty / a boolean is off. For `theme` this drives light/dark purely via CSS.
function controlInput(name, spec, el) {
  const type = spec.type || "string";
  const current = el.getAttribute(name);
  let input;

  if (spec.optionsFrom === "agents") {
    // A picker of the LIVE agents — point the component at a running one. Options arrive async from
    // the bridge; the "*" (all agents) choice and any current value are there immediately.
    input = document.createElement("select");
    const add = (val, text) => { const o = document.createElement("option"); o.value = val; o.textContent = text; input.appendChild(o); return o; };
    add("", "— pick an agent —");
    add("*", "✶ all agents (the strip)");
    if (current && current !== "*") add(current, current);
    input.value = current != null ? current : "";
    input.addEventListener("change", () => {
      if (input.value === "") el.removeAttribute(name);
      else el.setAttribute(name, input.value);
    });
    liveAgents().then((list) => {
      list.forEach((pc) => { if (![...input.options].some((o) => o.value === pc)) add(pc, pc); });
      const cur = el.getAttribute(name);
      if (cur != null) input.value = cur;
    });
    input.className = "gallery-control__input";
    input.setAttribute("data-control", name);
    return input;
  }

  if (type === "enum") {
    input = document.createElement("select");
    (spec.options || []).forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o;
      opt.textContent = o;
      input.appendChild(opt);
    });
    input.value = current != null ? current : spec.default != null ? spec.default : (spec.options || [])[0] || "";
    input.addEventListener("change", () => el.setAttribute(name, input.value));
  } else if (type === "boolean") {
    input = document.createElement("input");
    input.type = "checkbox";
    input.checked = current != null ? isTrue(current) : !!spec.default;
    input.addEventListener("change", () => {
      if (input.checked) el.setAttribute(name, "true");
      else el.removeAttribute(name);
    });
  } else if (type === "number") {
    input = document.createElement("input");
    input.type = "number";
    input.value = current != null ? current : spec.default != null ? String(spec.default) : "";
    input.addEventListener("input", () => {
      if (input.value === "") el.removeAttribute(name);
      else el.setAttribute(name, input.value);
    });
  } else {
    input = document.createElement("input");
    input.type = "text";
    input.value = current != null ? current : spec.default != null ? String(spec.default) : "";
    if (spec.default != null && spec.default !== "") input.placeholder = String(spec.default);
    input.addEventListener("input", () => {
      if (input.value === "") el.removeAttribute(name);
      else el.setAttribute(name, input.value);
    });
  }

  input.className = "gallery-control__input";
  input.setAttribute("data-control", name);
  return input;
}

// One control row: label, the typed input, and the prop's one-line description.
function controlRow(name, spec, el) {
  const row = document.createElement("label");
  row.className = "gallery-control";
  row.setAttribute("data-prop", name);
  if (spec.system) row.classList.add("gallery-control--system");

  const head = document.createElement("span");
  head.className = "gallery-control__head";

  const label = document.createElement("span");
  label.className = "gallery-control__label";
  label.textContent = spec.label || name;
  head.appendChild(label);

  const key = document.createElement("code");
  key.className = "gallery-control__key";
  key.textContent = name;
  head.appendChild(key);

  row.appendChild(head);
  row.appendChild(controlInput(name, spec, el));

  if (spec.description) {
    const desc = document.createElement("p");
    desc.className = "gallery-control__desc";
    desc.textContent = spec.description;
    row.appendChild(desc);
  }
  return row;
}

// buildGallery(root, tags?) — render the 3-pane browser into `root`. `tags` defaults to the LIVE
// catalogue, so `buildGallery(root)` shows everything registered; a caller (or a test) may pass an
// explicit list. Returns { count, select, setChromeTheme }:
//   - count          how many components the sidebar lists;
//   - select(tag)    mount that component in the stage + rebuild its properties panel;
//   - setChromeTheme(theme) the chrome's light/dark choice — applied as the default `theme` of the
//                    mounted component (and reflected in its theme control), so components track the
//                    chrome; the per-component theme control still overrides afterwards.
export function buildGallery(root, tags = catalogueTags()) {
  if (!root) throw new Error("buildGallery: a root element is required");
  root.innerHTML = "";
  const list = (tags || []).filter(Boolean);

  if (!list.length) {
    root.className = "gallery gallery--empty";
    const empty = document.createElement("p");
    empty.className = "gallery-empty";
    empty.textContent = "No components in the catalogue yet.";
    root.appendChild(empty);
    return { count: 0, select() {}, setChromeTheme() {} };
  }

  root.className = "gallery";
  let chromeTheme = "auto";
  let currentEl = null;
  let currentTag = null;
  let tagObserver = null; // watches the mounted element's attributes to keep the tag preview live

  // SIDEBAR — one row per catalogued component (tag + its label).
  const sidebar = document.createElement("nav");
  sidebar.className = "gallery-sidebar";
  const sidebarTitle = document.createElement("h2");
  sidebarTitle.className = "gallery-sidebar__title";
  sidebarTitle.textContent = "Components";
  sidebar.appendChild(sidebarTitle);

  const sideList = document.createElement("ul");
  sideList.className = "gallery-sidebar__list";
  const items = new Map();
  list.forEach((tag) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gallery-sidebar__item";
    btn.setAttribute("data-tag", tag);
    const name = document.createElement("span");
    name.className = "gallery-sidebar__name";
    name.textContent = labelFor(tag);
    const code = document.createElement("code");
    code.className = "gallery-sidebar__code";
    code.textContent = tag;
    btn.appendChild(name);
    btn.appendChild(code);
    btn.addEventListener("click", () => select(tag));
    li.appendChild(btn);
    sideList.appendChild(li);
    items.set(tag, btn);
  });
  sidebar.appendChild(sideList);

  // STAGE — the selected component, mounted live, one at a time.
  const stage = document.createElement("section");
  stage.className = "gallery-stage";
  const stageInner = document.createElement("div");
  stageInner.className = "gallery-stage__mount";
  stage.appendChild(stageInner);

  // PROPERTIES — the selected component's tag + a control per manifest prop.
  const panel = document.createElement("aside");
  panel.className = "gallery-props";

  function renderPanel(tag, el) {
    panel.innerHTML = "";

    const head = document.createElement("header");
    head.className = "gallery-props__head";
    const kicker = document.createElement("span");
    kicker.className = "gallery-props__kicker";
    kicker.textContent = "Tag";
    const tagName = document.createElement("code");
    tagName.className = "gallery-props__tag";
    tagName.textContent = tag;
    head.appendChild(kicker);
    head.appendChild(tagName);
    panel.appendChild(head);

    // THE LIVE TAG PREVIEW — the markup the current controls produce, updating as they change, so it
    // can be read and critiqued. A show/hide toggle, because a heavily-configured tag is long and not
    // always what you are looking at. Watched with a MutationObserver so ANY control (or a default, or
    // the live-agent pointing) refreshes it, without each control knowing about the preview.
    const tagView = document.createElement("div");
    tagView.className = "gallery-props__tagview";
    const tagBar = document.createElement("div");
    tagBar.className = "gallery-props__tagbar";
    const tagKicker = document.createElement("span");
    tagKicker.className = "gallery-props__tagkicker";
    tagKicker.textContent = "the tag";
    const tagToggle = document.createElement("button");
    tagToggle.type = "button";
    tagToggle.className = "gallery-props__tagtoggle";
    const pre = document.createElement("pre");
    pre.className = "gallery-props__tagcode";
    let shown = true;
    // Omit host-internal attributes (manifest `hidden`, e.g. the x/y placement seeds) — the preview is
    // the tag a person would WRITE to configure the component, not the gallery's own placement.
    const previewMani = manifestFor(tag);
    const hiddenAttrs = new Set(Object.keys(previewMani).filter((n) => previewMani[n] && previewMani[n].hidden));
    const refresh = () => { pre.textContent = tagString(el, tag, hiddenAttrs); };
    const applyShown = () => {
      pre.hidden = !shown;
      tagToggle.textContent = shown ? "hide" : "show";
      tagToggle.setAttribute("aria-expanded", String(shown));
    };
    tagToggle.addEventListener("click", () => { shown = !shown; applyShown(); });
    tagBar.appendChild(tagKicker);
    tagBar.appendChild(tagToggle);
    tagView.appendChild(tagBar);
    tagView.appendChild(pre);
    panel.appendChild(tagView);
    refresh();
    applyShown();
    if (tagObserver) tagObserver.disconnect();
    tagObserver = new MutationObserver(refresh);
    tagObserver.observe(el, { attributes: true });

    const manifest = manifestFor(tag);
    const names = controlProps(manifest);

    const controls = document.createElement("div");
    controls.className = "gallery-props__controls";
    if (!names.length) {
      const none = document.createElement("p");
      none.className = "gallery-props__none";
      none.textContent = "No driveable props.";
      controls.appendChild(none);
    } else {
      names.forEach((name) => controls.appendChild(controlRow(name, manifest[name] || {}, el)));
    }
    panel.appendChild(controls);
  }

  function applyChromeTheme(el) {
    // Components track the chrome by default: a non-auto chrome theme is stamped on the element, and
    // the theme control (rebuilt with the panel) reads it back. `auto` leaves the element to follow
    // the host/OS, so clear any prior stamp.
    if (!el) return;
    if (chromeTheme && chromeTheme !== "auto") el.setAttribute("theme", chromeTheme);
    else el.removeAttribute("theme");
  }

  // Mount a component as an EMPTY DEMO configured by its manifest DEFAULTS — not whatever a bare tag
  // happens to do with live system state. So each component shows one default instance (the chat an
  // empty single chat, not every agent), and the controls start reflecting the real initial state.
  function applyDefaults(el, manifest) {
    controlProps(manifest).forEach((name) => {
      const spec = manifest[name] || {};
      if (spec.system) return; // theme is the chrome's job (applyChromeTheme), not a seeded default
      const d = spec.default;
      if (spec.type === "boolean") {
        if (d) el.setAttribute(name, "true");
      } else if (d != null && d !== "") {
        el.setAttribute(name, String(d));
      }
    });
  }

  function select(tag) {
    if (!list.includes(tag)) return;
    currentTag = tag;
    items.forEach((btn, t) => btn.classList.toggle("is-selected", t === tag));

    stageInner.innerHTML = "";
    const el = document.createElement(tag);
    const manifest = manifestFor(tag);
    applyDefaults(el, manifest);
    // A component that accepts a host-seeded position (hidden x/y, e.g. the hovering chat) is placed
    // at the TOP of the stage, so its downward-opening panels land in view rather than off the bottom
    // of the viewport. Set BEFORE mount — the component reads the seed once, at mount. Viewport coords,
    // because a floating component is position:fixed.
    if (manifest.x && manifest.x.hidden && manifest.y && manifest.y.hidden) {
      const sr = stageInner.getBoundingClientRect();
      if (sr.width > 0) {
        el.setAttribute("x", String(Math.round(sr.left + 24)));
        el.setAttribute("y", String(Math.round(sr.top + 24)));
      }
    }
    currentEl = el;
    applyChromeTheme(el);
    stageInner.appendChild(el);

    renderPanel(tag, el);

    // For a control sourced from live agents (the chat), POINT it at a running agent by default — so
    // the demo opens on a real chat instead of an empty box. The control still lets you switch or clear.
    Object.keys(manifest).forEach((name) => {
      if (manifest[name] && manifest[name].optionsFrom === "agents" && el.getAttribute(name) == null) {
        liveAgents().then((list) => {
          if (list[0] && currentEl === el && el.getAttribute(name) == null) {
            el.setAttribute(name, list[0]);
            renderPanel(tag, el); // re-render so the picker shows the pointed agent
          }
        });
      }
    });
  }

  function setChromeTheme(theme) {
    chromeTheme = theme || "auto";
    if (currentEl) {
      applyChromeTheme(currentEl);
      // Rebuild the panel so the theme control reflects the new default.
      renderPanel(currentTag, currentEl);
    }
  }

  root.appendChild(sidebar);
  root.appendChild(stage);
  root.appendChild(panel);

  select(list[0]);

  return { count: list.length, select, setChromeTheme };
}
