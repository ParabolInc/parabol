import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {IdleMeetingContents_meeting$key} from '../../__generated__/IdleMeetingContents_meeting.graphql'
import getIdleMeetingContents from './getIdleMeetingContents'

interface Props {
  meetingRef: IdleMeetingContents_meeting$key
}

const IdleMeetingContents = (props: Props) => {
  const {meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment IdleMeetingContents_meeting on NewMeeting {
        meetingType
        facilitatorStageId
        phases {
          phaseType
          stages {
            id
            isComplete
            ... on EstimateStage {
              taskId
              finalScore
            }
          }
        }
        ... on RetrospectiveMeeting {
          reflectionGroups {
            id
            reflections {
              id
            }
          }
        }
        ... on ActionMeeting {
          team {
            agendaItems {
              id
            }
          }
        }
        ... on TeamPromptMeeting {
          responseCount
          team {
            teamMembersCount
          }
        }
        ... on TeamHealthMeeting {
          respondentCount
          team {
            teamMembersCount
          }
          meetingMembers {
            id
            ... on TeamHealthMeetingMember {
              isSpectating
            }
          }
        }
      }
    `,
    meetingRef
  )
  const {count, label, isEmpty, note} = getIdleMeetingContents(meeting)
  return (
    <div className='flex flex-col gap-0.5'>
      {isEmpty ? (
        <span className='text-fg-secondary'>{label}</span>
      ) : (
        <span>
          {count && <b className='font-semibold'>{count}</b>}
          {count ? ` ${label}` : label}
        </span>
      )}
      {note && <span className='text-balance text-fg-secondary text-xs leading-4'>{note}</span>}
    </div>
  )
}

export default IdleMeetingContents
