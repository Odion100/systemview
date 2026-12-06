import React, { useContext, useEffect, useState, useCallback } from "react";
import loadServiceWithHeaders from "../../../utils/loadService";
import ServiceContext from "../../../ServiceContext";
import { useMarkdownScope } from "../context";

// `::credentials[github.com]{project=autobot}` — THE INTERACTIVE CREDENTIAL BLOCK. Drop it in the
// chat (or any document), the human fills it, presses save, and the conversation carries on. It is
// the one place per-domain logins are entered by hand.
//
// THE SECRET NEVER TOUCHES THE DOCUMENT. Unlike ::question, which writes its answer back into the
// markdown source, this block writes NOTHING to the file — the plaintext lives only in local React
// state until save() hands it to the Credentials service (which encrypts at rest), then the
// password field is cleared. The block reads back only MASKED status (which fields are held),
// never a value, because the service has no door that returns one: an agent uses a credential by
// typing the {{username}}/{{password}} placeholder, and the engine substitutes the real value
// in-process at type-time. Saved and used, never read back out.
export default function Credentials({ label, attrs = {}, kind = "leaf" }) {
  const scope = useMarkdownScope();
  const projectCode = attrs.project || (scope && scope.projectCode) || "autobot";
  const { connectedServices = [] } = useContext(ServiceContext);
  // The Credentials module lives on the project's SystemLynx service — the same seam ::run and
  // ::test reach their methods through. No connected service → the controls are disabled and say so.
  const service = connectedServices.find(
    (s) => s.projectCode === projectCode && s.system && s.system.connectionData
  );

  const fixedDomain = (label || attrs.domain || "").trim();
  const [domain, setDomain] = useState(fixedDomain);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [held, setHeld] = useState(null); // { username: bool, password: bool } | null
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const client = useCallback(() => {
    if (!service) return null;
    return loadServiceWithHeaders(service.system.connectionData, service.headers, service.credentials);
  }, [service]);

  const refresh = useCallback(
    async (d) => {
      const svc = client();
      if (!svc || !svc.Credentials || !d) {
        setHeld(null);
        return;
      }
      try {
        const out = await svc.Credentials.has({ domain: d });
        setHeld(out && (out.username || out.password) ? { username: !!out.username, password: !!out.password } : null);
      } catch {
        setHeld(null);
      }
    },
    [client]
  );

  useEffect(() => {
    if (domain) refresh(domain);
    else setHeld(null);
  }, [domain, refresh]);

  const save = async () => {
    const svc = client();
    if (!svc || !svc.Credentials) {
      setMsg(`no ${projectCode} service connected`);
      return;
    }
    if (!domain) {
      setMsg("a domain is required");
      return;
    }
    if (!username && !password) {
      setMsg("enter a username and/or password");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const out = await svc.Credentials.set({
        domain,
        ...(username ? { username } : {}),
        ...(password ? { password } : {}),
      });
      setPassword(""); // the secret never lingers in the field, and was never in the document
      setUsername("");
      setHeld(out && out.has ? out.has : null);
      setMsg("saved");
    } catch (e) {
      setMsg((e && e.message) || "save failed");
    } finally {
      setBusy(false);
    }
  };

  const forget = async () => {
    const svc = client();
    if (!svc || !svc.Credentials || !domain) return;
    setBusy(true);
    setMsg("");
    try {
      await svc.Credentials.forget({ domain });
      setUsername("");
      setPassword("");
      setHeld(null);
      setMsg("forgotten");
    } catch (e) {
      setMsg((e && e.message) || "forget failed");
    } finally {
      setBusy(false);
    }
  };

  const disabled = !service || busy;
  return (
    <div className="md-credentials">
      <div className="md-credentials__head">
        <span className="md-credentials__kind">credentials</span>
        <span className="md-credentials__label">{domain || "a domain"}</span>
        {held ? (
          <span className="md-credentials__held" title="stored encrypted — never shown">
            stored{held.username ? " · username" : ""}{held.password ? " · password" : ""}
          </span>
        ) : null}
      </div>
      <div className="md-credentials__fields">
        {!fixedDomain ? (
          <input
            className="md-credentials__in"
            type="text"
            placeholder="domain (e.g. github.com)"
            value={domain}
            onChange={(e) => setDomain(e.target.value.trim())}
            disabled={disabled}
          />
        ) : null}
        <input
          className="md-credentials__in"
          type="text"
          autoComplete="off"
          placeholder={held && held.username ? "username (stored — blank keeps it)" : "username"}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={disabled}
        />
        <input
          className="md-credentials__in"
          type="password"
          autoComplete="new-password"
          placeholder={held && held.password ? "password (stored — blank keeps it)" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="md-credentials__actions">
        <button
          type="button"
          className="md-credentials__save"
          onClick={save}
          disabled={disabled || !domain}
          title="encrypts and stores through the service — the value never enters this document"
        >
          {busy ? "…" : "save"}
        </button>
        {held ? (
          <button type="button" className="md-credentials__forget" onClick={forget} disabled={disabled}>
            forget
          </button>
        ) : null}
        {!service ? (
          <span className="md-credentials__hint">no {projectCode} service connected</span>
        ) : msg ? (
          <span className="md-credentials__msg">{msg}</span>
        ) : null}
      </div>
    </div>
  );
}
