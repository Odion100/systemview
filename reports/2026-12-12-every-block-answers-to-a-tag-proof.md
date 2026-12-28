<report id="Every block answers to a tag — the dropped-in proof" as="account" retain="7d" retired="2026-12-28" retiredAs="expired"/>

# Every block answers to a tag — the dropped-in proof

This document was authored ENTIRELY in tag form — not one colon fence was typed. If you are reading
it as rendered blocks, the translation works: the engine turned every tag into the one directive
grammar before the parse, and the first watcher pass settled this file to canonical colons on disk.
Open the raw file afterwards and you will find the colon form — that is the settle, not an edit
anybody made.

<decision label="The experience this file proves" id="d-tag-proof" state="decided" chose="tags translate at the engine seams" by="odion">
His ask, verbatim: *"what you're going to do in one of your claims is prove it — file and drop them
in so I can have an experience of seeing that it works. That's all that matters."* This is that
file. The decision block you are reading was written as a tag with a named closer — no colon
arithmetic, no anonymous fence to jam.

<question label="What would failure look like?" id="q-tag-proof" state="answered" answer="raw angle-bracket text on the page instead of this card">
If the translation were broken you would be looking at literal `&lt;decision&gt;` text right here —
an unknown or jammed tag stays visible instead of swallowing anything.
</question>
</decision>

<callout label="What carries it">
One pure translator, two byte-identical copies (`src/shared/tagGrammar.js`,
`electron/markdown/tagGrammar.cjs`), applied before all three parses — the host, the window, the
chat. Line-preserving, registered names only, fences computed from the named closers. A document
with no tags comes back identical, so nothing changed for anything that already exists.
</callout>

<tasks label="what landed">
<group label="The build">
<task id="tp-1" state="done" by="systemview-test" at="1797100000000" became="translator + parity test">tagGrammar twins, 19 tests, equivalence proven through the real parser</task>
<task id="tp-2" state="done" by="systemview-test" at="1797100000000" became="three seams">parse.cjs, Markdown.js, chatMessage.js each translate before parsing</task>
<task id="tp-3" state="done" by="systemview-test" at="1797100000000" became="the settle">a registered document saved in tags settles to canonical colons at the watcher</task>
</group>
</tasks>

The sweep — flipping the canonical form to tags across every registered document — stays gated on
your word alone.
