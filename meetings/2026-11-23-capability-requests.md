# Capability requests — the call-out before the work

<report id="Capability requests — the call-out before the work" as="planning" retain="permanent"/>

## The idea, in his words

"What if agents can request tools, and we write that into procedures when planning. Maybe one of
the steps after claims is: maybe they need tools. Tools is a broad statement — you need access to
email, or you need an API key, or you need to be able to automate this, or you want to control the
simulator. What is required to complete the job, so that when agents are running off on their own
they're not like 'oh, I got to create a workaround to make this happen.'"

And the refinement, same sitting: the word is **capability request**. It is a **call-out**, not a
permission dialog — "I'm not simply talking about press a button and allow them to do this. It
could be that, but it's not that sometimes. It's like: yo, this doesn't exist, and before we do
the work, we should build it." Could be fulfilled by other agents, or the same agent — the point
is the call-out, surfaced. His bound on the capture: don't run away with the chosen words; don't
limit what the whole thing is.

## What landed in the discussion

<decision label="The word, and what it is" id="d-word" state="open" owner="odion">
A **capability request**: a call-out that completing some work requires something that does not
exist or has not been granted. The permission press is one *resolution* of one, never the thing
itself.
</decision>

<decision label="Planning asks the question; execution obeys the rule" id="d-two-ends" state="open" owner="odion">
Two ends, same need. At PLANNING: a step after the claims — walk the plan and name what executing
it requires that does not exist (a tool, a key, a door, an automation, hardware control). At
EXECUTION: hitting a wall means *file the request and stop*, never route around — **a workaround
is a capability request that was never filed.**
</decision>

<decision label="The shape is a block, because a block is what makes something real here" id="d-block" state="open" owner="odion">
A markdown block in the plan that needs it — the way claims live in the plan they check. A block
stands out, registers, is pressable, and a document's state can read off it: a plan with open
capability requests visibly is not executable yet, the way an unpressed approval visibly is not
approved. No prose convention survives 3am; a derived state does.

<question label="What does an open request gate?" id="q-gate" options="nothing — it renders prominently and that is all, v1|the document's own derived state — open requests read on the row like unpressed approvals|execution procedures refuse to start past one, the way needs= gates an objective">
</question>
</decision>

<decision label="Two kinds of request, split at the filing" id="d-two-kinds" state="decided" chose="capability request = it does not exist, build it; access request = it exists, grant it — decided when the request is written, not at resolution" by="odion" at="1795500000000">
**You already know, writing the request, whether the thing exists** — so the fork lives at the
filing, not at the end. A **CAPABILITY REQUEST** asks for something that does not exist: a door, a
verb, an automation, control of the simulator — it becomes build work, a design is owed, and most
of these land on the system side, because capabilities are mostly tooling. An **ACCESS REQUEST**
asks for something that exists: an API key, an account, email access, a tool already built — the
fulfiller is him, the resolution is a grant, and no design is owed.

**And the need is the PLAN'S, not the agent's** — "it might not be the agent needs; it's the
project needs, its plan needs. We need API key." The request rises from the work being planned and
lives in the plan's document, whoever ends up executing.
</decision>

<decision label="The requester writes the NEED — the fulfiller designs" id="d-who-designs" state="open" owner="odion">
The gap rule, verbatim, for the same reason: the requester is the outsider to the thing being
built, so the request names the OUTCOME and never the mechanism. Whoever takes it on owns the
design — and when the capability is another repo's missing door, the request resolves into a gap
and the receiving doctrine takes over: acceptance obliges the design.
</decision>

<decision label="A capability request is a gap under the hood — the lifecycle is not borrowed, it is the same one" id="d-gap-backed" state="decided" chose="capability requests use the gap machinery under the hood — the gap's lifecycle, acceptance obliging the design, the rejected fork — while reading as capability requests at the surface" by="odion" at="1795500000001">
**The mapping is 1:1.** `requested → approved → granted` with declined forking IS
`open → accepted → resolved` with rejected forking: *approved* = "yes, this should exist" =
acceptance, which already obliges the design under the receiving doctrine; *granted* = "it is in
hand" = resolved with its proof; *declined* = rejected — red, quiet, reason kept. The trail, the
fork, the ledger inks, arc attachment and gap-processing all exist and run today. "It fits the
whole logic of a gap."

**At the end of the day it is a gap, attached.** However the UI surfaces it, the plan is attaching
a gap — no new kind of thing. And the self-file exception now holds for a structural reason: gaps
were never written into your own repo because nobody could accept one — accept did not exist, and
accepting your own gap is no acceptance at all. Accept exists now, and in this scenario **the
acceptor is the USER**: he presses accepted or rejected on the capability gap, the lifecycle shows
it, and from there it is a gap being worked — design, resolution, proof.

**Most of these land on the system side.** The need rises during planning and development, and
capabilities are mostly system doors — so capability requests are mostly systemview gaps, filed
from whichever project's plan hit the wall.

**Access requests do not ride this.** No design is owed and the fulfiller is him — the block's own
stations carry it (requested → approved → granted), and the gap machinery would be dead weight.

Still soft, flagged not settled: whether the plan's block IS the registered thing or POINTS at the
gap it opened — the no-second-copy rule wants exactly one answer.

<question label="Does a declined request stay in the document?" id="q-declined" options="stays, quiet and red with its reason — the rejected-gap precedent; a vanished denial teaches the next agent to re-ask or workaround (the agent's lean)|removed once declined — the plan adapts and the ask leaves with it; git remembers">
He went both ways in one breath — "I wouldn't want to keep it… no, maybe it would be a good
changelog, I don't know" — so this is genuinely his to cut. The gap backing now supplies a
precedent default: a rejected gap stays, red, with its reason.
</question>
</decision>

## Deliberately open — his bound: don't limit it

<decision label="Does a grant become part of the agent's def?" id="d-def" state="open" owner="odion">
If yes, the agent's context half carries corpora, hooks, and granted capabilities — which is how
"streamlined later" happens with no new machinery, the expert-agents thread again. If no, a grant
is per-document, read where it was asked, and nothing new rides the def.

<question label="Where does a grant live?" id="q-def" options="yes — the context half carries corpora, hooks, and granted capabilities, which is how 'streamlined later' happens with no new machinery|no — a grant is per-document, read where it was asked">
</question>
</decision>

<decision label="Do open requests surface system-wide?" id="d-surface" state="open" owner="odion">
One list across projects — "what does the fleet need from me" — would make the open requests his
morning read instead of something met document by document. The cost is a second surface reading
the same blocks; the registry already indexes the documents they live in.

<question label="One fleet list, or per-document only?" id="q-surface" options="yes — one list across projects: what does the fleet need from me|no — a request lives only in its document, met when the document is read">
</question>
</decision>

**And the fulfilment mechanics stay unsketched on purpose** — "somehow you've got to have access":
how a granted key actually reaches the agent (an env var, a def field, a service door) is the part
nobody has designed, and freestyling it tonight would be the mechanism-first mistake the rest of
this document legislates against.

## Where this goes

He comes back to it. Nothing here authorizes a build; the step lands in the planning skills and
the block in the renderer only after this converges and he presses it. Board card 1795461410085
points here.
