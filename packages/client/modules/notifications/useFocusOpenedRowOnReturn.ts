import {useEffect, useRef} from 'react'
import revealNotificationRow from './revealNotificationRow'

const useFocusOpenedRowOnReturn = (selectedId: string | null, isWide: boolean) => {
  const openedIdRef = useRef(selectedId)
  useEffect(() => {
    const openedId = openedIdRef.current
    openedIdRef.current = selectedId
    if (isWide || selectedId || !openedId) return
    revealNotificationRow(openedId, {shouldFocus: true})
  }, [selectedId, isWide])
}

export default useFocusOpenedRowOnReturn
