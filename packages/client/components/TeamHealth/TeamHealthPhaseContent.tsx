import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {TeamHealthIntroPhase_retroMeeting$key} from '~/__generated__/TeamHealthIntroPhase_retroMeeting.graphql'
import type {TeamHealthPhaseContent_meeting$key} from '~/__generated__/TeamHealthPhaseContent_meeting.graphql'
import TeamHealthIntroPhase from './TeamHealthIntroPhase'
import TeamHealthResponsePhase from './TeamHealthResponsePhase'
import TeamHealthResultPhase from './TeamHealthResultPhase'
import TeamHealthSubmittedPhase from './TeamHealthSubmittedPhase'

interface Props {
  meeting: TeamHealthPhaseContent_meeting$key
  gotoStageId: (stageId: string) => void
  // the retro the check shows in, if any
  retroMeeting?: TeamHealthIntroPhase_retroMeeting$key
}

// unlike other meetings' phases, these aren't lazy: a lazy phase's first render leaves the check blank for about 300 ms
const TeamHealthPhaseContent = (props: Props) => {
  const {meeting: meetingRef, gotoStageId, retroMeeting} = props
  const meeting = useFragment(
    graphql`
      fragment TeamHealthPhaseContent_meeting on TeamHealthMeeting {
        ...TeamHealthIntroPhase_meeting
        ...TeamHealthResponsePhase_meeting
        ...TeamHealthSubmittedPhase_meeting
        ...TeamHealthResultPhase_meeting
        endedAt
        localPhase {
          phaseType
        }
      }
    `,
    meetingRef
  )
  const {endedAt, localPhase} = meeting
  const phaseType = localPhase?.phaseType
  return (
    <Suspense fallback={''}>
      {phaseType === 'TEAM_HEALTH_INTRO' && (
        <TeamHealthIntroPhase
          meeting={meeting}
          gotoStageId={gotoStageId}
          retroMeeting={retroMeeting}
        />
      )}
      {phaseType === 'TEAM_HEALTH_RESPONSE' && (
        <TeamHealthResponsePhase meeting={meeting} gotoStageId={gotoStageId} />
      )}
      {/* the result phase is a waiting room until the owner reveals, which is the act of ending the meeting */}
      {phaseType === 'TEAM_HEALTH_RESULT' &&
        (endedAt ? (
          <TeamHealthResultPhase meeting={meeting} gotoStageId={gotoStageId} />
        ) : (
          <TeamHealthSubmittedPhase meeting={meeting} gotoStageId={gotoStageId} />
        ))}
    </Suspense>
  )
}

export default TeamHealthPhaseContent
