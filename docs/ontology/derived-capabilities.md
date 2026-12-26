# App capabilities — the grant table, projected

This file is PROJECTED — hand-written by nobody; see `tools/project-ontology.mjs` and the
regeneration check. The source is the shell's own grant table: every word an app's manifest may
ask for, and the namespaces each one hands over. These concepts carry NO `is-a` edge on purpose:
no authored `capability` concept exists on the ladder yet, and a projection authors nothing —
the absence is stated here rather than quietly filled.

<ontology scope="system" label="App capabilities" derived="electron/apps/capabilities.cjs">

<concept id="capability-dictation" label="dictation">
The `dictation` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `dictation` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-voice" label="voice">
The `voice` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `voice` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-voiceEngines" label="voiceEngines">
The `voiceEngines` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `voiceEngines` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-terminal" label="terminal">
The `terminal` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `terminal` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-nudge" label="nudge">
The `nudge` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `nudge` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-compaction" label="compaction">
The `compaction` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `compaction` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-projects" label="projects">
The `projects` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `projects` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-auth" label="auth">
The `auth` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `auth` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-agents" label="agents">
The `agents` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `agent` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-components" label="components">
The `components` capability — asked for by exactly that word in an app's manifest; granted, it maps to the whole `components` namespace. A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-systemlynx" label="systemlynx">
The `systemlynx` capability — asked for by exactly that word in an app's manifest; maps no systemview namespace — what it hands over is delivered outside the namespace table, and the grant is still a grant.
</concept>

<concept id="capability-context-read" label="context:read">
The `context:read` capability — asked for by exactly that word in an app's manifest; granted, it maps to `context` (notes); `vectors` (status, search, collections, records, embed). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-context-write" label="context:write">
The `context:write` capability — asked for by exactly that word in an app's manifest; granted, it maps to `context` (save, remove); `vectors` (index, upsert, remove, drop). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-jobs-read" label="jobs:read">
The `jobs:read` capability — asked for by exactly that word in an app's manifest; granted, it maps to `jobs` (list, get, runs, events, subscribe, vocabulary); `watches` (list). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-jobs-write" label="jobs:write">
The `jobs:write` capability — asked for by exactly that word in an app's manifest; granted, it maps to `jobs` (save, remove, rate); `watches` (save, remove). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-files-read" label="files:read">
The `files:read` capability — asked for by exactly that word in an app's manifest; granted, it maps to `files` (readFile, listFiles, search, gitState, changedFiles, getDiff). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

<concept id="capability-files-write" label="files:write">
The `files:write` capability — asked for by exactly that word in an app's manifest; granted, it maps to `files` (writeFile, stageFiles, stageHunk); `documents` (sendUpdate, fires, releaseFires). A capability missing from the table is ABSENT, not denied — the gate hands over only what this row names.
</concept>

</ontology>
