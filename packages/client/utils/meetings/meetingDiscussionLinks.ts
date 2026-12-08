import type {MeetingTypeEnum} from '../../__generated__/SummarySheet_meeting.graphql'

const meetingDiscussionLinks: Record<MeetingTypeEnum, {label: string; splat: string}> = {
  retrospective: {label: 'See the discussion', splat: 'discuss/1'},
  action: {label: 'See the discussion', splat: 'agendaitems/1'},
  teamPrompt: {label: 'See responses and discussions', splat: 'responses'},
  poker: {label: 'See the estimates', splat: 'estimate/1'},
  teamHealth: {label: 'See results', splat: 'result/1'}
}

export default meetingDiscussionLinks
