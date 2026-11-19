// VOICE FROM THE HARNESS — the engine this window should be using whenever it is running inside
// the shell.
//
// HIS RULING, and it is a correction to how I first built this: *"you should be getting the
// functionality from the harness."* Speech is not a SystemView feature that the shell also happens
// to have — it is a harness CAPABILITY, like `files`, `dictation` and `vectors`, and SystemView is
// one of its consumers. The difference is not cosmetic:
//
//   * ONE MODEL FOR THE WHOLE WINDOW. The weights live once at ~/.autobot/models/voice and every
//     app the shell hosts speaks with them. In-page, every app would fetch its own 86MB into its
//     own browser cache, and the product would sound different depending on which tab you were in.
//   * THE WINDOW NEVER DOES INFERENCE. Generation happens in a node child process out in the
//     shell — so a long reply cannot jank the UI, and a crash in the model is a rejected promise
//     instead of a dead renderer.
//   * APPS THAT DO NOT EXIST YET GET IT FREE, which is the whole argument for a capability.
//
// IT IS STILL ONE FUNCTION DIFFERENT from the in-page engine. The player — the audio context, the
// pause, the buffer cache, the seekable loop — is `speechEngine.js` and is shared.
import { makeSpeechEngine } from "./speechEngine";
import { KOKORO_VOICES, bestVoice } from "./kokoroVoices";

/** The capability, or null when this window is not inside the harness (a plain browser tab). */
export const door = () => {
  try {
    return (typeof window !== "undefined" && window.systemview && window.systemview.voice) || null;
  } catch {
    return null;
  }
};

export const available = () =>
  !!door() && typeof window !== "undefined" && !!(window.AudioContext || window.webkitAudioContext);

// BASE64 FLOAT32 OVER IPC, decoded straight into the samples an AudioBuffer wants. Nothing encodes
// a WAV on either side: the model produces float32 and the player consumes float32, so any
// container in between would be two conversions to arrive back where we started.
const decode = (b64) => {
  const bin = window.atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer);
};

let READY = false;
let LAST_ERROR = null;

// THE VOICE LIST IS THE SAME TABLE, and it is read locally rather than over IPC on purpose: the
// panel draws 28 rows the instant it opens, and a round trip would make the list a spinner. The
// harness answers with the same model's voices — `kokoroVoices.js` is generated from it — so this
// is a cached copy of the truth rather than a second opinion. (A mismatch would show up as a
// `speak` refusing an id, which is loud.)
const asVoice = (v) => ({
  id: v.id,
  name: v.name,
  lang: v.lang,
  local: true, // the weights are on this machine; the shell is not a server
  grade: v.grade,
  gender: v.gender,
});

// Exported for its test: the routing decision (external falls to native, native failure is said)
// is this function's, and driving it through the full player would be testing an AudioContext.
export const generate = async (text, { voice, speed }) => {
  const api = door();
  if (!api) throw new Error("the harness is not here");
  try {
    const r = await api.speak(text, { voice, speed });
    if (!r || !r.audio) throw new Error("the harness returned no audio");
    READY = true;
    return { audio: decode(r.audio), sampleRate: r.sampleRate };
  } catch (e) {
    // AN EXTERNAL VOICE THAT FAILS FALLS TO THE NATIVE DEFAULT, in the same call — degradation is
    // the design (voice-engines plan): the chosen engine being down costs the voice, never the
    // sentence. Natives get no such retry: a native failure is the capability itself failing,
    // and that must be SAID (the contract's one obligation), not papered over.
    if (String(voice || "").includes(":")) {
      const r = await api.speak(text, { voice: bestVoice().id, speed });
      if (!r || !r.audio) throw new Error("the harness returned no audio");
      READY = true;
      return { audio: decode(r.audio), sampleRate: r.sampleRate };
    }
    throw e;
  }
};

// PREWARM IS A STATUS CALL, NOT A DOWNLOAD. The shell may already hold the weights from another
// app or an earlier session, and `modelReady` is its honest answer — so a surface can say
// "downloading" only when something really is.
const prewarm = async () => {
  const api = door();
  if (!api) return null;
  try {
    const s = await api.status();
    READY = !!(s && s.ready);
    LAST_ERROR = null;
    return s;
  } catch (e) {
    LAST_ERROR = e;
    throw e;
  }
};

// EXTERNAL VOICES COME OVER THE DOOR, and only over the door — the voice-engines plan: the shell
// merges every configured live engine's voices behind `api.voices()`, each row tagged and
// addressed `<engineId>:<voiceId>`. The static table above stays the INSTANT half (the picker
// draws 28 rows with no round trip, same as always); this cache is the configured half, refreshed
// in the background and present from the second read on. A window outside the harness never has
// externals, which is correct: the capability is the shell's.
let _external = [];
let _externalAt = 0;
const EXTERNAL_TTL = 20000;
function refreshExternal() {
  const api = door();
  if (!api || Date.now() - _externalAt < EXTERNAL_TTL) return;
  _externalAt = Date.now();
  Promise.resolve(api.voices())
    .then((list) => {
      _external = (Array.isArray(list) ? list : [])
        .filter((v) => v && v.engine) // only the tagged external rows — natives are the table's
        .map((v) => ({
          id: v.id,
          // THE TAG RIDES THE NAME so the picker says where a voice comes from without learning
          // a new field — "Nova — Voice Studio" reads at a glance.
          name: v.tag ? `${v.name} — ${v.tag}` : v.name,
          lang: v.lang || "",
          local: v.local !== false,
          grade: v.grade || "",
          gender: v.gender || "",
        }));
    })
    .catch(() => {
      /* a down shell answer keeps the last list; absence arrives on the next refresh */
    });
}

const harness = makeSpeechEngine({
  name: "harness",
  generate,
  voices: () => {
    refreshExternal();
    return [...KOKORO_VOICES.map(asVoice), ..._external];
  },
  available,
  ready: () => READY,
  loading: () => !!door() && !READY,
  lastError: () => LAST_ERROR,
  progress: () => null,
  prewarm,
  defaultVoice: () => bestVoice().id,
});

export default harness;
