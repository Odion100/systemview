import React, { useState } from "react";
import { useParams } from "react-router-dom";
import Documentation from "../../organisms/Documentation/Documentation";
import useOpenedFile from "../../organisms/DocPanel/useOpenedFile";
import useEffectiveProject from "../../utils/effectiveProject";
import "./styles.scss";

// THE DOCUMENTS PAGE — the document interface on its own, with nothing else on it.
//
// His ask, 2026-12-23: *"what if we took the documents page and gave it its own page? So yes, it's
// here, but there's a page that only has it — without the chat and the tests and stuff. Because
// look at that: document interface, searching, navigating… it becomes as mundane as a page as the
// new tab page for the browser."*
//
// So this page is deliberately THIN. It owns exactly one piece of state — which file is open — and
// hands it to the same `Documentation` organism the Code page mounts. Everything that makes the
// document surface good (the registry, search, the walls, CodePane) already lives in there; a
// second implementation here would be a second thing to keep true.
//
// WHY IT NEEDS AN OPEN-FILE SINK AT ALL: clicking a file inside `Documentation` dispatches
// `sv:openFileInNav` rather than calling a prop, because a dozen surfaces open files and three
// sinks listen (atoms/openTarget.js). On the Code page that sink is the page itself. Here it is
// `useOpenedFile`, the hook the side panel already uses — the event, and nothing else.
export default function Documents() {
  // THE ROUTE SEGMENT IS NOT THE ANSWER. With nothing selected the tabs route writes the literal
  // `@none` into it and the real project rides in `?fproj` — so a surface that trusts the segment
  // asks the hub about a project that exists nowhere and reports an ABSENCE rather than a mistake.
  // `useEffectiveProject` is the one resolver; src/utils/effectiveProject.test.js pins every reader
  // to it, and it caught this page for exactly this.
  const { projectCode: routeCode } = useParams();
  const projectCode = useEffectiveProject(routeCode);
  const [codeFile, setCodeFile] = useState(null);
  useOpenedFile(projectCode, setCodeFile);

  return (
    <div className="documents-page">
      <Documentation
        projectCode={projectCode}
        codeFile={codeFile}
        onCloseFile={() => setCodeFile(null)}
      />
    </div>
  );
}
