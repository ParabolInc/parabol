import type {MeetingTypeEnum} from '../__generated__/MeetingSelector_meeting.graphql'
import lazyPreload from '../utils/lazyPreload'

const meetingLookup = {
  action: lazyPreload(() => import(/* webpackChunkName: 'ActionMeeting' */ './ActionMeeting')),
  poker: lazyPreload(() => import(/* webpackChunkName: 'PokerMeeting' */ './PokerMeeting')),
  retrospective: lazyPreload(() => import(/* webpackChunkName: 'RetroMeeting' */ './RetroMeeting')),
  teamPrompt: lazyPreload(
    () => import(/* webpackChunkName: 'TeamPromptMeeting' */ './TeamPromptMeeting')
  ),
  teamHealth: lazyPreload(
    () => import(/* webpackChunkName: 'TeamHealthMeeting' */ './TeamHealthMeeting')
  )
} satisfies Record<MeetingTypeEnum, unknown>

export default meetingLookup
