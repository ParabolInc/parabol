import {useNavigate} from '@tanstack/react-router'
import type {RefObject} from 'react'
import useHotkey from '../../hooks/useHotkey'
import hasOpenOverlay from '../../utils/hasOpenOverlay'
import getAdjacentNotificationId from './getAdjacentNotificationId'
import getNotificationRowElementId from './getNotificationRowElementId'
import revealNotificationRow from './revealNotificationRow'

interface Input {
  notificationIds: readonly string[]
  selectedId: string | null
  isWide: boolean
  paneRef: RefObject<HTMLElement | null>
}

const useNotificationHotkeys = ({notificationIds, selectedId, isWide, paneRef}: Input) => {
  const navigate = useNavigate()
  const moveSelection = (step: 1 | -1) => {
    if (hasOpenOverlay(document)) return
    const adjacentId = getAdjacentNotificationId(notificationIds, selectedId, step)
    if (!adjacentId || adjacentId === selectedId) return
    const focusedElement = document.activeElement
    const isRowFocused = notificationIds.some(
      (id) => getNotificationRowElementId(id) === focusedElement?.id
    )
    const isPaneFocused = !!paneRef.current?.contains(focusedElement)
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: adjacentId}),
      replace: isWide || selectedId !== null
    })
    revealNotificationRow(adjacentId, {shouldFocus: isRowFocused || isPaneFocused})
  }
  useHotkey('j', () => moveSelection(1))
  useHotkey('k', () => moveSelection(-1))
}

export default useNotificationHotkeys
