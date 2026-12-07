import type {TimelineEvent_timelineEvent$key} from '../../../__generated__/TimelineEvent_timelineEvent.graphql'
import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationDetailPaneRoot from '../pane/NotificationDetailPaneRoot'
import type {SelectedHistoryItem} from './getSelectedHistoryItem'
import HistoryMeetingPane from './HistoryMeetingPane'
import HistoryPaneNotFound from './HistoryPaneNotFound'

interface Props {
  selection: SelectedHistoryItem
  selectedBurst: NotificationBurst | null
  timelineEventRefsById: ReadonlyMap<string, TimelineEvent_timelineEvent$key>
  leftTeamNotificationIds: ReadonlySet<string>
}

const HistoryDetailPane = ({
  selection,
  selectedBurst,
  timelineEventRefsById,
  leftTeamNotificationIds
}: Props) => {
  const {kind, id} = selection
  if (kind === 'meeting') {
    const timelineEventRef = timelineEventRefsById.get(id)
    if (!timelineEventRef) {
      return <HistoryPaneNotFound key={id} message='That meeting was not found.' />
    }
    return <HistoryMeetingPane key={id} timelineEvent={timelineEventRef} />
  }
  if (leftTeamNotificationIds.has(id)) return <HistoryPaneNotFound key={id} />
  return <NotificationDetailPaneRoot key={id} notificationId={id} burst={selectedBurst} />
}

export default HistoryDetailPane
