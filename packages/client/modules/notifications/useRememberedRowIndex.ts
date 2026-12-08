import {useEffect, useRef} from 'react'

interface RememberedRow {
  selectedId: string | null
  listKey: string
  index: number | null
}

const useRememberedRowIndex = (
  rowIds: readonly string[],
  selectedId: string | null,
  listKey = ''
) => {
  const rememberedRowRef = useRef<RememberedRow>({selectedId: null, listKey, index: null})
  const listedIndex = selectedId === null ? -1 : rowIds.indexOf(selectedId)
  const rememberedRow = rememberedRowRef.current
  const isSameRowInSameList =
    rememberedRow.selectedId === selectedId && rememberedRow.listKey === listKey
  const rememberedIndex =
    listedIndex !== -1 ? listedIndex : isSameRowInSameList ? rememberedRow.index : null
  useEffect(() => {
    rememberedRowRef.current = {selectedId, listKey, index: rememberedIndex}
  })
  return rememberedIndex
}

export default useRememberedRowIndex
