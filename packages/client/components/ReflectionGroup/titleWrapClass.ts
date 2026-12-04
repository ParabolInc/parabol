// An empty float holds the votes' place on the first line, so the rest of the title wraps under them.
// Inside a line clamp it needs a block of its own, or WebKit gives the float a line to itself
const titleWrapClass =
  "wrap-break-word block before:float-right before:h-5 before:w-[var(--votes-room,0px)] before:content-['']"

export default titleWrapClass
