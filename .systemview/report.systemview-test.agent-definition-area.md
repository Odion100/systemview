<report id="Agent-definition area buildout" as="account" retain="30d"/>

# The agent-definition area — buildout account

The "Agents & context" tab did two jobs in one slot (per-agent profile *and* the defining studio,
mutually exclusive) plus a page-level store. This run split definition from context and built the
**Agents** tab (TemplateStudioB) into a surface that fully defines an agent on its own — the goal he
set: *"test to see if this page could stand on its own."* It can.

## What landed (all on `main`, pushed)

- **Tools selector + terminology sweep** — the selectable tool universe (SDK's real set minus the
  harness tools that ride regardless); rail/buttons say Templates/Agents, "cut a template", and the
  save button names its subject. Needed a new `tools()` verb on the shell. `6d082c8a`
- **The split** — two tabs: **Agents** (= TemplateStudioB) and **Context** (= the old profile +
  store). Removed the defining chip from AgentProfile. `23a30f63`
- **Doc seam** — skill rows carry a tick *and* an arrow that opens the body in the side panel;
  a **Loop context** section opens presence / system context / the agent doc / CLAUDE.md there.
- **Review round** — Corpora shows the TRUE carry (store audience ∪ pin, not just `def.corpora`);
  the tab lands on an agent, never blank; spawn from an agent is a full clone (no template-cut
  required); sections reordered; intro trimmed. `7a0ef70b`
- **Wave 2** — Thinking (`a3fbf7f3`), skill sources + create (`2d391b67`), Jobs (`aace3452`),
  the hook library editor (`0aa17b10`), MCP servers (`b9f97416`).
- **His two last corrections** — "Documents" → **Loop context**; Hooks is now ONE checkbox list
  whose lines expand in place to edit/duplicate/delete (not a tick-list with a separate editor
  bolted under it). `6cbef65d`

Studio tests 23/23, full window suite 3063, every build clean, verified live by reading the window
(13 sections render; an agent auto-opens).

## What this did NOT do — and why it waits on him

The **Context tab** still shows the old full profile, so its definition sections now overlap the
Agents tab. Pruning it to context-only (sessions, knowledge, resolved subscriptions, weights, the
store) is the cleanup — but *what the Context tab becomes* is a product-direction call he explicitly
left open (*"maybe that context page could be more… I don't know"*). Ripping sections out of a
shared surface on a guess is the wrong move; this waits on his direction, then reopens as its own run.
