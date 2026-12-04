import {useMemo} from 'react'
import type {useInboxNotifications_viewer$key} from '../../__generated__/useInboxNotifications_viewer.graphql'
import getInboxSections, {type InboxSections} from './getInboxSections'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import useHeldUnreadIds from './useHeldUnreadIds'
import useInboxNotifications, {type InboxNotification} from './useInboxNotifications'

export interface InboxView {
  unreadNotificationCount: number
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
  const sections = useMemo(
    () => getInboxSections(notifications, heldUnreadIds),
    [notifications, heldUnreadIds]
  )
  const displayedNotifications = useMemo(() => [...sections.unread, ...sections.read], [sections])
  return {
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
