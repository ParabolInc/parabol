import {useNavigate} from '@tanstack/react-router'
import {useMemo} from 'react'
import keepNotificationsArrival from './keepNotificationsArrival'
import parseInboxFilters from './parseInboxFilters'
import useNotificationsSearchStr from './useNotificationsSearchStr'

export type InboxSearchChanges = {q?: string}

const useInboxFilters = () => {
  const searchStr = useNotificationsSearchStr()
  const filters = useMemo(() => parseInboxFilters(searchStr), [searchStr])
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
    filters,
    isFiltered: filters.query !== '',
    refineInbox,
    clearInboxFilters: () => refineInbox({q: undefined})
  }
}

export default useInboxFilters
