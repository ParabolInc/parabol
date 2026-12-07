import NotificationPaneNotFound from '../pane/NotificationPaneNotFound'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'

const HistoryMeetingNotFound = () => {
  const messageRef = useFocusOnNarrowMount<HTMLDivElement>()
  return <NotificationPaneNotFound message='That meeting was not found.' focusRef={messageRef} />
}

export default HistoryMeetingNotFound
