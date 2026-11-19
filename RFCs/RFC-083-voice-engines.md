# RFC-083 — Voice engines: speak and transcribe become transferable

::rfc{id=voice-engines title="Voice engines: speak and transcribe become transferable"}

::claims

## 0 · The objective

**Any native ability that has a surface — speaking today, transcribing today, whatever earns one
next — can be pointed at an external provider through configuration alone.** No provider's name in
our code, no release to adopt a better engine, and the native always standing when the external is
absent. The human does the pointing, in a settings surface he already uses.

This objective is the fixed point. While it holds, the prose, the spec and the functionality below
are all free to move toward it — a decided change moves the claim with it, and drift between claim
and code means the claim is authoritative and the code is what is wrong. An implementer whose slice
no longer fits returns here: if the different way still gets a provider plugged in by configuration
with natives standing, it serves.

## 1 · The problem, as what it costs now

- **The voice list is welded shut.** The window speaks Kokoro's 28 English voices and nothing can
  add a 29th without a code change. Better local engines exist on this machine *today* — tested
  2026-11-19, and the voices were good — and the only way to reach them is a bespoke integration
  per provider, which is the exact shape of cost this system removes everywhere else.
- **Dictation error is a daily tax with a known cause.** The shell transcribes with whisper.cpp
  **base.en** (`electron/apps/dictation.cjs`) — a small model. The cost is measured in every
  transcript: *"dachshunds"* for *dispatch*, *"seismic claims"*, *"Balanced Bank"* — each one a
  sentence the reader reconstructs or gets wrong. Whisper large-v3 runs locally on this hardware
  now; nothing lets the shell use it without editing the shell.
- **Each future provider would repeat both costs.** Without a slot, every improvement in a
  fast-moving field is an integration project. With one, it is an address typed in a settings row.

This section arbitrates: when two ways to build a slice differ, the one that lets a better engine
arrive *without code* wins.

## 2 · The design

### 2.1 · One config file, two readers

`~/.autobot/voice-engines.json` — owned by the harness settings like its siblings, read by both
halves (the shell natively; the window through a host door):

```json
{
  "engines": [
    { "id": "studio", "name": "Local studio", "url": "http://localhost:3900/v1",
      "key": "local", "kinds": ["tts", "asr"],
      "voices": [] }
  ],
  "transcriber": "native"
}
```

- `id` — stable, machine-chosen at row creation; every reference uses it, never the display name.
- `url` — the base of an **OpenAI-compatible audio API**, the lingua franca: synthesis is
  `POST {url}/audio/speech` (`{model, voice, input, response_format}` → audio bytes), transcription
  is `POST {url}/audio/transcriptions` (multipart, `model`+`file` → `{text}`). Anything speaking
  that dialect plugs in; most things now do.
- `key` — sent as `Authorization: Bearer <key>`; local servers accept any non-empty string.
- `kinds` — which abilities this row offers. A TTS-only row never appears in the transcriber picker.
- `voices` — the fallback listing (see 2.2): hand-typed voice ids used when the engine offers no
  listing endpoint.
- `transcriber` — `"native"` or an engine `id`: which engine the shell's **final** dictation pass
  uses. Drafts never move (2.4).

The shell exposes the file through the preload door the window already drinks from:
`window.systemview.voiceEngines.list() -> {engines, transcriber}` (read-only in the window; writes
happen in the settings surface, 2.5).

### 2.2 · The remote engine is a HOST capability — the shell owns it, surfaces drink from it

**This is harness machinery, not SystemView's.** The standing rule — already written into the
dictation seam, and the reason this design lands where it does: *capabilities belong to the
browser, surfaces belong to the app.* The shell implements the remote-engine adapter once and
exposes it through the same preload family dictation uses:

```
window.systemview.voice.voices()                    -> [{engineId, voiceId, name, tag}]
window.systemview.voice.speak(text, addr) -> handle    // addr = "<engineId>:<voiceId>"
window.systemview.voice.stop(handle)
```

Every hosted surface — SystemView today, any app the browser hosts tomorrow — gets external voices
by calling the door, with no per-app integration. Behind it, one adapter per configured row:

- `voices()` — `GET {url}/voices`, falling back to `GET {url}/audio/voices`, falling back to the
  row's hand-typed `voices` list. **Listing is the one hole in the lingua franca** — OpenAI's
  dialect fixes its voice names and standardizes no listing — so the probe order is the adapter's,
  and a provider that answers neither probe still works through typed ids.
- `speak(text, voice)` — `POST {url}/audio/speech` with `response_format: "wav"`, played through
  one `Audio` element the adapter owns. No streaming in v1: synthesize, then play.
- `available()` — a cached health probe (`GET {url%/v1}/health`, else the voices probe), re-checked
  on a short TTL. **Down means absent, silently**: the engine's voices drop from the list and
  nothing errors, because a cue must speak with whatever is standing.
- `stop()` — pauses and discards the owned element.

Engines never see markdown — they are handed the spoken form, same as Kokoro (`voice.js` §1's
standing rule).

### 2.3 · The merge — one picker, natives permanent

SystemView's `voice.js` composes as a SURFACE: **its own natives first** (in-page Kokoro's 28,
graded as today — a surface may carry a native engine of its own), then everything the host door
serves, each row tagged with its engine's display name. One list, one picker, no modes.
A remote voice is addressed as `<engineId>:<voiceId>` internally so `speak()` routes without a
registry; the picker shows the tag, not the address. The chosen voice persists as it does today;
if its engine is down at speak time, the call falls to the default native voice and says nothing
about it beyond the voice used — degradation is the design, not an error.

### 2.4 · The transcriber slot — generalizing the path that already exists

`electron/apps/dictation.cjs` already runs local-first with a remote fallback (the OpenAI audio
API). The slot generalizes that remote path instead of adding a second one:

- `transcriber: "native"` — today's chain, untouched: ffmpeg → whisper.cpp base.en, tiny.en drafts.
- `transcriber: "<engineId>"` — the **final** pass posts the same multipart to that engine's
  `{url}/audio/transcriptions` with its `key`; on any failure it falls back to the native chain in
  the same call, so a dead engine costs accuracy never words.
- **Draft passes always stay native-tiny.** Drafts are a latency product redone by the final pass;
  shipping every half-second buffer to an engine of unknown speed would make the live line stutter
  to improve text that gets thrown away.

### 2.5 · The settings surface — where he already goes

A **Voice & dictation** section in the harness drawer, beside worklist and auto-compaction
settings: the engine rows (add/edit/remove — name, url, key, kinds, typed voices), and the
transcriber picker (native + every `asr` row). Writes land in `voice-engines.json`; both readers
pick changes up without restart (the shell re-reads per transcription; the window's adapter
re-reads on its availability TTL).

### 2.6 · The provider is an APP — running and shown through the app layer, not ours to interface

A config row points at an address; nothing in a row makes the address ANSWER. In this browser the
unit that runs and shows is an **app** — SystemView is the native one, the rest are pulled in when
wanted — so an external engine's process belongs to the app layer, not to the voice machinery:

- **Hosting the face is the existing half.** A provider that serves a web UI is hosted as an app
  page at its own URL, in its own tab, exactly like any local application — the first engine
  tested serves its entire studio at the same port its API answers on, so there is no interface
  for us to build and nothing of it inside our surfaces.
- **Keeping it running is the new half, and it is small**: the app entry carries how the provider
  starts (its CLI or binary, headless), so "engine down" on a configured row can say *its app is
  not running* — and offer the start — instead of reading as a mystery absence. Until that lands,
  the row's TTL probe already tells the truth (voices absent while down), and starting the
  provider stays a hand's act.
- An engine row MAY name its app entry; a row with no app (a box on the LAN, a paid API) is just
  as legal — the app link is for providers that live on this machine.
- **And ADD-APP is POINTING, never installing** — the install and whatever licenses it carries
  happen outside the browser, in the app's own world. The add-app form grows to ask what the door
  already accepts (`addApp({title, url, start, autostart, …})` takes it all today; only the form
  never asks): the URL, a name **offered from the page it finds** — title and favicon, typed over
  freely — the start command for a local app that needs launching, the health URL, the autostart
  toggle. Point at it, boom, the row pops up — the registry already reads by mtime.

## 3 · Slices, in landing order

1. **The config file and its doors** — the json shape, the shell reading it, the preload exposing
   `voiceEngines.list()`. First because both halves read it and nothing else can land without it;
   rows are hand-written json until slice 5, which is a feature — the mechanics are testable
   before any UI exists.
2. **The host voice capability + SystemView's merge** — the shell's remote-engine adapter behind
   `window.systemview.voice.*`, and `voice.js` consuming the door beside its in-page Kokoro, the
   tagged picker. The capability is autobot's; SystemView is the first surface on it, judged by ear
   against a real local engine. Both halves ride one shell restart with slice 1.
3. **Degradation proven** — the TTL probe, down-engine voices absent, speak-time fallback to
   native. Separate from 2 because it is the half that lies if rushed: a list that errors or a cue
   that goes silent is worse than no feature.
4. **The transcriber slot** — the shell's final-pass routing with in-call fallback. After the TTS
   half so the capability door's shape is settled by use before a second ability rides it.
5. **The drawer section** — rows CRUD and the transcriber picker. Last because everything above
   works from hand-written config, and a settings UI over unproven mechanics is paint on wet wood.
6. **The provider as an app, and the add-app form that points at it** — the hosted page for a
   provider that serves a UI, the app-entry launch so a local engine's "down" can offer its own
   start, and the form asking for what the door already takes (URL → offered name and icon, start
   command, health, autostart). Last of all because every slice above is honest without it: the
   probe already says absent, and a hand can start the app and write the entry.

## 4 · What this does NOT add

- **No provider by name.** No VoiceStudio integration, no bundled models, no license accepted on
  anyone's behalf — a provider is an address the human types, and whatever terms it carries are
  between the human and it.
- **No cloning, designing, or managing voices in our surfaces.** That curation happens in the
  provider's own app; we list what it serves.
- **No streaming TTS.** Synthesize-then-play in v1; streaming is its own RFC if latency earns it.
- **No per-cue or per-agent engine choice.** One picker, one chosen voice, as today.
- **No change to what natives are.** Kokoro and the local whisper chain stay permanent and default;
  this RFC adds rows beside them, never a path to remove them.
- **No LAN/auth story beyond the key field.** A remote engine on another machine works if its URL
  answers; securing that is the connect arc's ground, not this one's.

:::approval{ask="Approve RFC-083 — speak and transcribe become transferable to configured external engines?"}
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §2.2's voice listing: the OpenAI dialect standardizes synthesis
but NOT voice listing, so the adapter probes two conventional paths and falls back to hand-typed
ids. If that fallback is unacceptable — if every engine must list its own voices live — v1 needs a
per-provider listing adapter, which reintroduces exactly the provider-specific code this design
exists to avoid.
:::

## Claims

:::approval{ask="Is this the complete list of claims for RFC-083?"}
Pressing this fixes the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
:::
