import {useEffect, useRef} from 'react'
import revealNotificationRow from '../revealNotificationRow'
import type {HistoryRow} from './HistoryRow'

const useFocusWhenLookingRunsOut = (
  isLookingFurtherBack: boolean,
  hasNext: boolean,
  rows: readonly HistoryRow[]
) => {
  const clearButtonRef = useRef<HTMLButtonElement>(null)
  const wasLookingFurtherBackRef = useRef(isLookingFurtherBack)
  const lastRowId = rows.at(-1)?.id
  useEffect(() => {
    const wasLookingFurtherBack = wasLookingFurtherBackRef.current
    wasLookingFurtherBackRef.current = isLookingFurtherBack
    if (!wasLookingFurtherBack || hasNext || document.activeElement !== document.body) return
    if (lastRowId) {
      revealNotificationRow(lastRowId, {shouldFocus: true})
    } else {
      clearButtonRef.current?.focus()
    }
  }, [isLookingFurtherBack, hasNext, lastRowId])
  return clearButtonRef
}

export default useFocusWhenLookingRunsOut
