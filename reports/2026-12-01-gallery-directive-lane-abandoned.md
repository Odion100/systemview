::report{id="The gallery-directive lane: abandoned, superseded by the built-in Component Library app" as=account retain=24h}

# The gallery-directive lane: abandoned, superseded by the built-in app

A UI subagent ran in a lane (`worktree-agent-aa42e1b56a160da7c`) to build the RFC-080 gallery as a
markdown `::gallery` **directive** — a gallery-as-document. It reached 5/6 (descriptor module, a
GalleryBlock directive, a `::gallery` registry entry, styles, a jest test) and was killed mid-run
when the machine restarted. Nothing was committed.

**Why it cannot go further — the design was wrong.** Odion corrected the premise: the gallery /
component library is a built-in **APP**, like SystemView, not a markdown document — *"the library is
gonna be a built-in app just like system view."* A `::gallery` directive is the wrong shape, so the
whole lane is superseded, not merely unfinished.

**What replaced it.** The Component Library built-in app — `gallery/` (its own served surface) plus
`src/components/gallery.js` (`buildGallery`, part of the library), registered in autobot's BUILTINS
and since rebuilt into a three-pane browser (sidebar → live stage → manifest-driven controls). The
lane's worktree was removed with no commits; nothing is lost because none of it was the right design.

Abandoned, accounted, superseded.
