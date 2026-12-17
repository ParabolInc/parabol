import dayjs, {type Dayjs} from 'dayjs'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'
import type {MeetingRecurrence} from './pendingMeeting'

const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

// New Activity's URL names ids and intent only, so a link can be shared: whoever opens it gets the
// rest from their own teams and templates. With the calendar open it holds the meeting being placed
export interface NewActivitySearch {
  isScheduling: boolean
  type: MeetingTypeEnum | null
  templateId: string | null
  teamIds: readonly string[]
  // an instant, so everyone who opens the link sees the same moment in their own zone
  start: Dayjs | null
  recurrence: MeetingRecurrence | null
}

const readRecurrence = (params: URLSearchParams): MeetingRecurrence | null => {
  const every = Number(params.get('every'))
  if (!params.has('every') || !Number.isInteger(every) || every < 0 || every > 52) return null
  const weekdays = (params.get('days') ?? '')
    .split(',')
    .map((code) => DAY_CODES.indexOf(code))
    .filter((weekday) => weekday >= 0)
  if (every > 0 && weekdays.length === 0) return null
  return {interval: every, weekdays: [...new Set(weekdays)].sort()}
}

export const parseNewActivitySearch = (searchStr: string): NewActivitySearch => {
  const params = new URLSearchParams(searchStr)
  const startParam = params.get('start')
  const start = startParam ? dayjs(startParam) : null
  return {
    isScheduling: params.get('view') === 'schedule',
    type: MEETING_TYPE_ORDER.find((meetingType) => meetingType === params.get('type')) ?? null,
    templateId: params.get('templateId'),
    teamIds: (params.get('teamIds') ?? '').split(',').filter(Boolean),
    start: start?.isValid() ? start : null,
    recurrence: readRecurrence(params)
  }
}

export const toNewActivitySearch = (search: Omit<NewActivitySearch, 'isScheduling'>) => {
  const {type, templateId, teamIds, start, recurrence} = search
  return new URLSearchParams({
    view: 'schedule',
    ...(type ? {type} : {}),
    ...(templateId ? {templateId} : {}),
    ...(teamIds.length > 0 ? {teamIds: teamIds.join(',')} : {}),
    ...(start ? {start: start.format()} : {}),
    ...(recurrence ? {every: String(recurrence.interval)} : {}),
    ...(recurrence && recurrence.interval > 0
      ? {days: recurrence.weekdays.map((weekday) => DAY_CODES[weekday]).join(',')}
      : {})
  }).toString()
}
