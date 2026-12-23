# Everything Application — Connected Harness Architecture
## Meeting notes and agent handoff

**Date:** December 22, 2026  
**Revision:** 5 — clarifies restricted native terminal execution as an alternative to provisioning a separate sandbox per visiting agent.  
**Status:** Design discussion; not an implementation specification.

> **Read first:** This is a record of the owner's direction. Keep the design simple and build around the harness that already exists. Do not interpret earlier metaphors or assistant suggestions as requirements for additional services, data models, or subsystems. This revision supersedes the earlier speculative architecture. The prior version remains in the document's version history.

## 1. The vision

The owner is building an everything application: a general-purpose, continuously evolving environment for operating businesses, organizations, and households, developing software, and working with AI agents.

The application is a browser-like Electron harness that can run and display locally hosted web applications. Each installation can act as a connected node. The harness already includes an IDE and supports locally registered applications.

The same system should be able to function as:

- A personal or business workspace.
- An application browser and launcher.
- An AI-assisted software factory.
- An IDE for building and maintaining applications.
- A workforce interface for managing agents without needing the IDE.
- A connected environment in which agents can interact with other nodes, applications, and humans.
- A headless node, operated through a CLI without an Electron window, for servers or other infrastructure.

The owner wants software to evolve continuously. Humans and agents can develop new applications, improve existing ones, and distribute changes across the network using Git and SSH. The harness should not have to be rebuilt each time somebody creates an application.

**Core architecture: a harness, local applications, connected nodes, agents, SSH, and Git.**

## 2. What already exists and what is envisioned

The following reflects the owner's description; the implementation has not been independently inspected in this meeting.

| Component | Status / intended role |
|---|---|
| Custom harness | Existing application and runtime environment. |
| Electron shell | Desktop interface for running local applications. |
| Local web applications | Existing model: applications are independent local web apps that register with the harness, rather than being hardcoded into it. |
| IDE | Already built into the harness; the environment acts as a software factory. |
| Business workspace | Accounting, spreadsheets, and other business capabilities. |
| Workforce | User-friendly agent and workforce management, as an alternative to operating through the IDE. |
| Arbitrary new applications | Can be created by users or their agents and registered with the harness. |
| Headless CLI | Envisioned way to create and run a node without the desktop interface. |
| Cross-node agent presence | Envisioned extension of the existing harness. |
| Git/SSH distribution | Envisioned foundation for distributing software and organizational changes. |
| Update skills/procedures | Envisioned conventions for submitting and applying different types of changes. |

Do not assume the exact current implementation or introduce a new application framework without inspecting the codebase.

## 3. Nodes are the fundamental unit

Every installation of the harness can become a node in the network. A node could be a desktop computer, a laptop, a server, or a headless instance that serves a particular purpose.

Nodes can participate in households, organizations, or other trusted groups. Access is governed by identity, organizational membership, keys, tokens, and the permissions associated with the destination.

The owner used buildings, offices, rooms, and locks as an analogy to reason about nodes and access. This is not a commitment to implementing a separate room service or formal room object hierarchy.

- Entering a node is analogous to entering an office or room.
- After authorized entry, ordinary application, folder, resource, and tool access rules govern what the visitor can do.
- Applications or departmental interfaces within a node could themselves feel like rooms.
- Some nodes can be generally accessible to organization members; others can require a particular authorization level.
- A node may be dedicated to a function, such as receiving or distributing updates.
- A formal room feature could emerge if it becomes useful, but it is not required to implement the core concept.

### Personal use: all computers as one logical workspace

The owner identified a compelling benefit even without organization or household collaboration: a single person can connect all of their own computers and interact with them as one workspace. A laptop, desktop, home server, and other personal devices can each contribute their own applications, files, tools, and computing resources. The user or their agent can select and operate authorized resources across those machines from any connected harness interface.

This makes the personal version useful independently of the organizational features. The unified experience does not require pooling device memory, running a single distributed operating system, or automatically mirroring every file. Each machine remains a distinct node; the harness unifies access and hides unnecessary connection details.

## 4. SSH and agent presence

The owner identified a simpler model than agent delegation or computational migration.

An AI agent already interacts with its environment through structured observations, tool calls, messages, and responses. An SSH session similarly lets a human operate another computer while remaining on their original computer. The agent does not need to transfer its entire context just to interact with a different node.

### Basic interaction

1. The resident agent operates through the harness on PC A.
2. The harness opens an authorized connection to PC B.
3. PC B provides the appropriate local tool results, application events, or conversation messages.
4. The agent on PC A processes those observations in its existing context.
5. Its actions or messages are transmitted back to PC B.

The same agent continues reasoning, whether the result comes from its own computer or the destination. The destination can display the agent as a visitor without creating a separate AI instance.

SSH should be seamless from the agent's perspective. The harness handles connection setup, credentials, encryption, and access. The agent interacts with meaningful nodes, applications, tools, and people rather than SSH commands or secret material.

A mesh network or relay could be used where reachability requires it, but the owner does not want to make a complex network architecture a prerequisite. SSH provides the initial model for secure interaction with reachable nodes.

### Optional context movement

Full context transfer, rehydration, or moving the reasoning loop to another machine may be useful in the future. It is not required for visiting another harness, running a remote tool, or communicating with another person. Keeping context at the origin is the ordinary design direction.

## 5. Visitor agents and human collaboration

The owner also wants agents to enter other harnesses socially, not merely execute terminal commands.

Example: the owner tells an agent to get approvals from several people in an organization.

- The agent appears as a visitor in the appropriate harnesses.
- It can establish several remote presences under its same identity.
- A recipient can have a new conversation with the visitor.
- Messages go back to the resident agent, which retains the task context.
- A visit can wait until a recipient is available, rather than requiring an immediate response.
- The agent may leave and return later.
- Recent conversations could be resumed, while old ones could expire and begin anew.

The local user experiences a conversation with the visiting agent. The resident agent experiences it as another interaction in pursuit of its original objective. Neither requires the destination to receive its full memory.

Relevant implementation considerations: distinguish conversations when the agent speaks to multiple people; permit the recipient to defer or decline a visit; associate approvals with the action being approved; and keep pending interactions resumable across connection interruptions. These are implementation concerns, not additional required subsystems.

## 6. The shell and the software factory

The harness is the platform. The applications it hosts are independent web applications.

```text
Harness node
├── Electron shell (desktop presentation)
│   ├── IDE / software factory
│   ├── Workforce interface
│   ├── Business applications
│   └── Other registered local web applications
├── Harness runtime and local services
├── Agent and cross-node interaction
├── Git and SSH integration
└── Node identity, credentials, and access management

Headless node
└── Harness runtime and CLI, without an Electron window
```

A user may predominantly use the Workforce application without interacting with the IDE. Another user or agent may use the IDE to build applications and register them with the harness.

The application registration model is important: adding an accounting tool, spreadsheet, department interface, project management app, or entirely new application should not necessarily involve changing the harness itself.

An organization's operations can be represented by the applications its users actually use. Departmental spaces can emerge naturally as application interfaces and resources, instead of requiring a separate abstraction for every department.

## 7. Git and SSH as the distribution foundation

The owner wants to build on Git itself, not require GitHub as the permanent infrastructure.

Nodes can maintain Git repositories and exchange changes through authorized connections. Git history supports tracking and reviewing changes across independently developed software. The harness can make these workflows accessible to agents and humans.

The topology should remain flexible:

```text
Direct exchange                  Shared distribution node

Node A <--> Node B               Node A --> Update node <-- Node B
             |                                  |
             v                                  v
           Node C                             Node C
```

- Nodes may exchange changes directly when appropriate.
- An organization may choose a shared node as an update destination or distribution point.
- A headless node can act as a server for updates without a desktop interface.
- Different organizations or applications may choose different distribution arrangements.
- A mandatory central server is not part of the concept.
- GitHub may be convenient during development, but the target architecture does not require GitHub to host repositories or mediate every exchange.

Git and SSH supply tools for versioning and transport, not the entire deployment workflow. The harness and its skills can implement the submission, review, approval, integration, deployment, and recovery procedures relevant to the organization. Directly exchanging Git changes and safely updating a running application are related but separate operations.

## 8. Three channels or scopes of change

The owner identified three kinds of updates. These are conceptual scopes, not necessarily exactly three repositories, branches, services, or network connections.

| Change scope | What changes | Example |
|---|---|---|
| Platform / harness | The shared runtime, shell, or core harness capability | Improve application registration or visitor interaction. |
| Application | An independently registered local web application | Add a reporting feature to an accounting app or improve a department interface. |
| Organizational | Organization-specific procedures, skills, configuration, workflows, or other organizational artifacts | Revise an approval process for a business or update team-specific operating rules. |

An organizational change might live within or be distributed with a department's application. The scopes may overlap physically and need not be rigidly separated. The relevant distinction is the intended target and effect of the change.

A platform update changes the environment itself. An application update changes one of the applications running in that environment. An organizational update changes how a particular organization operates, which may be represented through its applications, skills, or configuration.

This meeting did not determine that all business records, financial transactions, personal data, conversation histories, or secrets should be stored in Git. The owner described distributing changes, and the exact storage and synchronization strategy for operational data remains a separate practical decision.

## 9. Skills define procedures for changes

The owner's direction is to manage changes through skills: reusable instructions that tell agents how a certain kind of change should be prepared and submitted across nodes.

A proposed workflow, kept deliberately general:

1. Identify what is changing: platform, application, or organization.
2. Follow the relevant skill for that change.
3. Implement and validate the change in its appropriate repository or workspace.
4. Submit or transmit it through the permitted Git workflow.
5. Apply it on the appropriate destination nodes according to their update procedures.

A skill can specify whatever conventions are needed for the particular scope: code checks, documentation, review, approval, commit format, compatible versions, or release instructions. The exact rules are up to the owner's implementation.

A node that receives a proposed application change does not necessarily need to accept or install it immediately. The applicable procedure determines how the change becomes active. Keep review and authorization within the harness rather than relying on a hosted Git platform to supply every workflow feature.

### 9.1. Configurable validation and distribution procedure

The owner proposed a concrete procedure for distributing updates across the connected nodes:

1. An originating node produces an update and pushes the candidate directly to the selected validation nodes.
2. Multiple nodes validate the candidate; which nodes are eligible, and how they are selected or elected, is configurable.
3. When the required validation passes, the validated update is pushed to a designated central distribution node.
4. Other nodes can retrieve the approved update from that distribution node.

```text
Originating node
    │ direct candidate push
    ├──> Selected validator A
    ├──> Selected validator B
    └──> Selected validator C
                   │ required checks pass
                   ▼
        Designated distribution node
                   │ approved update retrieval
            ┌──────┼──────┐
            ▼      ▼      ▼
          Node D  Node E  Node F
```

This is a configurable procedure, not a requirement that every organization use the same validation topology. A simple update could have fewer validators; a more important update could have broader validation. The designated distribution node can be an ordinary harness node or a headless CLI node. It is a convenient source of validated updates, not necessarily a central authority for all network activity.

A corresponding skill can describe the eligible validators, selection or election procedure, required checks, number of passing results, publishing destination, and retrieval policy. These details remain configurable; no specific consensus algorithm or mandatory number of validators was chosen.

Implementation recommendation: distinguish candidate revisions from released revisions; validate the proposed change without automatically activating unvalidated code in ordinary use. Promote the exact Git commit (and corresponding build artifact if applicable) that passed validation. If the candidate changes, validate the new revision according to the applicable procedure. This is enough to preserve the owner's simple workflow without inventing a separate CI/CD platform.

The same general procedure can be used for platform, application, or organizational changes, with validation rules adapted to the scope.

## 10. Identity, access, and local execution

The owner already regards authentication as ordinary engineering work. Security is foundational but should not dominate or complicate the visible agent interaction model.

The harness manages:

- Node and user/agent identity.
- Organization membership and access levels.
- SSH keys and host verification.
- Access tokens and encrypted secret storage.
- Permission checks for destination resources and applications.
- Credential handling without putting secrets into the model context.

Some nodes may be broadly accessible to members. More sensitive nodes, folders, tools, and applications can enforce narrower access. The presence of a visiting agent does not imply access to unrelated resources or administrative functionality.

### Restricted native execution rather than a separate sandbox per visit

The owner clarified that sandboxing a visiting agent does not necessarily mean creating a separate container, VM, or duplicated computing environment. A visitor can have a normal terminal session on the actual destination node, with access limited to the resources it is authorized to use.

For example, a visit may allow read/write access to a shared project, read-only access to reference files, and invocation of approved application tools, while denying access to private files, credentials, administrative privileges, or unrelated resources.

A suggested simple default for ordinary trusted visits:

1. Verify the visitor's identity and applicable access grants.
2. Establish the destination terminal session under an appropriately restricted operating-system identity, or use an execution broker that enforces the intended permissions.
3. Let the agent operate normally using the destination's installed software and permitted files and tools.
4. Close the session and revoke temporary grants when the visit ends.

Enforce the restrictions outside the model itself. Hiding files from the UI, asking the agent to stay within certain folders, or relying on shell command filtering alone is not sufficient. Do not give arbitrary terminal execution the full privileges or secrets of the destination's primary user. On suitable systems, OS users, groups, and filesystem ACLs provide useful access controls; process-level filesystem, network, and resource restrictions can add isolation when required.

Use stronger process sandboxing, containers, or VMs when executing untrusted code or when the workload requires a stronger security boundary. These are optional execution mechanisms, not mandatory infrastructure for every visit. Restricted native execution is the recommended default for appropriate trusted interactions, with the level of isolation chosen based on the task and host platform.

The owner originally asked about local sandboxes rather than rented remote sandboxes. A node can run an isolated local execution environment when needed, but a visitor's conversation or mere presence does not require a new sandbox or separate model process.

A sandbox using existing hardware has no inherent per-instance cloud fee. Its practical cost comes from computational resources, electricity, maintenance, and any model or service usage. The isolation mechanism and resource limits should fit the actual workload and platform.

For code execution or application updates, select appropriate isolation and validation. Do not assume that an ordinary container, network membership, or encrypted transport is by itself sufficient authorization for arbitrary code execution.

## 11. How the pieces fit together

```mermaid
flowchart LR
    A[Harness node A] <-- SSH: agent and tool interaction --> B[Harness node B]
    A <-- Git: authorized changes --> B
    A <-- Git or SSH --> C[Optional headless update node]
    B <-- Git or SSH --> C
    A --> P[Registered local applications]
    B --> Q[Registered local applications]
    P --> W[IDE / Workforce / business apps]
    Q --> X[Other departmental apps]
```

The diagram is conceptual; it does not specify separate services or require all nodes to run the same applications.

Taken together, the system allows a person or agent to operate a business through applications, write new software inside the software factory, submit improvements to the appropriate projects, distribute changes, and visit other connected nodes to collaborate with people or use authorized resources.

The harness itself evolves independently from the applications and the organization-specific changes it hosts.

## 12. Handoff priorities for implementation agents

- Start from the actual existing codebase. Identify the existing Electron shell, CLI possibilities, application registration, built-in IDE, Workforce and business interfaces.
- Keep nodes as the core network and access abstraction. Do not invent a mandatory room model merely because rooms were used as a metaphor.
- Reuse the existing local web application registration mechanism. Do not move every application into the harness itself.
- Explore the smallest useful SSH-based cross-node visitor interaction without requiring migration of agent context.
- Explore headless node operation using the same underlying harness capabilities.
- Preserve Git as the foundation for exchanging changes, with support for direct exchange and optional shared update nodes.
- Respect the three scopes of updates without forcing a particular repository topology.
- Use skills to capture submission and update procedures. Support direct candidate pushes, configurable multi-node validation, and promotion to a designated distribution node for retrieval.
- Keep authentication and secrets behind the harness. Prefer restricted native execution for suitable trusted visits; provision stronger isolation only when required by the workload and threat model.
- Add complexity only when a real requirement calls for it.

### Questions that remain open

- How the existing harness currently organizes its application registration, agent sessions, and CLI or service interfaces.
- Which specific organizational artifacts should be Git-versioned versus ordinary application-managed data.
- How different update scopes are represented in repositories and application manifests.
- How a node selects, validates, and activates incoming updates.
- Which nodes should be directly connected, which should be headless, and which should serve shared distribution functions.
- Whether formal rooms are needed beyond nodes, applications, folders, existing permissions, and ordinary conversations.

These are open implementation questions, not prerequisites for the conceptual design.

## 13. Suggested prompt for the owner's agents

> Read these meeting notes and inspect the existing harness before proposing changes. This is a browser-like Electron application and software factory that already supports independently registered local web applications. Build around that existing architecture. Every installation can be a connected node, including headless CLI nodes. Use SSH as a managed means of connecting and interacting across nodes, and Git as the foundation for exchanging changes directly or through optional shared nodes. An agent can visit another harness or interact with its users without moving its reasoning loop or copying its entire context. Distinguish platform updates, independent application updates, and organization-specific changes, while allowing organizational changes to live within applications where appropriate. Skills should guide submission and update procedures, including the configurable direct-push, selected-validator, approved-distribution-node workflow. Treat rooms as an analogy for nodes and application spaces, not a mandatory new subsystem. Keep the architecture straightforward: reuse what exists, identify the smallest practical next step, and flag assumptions rather than inventing additional requirements.

---

**Closing principle:** The harness is a continuously evolving application environment and software factory; nodes connect through familiar secure infrastructure; agents move their presence rather than necessarily moving their computation; applications are independently registered; and Git-based procedures allow the platform, applications, and organizations to evolve without requiring a central hosted Git provider.

This document captures the owner's corrected vision. It does not prescribe an implementation stack, formal room hierarchy, central orchestrator, mandatory agent migration, or cloud sandbox service.
