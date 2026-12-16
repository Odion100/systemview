import React from "react";
import { fillStyle } from "../../atoms/meterWidth";
import "./styles.scss";

const pin = (n) => Math.max(0, Math.min(100, Number(n)));

// WHICH WAY THE TAG HANGS OFF ITS MARK. Centred is right in the middle of the track and wrong at
// either end: a tag is ~117px wide, so one centred on a mark at 98% runs past the track and gives
// a narrow container horizontal scroll (measured in the chat drawer at 480px — 42px of it). Near
// an edge the tag anchors by its near side instead.
const hang = (pct) => (pct > 80 ? " sv-cbar__tag--from-right" : pct < 20 ? " sv-cbar__tag--from-left" : "");

/**
 * THE CONTEXT WINDOW AS A BAR. The setting is two positions on a line, so it is drawn as one:
 * quiet until the soft line (the maintenance pass, then a stoppable countdown), tinted on to the
 * hard ceiling (the valve — no stop reaches it), hot past that.
 *
 * The marks sit at the EFFECTIVE values, so a caller editing per-agent overrides passes the
 * override where one is set and the live system number otherwise, and says which by `softDefault`
 * / `hardDefault`. The bar itself knows nothing about where a number came from.
 *
 * Nothing to draw is the caller's sentence, not a shrug drawn in the bar's place: with either end
 * missing this renders nothing and the surface says why.
 */
export const CompactionBar = ({ soft, hard, softDefault = false, hardDefault = false, off = false }) => {
  if (soft == null || hard == null || Number.isNaN(Number(soft)) || Number.isNaN(Number(hard))) return null;
  const s = pin(soft);
  const h = pin(hard);
  return (
    <div className={`sv-cbar${off ? " sv-cbar--off" : ""}`}>
      <div className="sv-cbar__track">
        {/* zone widths through meterWidth — a zone that exists must be visible, the same floor
            every meter on the surface uses */}
        <div className="sv-cbar__zone sv-cbar__zone--soft" style={{ left: `${s}%`, ...fillStyle(Math.max(0, h - s), 100) }} />
        <div className="sv-cbar__zone sv-cbar__zone--hard" style={{ left: `${h}%`, ...fillStyle(Math.max(0, 100 - h), 100) }} />
        <div className="sv-cbar__mark sv-cbar__mark--soft" style={{ left: `${s}%` }}>
          <span className={`sv-cbar__tag${hang(s)}`}>
            soft {s}%{softDefault ? " · default" : ""}
          </span>
        </div>
        <div className="sv-cbar__mark sv-cbar__mark--hard" style={{ left: `${h}%` }}>
          <span className={`sv-cbar__tag sv-cbar__tag--below${hang(h)}`}>
            hard {h}%{hardDefault ? " · default" : ""}
          </span>
        </div>
      </div>
      <div className="sv-cbar__scale">
        <span>0%</span>
        <span>context window</span>
        <span>100%</span>
      </div>
    </div>
  );
};

export default CompactionBar;
