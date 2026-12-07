export interface IdlePickState {
  pickedIds: ReadonlySet<string>
  isDefault: boolean
}

const getIdsStillIdle = (idleMeetingIds: readonly string[], candidateIds: ReadonlySet<string>) =>
  new Set(idleMeetingIds.filter((meetingId) => candidateIds.has(meetingId)))

const getIdlePickState = (
  chosenIds: ReadonlySet<string> | null,
  idleMeetingIds: readonly string[],
  defaultPickIds: ReadonlySet<string>
): IdlePickState => {
  const idleDefaultPickIds = getIdsStillIdle(idleMeetingIds, defaultPickIds)
  const pickedIds =
    chosenIds === null ? idleDefaultPickIds : getIdsStillIdle(idleMeetingIds, chosenIds)
  const isDefault =
    pickedIds.size === idleDefaultPickIds.size &&
    [...pickedIds].every((meetingId) => idleDefaultPickIds.has(meetingId))
  return {pickedIds, isDefault}
}

export default getIdlePickState
