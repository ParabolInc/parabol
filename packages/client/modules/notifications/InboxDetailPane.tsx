import type {NotificationBurst} from './groupNotificationBursts'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import type {InboxSelection} from './support/getInboxSelection'
import SupportThreadPaneRoot from './support/SupportThreadPaneRoot'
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
    return <SupportThreadPaneRoot key={supportThreadId} supportThreadId={supportThreadId} />
  }
  return null
}

export default InboxDetailPane
