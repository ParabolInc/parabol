import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getMarkAllReadBefore from './getMarkAllReadBefore'
import InboxTextButton from './InboxTextButton'

interface Props {
  newestLoadedCreatedAt: string | null
  onMarked: () => void
}

const MarkAllReadButton = ({newestLoadedCreatedAt, onMarked}: Props) => {
  const [execute, submitting] = useSetNotificationStatusMutation()
  const markAllRead = () =>
    execute({
      variables: {before: getMarkAllReadBefore(newestLoadedCreatedAt, new Date()), status: 'READ'},
      onCompleted: (_response, errors) => {
        if (!errors?.length) onMarked()
      }
    })
  return (
    <InboxTextButton disabled={submitting} onClick={markAllRead}>
      Mark all read
    </InboxTextButton>
  )
}

export default MarkAllReadButton
