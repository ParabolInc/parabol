import {useNavigate} from '@tanstack/react-router'
import {useMemo} from 'react'
import {parseSearch} from '../../../routing/searchParams'
import {SCOPE_ID_PARAMS} from '../scope/ScopeFilterValue'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getHistoryShowParam from './getHistoryShowParam'
import type {HistoryShowKind, HistoryShowValue} from './historyShowChoices'
import parseHistoryShow from './parseHistoryShow'

const useHistoryShow = (kind: HistoryShowKind, scopeId: string) => {
  const scopeIdParam = SCOPE_ID_PARAMS[kind]
  const searchStr = useNotificationsSearchStr('/notifications/history')
  const values = useMemo(() => {
    const search: Record<string, unknown> = parseSearch(searchStr)
    return parseHistoryShow(kind, search[scopeIdParam] === scopeId ? search.show : undefined)
  }, [kind, scopeId, scopeIdParam, searchStr])
  const navigate = useNavigate()
  const toggle = (value: HistoryShowValue) => {
    const nextValues = values.includes(value)
      ? values.filter((shownValue) => shownValue !== value)
      : [...values, value]
    if (nextValues.length === 0) return
    navigate({
      to: '/notifications/history',
      search: (prev) => ({
        ...prev,
        [scopeIdParam]: scopeId,
        show: getHistoryShowParam(kind, nextValues)
      }),
      replace: true
    })
  }
  return {values, toggle}
}

export default useHistoryShow
