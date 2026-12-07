import type {TimelineEvent_timelineEvent$key} from '../../../__generated__/TimelineEvent_timelineEvent.graphql'
import TimelineEvent from '../../../components/TimelineEvent'

interface Props {
  timelineEvent: TimelineEvent_timelineEvent$key
}

const HistoryMeetingPane = ({timelineEvent}: Props) => (
  <TimelineEvent timelineEvent={timelineEvent} />
)

export default HistoryMeetingPane
