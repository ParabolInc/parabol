import type {ScopeKind, ScopeOption, ScopeOptionsByKind} from './scope/ScopeFilterValue'
import type {InboxNotification} from './useInboxNotifications'

const sortByName = (optionsById: ReadonlyMap<string, ScopeOption>) =>
  [...optionsById.values()].sort((option, otherOption) =>
    option.name.localeCompare(otherOption.name)
  )

const getScopeOptionsByKind = (
  notifications: readonly InboxNotification[],
  viewerTeamIds: ReadonlySet<string>
): ScopeOptionsByKind => {
  const optionsByIdByKind: Record<ScopeKind, Map<string, ScopeOption>> = {
    organization: new Map(),
    team: new Map(),
    page: new Map()
  }
  notifications.forEach(({scope}) => {
    if (!scope?.option) return
    if (scope.kind === 'team' && !viewerTeamIds.has(scope.option.id)) return
    const optionsById = optionsByIdByKind[scope.kind]
    if (!optionsById.has(scope.option.id)) optionsById.set(scope.option.id, scope.option)
  })
  return {
    organization: sortByName(optionsByIdByKind.organization),
    team: sortByName(optionsByIdByKind.team),
    page: sortByName(optionsByIdByKind.page)
  }
}

export default getScopeOptionsByKind
