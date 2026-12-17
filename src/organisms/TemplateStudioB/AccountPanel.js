import React, { useCallback, useEffect, useState } from "react";

// WHO IS SIGNED IN — and, unlike the setup page this replaces, a way to change it.
//
// His report, 2026-12-17: *"I always go back to VS Code to initiate a login whenever my credentials
// expire… Well, it says sign in, but there's no way to sign in."* Both halves were true. The setup
// page read `~/.claude.json` for an `oauthAccount` and rendered the answer; no handler behind it
// could sign anybody in, because there is no `claude` on PATH — the Agent SDK spawns its own bundled
// binary, and `setup-token` lives in there.
//
// ACCOUNT-WIDE, NOT PER-AGENT, which is why it sits in the rail above the roster rather than as a
// numbered section inside one agent's dossier. The sections below configure ONE agent; this is the
// credential every agent runs on, and filing it among them would read as an agent's own setting.
const AccountPanel = ({ auth, onSignIn, signingIn }) => {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  const read = useCallback(() => {
    if (typeof auth !== "function") return undefined;
    let alive = true;
    Promise.resolve(auth())
      .then((a) => alive && setState(a || {}))
      .catch(() => alive && setState({}));
    return () => { alive = false; };
  }, [auth]);

  // Re-read when a sign-in closes: the token lands in the file, not in a return value, so the only
  // honest way to know it worked is to look again.
  useEffect(() => read(), [read, signingIn]);

  if (typeof auth !== "function") return null;
  if (!state) return <div className="tsb__acct tsb__acct--asking">asking the shell who is signed in…</div>;

  const { signedIn, email, hasApiKey, canSignIn } = state;
  return (
    <div className={`tsb__acct${signedIn ? " tsb__acct--in" : ""}`}>
      <div className="tsb__acct-row">
        <span className="tsb__acct-dot" aria-hidden="true" />
        <span className="tsb__acct-who">{signedIn ? email || "signed in" : "signed out"}</span>
        {hasApiKey && <span className="tsb__acct-key" title="an ANTHROPIC_API_KEY is also stored">api key</span>}
      </div>
      {canSignIn ? (
        <button
          type="button"
          className="tsb__acct-btn"
          disabled={busy || signingIn}
          onClick={async () => {
            setBusy(true);
            try { await onSignIn(); } finally { setBusy(false); }
          }}
        >
          {signingIn ? "signing in — see the panel" : signedIn ? "sign in again" : "sign in"}
        </button>
      ) : (
        // A BUTTON THAT CANNOT WORK MUST NOT RENDER AS ONE. That is the whole complaint about the
        // page this replaces, so the absence is stated rather than drawn as a dead control.
        <div className="tsb__quiet">
          no bundled claude binary in this shell — signing in from here is not available
        </div>
      )}
    </div>
  );
};

export default AccountPanel;
