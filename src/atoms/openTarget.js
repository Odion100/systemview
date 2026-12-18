// WHO A FILE-OPEN IS FOR.
//
// `sv:openFileInNav` is a broadcast: roughly a dozen places dispatch it and three sinks listen —
// the window's centre pane, the side doc panel, and every floating chat on screen. Nothing in the
// detail said who it was FOR, so each sink guessed from what it could see: am I floating, is this
// my project, has somebody marked it `handled`.
//
// THE GUESS FAILED IN BOTH DIRECTIONS, and he reported both. A file clicked in a floating chat's
// own codebase panel opened in the chat AND added a tab to the window's real document strip. A
// file clicked in the window's side navigator reached into the floating chat. And because a
// project-less detail belongs to nobody, a file from one project's tree could surface in another
// project's chat — *"you could be clicking through somebody else's file system and then it will
// pop up in the floating chat of another."*
//
// `handled` COULD NOT HAVE SAVED IT, and this is the part worth remembering. The chat marked the
// detail handled from a CAPTURE-phase listener, on the reasoning that capture runs before the
// window's bubble-phase one. That is true when an event propagates through ancestors — and false
// when it is dispatched directly ON `window`, where the window IS the target and Chrome invokes
// listeners in REGISTRATION order regardless of the capture flag. The window page mounts first, so
// its sink always ran first and the tab was already open by the time `handled` was written.
//
// Measured 2026-12-17, both engines, same event dispatched on window:
//   Chrome → ["PAGE(bubble, registered 1st)", "CHAT(capture, registered 2nd)"]
//   jsdom  → ["CHAT(capture, registered 2nd)", "PAGE(bubble, registered 1st)"]
// jsdom honours the assumption the browser does not, which is exactly why this shipped green.
//
// So the answer is not a phase and not a flag. A dispatch SAYS who it is for, and a sink acts only
// on what is addressed to it. Order stops mattering, because only one sink is ever the addressee.

/** The window itself — its centre pane and its side doc panel are one addressee, not two. */
export const WINDOW = "window";

/**
 * Should a sink identified as `myId` act on this detail?
 *
 * An UNADDRESSED detail is still everybody's, which is deliberate: a `:file` chip in a message, a
 * commit block, a dashboard row — none of those know or care which surface should answer, and
 * their behaviour is unchanged. Addressing is for the case where the dispatcher DOES know, which
 * is every dispatch made from inside a surface that has its own place to put the file.
 */
export const addressedTo = (detail, myId) => {
  const to = detail && detail.to;
  if (!to) return true;
  return to === myId;
};

/** True when this detail names a specific addressee — i.e. somebody else must not take it. */
export const isAddressed = (detail) => !!(detail && detail.to);
