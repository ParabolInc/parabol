import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getMarkAllReadBefore from './getMarkAllReadBefore'
import InboxTextButton from './InboxTextButton'

interface Props {
  newestLoadedCreatedAt: string | null
  onMarkStarted: () => void
  onMarked: () => void
}

const MarkAllReadButton = ({newestLoadedCreatedAt, onMarkStarted, onMarked}: Props) => {
  const [execute, submitting] = useSetNotificationStatusMutation()
  const markAllRead = () => {
    if (submitting) return
    onMarkStarted()
    execute({
      variables: {before: getMarkAllReadBefore(newestLoadedCreatedAt, new Date()), status: 'READ'},
      onCompleted: (_response, errors) => {
        if (!errors?.length) onMarked()
      }
    })
  }
  return (
    <InboxTextButton aria-disabled={submitting} onClick={markAllRead}>
      Mark all read
    </InboxTextButton>
  )
}

export default MarkAllReadButton
