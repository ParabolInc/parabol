import {useMemo} from 'react'
import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../__generated__/useHistoryPageSearch_query.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import {isInScope} from '../filterInboxNotifications'
import getHistoryScopeOptions, {type HistoryScopeLists} from './getHistoryScopeOptions'
import getShownHistoryScope from './getShownHistoryScope'
import useHistoryFilters from './useHistoryFilters'
import useHistoryPageSearch from './useHistoryPageSearch'
import useHistoryRows from './useHistoryRows'

const useShownHistory = (
  queryRef: useHistoryRows_query$key & useHistoryPageSearch_query$key,
  viewer: HistoryScopeLists,
  loadedScope: NotificationScopeInput | null
) => {
  const loadedHistory = useHistoryRows(queryRef)
  const {pageOptions, newestPageOptions, searchPages} = useHistoryPageSearch(queryRef)
  const urlFilters = useHistoryFilters()
  const {scope: shownScope, isScopeLoaded} = useMemo(
    () => getShownHistoryScope(urlFilters.scope, loadedScope),
    [urlFilters.scope, loadedScope]
  )
  const scopeOptionsByKind = useMemo(
    () => getHistoryScopeOptions(viewer, pageOptions),
    [viewer, pageOptions]
  )
  const rows = useMemo(
    () =>
      shownScope.kind !== 'all' && shownScope.kind !== 'support' && shownScope.id === null
        ? loadedHistory.rows.filter((row) => isInScope(row, shownScope))
        : loadedHistory.rows,
    [loadedHistory.rows, shownScope]
  )
  return {
    historyRows: {...loadedHistory, rows},
    historyFilters: {...urlFilters, shownScope, isScopeLoaded, newestPageOptions, searchPages},
    scopeOptionsByKind
  }
}

export default useShownHistory
