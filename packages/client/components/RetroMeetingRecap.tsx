import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RetroMeetingRecap_meeting$key} from '../__generated__/RetroMeetingRecap_meeting.graphql'
import plural from '../utils/plural'

interface Props {
  meeting: RetroMeetingRecap_meeting$key
}

const RetroMeetingRecap = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment RetroMeetingRecap_meeting on RetrospectiveMeeting {
        reflectionCount
        topicCount
        commentCount
        taskCount
      }
    `,
    meetingRef
  )
  const {reflectionCount, topicCount, commentCount, taskCount} = meeting
  return (
    <>
      {'Your team shared '}
      <span className='font-semibold'>
        {reflectionCount} {plural(reflectionCount, 'reflection')}
      </span>
      {' and grouped them into '}
      <span className='font-semibold'>
        {topicCount} {plural(topicCount, 'topic')}
      </span>
      {'.'}
      <br />
      {'You added '}
      <span className='font-semibold'>
        {commentCount} {plural(commentCount, 'comment')}
      </span>
      {' and created '}
      <span className='font-semibold'>
        {taskCount} {plural(taskCount, 'task')}
      </span>
      {'.'}
    </>
  )
}

export default RetroMeetingRecap
