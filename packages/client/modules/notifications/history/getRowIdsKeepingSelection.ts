const getRowIdsKeepingSelection = (
  rowIds: readonly string[],
  selectedId: string | null,
  rememberedIndex: number | null
): readonly string[] => {
  if (selectedId === null || rememberedIndex === null || rowIds.includes(selectedId)) return rowIds
  return rowIds.toSpliced(rememberedIndex, 0, selectedId)
}

export default getRowIdsKeepingSelection
