# Which side moves — documentation, spec and functionality disagree

Three things describe one behaviour: the **documentation** that explains it, the **spec** that
defends it, and the **functionality** itself. They adapt to each other, so there is no ranking and a
disagreement between them is never settled by asking which one outranks which. Any of the three can
be the one that is wrong, and the only question is **which side moves.**

## Ask whether anybody DECIDED

That one question sorts almost every case:

- **Somebody chose differently** and the writing was never brought along — the documentation and the
  spec move. **This is most disagreements.**
- **Nobody decided anything** and the code quietly stopped doing what was agreed — the spec is
  authoritative and the **functionality** moves.

A failing spec is that same fork and nothing more: you fix the spec, or you fix the code, or you fix
the documentation, depending on which of the three stopped telling the truth. Leaving it red is not a
fourth answer — and on a met claim the three answers are named precisely in
`claims.md`'s *A failing proof, and a delegated one*: update it, supersede it, or retire it.

## It is a decision somebody OWNS, and a reader of records is not that somebody

Deciding which side moves needs to know whether the behaviour is still wanted — feature knowledge.
So a disinterested reader can say *these two disagree, and here is the evidence*, and stops there;
the call belongs to whoever owns the code. `spec-maintenance` is the procedure that makes it, run by
that owner. An audit that rules on direction has quietly appointed itself the designer.

## Why an RFC is therefore not history, and not fragile

An RFC is a **spec** — a contract somebody pressed — and a spec is edited when the thing it
specifies changes. Treating one as an argument too settled to touch leaves the system's own record
saying something nobody believes, which is the failure this whole corpus exists to prevent.

The same holds for this corpus. If you find it describing a procedure nobody follows any more, that
is a bug in here — fix the file and re-index it.
