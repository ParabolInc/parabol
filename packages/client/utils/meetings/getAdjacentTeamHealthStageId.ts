import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {getAdjacentTeamHealthStageId_meeting$key} from '~/__generated__/getAdjacentTeamHealthStageId_meeting.graphql'
import findStageAfterId from './findStageAfterId'
import findStageBeforeId from './findStageBeforeId'

// the check's next or previous page for the viewer, through its intro, questions and results. Until the
// reveal every result stage shows the same waiting room, the last page
const getAdjacentTeamHealthStageId = (
  meetingRef: getAdjacentTeamHealthStageId_meeting$key,
  direction: 'next' | 'prev'
) => {
  const {endedAt, localPhase, localStage, phases} = readInlineData(
    graphql`
      fragment getAdjacentTeamHealthStageId_meeting on TeamHealthMeeting @inline {
        endedAt
        localPhase {
          phaseType
          stages {
            id
          }
        }
        localStage {
          id
        }
        phases {
          phaseType
          stages {
            id
            isNavigable
          }
        }
      }
    `,
    meetingRef
  )
  const isInWaitingRoom = !endedAt && localPhase?.phaseType === 'TEAM_HEALTH_RESULT'
  const currentStage = isInWaitingRoom ? localPhase.stages[0] : localStage
  if (!currentStage || (isInWaitingRoom && direction === 'next')) return undefined
  const adjacentStageRes =
    direction === 'next'
      ? findStageAfterId(phases, currentStage.id)
      : findStageBeforeId(phases, currentStage.id)
  return adjacentStageRes?.stage.isNavigable ? adjacentStageRes.stage.id : undefined
}

export default getAdjacentTeamHealthStageId
