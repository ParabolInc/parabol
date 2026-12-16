import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationDetailPaneRoot from '../pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from '../pane/NotificationPaneNotFound'
import SupportThreadPaneRoot from '../support/SupportThreadPaneRoot'
import WhatsNewPaneRoot from '../whatsNew/WhatsNewPaneRoot'
import type {SelectedHistoryItem} from './getSelectedHistoryItem'
import PastMeetingPaneRoot from './PastMeetingPaneRoot'

interface Props {
  selection: SelectedHistoryItem
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
}

const HistoryDetailPane = ({selection, selectedBurst, leftTeamNotificationIds}: Props) => {
  const {kind, id} = selection
  if (kind === 'meeting') return <PastMeetingPaneRoot key={id} timelineEventId={id} />
  if (kind === 'whatsNew') return <WhatsNewPaneRoot key={id} whatsNewEntryId={id} />
  if (kind === 'supportThread') return <SupportThreadPaneRoot key={id} supportThreadId={id} />
  if (leftTeamNotificationIds.has(id)) return <NotificationPaneNotFound key={id} />
  return <NotificationDetailPaneRoot key={id} notificationId={id} burst={selectedBurst} />
}

export default HistoryDetailPane
