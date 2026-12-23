# Meeting Notes: Loop Context as an Agent Runtime Interface

**Date:** December 22, 2026  
**Status:** Concept exploration — proposed for agent review  
**Topic:** Evolving the harness's existing loop context into a dynamic, navigable interface for AI agents

## 1. Executive summary

The harness already has a mechanism called **loop context** (also referred to as **running context**): information injected into the model's context on every inference loop. The harness also has a context MCP.

The idea raised in this discussion is to evolve loop context beyond a collection of injected strings. Treat it as an **agent-facing runtime interface**: a compact, continuously updated view of available information, current state, and supported operations. Agents would navigate this interface through tool calls, and the harness would reflect the resulting state in subsequent inference loops.

The first proposed application is the context MCP. Instead of relying exclusively on vector search to discover information, an agent could always have a lightweight table of contents or structured overview of its context and navigate to specific information on demand.

This is an architectural concept, not yet a finalized design or a claim of measured performance improvement.

## 2. Current system — as described by the owner

- System context is present on every loop and contains persistent instructions.
- Loop context / running context is already injected on every loop.
- A context MCP already exists.
- The owner is exploring whether loop context can serve as an interactive interface rather than merely passive context.

The existing harness implementation, MCP schemas, storage model, and token budgets were not inspected during this discussion.

## 3. Proposed concept

**Context as an interface:** expose a compact, structured projection of runtime state that lets the agent discover resources, understand its current location, and interact with underlying software.

The conceptual model:

| Layer | Responsibility |
| --- | --- |
| System context | Stable instructions, identity, and rules |
| Loop context | Dynamic agent-facing representation of state, navigation, and capabilities |
| MCP / runtime | Authoritative storage, application logic, and operation execution |

Loop context is the display surface. Tool calls are the interaction mechanism. The harness and its connected services hold and update the actual state.

The interface itself does not execute code merely by appearing in context. Mutations and data retrieval occur through authorized runtime operations.

## 4. Initial use case: context MCP

### Proposed behavior

1. The context MCP publishes a compact overview of available resources and contextual scopes.
2. The harness injects that overview into every inference loop.
3. The agent chooses whether to navigate, inspect, search, or pin information.
4. A tool call executes the operation against the context MCP or its runtime adapter.
5. The runtime updates the relevant interface state.
6. The harness renders the updated view into the next loop.
7. The agent continues from the new state without having to rediscover its current scope.

### Illustrative interface

The following is an example representation only, not a required schema or a description of the current MCP's capabilities.

```yaml
context:
  revision: 17
  current_scope: project/harness
  available:
    architecture: 12 entries
    decisions: 8 entries
    active_tasks: 3 entries
    conversation_history: 42 entries
  open:
    - architecture/loop_context
  navigation:
    - open(path)
    - expand(path)
    - back()
    - search(query)
    - pin(path)
```

If the agent calls `open("decisions")`, the MCP returns the requested contents or navigation result. The runtime records the new scope, and the next loop's interface might show the decision index and breadcrumbs.

The key is not the YAML format; it is the combination of **persistent visibility, stateful navigation, explicit operations, and feedback after each interaction**.

## 5. Why this might be valuable

- **Discoverability:** An agent can see what categories of context exist without needing to formulate the correct search query in advance.
- **Orientation:** Scope, breadcrumbs, open resources, and pinned information can help the agent retain its place between inference loops.
- **Progressive disclosure:** Keep an inexpensive overview visible while allowing detailed content to be loaded when needed.
- **Reduced rediscovery:** Tracked navigation state may reduce repetitive searches or tool calls.
- **Explicit control:** Agents can choose which information to inspect or keep visible, subject to token and permission limits.
- **Runtime awareness:** The interface can reflect changes in connected systems on subsequent loops, without requiring a separate discovery call for every change.

These are hypotheses to test, not established results.

### Relationship to vector retrieval

Do not assume navigation will replace vector search. They solve complementary problems:

- Navigation is useful when the agent understands the structure of the information or needs to discover what exists.
- Semantic retrieval is useful when the agent has a natural-language query but does not know the relevant location or exact terminology.

A hybrid system can expose an index and navigation while retaining semantic, keyword, or other retrieval methods for deeper discovery.

## 6. Broader architecture opportunity

If the context MCP prototype is useful, the same loop-context mechanism could expose other runtime modules.

| Potential module | Example state exposed in loop context |
| --- | --- |
| Memory / context | Scopes, resource index, pinned material |
| Task manager | Active tasks, deadlines, dependencies, blockers |
| Filesystem | Open files, workspace structure, recent changes |
| Agent manager | Delegated tasks, worker status, findings |
| Execution engine | Running jobs, completion states, errors |
| Planning | Current objective, milestones, next decisions |

The result could resemble an **agent-facing runtime environment**, where tokens act as the display medium and tool calls act as inputs. Each module would contribute a bounded view of its own state.

This broader vision is an extension of the initial idea, not a requirement for the first prototype.

## 7. Design constraints and risks

- **Token budget:** Render a compact default view. Set per-module and total budgets, limit depth, and expand details on demand. Every loop injection has a cost.
- **Trust separation:** Treat resource contents and dynamically generated views as data, not automatically trusted instructions. Do not let retrieved material override system policy or grant new permissions.
- **Authoritative state:** The runtime, not the model's generated text, should be the source of truth. Render views from runtime state rather than trusting an agent to reconstruct it.
- **Validation and permissions:** Validate operation names, resource identifiers, and parameters. Enforce access control for every read and mutation.
- **Staleness and consistency:** Add a revision or equivalent freshness mechanism. Handle concurrent changes, missing resources, and errors explicitly.
- **Scalability:** Large context trees need pagination, summaries, grouping, or filtering; avoid injecting every resource or every module on every loop.
- **Lifecycle:** Decide when open views and pinned items expire, how session isolation works, and what survives a resumed conversation.
- **Failure behavior:** If a module is unavailable, expose a clear status and retain ordinary retrieval as a fallback.
- **Prompt injection:** Untrusted resource titles, descriptions, and content may contain instruction-like text. Clearly delimit them and ensure that privileged actions are enforced by the runtime.

## 8. Proposed MVP for engineering agents

**Goal:** Determine whether a stateful, navigable context MCP interface improves agent effectiveness relative to the existing approach.

### Suggested implementation sequence

1. **Inspect the current harness and MCP.** Identify the loop injection point, resource model, existing tools, session state, and context window limits. Reuse capabilities rather than rebuilding them.
2. **Define a minimal view contract.** Include a resource overview, active scope, available operations, open/pinned resources, revision, and status. Prefer stable resource IDs.
3. **Implement a bounded runtime renderer.** Produce a deterministic compact projection of context state at the loop boundary.
4. **Add or map navigation operations.** Start with listing, opening, going back, and searching; add pin/unpin if beneficial. Provide explicit errors for invalid or inaccessible resources.
5. **Wire the feedback loop.** Execute validated tool calls, update runtime state, and render the new projection on the next inference.
6. **Evaluate the prototype.** Compare the same representative tasks against the existing approach. Only generalize to other modules after measuring benefits and costs.

### Suggested evaluation

| Metric | What to compare |
| --- | --- |
| Task success | Whether the agent finds and applies the correct context |
| Retrieval calls | Number of calls, including redundant searches |
| Input tokens | Total injected context across the entire task |
| Output tokens | Agent interaction and reasoning-output cost where observable |
| Latency | Time to relevant information and end-to-end task completion |
| Reliability | Behavior after navigation, stale state, access denial, and module failure |
| Security | Resistance to instruction-like resource contents and unauthorized actions |

Suggested test scenarios: known-file retrieval, unfamiliar project orientation, locating a prior decision, switching between scopes, revisiting pinned context, searching for an item whose location is unknown, and resuming a session after state changes.

**MVP acceptance criteria (proposed):** an agent can discover available resources without a prior search, navigate and observe updated state on the following loop, retain semantic search as a fallback, operate within a configurable token limit, and pass permission and failure-handling tests.

## 9. Open questions

- What does the current loop context injection pipeline look like, and where should rendering be attached?
- What resource hierarchy and stable identifiers does the context MCP already support?
- Should interfaces use structured text, a lightweight DSL, or another representation? Which is most token-efficient and reliable for the target models?
- What state is session-specific versus shared across agents, and which operations modify each?
- How should the harness prioritize competing module views within the total token budget?
- How should the model be notified about external changes, and how often should the view refresh?
- Should pins store content, references, summaries, or a combination?
- How should the interface interact with context compaction and long-running sessions?
- What benchmark will establish whether the additional injected tokens are worth the gains?

## 10. Handoff

**Direction discussed:** Investigate loop context as an active, stateful runtime interface, beginning with context MCP navigation and discoverability.

**Recommended next action:** Have an engineering agent examine the existing harness and context MCP, then produce a minimal implementation proposal grounded in the actual codebase. Identify any already-supported operations, needed changes, test fixtures, and expected token overhead before implementing.

**Decision status:** No implementation, final schema, tool names, token budget, or performance claims have been approved or verified. All implementation details and test criteria above are suggestions for review.

## 11. Idea log

- **Original insight:** Turn the always-injected loop context from passive strings into an AI-native software interface.
- **First application:** A persistent, navigable table of context within the context MCP, complementing vector retrieval.
- **Core mechanism:** Tool interactions change runtime state; the next loop reflects that state in context.
- **Potential generalization:** Allow multiple runtime modules to expose bounded interfaces through a common loop-context mechanism.
- **Next checkpoint:** Review the existing architecture and define a minimal, measurable context MCP prototype.

## 12. Follow-up discussion: shared human/agent runtime interface

**Owner's additional direction:** Place the live interface in the location currently occupied by the agent whiteboard, which the owner rarely consults. This would let the owner watch the running interface change as the agent navigates.

Suggested interpretation:

- The agent's loop context and the human's visual dashboard should be separate renderings of the same authoritative runtime state.
- The dashboard should update in response to actual runtime operations, not depend on an agent generating a separate activity report.
- Show active scope, open resources, current module, navigation events, operation status, and other authorized observable state.
- Consider a read-only dashboard first. Human navigation, pins, or interventions could be added later with explicit authorization, acknowledgment, and concurrency handling.
- The interface exposes observable runtime activity, not the model's private reasoning.

## 13. Follow-up discussion: context MCP as a capability gateway

**Owner's additional direction:** Facilitate the runtime interface through the context MCP. Once it works, consider turning off the other directly exposed agent tools and absorbing their discoverability and invocation into the context MCP. The objective is to reduce tool-definition bloat by organizing tools within context instead of presenting every definition on every inference.

This extends the concept from context navigation to **capability navigation**.

### Proposed design

- Keep a small stable set of agent-facing interaction tools.
- Use a capability registry containing modules, operation identifiers, short descriptions, input schemas, permissions, and backend routing information.
- Display only a compact module index by default. Reveal detailed, typed operation contracts on demand.
- Route validated operations to existing service implementations through the gateway; they need not be merged into a single codebase.
- Render new navigation and operation state into loop context after gateway interactions.
- Allow the monitoring dashboard to observe the same authorized state changes.

Illustrative gateway surface (names are suggestions, not a committed API):

```text
navigate(resource_or_module_id)
describe(operation_id)
invoke(operation_id, validated_arguments)
search(query, scope)
```

Example: Enter the filesystem module, see relevant operations, inspect the input contract for read_file, invoke that operation, and observe the resulting open resource and status in the next loop. The agent does not need every filesystem operation schema injected into every inference.

### Important tradeoffs

- Fewer continuously exposed tool schemas may lower initial and per-loop input cost, but navigation, schema discovery, and routing can add calls and tokens. Benchmark total task cost and success rate rather than only schema size.
- The capability index must remain compact and useful; do not simply move the full tool list into a different context block.
- Validate each dynamically routed operation against its own typed schema and enforce the underlying authorization, sandboxing, approval, and audit rules. A general invoke tool must never bypass narrower service permissions.
- Preserve discovery of critical operations, clear error handling, and an appropriately restricted fallback when the gateway is unavailable.
- Remove direct tool exposure incrementally after measuring reliability. Avoid disabling all direct tools before the replacement is proven.

## 14. Follow-up discussion: persisting runtime state

**Owner's open question:** How should the running interface state be saved? JSON and graphs were suggested as possibilities.

### Recommended starting point (proposal)

Use a versioned structured JSON snapshot for each session, a capability/resource registry with stable IDs, and an append-only event journal where useful. Graph-shaped relationships can be represented in JSON or a database and need not require a dedicated graph database for the initial prototype.

Example logical snapshot:

```json
{
  "schemaVersion": 1,
  "sessionId": "example-session",
  "revision": 42,
  "activeModule": "context",
  "navigation": {
    "scope": "project/harness/decisions",
    "history": ["project/harness", "project/harness/decisions"]
  },
  "openResourceIds": ["decision-17"],
  "pinnedResourceIds": [],
  "pendingOperationIds": []
}
```

Separate session/view state from the underlying authoritative resource and tool records. Save resource references rather than duplicating full documents or schemas in every session snapshot. Store credentials and authorization policy outside agent-readable snapshots; revalidate access at operation time.

An append-only journal can record operation identifiers, authorized actor/session, state revisions, outcome, timestamp, and appropriately redacted arguments or result references. Snapshots plus adequately captured events can support state reconstruction, auditing, and replay of observable interface changes. This is not a guarantee of replaying the model's exact inference or safely re-executing side effects.

When relationships between resources, tools, tasks, agents, and decisions become important, model them as typed edges between stable nodes. Add graph queries or a dedicated graph store only if access patterns justify it.

### Additional questions for implementing agents

- How does the existing whiteboard UI receive updates, and can that channel serve the new dashboard?
- Which direct tools should be piloted through the gateway first? Which must remain available as control-plane or recovery capabilities?
- Can the current context MCP support dynamic operation descriptions and validated dispatch without invasive changes?
- Should the gateway's module index be generated from registered capabilities?
- Can state be rebuilt after a restart, and what event retention, redaction, and session-isolation rules are required?
- How will the harness prevent two agents or a human and agent from conflicting over shared state?
- What is the measured tradeoff between fewer injected schemas and extra discovery calls?

**Updated investigation order:** Build context navigation first; connect the human dashboard to the same runtime view; evaluate persistence and recovery; then pilot capability discovery and routing with a small module before removing direct tool exposure.

These follow-up sections record the owner's directions and questions while distinguishing recommended implementation choices from approved decisions.

## 15. Follow-up discussion: agent-controlled tool favorites

**Owner's additional direction:** Give agents an interface analogous to a human user's favorites, where they can check off or select their preferred tools.

This is a simple concrete application of the broader architecture: allow the agent to shape which capabilities are immediately visible in its own loop context.

### Suggested behavior

- The complete authorized capability registry remains discoverable through the context MCP.
- An agent can favorite or unfavorite a tool by its stable operation ID.
- Favorites appear in a compact quick-access section of the agent's loop context and in the human monitoring view.
- The agent can access a favorite through the existing gateway rather than navigating the full module hierarchy each time.
- Favoriting a tool does not confer permission, bypass approval, or execute the tool.
- Apply a configurable cap to quick-access entries and reveal full schemas only when useful or requested; favoriting must not recreate unbounded tool bloat.

### Distinct types of customization (proposed)

| Type | Scope | Example |
| --- | --- | --- |
| Favorites | Persistent across sessions for one agent identity | Frequently used context search and file operations |
| Working set | Temporary, session or task scoped | Test, build, and debug operations for the current task |
| Presets | Optional named configurations | Coding, research, planning |
| Recently used | Derived from authorized runtime events | Operations used within the current session |

The runtime should distinguish explicit agent preferences from automatically suggested or recently used operations. A human observing the dashboard may see which tools are favored or pinned, but should not silently alter an agent's working state without an explicit policy for such interventions.

### Illustrative persistence extension

```json
{
  "agentPreferences": {
    "agentId": "example-agent",
    "favoriteOperationIds": ["context.search", "files.read"]
  },
  "sessionWorkingSet": {
    "sessionId": "example-session",
    "pinnedOperationIds": ["execution.run_tests"]
  }
}
```

Store stable references, not copies of schemas or tool objects. Resolve references against the current capability registry and permissions on each relevant interaction. Handle renamed, disabled, unavailable, or unauthorized tools explicitly.

### Why it matters

The agent could gradually optimize its own navigational and tool-discovery experience based on its workload, instead of requiring the harness owner to manually determine the ideal tool list for every agent. Evaluate whether favorites actually reduce lookup calls, total tokens, and task latency without degrading capability discovery or security.

## 16. Consolidated direction for agent handoff

1. Inspect the existing harness, context MCP, loop context injection, and whiteboard UI.
2. Prototype a stateful context navigation interface rendered on every loop within a defined budget.
3. Render the same runtime state in the owner's existing whiteboard location for live observation.
4. Persist session state and resource references; consider a revisioned event journal and graph relationships where justified.
5. Pilot a small capability registry and gateway with on-demand operation schemas; retain existing tool implementations and authorization enforcement.
6. Add agent-controlled favorites and a task-specific working set to reduce repeated discovery.
7. Measure total input tokens, tool calls, latency, task success, and permission/failure behavior against the current harness before progressively retiring direct tool exposure.

**Final clarification for this meeting:** The owner has articulated an architectural direction and several concrete feature ideas. The proposed schemas, gateway signatures, persistence choices, and test plan are recommendations for engineering investigation, not verified properties of the current harness or finalized requirements.
