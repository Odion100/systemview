import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { projectCodes } from "../../../utils/searchEverywhere";
import { openAddress } from "../../../atoms/Markdown/openRef";
import { askEverywhere, answerRows, AnswerSection, AnswerStatus, scopeSaid, MIN_QUERY, DEBOUNCE } from "../searchAnswer";
import "./styles.scss";

// CARDS — a few you choose between, and a search that needs no project.
//
// KEPT BESIDE THE PLAIN ONE, NOT INSTEAD OF IT — *"you could keep the current plain one and just
// have another."* So `home` stays as it was (a box and one line) and this is the second option.
//
// HIS DESIGN, 2026-12-21: *"The plain page option should just be a list of cards, a few cards that
// you can choose as navigators to the different… and one of them is a small list. So it could be an
// elongated card of the projects… almost like a selector."* And then the part that settles what the
// top of this page is for: *"I guess you could have the ability to search all projects too, right?
// So you search on the high level without a project as well."*
//
// SO THE CARDS ARE NAVIGATORS, NOT READOUTS. That distinction is the whole difference between this
// and the thing he struck: *"I don't want another dashboard. I mean, it's nice and it's tempting
// since you built it and it shows information, but I don't want another dashboard."* A card here
// says where it goes and nothing about what is inside it — no branch, no commit subject, no counts.
// The projects card is the one exception and only because he asked for it: a small list, so a
// project can be picked here rather than on a page you have to reach first.
//
// AND THE SEARCH IS THE SAME SEARCH. `searchAnswer` is the component the project page holds; this
// page holds it too, asked without a project. One answer, two hosts — not two searches that drift.
// A hit opens in ITS OWN project, which is the only thing that makes a project-less search safe.

const CARDS = [
  { to: "files", title: "Walk the files", says: "Every folder on this machine, a column at a time" },
  { to: "dash", title: "Dashboard", says: "Every arc, RFC, gap and report, across every project" },
  { to: "how", title: "How we work", says: "The handbook — conventions, document kinds, lifecycle" },
];

export default function StartCards({ door, onPickProject = () => {}, onNavigate = () => {} }) {
  const [typed, setTyped] = useState("");
  const [codes, setCodes] = useState(null);
  const [filter, setFilter] = useState("");
  const [hits, setHits] = useState(null);
  const [state, setState] = useState("idle");
  const box = useRef(null);

  useEffect(() => {
    if (box.current) box.current.focus();
  }, []);

  useEffect(() => {
    let live = true;
    projectCodes().then(
      (cs) => live && setCodes(cs),
      () => live && setCodes([]),
    );
    return () => {
      live = false;
    };
  }, []);

  const q = typed.trim();
  // AN ADDRESS IS NOT A SEARCH. A slash or a `~` means he is naming a place, and the shared door is
  // what opens one — grepping twelve repositories for `/usr/lib` answers a question nobody asked.
  const addressy = q.startsWith("/") || q.startsWith("~") || q.includes("/");
  const searchable = q.length >= MIN_QUERY && !addressy;

  useEffect(() => {
    if (!searchable) {
      setHits(null);
      setState("idle");
      return undefined;
    }
    let live = true;
    setState("searching");
    const t = setTimeout(async () => {
      const got = await askEverywhere(q);
      if (!live) return;
      setHits(got);
      setState("done");
    }, DEBOUNCE);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, searchable]);

  // THE PROJECT COMES OFF THE HIT, NEVER OFF THE PAGE — and on this page it could not come off the
  // page even if it wanted to, because the page has no project. That is the property that makes a
  // project-less search openable at all.
  const rows = useMemo(
    () =>
      answerRows(hits && hits.q === q ? hits : null, {
        openFile: (h) => openAddress({ projectCode: h.projectCode, path: h.path }),
        openAt: (h, line) => openAddress({ projectCode: h.projectCode, path: h.path, lines: [line, line] }),
      }).map((r, i) => [r, i]),
    [hits, q],
  );

  const submitBox = useCallback(() => {
    if (!q) return;
    if (addressy && door && door.submit) door.submit(q);
  }, [q, addressy, door]);

  const shown = useMemo(() => {
    const all = codes || [];
    const needle = filter.trim().toLowerCase();
    return needle ? all.filter((c) => c.toLowerCase().includes(needle)) : all;
  }, [codes, filter]);

  return (
    <div className="start-cards">
      <div className="start-cards__mid">
        {/* HIGH-LEVEL SEARCH — no project needed, which is the thing he asked for. It sits above the
            cards because it is the one control that answers rather than navigates. */}
        <input
          ref={box}
          className="start-cards__box"
          value={typed}
          placeholder="Search every project — or type a path"
          aria-label="Search every project, or type a path on this machine"
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitBox();
            }
            if (e.key === "Escape" && typed) {
              e.preventDefault();
              setTyped("");
            }
          }}
        />
        <div className="start-a__hint start-cards__hint">
          {state === "searching" ? <AnswerStatus searching /> : null}
          {state === "done" && hits && hits.q === q ? <AnswerStatus hits={hits} /> : null}
          {state === "idle" && addressy ? <span>An address — ⏎ opens it</span> : null}
        </div>

        {/* THE ANSWER REPLACES THE CARDS WHILE THERE IS ONE. The cards are what to do when you have
            not asked anything; leaving them under a result list would be two pages at once. */}
        {rows.length || (state === "done" && hits && hits.q === q) ? (
          <div className="start-cards__answer">
            <AnswerSection label="Files by name" rows={rows.filter(([r]) => r.section === "names")} cursor={-1} query={q} />
            <AnswerSection label="Files containing it" rows={rows.filter(([r]) => r.section === "text")} cursor={-1} query={q} />
            {!rows.length ? (
              <div className="start-a__empty">
                Nothing {scopeSaid(hits)} is called <strong>{q}</strong> or contains it.
              </div>
            ) : null}
          </div>
        ) : (
          <div className="start-cards__cards">
            {/* THE ELONGATED ONE, HIS WORD — a card that is a small list, so a project is picked
                here instead of on a page you have to arrive at first. */}
            <section className="start-cards__card start-cards__card--long">
              <h2 className="start-cards__cardtitle">Projects</h2>
              <input
                className="start-cards__filter"
                value={filter}
                placeholder={codes ? `Filter ${codes.length}` : "Filter"}
                aria-label="Filter the projects"
                onChange={(e) => setFilter(e.target.value)}
              />
              <ul className="start-cards__list">
                {shown.map((c) => (
                  <li key={c}>
                    <button type="button" className="start-cards__hit" onClick={() => onPickProject(c)}>
                      {c}
                    </button>
                  </li>
                ))}
              </ul>
              {/* ABSENCE STATED, AND THE TWO ABSENCES KEPT APART. A list that never read is not a
                  machine with no projects, and a filter that matched nothing is neither. */}
              {codes && !codes.length ? (
                <p className="start-cards__none">No projects came back — either none are registered or the list did not read.</p>
              ) : null}
              {codes && codes.length && !shown.length ? (
                <p className="start-cards__none">None of the {codes.length} is called that.</p>
              ) : null}
              {!codes ? <p className="start-cards__none">reading…</p> : null}
            </section>

            {CARDS.map((c) => (
              <button key={c.to} type="button" className="start-cards__card start-cards__card--go" onClick={() => onNavigate(c.to)}>
                <span className="start-cards__cardtitle">{c.title}</span>
                <span className="start-cards__cardsays">{c.says}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
