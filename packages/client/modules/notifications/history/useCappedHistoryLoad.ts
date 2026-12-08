import {useEffect, useRef, useState} from 'react'
import useLoadNextOnScrollBottom from '../../../hooks/useLoadNextOnScrollBottom'
import {HISTORY_FIRST} from './historyQueryVariables'

const EMPTY_PAGE_CAP = 3

interface HistoryPagination {
  hasNext: boolean
  isLoadingNext: boolean
  loadNext: (count: number) => void
}

const useCappedHistoryLoad = (paginationRes: HistoryPagination, matchingRowCount: number) => {
  const {hasNext, isLoadingNext, loadNext} = paginationRes
  const [emptyPageCount, setEmptyPageCount] = useState(0)
  const [lookStartRowCount, setLookStartRowCount] = useState<number | null>(null)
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
  const isLookingFurtherBack =
    lookStartRowCount !== null && matchingRowCount <= lookStartRowCount && !isCapped && hasNext
  useEffect(() => {
    if (!isLookingFurtherBack) setLookStartRowCount(null)
  }, [isLookingFurtherBack])
  const sentinel = useLoadNextOnScrollBottom(
    {hasNext: hasNext && !isCapped, isLoadingNext, loadNext},
    {},
    HISTORY_FIRST
  )
  const lookFurtherBack = () => {
    setEmptyPageCount(0)
    setLookStartRowCount(matchingRowCount)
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
