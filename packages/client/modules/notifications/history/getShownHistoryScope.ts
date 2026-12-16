import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'

const getLoadedScopeFilter = (
  loadedScope: NotificationScopeInput | null
): Exclude<ScopeFilterValue, {kind: 'all'}> | null => {
  if (loadedScope?.supportThreads) return {kind: 'support'}
  const orgId = loadedScope?.orgIds?.[0]
  if (orgId) return {kind: 'organization', id: orgId}
  const teamId = loadedScope?.teamIds?.[0]
  if (teamId) return {kind: 'team', id: teamId}
  const pageId = loadedScope?.pageIds?.[0]
  if (pageId) return {kind: 'page', id: pageId}
  return null
}

const getScopeId = (scope: ScopeFilterValue) => ('id' in scope ? scope.id : null)

const getShownHistoryScope = (
  urlScope: ScopeFilterValue,
  loadedScope: NotificationScopeInput | null
): {scope: ScopeFilterValue; isScopeLoaded: boolean} => {
  const loadedScopeFilter = getLoadedScopeFilter(loadedScope)
  if (urlScope.kind === 'all' || ('id' in urlScope && urlScope.id === null)) {
    return loadedScopeFilter
      ? {scope: loadedScopeFilter, isScopeLoaded: false}
      : {scope: urlScope, isScopeLoaded: true}
  }
  if (!loadedScopeFilter) {
    const pendingScope: ScopeFilterValue =
      urlScope.kind === 'support' ? urlScope : {kind: urlScope.kind, id: null}
    return {scope: pendingScope, isScopeLoaded: false}
  }
  const isScopeLoaded =
    loadedScopeFilter.kind === urlScope.kind &&
    getScopeId(loadedScopeFilter) === getScopeId(urlScope)
  return {scope: isScopeLoaded ? urlScope : loadedScopeFilter, isScopeLoaded}
}

export default getShownHistoryScope
