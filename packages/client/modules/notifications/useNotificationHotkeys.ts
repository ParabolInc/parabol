import type {RefObject} from 'react'
import useHotkey from '../../hooks/useHotkey'
import hasOpenOverlay from '../../utils/hasOpenOverlay'
import getAdjacentNotificationId from './getAdjacentNotificationId'
import isNotificationRowFocused from './isNotificationRowFocused'
import revealNotificationRow from './revealNotificationRow'

interface Input {
  rowIds: readonly string[]
  selectedId: string | null
  isWide: boolean
  paneRef: RefObject<HTMLElement | null>
  selectRow: (rowId: string, replace: boolean) => void
}

const useNotificationHotkeys = ({rowIds, selectedId, isWide, paneRef, selectRow}: Input) => {
  const moveSelection = (step: 1 | -1) => {
    if (hasOpenOverlay(document)) return
    const adjacentId = getAdjacentNotificationId(rowIds, selectedId, step)
    if (!adjacentId || adjacentId === selectedId) return
    const isRowFocused = isNotificationRowFocused(rowIds)
    const isPaneFocused = !!paneRef.current?.contains(document.activeElement)
    selectRow(adjacentId, isWide || selectedId !== null)
    revealNotificationRow(adjacentId, {shouldFocus: isRowFocused || isPaneFocused})
  }
  useHotkey('j', () => moveSelection(1))
  useHotkey('k', () => moveSelection(-1))
}

export default useNotificationHotkeys
