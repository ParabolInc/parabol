import type {TimelineEvent_timelineEvent$key} from '../../../__generated__/TimelineEvent_timelineEvent.graphql'
import TimelineEvent from '../../../components/TimelineEvent'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'

interface Props {
  timelineEvent: TimelineEvent_timelineEvent$key
}

const HistoryMeetingPane = ({timelineEvent}: Props) => {
  const regionRef = useFocusOnNarrowMount<HTMLElement>()
  return (
    <section ref={regionRef} aria-label='Meeting' tabIndex={-1} className='outline-none'>
      <TimelineEvent timelineEvent={timelineEvent} />
    </section>
  )
}

export default HistoryMeetingPane
