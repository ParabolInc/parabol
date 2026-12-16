import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PokerMeetingRecap_meeting$key} from '../__generated__/PokerMeetingRecap_meeting.graphql'
import plural from '../utils/plural'

interface Props {
  meeting: PokerMeetingRecap_meeting$key
}

const PokerMeetingRecap = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment PokerMeetingRecap_meeting on PokerMeeting {
        storyCount
        commentCount
      }
    `,
    meetingRef
  )
  const {storyCount, commentCount} = meeting
  return (
    <>
      {'You voted on '}
      <span className='font-semibold'>
        {storyCount} {plural(storyCount, 'story', 'stories')}
      </span>
      {' and added '}
      <span className='font-semibold'>
        {commentCount} {plural(commentCount, 'comment')}
      </span>
      {'.'}
    </>
  )
}

export default PokerMeetingRecap
