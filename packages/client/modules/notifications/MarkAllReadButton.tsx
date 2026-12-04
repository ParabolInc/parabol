import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getMarkAllReadBefore from './getMarkAllReadBefore'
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
        onCompleted: reportCoveredIdsOnSuccess(displayedNotifications.map(({id}) => id))
      })
      return
    }
    const shownUnreadIds = displayedNotifications
      .filter(({status}) => status === 'UNREAD')
      .slice(0, INBOX_FIRST)
      .map(({id}) => id)
    const shownAlreadyReadIds = displayedNotifications
      .filter(({status}) => status !== 'UNREAD')
      .map(({id}) => id)
    execute({
      variables: {notificationIds: shownUnreadIds, status: 'READ'},
      optimisticUpdater: () => {},
      onCompleted: reportCoveredIdsOnSuccess([...shownUnreadIds, ...shownAlreadyReadIds])
    })
  }
  return (
    <InboxTextButton aria-disabled={submitting} onClick={markAllRead}>
      Mark all read
    </InboxTextButton>
  )
}

export default MarkAllReadButton
