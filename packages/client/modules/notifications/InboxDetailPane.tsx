import type {NotificationBurst} from './groupNotificationBursts'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import WhatsNewPaneRoot from './whatsNew/WhatsNewPaneRoot'

interface Props {
  selectedNotificationId: string | null
  selectedWhatsNewEntryId: string | null
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
}

const InboxDetailPane = ({
  selectedNotificationId,
  selectedWhatsNewEntryId,
  selectedBurst,
  leftTeamNotificationIds
}: Props) => {
  if (selectedNotificationId) {
    if (leftTeamNotificationIds.has(selectedNotificationId)) {
      return <NotificationPaneNotFound key={selectedNotificationId} />
    }
    return (
      <NotificationDetailPaneRoot
        key={selectedNotificationId}
        notificationId={selectedNotificationId}
        burst={selectedBurst}
      />
    )
  }
  if (selectedWhatsNewEntryId) {
    return (
      <WhatsNewPaneRoot key={selectedWhatsNewEntryId} whatsNewEntryId={selectedWhatsNewEntryId} />
    )
  }
  return null
}

export default InboxDetailPane
