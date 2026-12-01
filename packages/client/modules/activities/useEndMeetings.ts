import {useNavigate} from '@tanstack/react-router'
import {useCallback} from 'react'
import {commitLocalUpdate} from 'relay-runtime'
import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import {EndMeetingMutationLookup} from '~/components/Recurrence/EndRecurringMeetingModal'
import useAtmosphere from '~/hooks/useAtmosphere'
import useEndTeamHealthMutation from '~/mutations/useEndTeamHealthMutation'
import getMutationError from '~/utils/relay/getMutationError'
import safeRemoveNodeFromArray from '~/utils/relay/safeRemoveNodeFromArray'
import {type EndMeetingOutcome, getEndMeetingOutcome} from './endMeetingsInSequence'

export interface EndableMeeting {
  id: string
  meetingType: MeetingTypeEnum
  teamId: string
}

const useEndMeetings = () => {
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const [endTeamHealth] = useEndTeamHealthMutation()
  return useCallback(
    (meeting: EndableMeeting) =>
      new Promise<EndMeetingOutcome>((resolve) => {
        const {id: meetingId, meetingType, teamId} = meeting
        const settle = (outcome: EndMeetingOutcome) => {
          if (outcome === 'alreadyEnded') {
            commitLocalUpdate(atmosphere, (store) => {
              safeRemoveNodeFromArray(meetingId, store.get(teamId), 'activeMeetings')
            })
          }
          resolve(outcome)
        }
        const onCompleted = () => settle('ended')
        const onError = (error: Error) => settle(getEndMeetingOutcome(getMutationError(error).code))
        if (meetingType === 'teamHealth') {
          endTeamHealth({variables: {meetingId}, onCompleted, onError})
          return
        }
        const endMutation = EndMeetingMutationLookup[meetingType]
        if (!endMutation) {
          settle('failed')
          return
        }
        endMutation(atmosphere, {meetingId}, {onCompleted, onError, navigate})
      }),
    [atmosphere, navigate, endTeamHealth]
  )
}

export default useEndMeetings
