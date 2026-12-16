import dayjs, {type Dayjs} from 'dayjs'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'
import type {MeetingRepeat} from './pendingMeeting'

// A calendar URL proposes a meeting with ids and intent only, so it can be shared: whoever opens it
// gets the rest from their own teams and templates
export interface CalendarProposal {
  type: MeetingTypeEnum
  templateId: string | null
  teamIds: readonly string[]
  // an instant, so everyone who opens the link sees the same moment in their own zone
  start: Dayjs | null
  repeat: MeetingRepeat | null
}

const MEETING_REPEATS = ['none', 'weekly', 'biweekly', 'fourWeeks', 'weekdays'] as const

export const parseCalendarProposal = (searchStr: string): CalendarProposal | null => {
  const params = new URLSearchParams(searchStr)
  const type = MEETING_TYPE_ORDER.find((meetingType) => meetingType === params.get('type'))
  if (!type) return null
  const startParam = params.get('start')
  const start = startParam ? dayjs(startParam) : null
  return {
    type,
    templateId: params.get('templateId'),
    teamIds: params.get('teamIds')?.split(',').filter(Boolean) ?? [],
    start: start?.isValid() ? start : null,
    repeat: MEETING_REPEATS.find((repeat) => repeat === params.get('repeat')) ?? null
  }
}

export const toCalendarSearch = ({type, templateId, teamIds, start, repeat}: CalendarProposal) => ({
  type,
  ...(templateId ? {templateId} : {}),
  ...(teamIds.length > 0 ? {teamIds: teamIds.join(',')} : {}),
  ...(start ? {start: start.format()} : {}),
  ...(repeat ? {repeat} : {})
})

export const parseLibrarySeed = (searchStr: string) => {
  const params = new URLSearchParams(searchStr)
  return {
    type: MEETING_TYPE_ORDER.find((meetingType) => meetingType === params.get('type')) ?? null,
    templateId: params.get('templateId'),
    teamId: params.get('teamId')
  }
}
