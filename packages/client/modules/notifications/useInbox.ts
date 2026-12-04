import {useMemo} from 'react'
import type {useInboxNotifications_viewer$key} from '../../__generated__/useInboxNotifications_viewer.graphql'
import filterInboxNotifications, {type InboxFilters} from './filterInboxNotifications'
import getInboxSections, {type InboxSections} from './getInboxSections'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import useHeldUnreadIds from './useHeldUnreadIds'
import useInboxFilters, {type InboxSearchChanges} from './useInboxFilters'
import useInboxNotifications, {type InboxNotification} from './useInboxNotifications'

export interface InboxView {
  unreadNotificationCount: number
  filters: InboxFilters
  isFiltered: boolean
  refineInbox: (changes: InboxSearchChanges) => void
  clearInboxFilters: () => void
  sections: InboxSections
  displayedNotifications: readonly InboxNotification[]
  hasUnread: boolean
  leftTeamNotificationIds: ReadonlySet<string>
  hasMoreThanCap: boolean
  newestLoadedCreatedAt: string | null
  releaseHeldUnreadIds: (notificationIds: readonly string[]) => void
}

const useInbox = (
  viewerRef: useInboxNotifications_viewer$key,
  selectedId: string | null
): InboxView => {
  const {
    notifications,
    unreadNotificationCount,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt
  } = useInboxNotifications(viewerRef)
  const {heldUnreadIds, releaseHeldUnreadIds} = useHeldUnreadIds(notifications, selectedId)
  const inboxFilters = useInboxFilters()
  const {filters} = inboxFilters
  const matchingNotifications = useMemo(
    () => filterInboxNotifications(notifications, filters),
    [notifications, filters]
  )
  const sections = useMemo(
    () => getInboxSections(matchingNotifications, heldUnreadIds),
    [matchingNotifications, heldUnreadIds]
  )
  const displayedNotifications = useMemo(() => [...sections.unread, ...sections.read], [sections])
  return {
    ...inboxFilters,
    unreadNotificationCount,
    sections,
    displayedNotifications,
    hasUnread: getNewestUnreadNotificationId(notifications) !== null,
    leftTeamNotificationIds,
    hasMoreThanCap,
    newestLoadedCreatedAt,
    releaseHeldUnreadIds
  }
}

export default useInbox
