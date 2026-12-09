import type {NotificationBurst} from './groupNotificationBursts'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import type {InboxSelection} from './support/getInboxSelection'
import WhatsNewPaneRoot from './whatsNew/WhatsNewPaneRoot'

interface Props {
  selection: InboxSelection
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
}

const InboxDetailPane = ({selection, selectedBurst, leftTeamNotificationIds}: Props) => {
  const {notificationId, whatsNewEntryId, supportThreadId} = selection
  if (notificationId) {
    if (leftTeamNotificationIds.has(notificationId)) {
      return <NotificationPaneNotFound key={notificationId} />
    }
    return (
      <NotificationDetailPaneRoot
        key={notificationId}
        notificationId={notificationId}
        burst={selectedBurst}
      />
    )
  }
  if (whatsNewEntryId) {
    return <WhatsNewPaneRoot key={whatsNewEntryId} whatsNewEntryId={whatsNewEntryId} />
  }
  if (supportThreadId) {
    return (
      <NotificationPaneNotFound key={supportThreadId} message='That conversation was not found.' />
    )
  }
  return null
}

export default InboxDetailPane
