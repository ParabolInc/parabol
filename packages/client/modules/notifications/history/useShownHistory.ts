import {useMemo} from 'react'
import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import {isInScope} from '../filterInboxNotifications'
import getHistoryScopeOptions, {type HistoryScopeLists} from './getHistoryScopeOptions'
import getShownHistoryScope from './getShownHistoryScope'
import useHistoryFilters from './useHistoryFilters'
import useHistoryRows from './useHistoryRows'

const useShownHistory = (
  queryRef: useHistoryRows_query$key,
  viewer: HistoryScopeLists,
  loadedScope: NotificationScopeInput | null
) => {
  const loadedHistory = useHistoryRows(queryRef)
  const urlFilters = useHistoryFilters()
  const {scope, isScopeLoaded} = useMemo(
    () => getShownHistoryScope(urlFilters.scope, loadedScope),
    [urlFilters.scope, loadedScope]
  )
  const scopeOptionsByKind = useMemo(() => getHistoryScopeOptions(viewer), [viewer])
  const rows = useMemo(
    () =>
      scope.kind !== 'all' && scope.id === null
        ? loadedHistory.rows.filter((row) => isInScope(row, scope))
        : loadedHistory.rows,
    [loadedHistory.rows, scope]
  )
  return {
    historyRows: {...loadedHistory, rows},
    historyFilters: {...urlFilters, scope, isScopeLoaded},
    scopeOptionsByKind
  }
}

export default useShownHistory
