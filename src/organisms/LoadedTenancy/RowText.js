import React, { useEffect, useState } from "react";
import { getAgent } from "../../utils/hub";
import { indexConcepts, textFor, isLong } from "./conceptText";

// WHAT THE AGENT ACTUALLY GOT, DRAWN WHERE THE ROW IS — RFC-102 §F2.
//
// The page is the instrument for controlling context, and until now it showed a name and hid the
// content: answering "what is this agent actually being handed" meant leaving for another window.
// This draws the same words the agent met.
//
// IT IS A SECOND DOOR, AND THE FETCH LIVES HERE RATHER THAN IN THE RAIL. `LoadedContextRail` is not
// the only host — `Documentation` mounts `LoadedTenancy` bare, with no rail around it (which is
// systemview-test G-166), so a fetch owned by the rail would leave the /specs host drawing no text
// and nothing saying why. The index is cached at module level instead, so flipping between the three
// presentations re-reads nothing.
//
// THE CACHE IS A PROMISE, NOT A VALUE. Three presentations can mount inside one frame; caching the
// resolved index would let all three fire the request before the first answer lands. Caching the
// in-flight promise means the second and third await the first.
let CACHE = null;
export const _resetConceptCache = () => {
  CACHE = null;
};

const loadConcepts = () => {
  if (CACHE) return CACHE;
  const hub = getAgent();
  if (!hub || typeof hub.concepts !== "function") return Promise.resolve({ reachable: false, index: indexConcepts([]) });
  CACHE = Promise.resolve(hub.concepts({}))
    .then((r) => ({ reachable: r && r.reachable !== false, index: indexConcepts((r && r.concepts) || []) }))
    .catch(() => {
      // A FAILED READ DOES NOT POISON THE CACHE — the next expanded row tries again. A held cache of
      // "the hub was down once" would draw an absence for the rest of the session.
      CACHE = null;
      return { reachable: false, index: indexConcepts([]) };
    });
  return CACHE;
};

/**
 * Read the concept set once per page, however many rows expand.
 * @returns `{ index, reachable, answered }` — `answered` false until the door has replied, which is
 *   what lets the caller tell "no body" from "not yet".
 */
export function useConceptIndex() {
  const [state, setState] = useState({ index: null, reachable: true, answered: false });
  useEffect(() => {
    let alive = true;
    loadConcepts().then((r) => {
      if (alive) setState({ index: r.index, reachable: r.reachable, answered: true });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// A BODY LONGER THAN THE ROOM OPENS AGAIN, IN PLACE. A line-clamp with no way past it is the same
// failure the row's own expansion exists to fix, one level down: the reader can see there is more and
// cannot reach it without leaving. This is the text's own expansion, inside the row's.
const Text = ({ label, value, className }) => {
  const [open, setOpen] = useState(false);
  if (!value) return null;
  const long = isLong(value);
  return (
    <div className={`rowtext__block${long ? " rowtext__block--long" : ""}`}>
      <div className="rowtext__label">{label}</div>
      <div className={`rowtext__body${long && !open ? " rowtext__body--clipped" : ""} ${className || ""}`}>{value}</div>
      {long ? (
        <button type="button" className="rowtext__more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "less" : "read all of it"}
        </button>
      ) : null}
    </div>
  );
};

/**
 * The text block inside an expanded row.
 *
 * DRAWN BESIDE THE DETAIL, NEVER FOLDED INTO IT. The detail prints the ROW'S OWN KEYS and two guards
 * pin that — it is how a reader can see that what is printed IS the record rather than a selection
 * somebody made. Injecting a body into `row` to get it drawn would break that property and both
 * guards, and would also be a lie: the body is not on the row, it is on a concept one door away.
 */
const RowText = ({ row, agent = "", project = "" }) => {
  const { index, reachable, answered } = useConceptIndex();
  if (!answered) return <div className="rowtext rowtext--waiting">reading the concept set…</div>;
  if (!reachable)
    // THE DOOR'S SILENCE IS SAID, NOT DRAWN AS AN ABSENCE. "This concept has no body" and "nothing
    // answered" are different facts and a reader must never have to guess which one they are seeing.
    return <div className="rowtext rowtext--unreachable">the concept set did not answer, so the text it holds cannot be shown</div>;

  const t = textFor(index, row, { agent, project });
  if (!t) return <div className="rowtext rowtext--absent">the concept set holds nothing at this address</div>;

  return (
    <div className="rowtext">
      {t.body ? <Text label="what it says" value={t.body} /> : null}
      {t.why ? <Text label="why it exists" value={t.why} /> : null}
      {t.vias.length ? (
        <div className="rowtext__vias">
          <div className="rowtext__label">what each route said it was for</div>
          {t.vias.map((v, i) => (
            <div className="rowtext__via" key={`${v.via}-${i}`}>
              <span className="rowtext__vianame">{v.via || "—"}</span>
              <Text label="" value={v.relationship} className="rowtext__viatext" />
            </div>
          ))}
        </div>
      ) : null}
      {/* WHERE THE BODY CAME FROM, when the row's own address did not say. A bare `concept:claim`
          resolved up the ladder is showing SYSTEM's claim, and a reader comparing two agents' rows
          needs to know that rather than assume the row named it. */}
      {t.resolvedBy === "ladder" ? (
        <div className="rowtext__from">
          resolved up the ladder — this is <code>{t.scope}</code>&apos;s <code>{row.id}</code>, which the row&apos;s own
          address did not name
        </div>
      ) : null}
      {!t.body && !t.why && !t.vias.length ? (
        <div className="rowtext--absent">this concept carries no body, no why and no route sentence</div>
      ) : null}
    </div>
  );
};

export default RowText;
