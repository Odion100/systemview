import React from "react";
import { identOf } from "../inlineBlock";

// THE CHIP EVERY BLOCK DEGRADES TO MID-SENTENCE. One component, drawn by both the document
// renderer and the chat's parser, so a `<commit sha="…"/>` written inside a sentence reads the same
// in a report and in a bubble.
//
// It is deliberately INERT — it names the block and what the block points at, and it presses
// nothing. A chip that offered a click it could not honour would be worse than the raw source it
// replaces: a commit has nowhere to navigate to from inside a paragraph, and inventing a
// destination is exactly the kind of testimony a surface is not allowed to give. What it DOES say,
// in its title, is the thing the author needs to know — that this block has a fuller form on a line
// of its own.
//
// The four names that have a real chip of their own (`ns`, `file`, `ui`, `help`) never reach here:
// `INLINE_OWN` in `inlineBlock.js` keeps them on their own components, which do navigate.
const InlineChip = ({ name, label, attrs = {} }) => {
  const ident = identOf({ label, attrs });
  const extras = Object.keys(attrs || {}).filter((k) => k !== "render" && attrs[k] != null);
  const detail = extras.length ? ` · ${extras.map((k) => `${k}=${attrs[k]}`).join(" ")}` : "";
  return (
    <span
      className="md-chip md-chip--block"
      title={`A ${name} block, written in a sentence — it renders in full on a line of its own.${detail}`}
    >
      <span className="md-chip__kind">{name}</span>
      {ident}
    </span>
  );
};

export default InlineChip;
