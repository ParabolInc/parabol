export interface IdlePickState {
  pickedIds: ReadonlySet<string>
  isDefault: boolean
}

const getIdlePickState = (
  chosenIds: ReadonlySet<string> | null,
  idleMeetingIds: readonly string[],
  defaultPickIds: ReadonlySet<string>
): IdlePickState => {
  const pickedIds =
    chosenIds === null
      ? defaultPickIds
      : new Set(idleMeetingIds.filter((meetingId) => chosenIds.has(meetingId)))
  const isDefault =
    pickedIds.size === defaultPickIds.size &&
    [...pickedIds].every((meetingId) => defaultPickIds.has(meetingId))
  return {pickedIds, isDefault}
}

export default getIdlePickState
