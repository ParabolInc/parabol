import {useEffect, useState} from 'react'

// An AI title can fail without a reply, so the stale title comes back after this
const TITLE_WAIT_TIMEOUT = 8000

interface GroupTitle {
  title: string | null | undefined
  titleIsUserDefined: boolean
}

// A group formed from two cards keeps the lone card's old title until the server names the pair.
// That old title was never on screen, so the headline shows the title as pending until a new one arrives
const usePendingGroupTitle = (
  title: string | null | undefined,
  titleIsUserDefined: boolean,
  reflectionCount: number
) => {
  const [lastSeen, setLastSeen] = useState({title, titleIsUserDefined, reflectionCount})
  const [staleTitle, setStaleTitle] = useState<GroupTitle | null>(null)
  if (
    title !== lastSeen.title ||
    titleIsUserDefined !== lastSeen.titleIsUserDefined ||
    reflectionCount !== lastSeen.reflectionCount
  ) {
    setLastSeen({title, titleIsUserDefined, reflectionCount})
    const isForming = lastSeen.reflectionCount < 2 && reflectionCount >= 2
    const isTitleUnchanged =
      title === lastSeen.title && titleIsUserDefined === lastSeen.titleIsUserDefined
    if (isForming && isTitleUnchanged && !titleIsUserDefined) {
      setStaleTitle({title, titleIsUserDefined})
    } else if (
      staleTitle &&
      (reflectionCount < 2 ||
        title !== staleTitle.title ||
        titleIsUserDefined !== staleTitle.titleIsUserDefined)
    ) {
      setStaleTitle(null)
    }
  }

  useEffect(() => {
    if (!staleTitle) return
    const timer = window.setTimeout(() => setStaleTitle(null), TITLE_WAIT_TIMEOUT)
    return () => window.clearTimeout(timer)
  }, [staleTitle])

  return !!staleTitle
}

export default usePendingGroupTitle
