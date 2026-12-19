const getNextPollVote = (
  currentIds: readonly string[],
  clickedId: string,
  allowMultiple: boolean
): string[] => {
  const isChosen = currentIds.includes(clickedId)
  if (!allowMultiple) return isChosen ? [] : [clickedId]
  return isChosen ? currentIds.filter((id) => id !== clickedId) : [...currentIds, clickedId]
}

export default getNextPollVote
