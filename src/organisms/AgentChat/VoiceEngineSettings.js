import React, { useEffect, useState } from "react";

// VOICE & DICTATION — the engine rows and the transcriber picker (the voice-engines plan).
//
// AN ENGINE IS A ROW: name, address, key, what it offers. No provider is named in code — the row
// IS the integration, and the whole section writes one file (~/.autobot/voice-engines.json) through
// the shell's door, which every reader (the voice capability, the dictation slot) picks up without
// a restart. Same absence rule as the sections beside it: no door, said plainly, nothing rendered
// that would write nowhere.
const door = () =>
  (typeof window !== "undefined" && window.systemview && window.systemview.voiceEngines) || null;

const blank = () => ({ id: "", name: "", url: "", key: "local", kinds: ["tts"], voices: [] });

// The id is machine-chosen from the name at creation and never edited — every voice address
// (`<id>:<voiceId>`) and the transcriber choice hang off it, so an editable id is a rename that
// silently orphans both.
const idFrom = (name, taken) => {
  const base = String(name || "engine").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "engine";
  let id = base;
  let i = 2;
  while (taken.includes(id)) id = `${base}-${i++}`;
  return id;
};

const VoiceEngineSettings = () => {
  const [cfg, setCfg] = useState(null);
  const [doorState, setDoorState] = useState("asking");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(null); // the row being added, not yet in the file

  useEffect(() => {
    const api = door();
    if (!api || typeof api.read !== "function") {
      setDoorState("absent");
      return undefined;
    }
    let alive = true;
    Promise.resolve(api.read())
      .then((r) => {
        if (!alive) return;
        if (r && r.ok && r.settings) {
          setCfg(r.settings);
          setDoorState("present");
        } else setDoorState("absent");
      })
      .catch(() => alive && setDoorState("absent"));
    return () => {
      alive = false;
    };
  }, []);

  // THE WHOLE FILE EVERY WRITE — the door validates through the same normalization every reader
  // uses and answers the truth back, so the section repaints from what was actually kept.
  const send = (next) => {
    setSaving(true);
    Promise.resolve(door().write(next))
      .then((r) => {
        if (r && r.ok && r.settings) setCfg(r.settings);
        setSaving(false);
      })
      .catch(() => setSaving(false));
  };

  const patchEngine = (id, patch) =>
    send({ ...cfg, engines: cfg.engines.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const removeEngine = (id) =>
    send({
      ...cfg,
      engines: cfg.engines.filter((e) => e.id !== id),
      // a removed transcriber falls back to native EXPLICITLY — a dangling id would read as a
      // choice the picker can no longer show
      transcriber: cfg.transcriber === id ? "native" : cfg.transcriber,
    });
  const toggleKind = (e, kind) => {
    const kinds = e.kinds.includes(kind) ? e.kinds.filter((k) => k !== kind) : [...e.kinds, kind];
    patchEngine(e.id, { kinds: kinds.length ? kinds : ["tts"] });
  };

  if (doorState !== "present")
    return (
      <div className="agent-chat__bandcog-absent">
        {doorState === "asking"
          ? "asking the shell…"
          : "This shell has no voice-engines door yet — its half has not landed or a restart is owed. Nothing here would be read."}
      </div>
    );

  const asr = cfg.engines.filter((e) => e.kinds.includes("asr"));

  return (
    <>
      {/* THE TRANSCRIBER — which engine the FINAL dictation pass uses. Drafts always stay on the
          fast native model; a dead choice costs accuracy, never words (the slot falls back
          in-call), so switching is safe to try. */}
      <label className={`agent-chat__bandcog-row${saving ? " agent-chat__bandcog-row--saving" : ""}`}>
        <span className="agent-chat__bandcog-label">transcriber — the final dictation pass</span>
        <select className="agent-chat__voice-select" value={cfg.transcriber} onChange={(e) => send({ ...cfg, transcriber: e.target.value })}>
          <option value="native">native (local whisper)</option>
          {asr.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>

      {/* THE ENGINE ROWS — each one an address speaking the OpenAI audio dialect. Voices from
          every live tts row merge into the voice picker, tagged; a down row's voices are simply
          absent and the natives stand. */}
      {cfg.engines.map((e) => (
        <div className="agent-chat__bandcog-row agent-chat__voice-engine" key={e.id}>
          <span className="agent-chat__bandcog-label">{e.id}</span>
          <input
            type="text"
            defaultValue={e.name}
            placeholder="name"
            title="the tag its voices wear in the picker"
            onBlur={(ev) => ev.target.value !== e.name && patchEngine(e.id, { name: ev.target.value })}
          />
          <input
            type="text"
            defaultValue={e.url}
            placeholder="http://localhost:3900/v1"
            title="the base of an OpenAI-compatible audio API"
            onBlur={(ev) => ev.target.value !== e.url && patchEngine(e.id, { url: ev.target.value })}
          />
          <input
            type="text"
            defaultValue={e.key}
            placeholder="key"
            title="sent as the bearer token — local servers take any non-empty string"
            onBlur={(ev) => ev.target.value !== e.key && patchEngine(e.id, { key: ev.target.value })}
          />
          <label className="agent-chat__voice-kind">
            <input type="checkbox" checked={e.kinds.includes("tts")} onChange={() => toggleKind(e, "tts")} />
            voices
          </label>
          <label className="agent-chat__voice-kind">
            <input type="checkbox" checked={e.kinds.includes("asr")} onChange={() => toggleKind(e, "asr")} />
            transcribes
          </label>
          <button type="button" className="agent-chat__voice-btn agent-chat__voice-btn--remove" title="remove this engine" onClick={() => removeEngine(e.id)}>
            remove
          </button>
        </div>
      ))}

      {/* ADDING IS POINTING: a name and an address, boom — the row is in the file and its voices
          are in the picker on the next refresh. */}
      {draft ? (
        <div className="agent-chat__bandcog-row agent-chat__voice-engine">
          <span className="agent-chat__bandcog-label">new</span>
          <input
            type="text"
            autoFocus
            placeholder="name"
            value={draft.name}
            onChange={(ev) => setDraft({ ...draft, name: ev.target.value })}
          />
          <input
            type="text"
            placeholder="http://localhost:3900/v1"
            value={draft.url}
            onChange={(ev) => setDraft({ ...draft, url: ev.target.value })}
          />
          <button
            type="button"
            className="agent-chat__voice-btn agent-chat__voice-btn--save"
            disabled={!draft.name.trim() || !/^https?:\/\//i.test(draft.url)}
            onClick={() => {
              const id = idFrom(draft.name, cfg.engines.map((e) => e.id));
              send({ ...cfg, engines: [...cfg.engines, { ...draft, id, name: draft.name.trim() }] });
              setDraft(null);
            }}
          >
            add
          </button>
          <button type="button" className="agent-chat__voice-btn" onClick={() => setDraft(null)}>
            cancel
          </button>
        </div>
      ) : (
        <div className="agent-chat__bandcog-row agent-chat__voice-addrow">
          <button type="button" className="agent-chat__voice-addengine" onClick={() => setDraft(blank())}>
            + add a voice engine
          </button>
        </div>
      )}
    </>
  );
};

export default VoiceEngineSettings;
