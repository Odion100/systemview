# Registered documents — the leaves the parser reads, projected

This file is PROJECTED — hand-written by nobody; see `tools/project-ontology.mjs` and the
regeneration check. The source is the host's own registration table: which block names register
a document, under which identity attribute, carrying which relation and which scalars. What each
KIND means is the authored concepts' business (`concept:rfc`, `concept:arc`, `concept:gap`,
`concept:report`); this projection carries the mechanics the parser actually reads.

<ontology scope="system" label="Registered-document leaves" derived="electron/markdown/blocks.cjs">

<concept id="leaf-arc" label="arc leaf">
The `arc` registration leaf — `<arc id="…"/>` on its own line, anywhere in a document, is what registers that document as kind `arc`. The identity attribute is `id=`; the folder the file sits in means nothing.

It may carry `arc=` — the one relation the registry row keeps: naming an objective address attaches this document to it as a plan.

<relation verb="is-a" to="concept:block-arc" relationship="the leaf form of this block is the one that registers" />
<relation verb="registers" to="concept:arc" relationship="the authored concept carries the practice of this kind; this leaf carries the mechanics that make a file one" />
<relation verb="mirrors" to="concept:leaf-rfc" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`arc`, not `rfc`)" />
<relation verb="mirrors" to="concept:leaf-report" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`arc`, not `report`)" />
<relation verb="mirrors" to="concept:leaf-gap" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`arc`, not `gap`)" />
</concept>

<concept id="leaf-rfc" label="rfc leaf">
The `rfc` registration leaf — `<rfc id="…"/>` on its own line, anywhere in a document, is what registers that document as kind `rfc`. The identity attribute is `id=`; the folder the file sits in means nothing.

It may carry `arc=` — the one relation the registry row keeps: naming an objective address attaches this document to it as a plan.

<relation verb="is-a" to="concept:block-rfc" relationship="the leaf form of this block is the one that registers" />
<relation verb="registers" to="concept:rfc" relationship="the authored concept carries the practice of this kind; this leaf carries the mechanics that make a file one" />
<relation verb="mirrors" to="concept:leaf-report" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`rfc`, not `report`)" />
<relation verb="mirrors" to="concept:leaf-gap" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`rfc`, not `gap`)" />
</concept>

<concept id="leaf-report" label="report leaf">
The `report` registration leaf — `<report id="…"/>` on its own line, anywhere in a document, is what registers that document as kind `report`. The identity attribute is `id=`; the folder the file sits in means nothing.

<relation verb="is-a" to="concept:block-report" relationship="the leaf form of this block is the one that registers" />
<relation verb="registers" to="concept:report" relationship="the authored concept carries the practice of this kind; this leaf carries the mechanics that make a file one" />
<relation verb="mirrors" to="concept:leaf-gap" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (`report`, not `gap`)" />
</concept>

<concept id="leaf-gap" label="gap leaf">
The `gap` registration leaf — `<gap id="…"/>` on its own line, anywhere in a document, is what registers that document as kind `gap`. The identity attribute is `id=`; the folder the file sits in means nothing.

It may carry `arc=` — the one relation the registry row keeps: naming an objective address attaches this document to it as a plan.

Carried verbatim onto the registry row: `by=`.

A firing leaf: when it carries `resolved=`, the document's audience is told.

<relation verb="is-a" to="concept:block-gap" relationship="the leaf form of this block is the one that registers" />
<relation verb="registers" to="concept:gap" relationship="the authored concept carries the practice of this kind; this leaf carries the mechanics that make a file one" />
</concept>

</ontology>
