import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {CheckInMeetingRecap_meeting$key} from '../__generated__/CheckInMeetingRecap_meeting.graphql'
import getEndedByLabel from '../modules/activities/getEndedByLabel'
import relativeDate from '../utils/date/relativeDate'
import plural from '../utils/plural'

interface Props {
  meeting: CheckInMeetingRecap_meeting$key
}

const CheckInMeetingRecap = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment CheckInMeetingRecap_meeting on ActionMeeting {
        createdAt
        endedAt
        autoEndsAt
        agendaItemCount
        commentCount
        taskCount
      }
    `,
    meetingRef
  )
  const {createdAt, endedAt, autoEndsAt, agendaItemCount, commentCount, taskCount} = meeting
  const meetingDuration = relativeDate(createdAt, {
    now: endedAt,
    max: 2,
    suffix: false,
    smallDiff: 'less than a minute'
  })
  const recapIntro = getEndedByLabel({autoEndsAt, endedAt})
    ? 'It generated '
    : `It lasted ${meetingDuration} and generated `
  return (
    <>
      {recapIntro}
      <span className='font-semibold'>{`${taskCount} ${plural(taskCount, 'task')}`}</span>
      {', '}
      <span className='font-semibold'>{`${agendaItemCount} ${plural(agendaItemCount, 'agenda item')}`}</span>
      {' and '}
      <span className='font-semibold'>{`${commentCount} ${plural(commentCount, 'comment')}.`}</span>
    </>
  )
}

export default CheckInMeetingRecap
