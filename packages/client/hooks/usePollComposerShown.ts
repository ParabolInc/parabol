import graphql from 'babel-plugin-relay/macro'
import {useContext} from 'react'
import {useFragment} from 'react-relay'
import type {usePollComposerShown_meeting$key} from '../__generated__/usePollComposerShown_meeting.graphql'
import type {DiscussionThreadables} from '../components/DiscussionThreadList'
import PollMeetingContext from '../components/Poll/PollMeetingContext'
import isDemoRoute from '../utils/isDemoRoute'

const usePollComposerShown = (allowedThreadables: DiscussionThreadables[]) => {
  const meeting = useFragment<usePollComposerShown_meeting$key>(
    graphql`
      fragment usePollComposerShown_meeting on NewMeeting {
        endedAt
      }
    `,
    useContext(PollMeetingContext)
  )
  return (
    allowedThreadables.includes('task') &&
    allowedThreadables.includes('poll') &&
    !isDemoRoute() &&
    !meeting?.endedAt
  )
}

export default usePollComposerShown
