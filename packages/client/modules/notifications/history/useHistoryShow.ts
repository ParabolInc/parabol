import {useNavigate} from '@tanstack/react-router'
import {useMemo, useState} from 'react'
import {parseSearch} from '../../../routing/searchParams'
import {SCOPE_ID_PARAMS} from '../scope/ScopeFilterValue'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getHistoryShowParam from './getHistoryShowParam'
import type {HistoryShowKind, HistoryShowValue} from './historyShowChoices'
import parseHistoryShow from './parseHistoryShow'

const useHistoryShow = (kind: HistoryShowKind, scopeId: string) => {
  const scopeIdParam = SCOPE_ID_PARAMS[kind]
  const searchStr = useNotificationsSearchStr('/notifications/history')
  const [isScopeIdFromMenu, setIsScopeIdFromMenu] = useState(false)
  const {values, isScopeIdInUrl} = useMemo(() => {
    const search: Record<string, unknown> = parseSearch(searchStr)
    const isScopeIdInUrl = search[scopeIdParam] === scopeId
    return {
      values: parseHistoryShow(kind, isScopeIdInUrl ? search.show : undefined),
      isScopeIdInUrl
    }
  }, [kind, scopeId, scopeIdParam, searchStr])
  const navigate = useNavigate()
  const toggle = (value: HistoryShowValue) => {
    const nextValues = values.includes(value)
      ? values.filter((shownValue) => shownValue !== value)
      : [...values, value]
    if (nextValues.length === 0) return
    const nextShowParam = getHistoryShowParam(kind, nextValues)
    const isScopeIdImplied = !isScopeIdInUrl || isScopeIdFromMenu
    const isScopeIdDropped = isScopeIdImplied && nextShowParam === undefined
    setIsScopeIdFromMenu(isScopeIdImplied && !isScopeIdDropped)
    navigate({
      to: '/notifications/history',
      search: (prev) => ({
        ...prev,
        [scopeIdParam]: isScopeIdDropped ? undefined : scopeId,
        show: nextShowParam
      }),
      replace: true
    })
  }
  return {values, toggle}
}

export default useHistoryShow
