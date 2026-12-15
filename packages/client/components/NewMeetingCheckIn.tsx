import graphql from 'babel-plugin-relay/macro'
import type {ReactElement} from 'react'
import {useFragment} from 'react-relay'
import type {NewMeetingCheckIn_meeting$key} from '~/__generated__/NewMeetingCheckIn_meeting.graphql'
import type useGotoStageId from '~/hooks/useGotoStageId'
import Icebreaker from '../modules/meeting/components/Icebreaker/Icebreaker'
import findStageAfterId from '../utils/meetings/findStageAfterId'
import {phaseLabelLookup} from '../utils/meetings/lookups'
import MeetingContent from './MeetingContent'
import MeetingHeaderAndPhase from './MeetingHeaderAndPhase'
import MeetingTopBar from './MeetingTopBar'
import PhaseHeaderTitle from './PhaseHeaderTitle'
import PhaseWrapper from './PhaseWrapper'

interface Props {
  avatarGroup: ReactElement
  meeting: NewMeetingCheckIn_meeting$key
  toggleSidebar: () => void
  gotoStageId?: ReturnType<typeof useGotoStageId>
  rightDrawerOpen?: string | null
  toggleDrawer?: () => void
}

const NewMeetingCheckIn = (props: Props) => {
  const {avatarGroup, meeting: meetingRef, toggleSidebar, rightDrawerOpen, toggleDrawer} = props
  const meeting = useFragment(
    graphql`
      fragment NewMeetingCheckIn_meeting on NewMeeting {
        ...Icebreaker_meeting
        endedAt
        showSidebar
        facilitatorStageId
        localStage {
          id
          ...NewMeetingCheckInLocalStage @relay(mask: false) @alias
        }
        phases {
          stages {
            id
            ...NewMeetingCheckInLocalStage @relay(mask: false) @alias
          }
        }
        teamId
      }
    `,
    meetingRef
  )
  const {endedAt, showSidebar, localStage, phases} = meeting
  const {id: localStageId} = localStage
  const user = localStage.NewMeetingCheckInLocalStage?.teamMember.user
  const nextStageRes = findStageAfterId(phases, localStageId)
  // in case the checkin is the last phase of the meeting
  if (!nextStageRes || !user) return null
  return (
    <MeetingContent>
      <MeetingHeaderAndPhase hideBottomBar={!!endedAt}>
        <MeetingTopBar
          avatarGroup={avatarGroup}
          isMeetingSidebarCollapsed={!showSidebar}
          toggleSidebar={toggleSidebar}
          rightDrawerOpen={rightDrawerOpen}
          drawerType='settings'
          toggleDrawer={toggleDrawer}
        >
          <PhaseHeaderTitle>{phaseLabelLookup.checkin}</PhaseHeaderTitle>
        </MeetingTopBar>
        <PhaseWrapper>
          <Icebreaker meetingRef={meeting} />
        </PhaseWrapper>
      </MeetingHeaderAndPhase>
    </MeetingContent>
  )
}

graphql`
  fragment NewMeetingCheckInLocalStage on CheckInStage {
    teamMember {
      user {
        id
      }
    }
  }
`

export default NewMeetingCheckIn
