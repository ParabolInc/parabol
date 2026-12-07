import {type ChangeEvent, useEffect, useRef} from 'react'
import useEventCallback from '../../../hooks/useEventCallback'
import useSearchFilter from '../../../hooks/useSearchFilter'
import type {ScopeOption} from './ScopeFilterValue'

const useScopePickerSearch = (
  options: readonly ScopeOption[],
  onQueryChange?: (query: string) => void
) => {
  const {
    query,
    filteredItems,
    onQueryChange: filterByQuery
  } = useSearchFilter(options, (option) => option.name)
  const hasReportedQueryRef = useRef(false)
  const reportQuery = useEventCallback((nextQuery: string) => {
    hasReportedQueryRef.current = nextQuery !== ''
    onQueryChange?.(nextQuery)
  })
  useEffect(
    () => () => {
      if (hasReportedQueryRef.current) reportQuery('')
    },
    [reportQuery]
  )
  const onSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    filterByQuery(e)
    reportQuery(e.target.value)
  }
  return {query, filteredItems, onSearchChange}
}

export default useScopePickerSearch
