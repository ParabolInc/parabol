import {useNavigate} from '@tanstack/react-router'
import {useMemo} from 'react'
import keepNotificationsArrival from './keepNotificationsArrival'
import parseInboxFilters from './parseInboxFilters'
import getScopeFilterSearch from './scope/getScopeFilterSearch'
import type {ScopeFilterSearch} from './scope/ScopeFilterValue'
import useNotificationsSearchStr from './useNotificationsSearchStr'

export type InboxSearchChanges = {q?: string} & ScopeFilterSearch

const useInboxFilters = () => {
  const searchStr = useNotificationsSearchStr()
  const rawFilters = useMemo(() => parseInboxFilters(searchStr), [searchStr])
  const navigate = useNavigate()
  const refineInbox = (changes: InboxSearchChanges) => {
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, ...changes}),
      replace: true,
      state: keepNotificationsArrival
    })
  }
  return {
    rawFilters,
    refineInbox,
    clearInboxFilters: () => refineInbox({q: undefined, ...getScopeFilterSearch({kind: 'all'})})
  }
}

export default useInboxFilters
