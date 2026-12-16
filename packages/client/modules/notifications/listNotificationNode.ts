import type {getNotificationFacets_notification$key} from '../../__generated__/getNotificationFacets_notification.graphql'
import type {NotificationEnum} from '../../__generated__/NotificationContentPicker_notification.graphql'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../__generated__/useInboxNotifications_viewer.graphql'
import SHOWN_NOTIFICATION_TYPES from './content/shownNotificationTypes'
import getNotificationFacets from './getNotificationFacets'
import type {InboxNotification} from './useInboxNotifications'

export type ListableNotificationNode = {
  id: string
  status: NotificationStatusEnum
  type: NotificationEnum
  createdAt: string
} & NotificationListRow_notification$key &
  getNotificationFacets_notification$key

export type NotificationListing =
  | {kind: 'listed'; notification: InboxNotification}
  | {kind: 'leftTeam'; id: string}
  | {kind: 'hidden'}

const listNotificationNode = (
  node: ListableNotificationNode,
  viewerTeamIds: ReadonlySet<string>
): NotificationListing => {
  if (!SHOWN_NOTIFICATION_TYPES.has(node.type)) return {kind: 'hidden'}
  const {meetingTeamId, searchText, scope, burstCandidate} = getNotificationFacets(node)
  const {id, status, createdAt} = node
  if (meetingTeamId && !viewerTeamIds.has(meetingTeamId)) return {kind: 'leftTeam', id}
  return {
    kind: 'listed',
    notification: {
      id,
      status,
      createdAt,
      searchText,
      scope,
      burstCandidate,
      burst: null,
      notificationRef: node
    }
  }
}

export default listNotificationNode
