import {useMemo} from 'react'
import type {useInboxNotifications_viewer$key} from '../../__generated__/useInboxNotifications_viewer.graphql'
import filterInboxNotifications, {type InboxFilters} from './filterInboxNotifications'
import getInboxFilteredByLabel from './getInboxFilteredByLabel'
import getInboxSections, {type InboxSections} from './getInboxSections'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getScopeOptionsByKind from './getScopeOptionsByKind'
import getSelectedBurstRow from './getSelectedBurstRow'
import groupNotificationBursts, {type NotificationBurst} from './groupNotificationBursts'
import getPickableScopeFilter from './scope/getPickableScopeFilter'
import type {ScopeOptionsByKind} from './scope/ScopeFilterValue'
import useHeldUnreadIds from './useHeldUnreadIds'
import useInboxFilters, {type InboxSearchChanges} from './useInboxFilters'
import useInboxNotifications, {type InboxNotification} from './useInboxNotifications'

export interface InboxView {
  unreadNotificationCount: number
  filters: InboxFilters
  isFiltered: boolean
  filteredByLabel: string
  scopeOptionsByKind: ScopeOptionsByKind
  refineInbox: (changes: InboxSearchChanges) => void
  clearInboxFilters: () => void
  sections: InboxSections
  displayedNotifications: readonly InboxNotification[]
  hasUnread: boolean
  leftTeamNotificationIds: ReadonlySet<string>
  hasMoreThanCap: boolean
  newestLoadedCreatedAt: string | null
  releaseHeldUnreadIds: (notificationIds: readonly string[]) => void
  selectedRowId: string | null
  selectedBurst: NotificationBurst | null
}

const getPickedScopeName = ({scope}: InboxFilters, scopeOptionsByKind: ScopeOptionsByKind) =>
  scope.kind === 'all'
    ? null
    : (scopeOptionsByKind[scope.kind].find(({id}) => id === scope.id)?.name ?? null)

const useInbox = (
  viewerRef: useInboxNotifications_viewer$key,
  selectedId: string | null
): InboxView => {
  const {
    notifications,
    unreadNotificationCount,
    viewerTeamIds,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt
  } = useInboxNotifications(viewerRef)
  const inboxRows = useMemo(() => groupNotificationBursts(notifications), [notifications])
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(inboxRows, selectedId)
  const {heldUnreadIds, releaseHeldUnreadIds} = useHeldUnreadIds(inboxRows, selectedRowId)
  const {rawFilters, refineInbox, clearInboxFilters} = useInboxFilters()
  const scopeOptionsByKind = useMemo(
    () => getScopeOptionsByKind(inboxRows, viewerTeamIds),
    [inboxRows, viewerTeamIds]
  )
  const effectiveScope = useMemo(
    () => getPickableScopeFilter(rawFilters.scope, scopeOptionsByKind),
    [rawFilters.scope, scopeOptionsByKind]
  )
  const filters = useMemo(
    () => ({query: rawFilters.query, scope: effectiveScope}),
    [rawFilters.query, effectiveScope]
  )
  const matchingNotifications = useMemo(
    () => filterInboxNotifications(inboxRows, filters),
    [inboxRows, filters]
  )
  const sections = useMemo(
    () => getInboxSections(matchingNotifications, heldUnreadIds),
    [matchingNotifications, heldUnreadIds]
  )
  const displayedNotifications = useMemo(() => [...sections.unread, ...sections.read], [sections])
  const isFiltered = filters.query !== '' || filters.scope.kind !== 'all'
  return {
    unreadNotificationCount,
    filters,
    isFiltered,
    filteredByLabel: isFiltered
      ? getInboxFilteredByLabel(filters, getPickedScopeName(filters, scopeOptionsByKind))
      : '',
    scopeOptionsByKind,
    refineInbox,
    clearInboxFilters,
    sections,
    displayedNotifications,
    hasUnread: getNewestUnreadNotificationId(inboxRows) !== null,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt,
    releaseHeldUnreadIds,
    selectedRowId,
    selectedBurst
  }
}

export default useInbox
