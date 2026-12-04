import {useNavigate} from '@tanstack/react-router'
import useHotkey from '../../hooks/useHotkey'
import hasOpenOverlay from '../../utils/hasOpenOverlay'
import getAdjacentNotificationId from './getAdjacentNotificationId'
import getNotificationRowElementId from './getNotificationRowElementId'
import revealNotificationRow from './revealNotificationRow'

const useNotificationHotkeys = (ids: readonly string[], selectedId: string | null) => {
  const navigate = useNavigate()
  const moveSelection = (step: 1 | -1) => {
    if (hasOpenOverlay(document)) return
    const adjacentId = getAdjacentNotificationId(ids, selectedId, step)
    if (!adjacentId || adjacentId === selectedId) return
    const focusedElementId = document.activeElement?.id
    const isRowFocused = ids.some((id) => getNotificationRowElementId(id) === focusedElementId)
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: adjacentId}),
      replace: true
    })
    revealNotificationRow(adjacentId, {shouldFocus: isRowFocused})
  }
  useHotkey('j', () => moveSelection(1))
  useHotkey('k', () => moveSelection(-1))
}

export default useNotificationHotkeys
