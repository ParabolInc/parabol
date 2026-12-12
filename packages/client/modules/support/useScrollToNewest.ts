import {useLayoutEffect, useRef} from 'react'

const NEWEST_SLACK_PX = 20

const useScrollToNewest = (resetKey: string, followKey: string) => {
  const regionRef = useRef<HTMLDivElement>(null)
  const isAtNewestRef = useRef(true)
  const scrollToNewest = () => {
    const region = regionRef.current
    if (!region) return
    region.scrollTop = region.scrollHeight
    isAtNewestRef.current = true
  }
  useLayoutEffect(() => {
    scrollToNewest()
    const region = regionRef.current
    if (!region) return
    const onScroll = () => {
      const {scrollTop, scrollHeight, clientHeight} = region
      isAtNewestRef.current = scrollTop + clientHeight >= scrollHeight - NEWEST_SLACK_PX
    }
    const onContentLoad = () => {
      if (isAtNewestRef.current) scrollToNewest()
    }
    region.addEventListener('scroll', onScroll)
    region.addEventListener('load', onContentLoad, true)
    return () => {
      region.removeEventListener('scroll', onScroll)
      region.removeEventListener('load', onContentLoad, true)
    }
  }, [resetKey])
  useLayoutEffect(() => {
    if (isAtNewestRef.current) scrollToNewest()
  }, [followKey])
  return {regionRef, scrollToNewest}
}

export default useScrollToNewest
