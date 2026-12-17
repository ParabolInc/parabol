let holdCount = 0
let replacedBeforeUnload: Window['onbeforeunload'] = null

const promptBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault()
}

const holdLeaveSitePrompt = () => {
  if (holdCount++ === 0) {
    replacedBeforeUnload = window.onbeforeunload
    window.onbeforeunload = promptBeforeUnload
  }
  let isReleased = false
  return () => {
    if (isReleased) return
    isReleased = true
    if (--holdCount > 0) return
    if (window.onbeforeunload === promptBeforeUnload) window.onbeforeunload = replacedBeforeUnload
    replacedBeforeUnload = null
  }
}

export default holdLeaveSitePrompt
