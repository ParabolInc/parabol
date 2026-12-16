import {useMemo} from 'react'
import type {useInboxNotifications_viewer$key} from '../../__generated__/useInboxNotifications_viewer.graphql'
import type {useInboxSupportThreads_viewer$key} from '../../__generated__/useInboxSupportThreads_viewer.graphql'
import type {useInboxWhatsNew_viewer$key} from '../../__generated__/useInboxWhatsNew_viewer.graphql'
import filterInboxNotifications, {type InboxFilters} from './filterInboxNotifications'
import getInboxFilteredByLabel from './getInboxFilteredByLabel'
import getInboxRowIds from './getInboxRowIds'
import getInboxRowKindById, {type InboxRowKind} from './getInboxRowKindById'
import getInboxSections, {type InboxSections} from './getInboxSections'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getScopeOptionsByKind from './getScopeOptionsByKind'
import getSelectedBurstRow from './getSelectedBurstRow'
import groupNotificationBursts, {type NotificationBurst} from './groupNotificationBursts'
import getPickableScopeFilter from './scope/getPickableScopeFilter'
import type {ScopeOptionsByKind} from './scope/ScopeFilterValue'
import getInboxSupportCounts from './support/getInboxSupportCounts'
import useInboxSupportThreads from './support/useInboxSupportThreads'
import useHeldUnreadIds from './useHeldUnreadIds'
import useInboxFilters, {type InboxSearchChanges} from './useInboxFilters'
import useInboxNotifications, {type InboxNotification} from './useInboxNotifications'
import useInboxWhatsNew from './whatsNew/useInboxWhatsNew'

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
  rowIds: readonly string[]
  rowKindById: ReadonlyMap<string, InboxRowKind>
  unreadWhatsNewEntryCount: number
  unreadSupportMessageCount: number
  hasUnread: boolean
  leftTeamNotificationIds: ReadonlySet<string>
  hasMoreThanCap: boolean
  newestLoadedCreatedAt: string | null
  releaseHeldUnreadIds: (notificationIds: readonly string[]) => void
  selectedRowId: string | null
  selectedBurst: NotificationBurst | null
}

const getPickedScopeName = ({scope}: InboxFilters, scopeOptionsByKind: ScopeOptionsByKind) =>
  scope.kind === 'all' || scope.kind === 'support'
    ? null
    : (scopeOptionsByKind[scope.kind].find(({id}) => id === scope.id)?.name ?? null)

const useInbox = (
  viewerRef: useInboxNotifications_viewer$key &
    useInboxWhatsNew_viewer$key &
    useInboxSupportThreads_viewer$key,
  selectedId: string | null,
  readAfter: string
): InboxView => {
  const {
    notifications,
    unreadNotificationCount,
    viewerTeamIds,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt
  } = useInboxNotifications(viewerRef)
  const whatsNewEntries = useInboxWhatsNew(viewerRef)
  const supportThreads = useInboxSupportThreads(viewerRef)
  const notificationRows = useMemo(() => groupNotificationBursts(notifications), [notifications])
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(notificationRows, selectedId)
  const holdableRows = useMemo(
    () => [...notificationRows, ...whatsNewEntries, ...supportThreads],
    [notificationRows, whatsNewEntries, supportThreads]
  )
  const {heldUnreadIds, releaseHeldUnreadIds} = useHeldUnreadIds(holdableRows, selectedRowId)
  const {rawFilters, refineInbox, clearInboxFilters} = useInboxFilters()
  const scopeOptionsByKind = useMemo(
    () => getScopeOptionsByKind([...notificationRows, ...supportThreads], viewerTeamIds),
    [notificationRows, supportThreads, viewerTeamIds]
  )
  const effectiveScope = useMemo(
    () => getPickableScopeFilter(rawFilters.scope, scopeOptionsByKind),
    [rawFilters.scope, scopeOptionsByKind]
  )
  const filters = useMemo(
    () => ({query: rawFilters.query, scope: effectiveScope}),
    [rawFilters.query, effectiveScope]
  )
  const sections = useMemo(
    () =>
      getInboxSections(
        filterInboxNotifications(notificationRows, filters),
        heldUnreadIds,
        filterInboxNotifications(whatsNewEntries, filters),
        readAfter,
        filterInboxNotifications(supportThreads, filters),
        selectedRowId
      ),
    [
      notificationRows,
      whatsNewEntries,
      supportThreads,
      filters,
      heldUnreadIds,
      readAfter,
      selectedRowId
    ]
  )
  const displayedNotifications = useMemo(() => [...sections.unread, ...sections.read], [sections])
  const rowIds = useMemo(() => getInboxRowIds(sections), [sections])
  const rowKindById = useMemo(() => getInboxRowKindById(sections), [sections])
  const unreadWhatsNewEntryCount = whatsNewEntries.filter(({status}) => status === 'UNREAD').length
  const {unreadSupportMessageCount, hasUnreadSupportThread} = getInboxSupportCounts(supportThreads)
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
    rowIds,
    rowKindById,
    unreadWhatsNewEntryCount,
    unreadSupportMessageCount,
    hasUnread:
      getNewestUnreadNotificationId(notificationRows) !== null ||
      unreadWhatsNewEntryCount > 0 ||
      hasUnreadSupportThread,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt,
    releaseHeldUnreadIds,
    selectedRowId,
    selectedBurst
  }
}

export default useInbox
