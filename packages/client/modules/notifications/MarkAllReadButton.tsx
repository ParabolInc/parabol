import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getInboxRowNotificationIds from './getInboxRowNotificationIds'
import getMarkAllReadBefore from './getMarkAllReadBefore'
import getUnreadNotificationIds from './getUnreadNotificationIds'
import InboxTextButton from './InboxTextButton'
import {INBOX_FIRST} from './inboxQueryVariables'
import type {InboxNotification} from './useInboxNotifications'

interface Props {
  isFiltered: boolean
  displayedNotifications: readonly InboxNotification[]
  newestLoadedCreatedAt: string | null
  onMarkStarted: () => void
  onMarked: (coveredIds: readonly string[]) => void
}

const getRowUnreadIds = (notification: InboxNotification) =>
  getUnreadNotificationIds(notification, notification.burst)

const MarkAllReadButton = (props: Props) => {
  const {isFiltered, displayedNotifications, newestLoadedCreatedAt, onMarkStarted, onMarked} = props
  const [execute, submitting] = useSetNotificationStatusMutation()
  const reportCoveredIdsOnSuccess =
    (coveredIds: readonly string[]) =>
    (_response: unknown, errors: readonly unknown[] | null | undefined) => {
      if (!errors?.length) onMarked(coveredIds)
    }
  const markAllRead = () => {
    if (submitting) return
    onMarkStarted()
    if (!isFiltered) {
      execute({
        variables: {
          before: getMarkAllReadBefore(newestLoadedCreatedAt, new Date()),
          status: 'READ'
        },
        onCompleted: reportCoveredIdsOnSuccess(
          displayedNotifications.flatMap(getInboxRowNotificationIds)
        )
      })
      return
    }
    const shownUnreadIds = displayedNotifications.flatMap(getRowUnreadIds).slice(0, INBOX_FIRST)
    const sentIds = new Set(shownUnreadIds)
    const coveredIds = displayedNotifications
      .filter((notification) => getRowUnreadIds(notification).every((id) => sentIds.has(id)))
      .flatMap(getInboxRowNotificationIds)
    execute({
      variables: {notificationIds: shownUnreadIds, status: 'READ'},
      optimisticUpdater: () => {},
      onCompleted: reportCoveredIdsOnSuccess(coveredIds)
    })
  }
  return (
    <InboxTextButton aria-disabled={submitting} onClick={markAllRead}>
      Mark all read
    </InboxTextButton>
  )
}

export default MarkAllReadButton
