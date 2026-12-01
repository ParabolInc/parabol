import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useStepThroughTeamHealthInRetro_meeting$key} from '~/__generated__/useStepThroughTeamHealthInRetro_meeting.graphql'
import getAdjacentTeamHealthStageId from '../utils/meetings/getAdjacentTeamHealthStageId'
import getTeamHealthCheckShownInRetro from '../utils/meetings/getTeamHealthCheckShownInRetro'
import type {TakeArrowStep} from './useGotoNext'
import useGotoTeamHealthStageInRetro from './useGotoTeamHealthStageInRetro'

// a retro's Team Health stage holds its whole check, so the arrow keys step through the check's pages
// before they leave the stage
const useStepThroughTeamHealthInRetro = (
  meetingRef: useStepThroughTeamHealthInRetro_meeting$key
): TakeArrowStep => {
  const meeting = useFragment(
    graphql`
      fragment useStepThroughTeamHealthInRetro_meeting on RetrospectiveMeeting {
        ...useGotoTeamHealthStageInRetro_meeting
        endedAt
        localPhase {
          phaseType
        }
        teamHealthMeeting {
          ...getAdjacentTeamHealthStageId_meeting
          endedAt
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
    const stageId = getAdjacentTeamHealthStageId(check, direction)
    if (!stageId) return false
    gotoCheckStage(stageId)
    return true
  }
}

export default useStepThroughTeamHealthInRetro
