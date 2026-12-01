import {useCallback, useMemo, useState} from 'react'
import getIdlePickState from './getIdlePickState'

const useIdlePicks = (
  idleMeetingIds: readonly string[],
  defaultPickIds: ReadonlySet<string>,
  retryMeetingIds?: readonly string[]
) => {
  const [retryPickIds] = useState<ReadonlySet<string> | null>(() =>
    retryMeetingIds?.some((meetingId) => idleMeetingIds.includes(meetingId))
      ? new Set(retryMeetingIds)
      : null
  )
  const [chosenIds, setChosenIds] = useState(retryPickIds)
  const {pickedIds, isDefault} = useMemo(
    () => getIdlePickState(chosenIds, idleMeetingIds, defaultPickIds),
    [chosenIds, idleMeetingIds, defaultPickIds]
  )
  const isRetryPicks = retryPickIds !== null && chosenIds === retryPickIds && pickedIds.size > 0
  const setPicked = useCallback(
    (meetingIds: readonly string[], isPicked: boolean) => {
      setChosenIds((currentChosenIds) => {
        const nextPickedIds = new Set(
          getIdlePickState(currentChosenIds, idleMeetingIds, defaultPickIds).pickedIds
        )
        meetingIds.forEach((meetingId) => {
          if (isPicked) {
            nextPickedIds.add(meetingId)
          } else {
            nextPickedIds.delete(meetingId)
          }
        })
        return nextPickedIds
      })
    },
    [idleMeetingIds, defaultPickIds]
  )
  const resetPicks = useCallback(() => setChosenIds(null), [])
  return {pickedIds, isDefault, isRetryPicks, setPicked, resetPicks}
}

export default useIdlePicks
