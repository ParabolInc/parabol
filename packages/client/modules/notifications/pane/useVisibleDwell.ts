import {useEffect} from 'react'
import useEventCallback from '../../../hooks/useEventCallback'
import useIsPageVisible from '../../../hooks/useIsPageVisible'

export const READ_DWELL_MS = 300

const useVisibleDwell = (dwellKey: string, onDwell: () => void) => {
  const handleDwell = useEventCallback(onDwell)
  const isPageVisible = useIsPageVisible()
  useEffect(() => {
    if (!dwellKey || !isPageVisible) return
    const timeoutId = setTimeout(handleDwell, READ_DWELL_MS)
    return () => clearTimeout(timeoutId)
  }, [dwellKey, isPageVisible, handleDwell])
}

export default useVisibleDwell
