import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {StandupMeetingRecap_meeting$key} from '../__generated__/StandupMeetingRecap_meeting.graphql'
import plural from '../utils/plural'

interface Props {
  meeting: StandupMeetingRecap_meeting$key
}

const StandupMeetingRecap = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment StandupMeetingRecap_meeting on TeamPromptMeeting {
        responseCount
        commentCount
        taskCount
      }
    `,
    meetingRef
  )
  const {responseCount, commentCount, taskCount} = meeting
  return (
    <>
      {'Your team shared '}
      <span className='font-semibold'>
        {responseCount} {plural(responseCount, 'response', 'responses')}
      </span>
      {'.'}
      <br />
      {'You all wrote '}
      <span className='font-semibold'>
        {commentCount} {plural(commentCount, 'reply', 'replies')}
      </span>
      {' and assigned '}
      <span className='font-semibold'>
        {taskCount} {plural(taskCount, 'task', 'tasks')}
      </span>
      {'.'}
    </>
  )
}

export default StandupMeetingRecap
