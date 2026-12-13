import {
  readVoicePref,
  writeVoicePref,
  readVoiceSettings,
  writeVoiceSettings,
  nextMode,
  elsewhereAction,
  KEY,
  SETTINGS_KEY,
} from "./voicePref";
import { enqueue, view, clear } from "../molecules/SpeakReply/speechQueue";

describe("the saved voice", () => {
  beforeEach(() => window.localStorage.clear());

  it("is empty until he picks one — absence means choose for me", () => {
    expect(readVoicePref()).toBe("");
  });

  it("round-trips the voice's own id", () => {
    writeVoicePref("urn:moz-tts:osx:com.apple.voice.compact.en-GB.Daniel");
    expect(readVoicePref()).toBe("urn:moz-tts:osx:com.apple.voice.compact.en-GB.Daniel");
  });

  it("clears on an empty id, which is how choose-for-me is expressed", () => {
    writeVoicePref("urn:Daniel");
    writeVoicePref("");
    expect(readVoicePref()).toBe("");
    expect(window.localStorage.getItem(KEY)).toBe(null);
  });

  // A privacy mode that THROWS on access, not one that returns null. A voice setting is never
  // worth taking the chat down for.
  it("survives a storage that throws, in both directions", () => {
    const real = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    expect(() => writeVoicePref("urn:Daniel")).not.toThrow();
    expect(readVoicePref()).toBe("");
    if (real) Object.defineProperty(window, "localStorage", real);
  });
});

describe("the rest of the voice settings", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts at speed 1, mode off, and NO block choice made", () => {
    expect(readVoiceSettings()).toEqual({ speed: 1, mode: "off", blocks: null, background: false });
  });

  // `null` is "never chosen" and an empty array is "read me nothing". Conflating them would turn
  // an undecided first run into silence, and the feature would look broken out of the box.
  it("tells an unmade choice apart from a choice of nothing", () => {
    expect(readVoiceSettings().blocks).toBe(null);
    writeVoiceSettings({ blocks: [] });
    expect(readVoiceSettings().blocks).toEqual([]);
  });

  it("merges, so a caller can change one field without resending the others", () => {
    writeVoiceSettings({ blocks: ["ask"], speed: 1.2 });
    writeVoiceSettings({ mode: "set" });
    expect(readVoiceSettings()).toEqual({ speed: 1.2, mode: "set", blocks: ["ask"], background: false });
  });

  // The engine multiplies by this. A zero is silence and a negative is a crash somewhere nobody
  // would think to look, so a number arriving from storage is never trusted.
  it("clamps a speed that arrived from anywhere", () => {
    expect(writeVoiceSettings({ speed: 0 }).speed).toBe(0.75);
    expect(writeVoiceSettings({ speed: 99 }).speed).toBe(1.5);
    expect(writeVoiceSettings({ speed: "fast" }).speed).toBe(1);
  });

  it("reads a corrupted settings key as the defaults rather than throwing", () => {
    window.localStorage.setItem(SETTINGS_KEY, "{not json");
    expect(readVoiceSettings()).toEqual({ speed: 1, mode: "off", blocks: null, background: false });
  });

  it("keeps the voice id in its own key, so a pick made before this existed survives", () => {
    writeVoicePref("af_heart");
    writeVoiceSettings({ mode: "set" });
    expect(readVoicePref()).toBe("af_heart");
  });
});

// PER CHAT — his ruling. The key carries the project code, and the old unscoped address is read
// once as a fallback so a pick made before this existed is not silently lost.
describe("scoped to one chat", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps two chats' voices apart", () => {
    writeVoicePref("af_heart", "alpha");
    writeVoicePref("bf_emma", "beta");
    expect(readVoicePref("alpha")).toBe("af_heart");
    expect(readVoicePref("beta")).toBe("bf_emma");
  });

  it("keeps two chats' settings apart", () => {
    writeVoiceSettings({ mode: "set", blocks: ["ask"] }, "alpha");
    expect(readVoiceSettings("beta")).toEqual({ speed: 1, mode: "off", blocks: null, background: false });
    expect(readVoiceSettings("alpha").blocks).toEqual(["ask"]);
  });

  it("falls back to the unscoped key a previous version wrote", () => {
    window.localStorage.setItem(KEY, "bm_george");
    expect(readVoicePref("brand-new-chat")).toBe("bm_george");
  });

  // Read once, never written back — a scoped write must not keep reviving the old address.
  it("stops inheriting the moment that chat makes its own choice", () => {
    window.localStorage.setItem(KEY, "bm_george");
    writeVoicePref("af_bella", "alpha");
    expect(readVoicePref("alpha")).toBe("af_bella");
    expect(readVoicePref("beta")).toBe("bm_george");
  });

  // A lane feed renders this control with no scope provider above it. A voice setting is never
  // worth a thrown exception.
  it("has a home for a chat with no scope at all", () => {
    writeVoicePref("af_heart");
    expect(readVoicePref()).toBe("af_heart");
    expect(window.localStorage.getItem("sv.voice.default")).toBe("af_heart");
  });
});


// THREE POSITIONS, not a boolean — because off and everything are both places he moves BETWEEN
// several times an hour. A boolean plus a block list can express all three only by editing the
// list to reach "everything", which loses the set he picked.
describe("the mode", () => {
  beforeEach(() => window.localStorage.clear());

  it("cycles off → your set → everything → off, so all three are one press apart", () => {
    expect(nextMode("off")).toBe("set");
    expect(nextMode("set")).toBe("all");
    expect(nextMode("all")).toBe("off");
  });

  // An unrecognised mode cycles to OFF rather than into speech. Whatever went wrong upstream, the
  // safe landing for a value nobody understands is silence.
  it("lands on off for a mode it does not recognise", () => {
    expect(nextMode("nonsense")).toBe("off");
    expect(writeVoiceSettings({ mode: "sideways" }).mode).toBe("off");
  });

  // Silently switching somebody's voice off is indistinguishable from the feature breaking.
  it("migrates the boolean it replaced — auto ON meant read my chosen blocks", () => {
    window.localStorage.setItem(SETTINGS_KEY + ".alpha", JSON.stringify({ auto: true, speed: 1.1 }));
    expect(readVoiceSettings("alpha").mode).toBe("set");
    expect(readVoiceSettings("alpha").speed).toBe(1.1);
  });

  it("migrates auto OFF to off", () => {
    window.localStorage.setItem(SETTINGS_KEY + ".beta", JSON.stringify({ auto: false }));
    expect(readVoiceSettings("beta").mode).toBe("off");
  });

  it("does not keep writing the old field back", () => {
    writeVoiceSettings({ mode: "all" }, "gamma");
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY + ".gamma"));
    expect(raw.auto).toBe(undefined);
    expect(raw.mode).toBe("all");
  });
});

// HIS RULE, verbatim intent: "either elsewhere pop out and read, or elsewhere, nothing." There is
// no third elsewhere behaviour — no lining a reply up to start reading when he comes back. This is
// the one decision AgentChat asks before it enqueues anything, extracted here so it can be claimed.
describe("elsewhere: pop out and read, or nothing", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clear();
  });

  it("speaks as usual when the agent is on screen, whatever background says", () => {
    expect(elsewhereAction(false, { background: false })).toBe("speak");
    expect(elsewhereAction(false, { background: true })).toBe("speak");
  });

  it("pops out and reads when elsewhere with background on", () => {
    expect(elsewhereAction(true, { background: true })).toBe("pop");
  });

  it("drops the reply when elsewhere with background off — never a wait", () => {
    expect(elsewhereAction(true, { background: false })).toBe("drop");
    expect(elsewhereAction(true, readVoiceSettings("fresh-chat"))).toBe("drop"); // the default
    expect(elsewhereAction(true, undefined)).toBe("drop"); // nothing read is still silence
  });

  // The caller's contract: a drop verdict means the queue is never fed — nothing playing, nothing
  // waiting, queue length unmoved. The waiting lane exists for ON-SCREEN turn-taking only.
  it("a dropped reply enqueues NOTHING — the queue does not move", () => {
    const before = view();
    expect(before.playing).toBe(null);
    expect(before.waiting.length).toBe(0);
    const item = { key: "elsewhere-reply", label: "a reply he never asked to hear", start: () => ({ stop: () => {} }) };
    if (elsewhereAction(true, { background: false }) !== "drop") enqueue(item);
    const after = view();
    expect(after.playing).toBe(null);
    expect(after.waiting.length).toBe(0);
  });
});

// ── the harness's copy — adoption is TWO-WAY ────────────────────────────────────────────────────
//
// localStorage is per origin and the same chat mounts in several hosts; the harness keeps the one
// copy behind window.systemview.voice.prefs/setPrefs. Pull-down alone shipped first and left the
// store empty forever for settings picked BEFORE the door existed — "they have different voice
// settings when I chose the speed and the voice" (his catch, 2026-12-12). These pin both halves.
describe("adopting the harness's copy", () => {
  const flush = () => new Promise((r) => setTimeout(r, 0));
  afterEach(() => {
    delete window.systemview;
    window.localStorage.clear();
  });

  it("pulls the harness's copy down when it holds one — the harness wins", async () => {
    window.localStorage.setItem(`${KEY}.adopt-pull`, "local_voice");
    window.systemview = {
      voice: {
        prefs: () => Promise.resolve({ voice: "harness_voice", settings: { speed: 1.25, mode: "all", blocks: null, background: false } }),
        setPrefs: jest.fn(),
      },
    };
    readVoicePref("adopt-pull"); // triggers the once-per-scope adopt
    await flush();
    expect(window.localStorage.getItem(`${KEY}.adopt-pull`)).toBe("harness_voice");
    expect(readVoiceSettings("adopt-pull").speed).toBe(1.25);
  });

  it("SEEDS the harness when it holds nothing and this host does — the pick he already made travels", async () => {
    window.localStorage.setItem(`${KEY}.adopt-seed`, "af_heart");
    window.localStorage.setItem(`${SETTINGS_KEY}.adopt-seed`, JSON.stringify({ speed: 1.35, mode: "all", blocks: null, background: false }));
    const setPrefs = jest.fn(() => Promise.resolve({}));
    window.systemview = { voice: { prefs: () => Promise.resolve(null), setPrefs } };
    readVoicePref("adopt-seed");
    await flush();
    expect(setPrefs).toHaveBeenCalledWith("adopt-seed", expect.objectContaining({
      voice: "af_heart",
      settings: expect.objectContaining({ speed: 1.35 }),
    }));
  });

  it("seeds nothing when this host also holds nothing — an empty store is not an answer to copy", async () => {
    const setPrefs = jest.fn(() => Promise.resolve({}));
    window.systemview = { voice: { prefs: () => Promise.resolve(null), setPrefs } };
    readVoicePref("adopt-empty");
    await flush();
    expect(setPrefs).not.toHaveBeenCalled();
  });
});
