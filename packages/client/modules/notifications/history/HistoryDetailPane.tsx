import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationDetailPaneRoot from '../pane/NotificationDetailPaneRoot'
import type {SelectedHistoryItem} from './getSelectedHistoryItem'
import HistoryPaneNotFound from './HistoryPaneNotFound'
import PastMeetingPaneRoot from './PastMeetingPaneRoot'

interface Props {
  selection: SelectedHistoryItem
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
}

const HistoryDetailPane = ({selection, selectedBurst, leftTeamNotificationIds}: Props) => {
  const {kind, id} = selection
  if (kind === 'meeting') return <PastMeetingPaneRoot key={id} timelineEventId={id} />
  if (leftTeamNotificationIds.has(id)) return <HistoryPaneNotFound key={id} />
  return <NotificationDetailPaneRoot key={id} notificationId={id} burst={selectedBurst} />
}

export default HistoryDetailPane
