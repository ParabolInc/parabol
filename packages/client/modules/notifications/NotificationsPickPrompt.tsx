import NotificationsEmptyPane from './NotificationsEmptyPane'

interface Props {
  message?: string
}

const NotificationsPickPrompt = ({
  message = 'Pick a notification on the left to see it here.'
}: Props) => <NotificationsEmptyPane message={message} />

export default NotificationsPickPrompt
