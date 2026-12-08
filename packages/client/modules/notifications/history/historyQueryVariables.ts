import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import isScopeKind from '../scope/isScopeKind'
import {SCOPE_ID_PARAMS, type ScopeKind} from '../scope/ScopeFilterValue'

export const HISTORY_FIRST = 50

export const HISTORY_PAGE_SEARCH_MAX_LENGTH = 200

const SCOPE_INPUTS: Record<ScopeKind, (id: string) => NotificationScopeInput> = {
  organization: (id) => ({orgIds: [id]}),
  team: (id) => ({teamIds: [id]}),
  page: (id) => ({pageIds: [id]})
}

const getNormalizedSearchValue = (value: unknown) =>
  Array.isArray(value) ? JSON.stringify(value) : value

export const getHistoryScopeVariables = (
  search: Record<string, unknown>
): {scope: NotificationScopeInput | null} => {
  const about = getNormalizedSearchValue(search.about)
  if (!isScopeKind(about)) return {scope: null}
  const id = getNormalizedSearchValue(search[SCOPE_ID_PARAMS[about]])
  if (typeof id !== 'string' || !id) return {scope: null}
  return {scope: SCOPE_INPUTS[about](id)}
}
