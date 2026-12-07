import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {useMeetingTurnStatus_meeting$key} from '../__generated__/useMeetingTurnStatus_meeting.graphql'
import getIsViewerTurn from '../modules/activities/getIsViewerTurn'
import getResponseProgress from '../modules/activities/getResponseProgress'
import useAtmosphere from './useAtmosphere'

const useMeetingTurnStatus = (meetingRef: useMeetingTurnStatus_meeting$key) => {
  const {viewerId} = useAtmosphere()
  const meeting = readInlineData(
    graphql`
      fragment useMeetingTurnStatus_meeting on NewMeeting @inline {
        meetingType
        endedAt
        team {
          teamMembersCount
        }
        meetingMembers {
          id
          ... on TeamHealthMeetingMember {
            isSpectating
          }
        }
        ... on TeamPromptMeeting {
          responseCount
          responses {
            id
            userId
            sharedAt
          }
        }
        ... on TeamHealthMeeting {
          respondentCount
          isViewerComplete
          viewerMeetingMember {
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
  return {
    isViewerTurn: getIsViewerTurn(meeting, viewerId),
    responseProgress: getResponseProgress(meeting)
  }
}

export default useMeetingTurnStatus
