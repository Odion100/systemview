# App capabilities — the grant table, projected

This file is PROJECTED — hand-written by nobody; see `tools/project-ontology.mjs` and the
regeneration check. The source is the shell's own grant table: every word an app's manifest may
ask for, and the namespaces each one hands over. These concepts carry NO `is-a` edge on purpose:
no authored `capability` concept exists on the ladder yet, and a projection authors nothing —
the absence is stated here rather than quietly filled.

<ontology scope="system" label="App capabilities" derived="electron/apps/capabilities.cjs">

<concept id="capability-dictation" label="dictation">
Asked for by name in an app's manifest; granted, it maps to the whole `dictation` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-voice" label="voice">
Asked for by name in an app's manifest; granted, it maps to the whole `voice` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-voiceEngines" label="voiceEngines">
Asked for by name in an app's manifest; granted, it maps to the whole `voiceEngines` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-terminal" label="terminal">
Asked for by name in an app's manifest; granted, it maps to the whole `terminal` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-nudge" label="nudge">
Asked for by name in an app's manifest; granted, it maps to the whole `nudge` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-compaction" label="compaction">
Asked for by name in an app's manifest; granted, it maps to the whole `compaction` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-projects" label="projects">
Asked for by name in an app's manifest; granted, it maps to the whole `projects` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-auth" label="auth">
Asked for by name in an app's manifest; granted, it maps to the whole `auth` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-agents" label="agents">
Asked for by name in an app's manifest; granted, it maps to the whole `agent` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-components" label="components">
Asked for by name in an app's manifest; granted, it maps to the whole `components` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-systemlynx" label="systemlynx">
Asked for by name in an app's manifest; maps no systemview namespace — what it hands over is delivered outside the namespace table, and the grant is still a grant.
</concept>

<concept id="capability-context-read" label="context:read">
Asked for by name in an app's manifest; granted, it maps to `context` (notes); `vectors` (status, search, collections, records, embed). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-context-write" label="context:write">
Asked for by name in an app's manifest; granted, it maps to `context` (save, remove); `vectors` (index, upsert, remove, drop). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-jobs-read" label="jobs:read">
Asked for by name in an app's manifest; granted, it maps to `jobs` (list, get, runs, events, subscribe, vocabulary); `watches` (list). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-jobs-write" label="jobs:write">
Asked for by name in an app's manifest; granted, it maps to `jobs` (save, remove, rate); `watches` (save, remove). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-files-read" label="files:read">
Asked for by name in an app's manifest; granted, it maps to `files` (readFile, listFiles, search, gitState, changedFiles, getDiff). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-files-write" label="files:write">
Asked for by name in an app's manifest; granted, it maps to `files` (writeFile, stageFiles, stageHunk); `documents` (sendUpdate, fires, releaseFires). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

</ontology>
