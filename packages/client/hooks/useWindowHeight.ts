import {useSyncExternalStore} from 'react'

const subscribe = (onResize: () => void) => {
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}

const useWindowHeight = () =>
  useSyncExternalStore(
    subscribe,
    () => window.innerHeight,
    () => 0
  )

export default useWindowHeight
