// WHETHER A CONCEPT IS SITTING IN A TABLE, and nothing else.
//
// His ruling 2026-12-25: *"all of them should be instances of the table that's currently in the
// concepts on the agent's profile page."* So a `<concept>` in a document draws as a ROW, with the
// same click-the-row-to-expand behaviour and the same `ctbl__` classes as the profile page's table.
//
// WHY A CONTEXT AND NOT JUST A `<tr>`: a `<concept>` block can legally stand alone — nothing in the
// grammar requires it to sit inside an `<ontology>`, and documents do carry one-off concepts. A bare
// `<tr>` outside a `<table>` is invalid HTML and React hoists it out, so a standalone concept would
// render as a mangled fragment. The container tells its children it exists; a concept that hears
// nothing wraps itself in a one-row table of its own.
import { createContext, useContext } from "react";

const InTable = createContext(false);

export const OntologyTableProvider = InTable.Provider;
export const useInOntologyTable = () => useContext(InTable);
