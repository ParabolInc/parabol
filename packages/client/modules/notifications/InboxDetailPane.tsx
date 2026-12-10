import type {NotificationBurst} from './groupNotificationBursts'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import WhatsNewPaneRoot from './whatsNew/WhatsNewPaneRoot'

interface Props {
  selectedId: string | null
  selectedWhatsNewEntryId: string | null
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
}

const InboxDetailPane = ({
  selectedId,
  selectedWhatsNewEntryId,
  selectedBurst,
  leftTeamNotificationIds
}: Props) => {
  if (selectedId) {
    if (leftTeamNotificationIds.has(selectedId)) {
      return <NotificationPaneNotFound key={selectedId} />
    }
    return (
      <NotificationDetailPaneRoot
        key={selectedId}
        notificationId={selectedId}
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
