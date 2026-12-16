import {useLayoutEffect, useRef} from 'react'

const NEWEST_SLACK_PX = 20

const useScrollToNewest = (resetKey: string, followKey: string) => {
  const regionRef = useRef<HTMLDivElement>(null)
  const isAtNewestRef = useRef(true)
  const newestScrollTopRef = useRef(0)
  const scrollToNewest = () => {
    const region = regionRef.current
    if (!region) return
    region.scrollTop = region.scrollHeight
    newestScrollTopRef.current = region.scrollTop
    isAtNewestRef.current = true
  }
  useLayoutEffect(() => {
    scrollToNewest()
    const region = regionRef.current
    if (!region) return
    const onScroll = () => {
      const {scrollTop, scrollHeight, clientHeight} = region
      const isWhereWeScrolled = scrollTop >= newestScrollTopRef.current - NEWEST_SLACK_PX
      isAtNewestRef.current =
        (isAtNewestRef.current && isWhereWeScrolled) ||
        scrollTop + clientHeight >= scrollHeight - NEWEST_SLACK_PX
    }
    const followNewest = () => {
      if (isAtNewestRef.current) scrollToNewest()
    }
    region.addEventListener('scroll', onScroll)
    region.addEventListener('load', followNewest, true)
    const contentResizeObserver = new ResizeObserver(followNewest)
    ;[region, ...Array.from(region.children)].forEach((element) =>
      contentResizeObserver.observe(element)
    )
    return () => {
      region.removeEventListener('scroll', onScroll)
      region.removeEventListener('load', followNewest, true)
      contentResizeObserver.disconnect()
    }
  }, [resetKey])
  useLayoutEffect(() => {
    if (isAtNewestRef.current) scrollToNewest()
  }, [followKey])
  return {regionRef, scrollToNewest}
}

export default useScrollToNewest
