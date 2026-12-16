import {useMemo} from 'react'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getScopeFilterSearch from './getScopeFilterSearch'
import parseScopeFilter from './parseScopeFilter'

const useScopeFilterSearch = (pagePath: string) => {
  const searchStr = useNotificationsSearchStr(pagePath)
  return useMemo(() => getScopeFilterSearch(parseScopeFilter(searchStr)), [searchStr])
}

export default useScopeFilterSearch
