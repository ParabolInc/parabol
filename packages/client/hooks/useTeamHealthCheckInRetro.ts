import graphql from 'babel-plugin-relay/macro'
import {useEffect, useRef} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {useTeamHealthCheckInRetro_meeting$key} from '~/__generated__/useTeamHealthCheckInRetro_meeting.graphql'
import {setLocalStageAndPhase} from '../utils/relay/updateLocalStage'
import useAtmosphere from './useAtmosphere'
import useTeamHealthCheckConnection from './useTeamHealthCheckConnection'

// the viewer joins the retro's Team Health check on reaching Team Health, then follows it wherever
// they are in the retro. The check's local stage starts where the retro's URL says
// (useInitialSafeRoute), else on its intro, or its results once revealed, and a reveal moves it to
// the results
const useTeamHealthCheckInRetro = (
  meetingRef: useTeamHealthCheckInRetro_meeting$key | null,
  isOnTeamHealth: boolean
) => {
  const atmosphere = useAtmosphere()
  const meeting = useFragment(
    graphql`
      fragment useTeamHealthCheckInRetro_meeting on TeamHealthMeeting {
        id
        endedAt
        localStage {
          id
        }
        viewerMeetingMember {
          id
        }
        phases {
          phaseType
          stages {
            id
          }
        }
      }
    `,
    meetingRef
  )
  const meetingId = meeting?.id
  const isEnded = !!meeting?.endedAt
  const hasLocalStage = !!meeting?.localStage
  const isMember = !!meeting?.viewerMeetingMember
  const isJoinable = !!meeting && !isEnded && !isMember
  useTeamHealthCheckConnection(meetingId, isMember, isOnTeamHealth && isJoinable)
  const getFirstStageId = (phaseType: 'TEAM_HEALTH_INTRO' | 'TEAM_HEALTH_RESULT') =>
    meeting?.phases.find((phase) => phase.phaseType === phaseType)?.stages[0]?.id
  useEffect(() => {
    const stageId = getFirstStageId(isEnded ? 'TEAM_HEALTH_RESULT' : 'TEAM_HEALTH_INTRO')
    if (!meetingId || !stageId || hasLocalStage) return
    commitLocalUpdate(atmosphere, (store) => {
      // useInitialSafeRoute's effect runs first in the same commit, so the render's hasLocalStage
      // can be stale by now
      if (store.get(meetingId)?.getLinkedRecord('localStage')) return
      setLocalStageAndPhase(store, meetingId, stageId)
    })
  }, [meetingId, hasLocalStage])
  const lastSeenRef = useRef({meetingId, isEnded})
  useEffect(() => {
    const lastSeen = lastSeenRef.current
    lastSeenRef.current = {meetingId, isEnded}
    const stageId = getFirstStageId('TEAM_HEALTH_RESULT')
    if (!meetingId || !stageId) return
    if (lastSeen.meetingId === meetingId && !lastSeen.isEnded && isEnded) {
      commitLocalUpdate(atmosphere, (store) => setLocalStageAndPhase(store, meetingId, stageId))
    }
  }, [meetingId, isEnded])
}

export default useTeamHealthCheckInRetro
