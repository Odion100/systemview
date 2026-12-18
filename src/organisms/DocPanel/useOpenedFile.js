import { useEffect } from "react";
import { addressedTo, WINDOW } from "../../atoms/openTarget";

// A FILE CLICKED ANYWHERE OPENS IN THE SIDE PANEL — on every page, not just the one it was built
// for. His call, twice: *"that side panel should be able to show up on the stats page or the agent
// page… I choose that over navigating."* Walking the window over to the Code page to read one file
// throws away the page you were reading.
//
// THIS HOOK CARRIES THE EVENT AND NOTHING ELSE. It used to read the file, sniff images, and guess a
// language — a second, worse implementation of what `CodePane` already does, and the guess is what
// made every code document render as markdown. Reading, images, diffs, staging and save belong to
// CodePane; this just says WHICH file, on WHICH project.
export default function useOpenedFile(projectCode, onOpen) {
  useEffect(() => {
    const handler = (e) => {
      const d = (e && e.detail) || {};
      if (!d.path) return;
      // The side panel is the window's, so it answers to the window's address and leaves a file
      // addressed to a floating chat alone (atoms/openTarget.js).
      if (!addressedTo(d, WINDOW)) return;
      // A hovering chat may have already taken this file into its own card (RFC-080); it marks the
      // detail `handled` in the capture phase, before this bubble-phase listener runs. Yield to it,
      // or the same file opens twice — once hovering, once in this side panel.
      if (d.handled) return;
      // A MACHINE FILE HAS NO PROJECT ON PURPOSE — falling back to the page's project here sent
      // ~/absolute paths through the project door ("outside the project folder"). It passes
      // through with its flag; only a project-less, machine-less detail is still nobody's.
      const pc = d.machine ? "" : d.projectCode || projectCode;
      if (!pc && !d.machine) return;
      // the dispatcher may have a fallback (the TV's doc button navigates when no panel is
      // here) -- marking the event taken is how it knows a panel answered
      d.handled = true;
      onOpen({ kind: "file", projectCode: pc, machine: d.machine || undefined, serviceId: d.serviceId || null, path: d.path, label: d.path, language: d.language || null, lines: d.lines || null });
    };
    window.addEventListener("sv:openFileInNav", handler);
    return () => window.removeEventListener("sv:openFileInNav", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectCode]);
}
