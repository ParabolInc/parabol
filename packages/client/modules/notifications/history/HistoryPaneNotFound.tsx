import NotificationPaneNotFound from '../pane/NotificationPaneNotFound'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'

interface Props {
  message?: string
}

const HistoryPaneNotFound = ({message}: Props) => {
  const messageRef = useFocusOnNarrowMount<HTMLDivElement>()
  return <NotificationPaneNotFound message={message} focusRef={messageRef} />
}

export default HistoryPaneNotFound
