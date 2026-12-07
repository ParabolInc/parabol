import {useNavigate} from '@tanstack/react-router'
import {useMemo} from 'react'
import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import parseScopeFilter from '../scope/parseScopeFilter'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import useNotificationsSearchStr from '../useNotificationsSearchStr'

const useHistoryFilters = () => {
  const searchStr = useNotificationsSearchStr('/notifications/history')
  const scope = useMemo(() => parseScopeFilter(searchStr), [searchStr])
  const navigate = useNavigate()
  const refineHistory = (nextScope: ScopeFilterValue) => {
    navigate({
      to: '/notifications/history',
      search: (prev) => ({...prev, ...getScopeFilterSearch(nextScope)}),
      replace: true
    })
  }
  return {
    scope,
    refineHistory,
    clearHistoryFilters: () => refineHistory({kind: 'all'})
  }
}

export default useHistoryFilters
