import graphql from 'babel-plugin-relay/macro'
import {type ReactElement, Suspense, useEffect} from 'react'
import {useFragment} from 'react-relay'
import type {
  NewMeetingPhaseTypeEnum,
  PokerMeeting_meeting$key
} from '~/__generated__/PokerMeeting_meeting.graphql'
import useMeeting from '../hooks/useMeeting'
import NewMeetingAvatarGroup from '../modules/meeting/components/MeetingAvatarGroup/NewMeetingAvatarGroup'
import lazyPreload, {type LazyPreloadedComponent} from '../utils/lazyPreload'
import getMissingMeetingPhaseError from '../utils/meetings/getMissingMeetingPhaseError'
import MeetingControlBar from './MeetingControlBar'
import MeetingLockedOverlay from './MeetingLockedOverlay'
import MeetingStyles from './MeetingStyles'
import PokerMeetingSidebar from './PokerMeetingSidebar'
import ResponsiveDashSidebar from './ResponsiveDashSidebar'

interface Props {
  meeting: PokerMeeting_meeting$key
}

export const phaseLookup: Partial<Record<NewMeetingPhaseTypeEnum, LazyPreloadedComponent>> = {
  checkin: lazyPreload(
    () => import(/* webpackChunkName: 'NewMeetingCheckIn' */ './NewMeetingCheckIn')
  ),
  SCOPE: lazyPreload(() => import(/* webpackChunkName: 'ScopePhase' */ './ScopePhase')),
  ESTIMATE: lazyPreload(
    () => import(/* webpackChunkName: 'PokerEstimatePhase' */ './PokerEstimatePhase')
  )
}

export interface PokerMeetingPhaseProps {
  toggleSidebar: () => void
  meeting: any
  avatarGroup: ReactElement
}

const PokerMeeting = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment PokerMeeting_meeting on PokerMeeting {
        ...useMeeting_meeting
        ...getMissingMeetingPhaseError_meeting
        ...PokerMeetingSidebar_meeting
        ...NewMeetingCheckIn_meeting
        ...NewMeetingAvatarGroup_meeting
        ...MeetingControlBar_meeting
        ...ScopePhase_meeting
        ...PokerEstimatePhase_meeting
        ...MeetingLockedOverlay_meeting
        id
        # hack to initialize local state (clientField needs to be on non-id domain state. thx relay)
        init: id @__clientField(handle: "localPoker")
        localPhase {
          phaseType
        }
        phases {
          phaseType
          stages {
            id
          }
        }
        showSidebar
      }
    `,
    meetingRef
  )
  const {toggleSidebar, handleGotoNext, gotoStageId, safeRoute, handleMenuClick} =
    useMeeting(meeting)
  // a phase whose code hasn't loaded blanks the meeting the first time it shows, so load them all
  // once the meeting is up
  useEffect(() => {
    Object.values(phaseLookup).forEach((lazy) => lazy.preload())
  }, [])
  const {showSidebar, localPhase} = meeting

  if (!safeRoute) return null
  const localPhaseType = localPhase?.phaseType
  const Phase = phaseLookup[localPhaseType]!
  if (!Phase) throw getMissingMeetingPhaseError(meeting)
  return (
    <MeetingStyles>
      <ResponsiveDashSidebar isOpen={showSidebar} onToggle={toggleSidebar}>
        <PokerMeetingSidebar
          gotoStageId={gotoStageId}
          handleMenuClick={handleMenuClick}
          toggleSidebar={toggleSidebar}
          meeting={meeting}
        />
      </ResponsiveDashSidebar>
      <Suspense fallback={''}>
        <Phase
          gotoStageId={gotoStageId}
          meeting={meeting}
          toggleSidebar={toggleSidebar}
          avatarGroup={<NewMeetingAvatarGroup meetingRef={meeting} />}
        />
      </Suspense>
      <MeetingControlBar
        meeting={meeting}
        handleGotoNext={handleGotoNext}
        gotoStageId={gotoStageId}
      />
      <MeetingLockedOverlay meetingRef={meeting} />
    </MeetingStyles>
  )
}

export default PokerMeeting
