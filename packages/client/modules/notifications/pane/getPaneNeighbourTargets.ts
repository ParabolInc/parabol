import type {PaneTarget} from './getPaneQuery'

const getPaneNeighbourTargets = (
  rowIds: readonly string[],
  getKind: (id: string) => PaneTarget['kind'] | null,
  selectedRowId: string | null
): PaneTarget[] => {
  const selectedIndex = selectedRowId === null ? -1 : rowIds.indexOf(selectedRowId)
  if (selectedIndex === -1) return []
  return [rowIds[selectedIndex - 1], rowIds[selectedIndex + 1]].flatMap((neighbourId) => {
    if (neighbourId === undefined) return []
    const kind = getKind(neighbourId)
    return kind ? [{kind, id: neighbourId}] : []
  })
}

export default getPaneNeighbourTargets
