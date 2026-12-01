// THE STYLE REGISTRY — how a component's SCSS reaches inside the shadow boundary (RFC-080).
//
// The problem it solves: the boundary seals the host page's CSS out of every component's shadow
// root (c-boundary-seals, proven), which also means SystemView's own compiled stylesheet never
// reaches a component rendered in the self-contained bundle. A component's structural SCSS
// (.agent-chat, .markdown, layout, fonts) therefore has to be carried INTO the shadow as a string.
//
// How it is filled: `build:components` compiles every `import "./x.scss"` in the graph (tools/
// esbuild-scss-collect.mjs) into a module that calls `registerStyles(<compiled css>)` instead of
// injecting globally the way CRA does. So importing a component module — eagerly, or in a lazy
// chunk like the heavy chat — registers that module's CSS here.
//
// How it is read: the boundary injects `collectedStyles()` into every element's shadow root at
// mount, and SUBSCRIBES — because the heavy chat's styles register only when its split chunk loads,
// AFTER the element already mounted, so the injected <style> has to update when more CSS arrives.
//
// One pool, shared by every component in the bundle. Injecting all of it into each shadow is
// correct, not wasteful: every rule is scoped to the shadow it lands in, so a component only ever
// matches its own subtree. (A future bundle with many unrelated components could partition this;
// today there is one real component and the whole pool is exactly what it needs.)

const collected = [];
const seen = new Set();
const subscribers = new Set();

export function registerStyles(css) {
  if (!css || seen.has(css)) return; // a chunk re-evaluated must not double-inject
  seen.add(css);
  collected.push(css);
  const all = collectedStyles();
  for (const cb of subscribers) {
    try {
      cb(all);
    } catch (_e) {
      // a stale element whose callback threw must not stop the rest from updating
    }
  }
}

export function collectedStyles() {
  return collected.join("\n");
}

// Returns an unsubscribe fn. The callback fires on every later registerStyles with the full pool.
export function subscribeStyles(cb) {
  subscribers.add(cb);
  return () => subscribers.delete(cb);
}
