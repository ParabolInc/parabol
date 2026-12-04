const getAdjacentNotificationId = (
  ids: readonly string[],
  selectedId: string | null,
  step: 1 | -1
) => {
  const selectedIndex = selectedId === null ? -1 : ids.indexOf(selectedId)
  if (selectedIndex === -1) return ids[0] ?? null
  const adjacentIndex = Math.min(Math.max(selectedIndex + step, 0), ids.length - 1)
  return ids[adjacentIndex] ?? null
}

export default getAdjacentNotificationId
