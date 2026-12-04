import {useNavigate} from '@tanstack/react-router'
import {useMemo} from 'react'
import keepNotificationsArrival from './keepNotificationsArrival'
import parseInboxFilters from './parseInboxFilters'
import getScopeFilterSearch from './scope/getScopeFilterSearch'
import type {ScopeFilterValue} from './scope/ScopeFilterValue'
import useNotificationsSearchStr from './useNotificationsSearchStr'

export interface InboxSearchChanges {
  q?: string
  scope?: ScopeFilterValue
}

const useInboxFilters = () => {
  const searchStr = useNotificationsSearchStr()
  const rawFilters = useMemo(() => parseInboxFilters(searchStr), [searchStr])
  const navigate = useNavigate()
  const refineInbox = (changes: InboxSearchChanges) => {
    navigate({
      to: '/notifications',
      search: (prev) => ({
        ...prev,
        ...('q' in changes && {q: changes.q}),
        ...(changes.scope && getScopeFilterSearch(changes.scope))
      }),
      replace: true,
      state: keepNotificationsArrival
    })
  }
  return {
    rawFilters,
    refineInbox,
    clearInboxFilters: () => refineInbox({q: undefined, scope: {kind: 'all'}})
  }
}

export default useInboxFilters
