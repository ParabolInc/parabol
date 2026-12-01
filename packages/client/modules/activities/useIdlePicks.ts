import {useCallback, useMemo, useState} from 'react'
import getIdlePickState from './getIdlePickState'

const useIdlePicks = (idleMeetingIds: readonly string[], defaultPickIds: ReadonlySet<string>) => {
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string> | null>(null)
  const {pickedIds, isDefault} = useMemo(
    () => getIdlePickState(chosenIds, idleMeetingIds, defaultPickIds),
    [chosenIds, idleMeetingIds, defaultPickIds]
  )
  const setPicked = useCallback(
    (meetingIds: readonly string[], isPicked: boolean) => {
      const nextPickedIds = new Set(pickedIds)
      meetingIds.forEach((meetingId) => {
        if (isPicked) {
          nextPickedIds.add(meetingId)
        } else {
          nextPickedIds.delete(meetingId)
        }
      })
      setChosenIds(nextPickedIds)
    },
    [pickedIds]
  )
  const resetPicks = useCallback(() => setChosenIds(null), [])
  return {pickedIds, isDefault, setPicked, resetPicks}
}

export default useIdlePicks
