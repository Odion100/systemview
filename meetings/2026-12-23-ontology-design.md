# Ontology and Running Context — Living Design Meeting

**Last updated:** 2026-12-23  
**Status:** Exploratory; no integration architecture or tooling selected.  
**Working agreement:** Capture the user's intentions and corrections as the meeting progresses. Keep existing-system facts, intentions, tentative ideas, examples, and decisions separate. Do not invent internal system details. Update this document when an idea lands, changes, or is rejected.

## 1. Existing system (as described by the user)

- Context currently uses a vector store containing a corpus of documents organized into chapters. Search returns relevance scores.
- Running context is an existing concept: context that is continuously present and dynamic.
- Agents use a worklist while running; the worklist is tied to the skill or job being performed and can indicate its current mode or active skill.
- Hooks already work with the worklist.
- A skill-authoring skill already exists.
- JavaScript is the implementation language of interest.

These facts are limited to what the user has said; data schemas, APIs, lifecycles and infrastructure have not been supplied.

## 2. Intentions and emerging principles

- Explore OWL (Web Ontology Language) as a formal way to express knowledge for the existing AI system.
- Treat ontologies as contextual clues that supplement, rather than replace, what agents already do.
- Investigate whether semantic relationships can improve recall, reduce confusion, and maintain continuity.
- Explore system, project, and agent-owned ontology scopes. The precise inheritance, ownership, sharing, and governance rules remain open.
- Develop around context first. Once the model exists, hooks and additional behavior can be introduced as useful. Do not prematurely prescribe what those hooks do.
- Explore how semantic knowledge relates to the existing vector-based corpus instead of assuming it must be replaced.
- Understand the actual agent-facing representation: what is visible, what is retrieved, what is persistent, and how relationships can be navigated.
- Preserve the distinction between the knowledge model itself and the small contextual representation presented to an agent.

## 3. New ideas from the current discussion

- Different ontologies could be made active at different moments.
- The existing worklist might supply the active skill, job, or mode to determine which semantic knowledge is relevant.
- Skill authoring could optionally introduce task- or skill-relevant ontology definitions, potentially stored with or referenced by a skill.
- Running context might support something more interactive than static text: a currently relevant semantic view plus a mechanism for exploring neighboring concepts and their associated knowledge.
- These are user-proposed directions to explore, not chosen implementations. The worklist already has hooks; there is no assumption that new hooks must be added to begin experimenting.

## 4. Retrieval alternatives (open)

| Approach | Possible behavior |
|---|---|
| Ontology first | Identify relevant concepts, then use them to guide vector retrieval. |
| Vector first | Use existing search results to locate concepts or relationships, then enrich the results. |
| Hybrid | Combine semantic relationships and vector similarity; choose sequence adaptively if appropriate. |

No approach has been selected. Vector similarity and semantic relationships are complementary: one identifies similar text; the other connects explicitly modeled entities and concepts. Both can be useful with the existing corpus.

## 5. OWL learning notes

OWL is a declarative language for formally representing knowledge. RDF represents statements as subject–predicate–object triples. Turtle is one human-readable RDF serialization. OWL adds semantics such as classes, relationships, restrictions and logical entailments. A knowledge graph holds statements about entities. A reasoner can derive logical implications; a graph store or SPARQL engine alone does not necessarily provide OWL reasoning.

Core concepts:

- Class: category, e.g. Skill or KnowledgeDomain.
- Individual: named entity, e.g. SkillAuthoring.
- Object property: entity-to-entity relationship, e.g. concernsDomain.
- Data property: entity-to-value relationship.
- Annotation: explanatory metadata, e.g. rdfs:label.
- Axiom: formal logical statement, e.g. SpecializedSkill is a subclass of Skill.
- Import: an OWL mechanism for combining ontology definitions. Importing knowledge is not itself a policy for context relevance, agent access, or dynamic activation.

OWL generally uses an open-world assumption: absent knowledge is not automatically false. Missing facts, permission decisions, action execution, and mutable state management require separate design choices. In OWL, domain/range declarations can imply types rather than validate input as a conventional schema would. SHACL or application validation can be added separately if warranted.

### Illustrative Turtle (not a proposed schema for the user's actual system)

```turtle
@prefix : <https://example.org/knowledge#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

:Skill a owl:Class .
:SpecializedSkill a owl:Class ;
    rdfs:subClassOf :Skill .
:KnowledgeDomain a owl:Class .
:concernsDomain a owl:ObjectProperty .

:SkillAuthoring a :SpecializedSkill ;
    :concernsDomain :SkillDesign .

:SkillDesign a :KnowledgeDomain .
```

A reasoner can infer that SkillAuthoring is a Skill. A direct graph lookup can find that SkillAuthoring concerns SkillDesign without an OWL reasoner. The names and relationships above are illustrative only.

## 6. Agent-facing semantic context (exploration, not a protocol)

A key distinction is between **available** semantic knowledge and **visible** context. An agent might need a relevant portion of the graph, not every ontology in full.

A hypothetical readable context view:

```yaml
semantic_context:
  focus: SkillAuthoring
  active_scopes:
    - system
    - current-skill
  known:
    - SkillAuthoring concerns SkillDesign
  related_concepts:
    - id: SkillDesign
      relation: concernsDomain
  available_sources:
    - relevant document chapters, if linked
  navigation:
    - inspect a concept
    - follow a relationship
    - retrieve supporting text
```

The content and field names are examples, not assertions about the existing system. A context view might instead be plain Markdown, JSON, triples, or a hybrid. Related knowledge could be attached automatically, retrieved on demand, or both.

Navigation could involve resolving a concept, traversing a labeled relationship, inspecting the target, retrieving related document chapters, and refocusing the view. The graph supports the navigation; the running context can present the current focus and meaningful clues. No actual navigation functions have been implemented.

The example active-skill scope does not imply that every skill needs its own ontology: a skill could refer to concepts or subsets of shared ontologies. A worklist may drive selection without needing to contain the entire knowledge graph.

## 7. JavaScript implementation learning path (not a technology decision)

- Write a small ontology and facts in Turtle.
- Parse and store RDF in memory with N3.js.
- Query explicit graph relationships using direct lookups or a SPARQL engine such as Comunica.
- Understand the distinction between graph traversal, retrieval, validation, and logical inference before selecting a reasoner.
- Experiment with rendering one small slice of graph knowledge as agent-readable context.
- Explore linking concepts to existing corpus documents/chapters and comparing retrieval behavior.
- Only then assess how the experiments connect to running context, worklist, or skill authoring.

References:
- W3C OWL 2 Primer: https://www.w3.org/TR/owl2-primer/
- N3.js: https://github.com/rdfjs/N3.js
- Comunica RDF/JS querying: https://comunica.dev/docs/query/advanced/rdfjs_querying/

## 8. Unresolved questions

- Should the agent see graph statements, human-readable summaries, or a mixture?
- Should agents actively navigate relationships, should the runtime automatically expand context, or both?
- What should remain continuously present versus become active on demand?
- What are the boundaries between system, project, agent, and skill-related knowledge?
- How should concepts be connected to the existing documents and chapters?
- How should existing worklist state influence semantic focus?
- Should skill authoring produce new ontology definitions, reference shared concepts, or both?
- How should knowledge provenance, updates and conflicting claims be handled?
- When, if ever, is general OWL inference required versus direct graph traversal?

## 9. New learning anchor — object-oriented development and game design

The user recognized a strong analogy between OWL and object-oriented software development, particularly when designing video games. This is a helpful conceptual bridge for thinking about entities, classes, subclasses, properties, and relationships.

- OOP classes, instances, inheritance, and object references have rough analogues in OWL classes, individuals, subclass axioms, and object properties.
- OWL describes knowledge and supports logical entailment rather than implementing methods, mutable object state, or gameplay.
- OWL class membership may be inferred and an individual may belong to several overlapping classes. Axioms describe the meaning of relationships, not merely object layout.
- Game-world modeling is an illustrative analogy, not a choice to redesign the actual AI system around an OOP architecture.

## 10. Semantic navigation over the existing context corpus

The user is exploring a connected, potentially multi-hop model: when a skill runs, its relevant ontology knowledge becomes available; relationships point toward concepts, tools and other entities, each of which can be inspected and followed further.

- The user wonders whether object properties can themselves have associated ontological knowledge. Clarification: OWL supports property hierarchies, inverses, domain/range declarations, property chains and annotations. An object property relates individuals; the target can have its own outgoing relationships. To make a specific relationship itself a navigable entity with extra attributes or context, an explicit relationship record or separate metadata representation may be useful. These are alternatives, not identical OWL constructs.
- A graph can express nested-looking paths while storing shared concepts once and allowing cross-links or cycles. Navigation need not be limited to one tree or depth.
- The user is considering whether this is another organization of the existing context store rather than a reorganization or replacement.
- Open question: should semantic definitions and links live in a separate documentation/ontology layer pointing to the current corpus, or should existing documents be revised to accommodate semantic structure?
- Tentative recommendation (assistant, not a decision): keep the vector store and source corpus initially; add a separate semantic index or graph that references stable document/chapter identifiers. Start with mappings or metadata where feasible, revise source documents only when gaps, ambiguity, or missing identifiers justify it. A concept may link to multiple chapters, and a chapter may support several concepts.
- The ontology defines vocabulary and relationships; associated knowledge-graph assertions connect actual entities, tools, skills, and document references. Context rendering and navigation are still open. A skill could reference shared ontology modules or concepts rather than nesting full ontology contents inside object properties.
- A potential loop: active skill/worklist supplies focus; semantic graph identifies a related concept; linked text is retrieved from the existing corpus; further relationships can be followed; vector search remains available for discovery. No order or interface is confirmed.

Reference: W3C OWL 2 Structural Specification, https://www.w3.org/TR/owl2-syntax/ (property hierarchy, property expressions, annotation axioms).

## 11. Optional ontology companions within the existing corpus

The user proposes a possible authoring/setup mechanism: retain the existing context store and allow a corpus to include an ontology chapter or page, written in JSON or YAML. Ontological content could be supplied at the corpus, chapter or page level, optionally; the engine could support multiple granularities. The engine interprets those definitions into runtime knowledge. The user explicitly separates this setup mechanism from the broader question of runtime context behavior.

- This refines the previous separate-layer idea: semantic documentation might live *alongside or within the current corpus organization*, while being interpreted as structured graph knowledge rather than merely embedded as another text page.
- Do not require every page or chapter to have its own ontology. Broader declarations may provide reusable vocabulary; narrower companions may reference or extend it. Some companions may only assert relationships or link existing concepts to content rather than define new ontology classes.
- The user has not chosen a serialization or merge/activation policy. JSON-LD is a standard JSON representation of RDF and can represent OWL graph statements; plain JSON or YAML would need an explicit schema/mapping if interpreted as RDF/OWL. YAML may be convenient for authoring. No format has been finalized.
- A possible ingestion responsibility is to identify the semantic companion, parse it, resolve stable IDs and source links, associate it with its corpus/chapter/page scope, and make its structured knowledge available to the runtime. Keep source provenance and avoid assuming automatic inheritance/override semantics. A distinction remains between semantic definitions, graph facts, and runtime metadata.
- Existing document content and vector search can remain in place; this approach need not require rewriting all source documents. The engine's interpretation and indexing would require new capability or adaptation, though the exact change is unknown.
- Open/runtime questions remain: how much semantic knowledge is selected, activated, presented, navigated, retrieved, and linked to worklist or running context; how scopes combine; how duplicates/conflicts and references are managed.

Reference: W3C JSON-LD 1.1, https://www.w3.org/TR/json-ld/ (relationship to RDF).

## 12. Clarification: ontology documents are substantive documentation, not merely indexes

The user corrected the previous depiction of a lightweight YAML semantic manifest or pointer-only index. The intended ontology document combines meaningful explanatory documentation and formal, machine-interpretable semantic knowledge in the same authored artifact. It can describe the system in its own right, define concepts and their significance, express formal relationships, and reference other parts of the corpus where appropriate. It should retain value even without following those references.

- The document may include prose, definitions, explanations, examples and other useful domain documentation alongside identifiable structured statements. The exact extent and sections are not specified.
- The engine should know how to extract and interpret the programmatic portion it needs at runtime, while the authored document remains meaningful documentation.
- JSON, YAML and potentially XML are candidate formats. The user specifically raised XML as possibly suitable for mixing prose and structure; no format has been chosen.
- A custom structured documentation format would need an explicit mapping to OWL/RDF if formal OWL semantics are required; not every narrative sentence becomes a logical axiom. The relationship between narrative sections and formal statements should be explicit enough for authors and the interpreter.
- References to other corpus pages are part of the model, but not its sole function.
- The previous semantic-navigation layer idea remains relevant as a possible runtime capability. However, the pointer-only or minimal-manifest depiction is superseded as an account of the user's intended authored document.
- Optional corpus/chapter/page granularity and the distinction between setup and runtime behavior still stand as exploratory directions.

Illustrative mixed-content shape only (not a chosen schema):

```xml
<ontology id="example-domain">
  <documentation>
    <title>Example domain</title>
    <description>Substantive explanation of the domain and its purpose.</description>
    <section title="Important distinctions">
      Narrative knowledge that helps a reader understand the model.
    </section>
  </documentation>
  <concept id="example-concept">
    <definition>What this concept means in the domain.</definition>
    <relationship type="relatedTo" target="another-concept"/>
    <reference chapter="example-chapter"/>
  </concept>
</ontology>
```

This is not standard OWL/XML; it illustrates a possible custom documentation envelope. The user's actual ontology grammar, extraction behavior, and runtime representation remain to be designed.

## 13. Refined authoring direction: existing tagged Markdown

The user disclosed that their system already parses Markdown and tags, and renders interactive Markdown in their browser. Rather than introducing a standalone XML documentation format, they see the possibility of leveraging the existing Markdown authoring and parsing infrastructure to express and visually depict ontological knowledge.

- Existing-system facts added: Markdown/tag parsing and interactive Markdown browser rendering already exist. Their grammar and implementation are unknown.
- Emerging direction: write substantive documentation in Markdown and embed machine-interpretable semantic tags or blocks. The existing parser could be extended or reused where suitable.
- A single authored document could have a readable documentation view, an interactive visual view of its concepts/relationships, and an extracted semantic representation for runtime use.
- Keep source prose and formal claims recognizably distinct; the parser may map explicit tags to graph/OWL structures if OWL semantics are desired. A custom Markdown tag is not itself an OWL axiom unless interpreted as such.
- Visual navigation and runtime context navigation might be different presentations of the same semantic information. No commitment has been made about rendering interactions, APIs, or runtime behavior.
- This supersedes the need to introduce standalone XML merely to mix documentation with structured information. XML, JSON-LD, RDF or other formats could still be internal exchange/representation choices if useful; no serialization standard is selected.

## 14. Authoring format direction: XML preferred

The user revisited the tagged Markdown idea and now prefers an XML authoring format closer to the earlier illustrative mixed-content document, rather than authoring ontologies directly in their existing tagged Markdown system.

- This supersedes the previously favored tagged Markdown authoring direction (section 13). Existing Markdown parsing and interactive browser rendering remain existing-system facts and might still be useful for presenting knowledge, but are not the chosen authoring basis.
- The intended XML is a substantive, readable documentation format containing explanatory prose, concept definitions, properties, relationships and references. It is not merely a pointer manifest.
- The earlier XML depiction is a conceptual starting point, not an accepted tag schema. No final schema or parser has been specified; the user has not chosen between a custom XML document model and a standard OWL serialization for internal use.
- Preserve the exploratory corpus/chapter/page optionality and context-first approach. Runtime representation, graph interpretation, visual rendering, retrieval and navigation remain open.
- Record XML as the current user preference, allowing later revision.

## 15. Decision log

- Confirmed working agreement: maintain this Markdown record and revise it as the discussion evolves.
- Stated direction: context-first exploration, with the possibility of adding behavior later.
- Clarified authoring intention: ontology documents must combine substantive documentation and structured semantic content; a pointer-only manifest is insufficient.
- Current authoring format preference: XML, modeled on the earlier mixed-documentation-and-ontology example, rather than extending existing tagged Markdown. This supersedes that earlier candidate. Exact XML schema and formal mapping remain open.
- No confirmed choice of retrieval ordering, context format, ontology granularity, storage engine, reasoner, event hook, or integration interface.
