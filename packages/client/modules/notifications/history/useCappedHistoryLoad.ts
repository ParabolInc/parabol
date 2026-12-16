import {useEffect, useRef, useState} from 'react'
import useLoadNextOnScrollBottom from '../../../hooks/useLoadNextOnScrollBottom'
import getFirstRowAfter from './getFirstRowAfter'
import {HISTORY_FIRST} from './historyQueryVariables'

const EMPTY_PAGE_CAP = 3

interface HistoryPagination {
  hasNext: boolean
  isLoadingNext: boolean
  loadNext: (count: number) => void
}

interface LookAnchor {
  lastRowId: string | null
}

const useCappedHistoryLoad = (
  paginationRes: HistoryPagination,
  matchingRows: readonly {id: string}[]
) => {
  const {hasNext, isLoadingNext, loadNext} = paginationRes
  const matchingRowCount = matchingRows.length
  const [emptyPageCount, setEmptyPageCount] = useState(0)
  const [lookAnchor, setLookAnchor] = useState<LookAnchor | null>(null)
  const loadStartCountRef = useRef<number | null>(null)
  useEffect(() => {
    if (isLoadingNext) {
      loadStartCountRef.current ??= matchingRowCount
      return
    }
    const loadStartCount = loadStartCountRef.current
    if (loadStartCount === null) return
    loadStartCountRef.current = null
    setEmptyPageCount((count) => (matchingRowCount > loadStartCount ? 0 : count + 1))
  }, [isLoadingNext, matchingRowCount])
  const isCapped = emptyPageCount >= EMPTY_PAGE_CAP
  const hasFoundOlderRow =
    !!lookAnchor && getFirstRowAfter(matchingRows, lookAnchor.lastRowId) !== undefined
  const isLookingFurtherBack = !!lookAnchor && !hasFoundOlderRow && !isCapped && hasNext
  useEffect(() => {
    if (!isLookingFurtherBack) setLookAnchor(null)
  }, [isLookingFurtherBack])
  const sentinel = useLoadNextOnScrollBottom(
    {hasNext: hasNext && !isCapped, isLoadingNext, loadNext},
    {},
    HISTORY_FIRST
  )
  const lookFurtherBack = () => {
    setEmptyPageCount(0)
    setLookAnchor({lastRowId: matchingRows.at(-1)?.id ?? null})
    loadNext(HISTORY_FIRST)
  }
  return {
    sentinel: isCapped ? null : sentinel,
    isCapped,
    isLookingFurtherBack,
    lookFurtherBack,
    isExhausted: !hasNext
  }
}

export default useCappedHistoryLoad
