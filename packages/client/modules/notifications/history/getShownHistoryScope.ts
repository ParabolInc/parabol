import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import type {ScopeFilterValue, ScopeKind} from '../scope/ScopeFilterValue'

const getLoadedIdScope = (
  loadedScope: NotificationScopeInput | null
): {kind: ScopeKind; id: string} | null => {
  const orgId = loadedScope?.orgIds?.[0]
  if (orgId) return {kind: 'organization', id: orgId}
  const teamId = loadedScope?.teamIds?.[0]
  if (teamId) return {kind: 'team', id: teamId}
  const pageId = loadedScope?.pageIds?.[0]
  if (pageId) return {kind: 'page', id: pageId}
  return null
}

const getShownHistoryScope = (
  urlScope: ScopeFilterValue,
  loadedScope: NotificationScopeInput | null
): {scope: ScopeFilterValue; isScopeLoaded: boolean} => {
  const loadedIdScope = getLoadedIdScope(loadedScope)
  if (urlScope.kind === 'all' || urlScope.id === null) {
    return loadedIdScope
      ? {scope: loadedIdScope, isScopeLoaded: false}
      : {scope: urlScope, isScopeLoaded: true}
  }
  if (!loadedIdScope) return {scope: {kind: urlScope.kind, id: null}, isScopeLoaded: false}
  const isScopeLoaded = loadedIdScope.kind === urlScope.kind && loadedIdScope.id === urlScope.id
  return {scope: isScopeLoaded ? urlScope : loadedIdScope, isScopeLoaded}
}

export default getShownHistoryScope
