// WHAT A CONCEPT INHERITS FROM THE STANZA AROUND IT, and nothing else.
//
// THE ADDRESS ON THE CARD IS `concept:<scope>:<id>` AND A CONCEPT BLOCK CARRIES NO SCOPE. It is
// declared once, on the `<ontology>` container, because the whole stanza sits on one rung of the
// ladder — so the container is the only thing that can tell a card what its own address is. Same
// for `at=`, which the card wears as the age beside its home file.
//
// A CONCEPT MAY STAND ALONE — nothing in the grammar requires one to sit inside an `<ontology>`,
// and documents do carry one-off concepts. One that hears no container reads its scope as
// `document`, which is NOT a ladder rung and is exactly what should be shown: a stanza written
// that way registers nothing at all (measured 2026-12-25; autobot G-123 for the silent half), and
// a card that quietly invented `system` for it would hide the fault instead of drawing it.
//
// (This file was `ontologyTable.js` for twelve hours, carrying a boolean that said "you are inside
// a table". The table is gone — he picked the dial's card instead — but the container still has
// something its children cannot know, and it is now the two fields rather than the one flag.)
import { createContext, useContext } from "react";

const EMPTY = { scope: "", at: "", label: "" };
const Stanza = createContext(EMPTY);

export const OntologyStanzaProvider = Stanza.Provider;
export const useStanza = () => useContext(Stanza) || EMPTY;
