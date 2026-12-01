import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useStepThroughTeamHealthInRetro_meeting$key} from '~/__generated__/useStepThroughTeamHealthInRetro_meeting.graphql'
import findStageAfterId from '../utils/meetings/findStageAfterId'
import findStageBeforeId from '../utils/meetings/findStageBeforeId'
import getTeamHealthCheckShownInRetro from '../utils/meetings/getTeamHealthCheckShownInRetro'
import type {StepWithinStage} from './useGotoNext'
import useGotoTeamHealthStageInRetro from './useGotoTeamHealthStageInRetro'

// a retro's Team Health stage holds its whole check, so the arrow keys step through the check's intro,
// questions and results. Until the reveal every result stage shows the same waiting room, the last step
const useStepThroughTeamHealthInRetro = (
  meetingRef: useStepThroughTeamHealthInRetro_meeting$key
): StepWithinStage => {
  const meeting = useFragment(
    graphql`
      fragment useStepThroughTeamHealthInRetro_meeting on RetrospectiveMeeting {
        ...useGotoTeamHealthStageInRetro_meeting
        endedAt
        localPhase {
          phaseType
        }
        teamHealthMeeting {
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
      }
    `,
    meetingRef
  )
  // the viewer is already on Team Health, so only the check moves
  const gotoCheckStage = useGotoTeamHealthStageInRetro(meeting, () => Promise.resolve())
  return (direction) => {
    const check = getTeamHealthCheckShownInRetro(meeting)
    if (!check || meeting.localPhase?.phaseType !== 'TEAM_HEALTH') return false
    const {endedAt, localPhase, localStage, phases} = check
    const isInWaitingRoom = !endedAt && localPhase?.phaseType === 'TEAM_HEALTH_RESULT'
    const currentStage = isInWaitingRoom ? localPhase.stages[0] : localStage
    if (!currentStage || (isInWaitingRoom && direction === 'next')) return false
    const adjacentStageRes =
      direction === 'next'
        ? findStageAfterId(phases, currentStage.id)
        : findStageBeforeId(phases, currentStage.id)
    if (!adjacentStageRes?.stage.isNavigable) return false
    gotoCheckStage(adjacentStageRes.stage.id)
    return true
  }
}

export default useStepThroughTeamHealthInRetro
