import type {Dayjs} from 'dayjs'
import {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import buildWeeklyRule from '../../components/Recurrence/buildWeeklyRule'
import plural from '../../utils/plural'
import {formatSlot, PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {describeWeekdays} from './seriesRecurrence'

// every so many weeks on these days (rrule's weekday numbers, Monday first); 0 weeks doesn't repeat
export interface MeetingRecurrence {
  interval: number
  weekdays: readonly number[]
}

// a meeting being scheduled, placed in a slot until it's confirmed
export interface PendingMeeting {
  type: MeetingTypeEnum
  templateId: string | undefined
  templateName: string | undefined
  teamId: string
  teamTemplateId: string | null | undefined
  // Team Health starts for several teams of an organization at once
  healthTeamIds: readonly string[]
  start: Dayjs
  recurrence: MeetingRecurrence
}

const REPEATING_TYPES: readonly MeetingTypeEnum[] = ['retrospective', 'teamPrompt', 'teamHealth']

export const canRepeat = (type: MeetingTypeEnum) => REPEATING_TYPES.includes(type)

// a meeting that doesn't repeat starts now, so scheduling it only means sending its invite
export const canSchedule = (type: MeetingTypeEnum, canInvite: boolean) =>
  canRepeat(type) || canInvite

export const weekdayOf = (date: Dayjs) => (date.day() + 6) % 7

// how each type repeats until someone changes it
export const getDefaultRecurrence = (type: MeetingTypeEnum, start: Dayjs): MeetingRecurrence =>
  type === 'teamPrompt'
    ? {interval: 1, weekdays: [0, 1, 2, 3, 4]}
    : type === 'retrospective'
      ? {interval: 2, weekdays: [weekdayOf(start)]}
      : type === 'teamHealth'
        ? {interval: 4, weekdays: [weekdayOf(start)]}
        : {interval: 0, weekdays: []}

// the first meeting is on the day its block sits, so that day is always one it meets on: a series
// on one day moves to it, and one on several gains it
export const keepStartDay = (recurrence: MeetingRecurrence, start: Dayjs): MeetingRecurrence => {
  const {interval, weekdays} = recurrence
  const startDay = weekdayOf(start)
  if (interval === 0 || weekdays.includes(startDay)) return recurrence
  return {interval, weekdays: weekdays.length <= 1 ? [startDay] : [...weekdays, startDay].sort()}
}

// a day taken off the series that the first meeting was on moves it to the next day still on it
export const moveToChosenDay = (start: Dayjs, weekdays: readonly number[]) => {
  for (let offset = 0; offset < 7; offset++) {
    const day = start.add(offset, 'day')
    if (weekdays.includes(weekdayOf(day))) return day
  }
  return start
}

const RRULE_WEEKDAYS = [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU]

// the rule the recurrence settings dialog would write for the same choice
export const buildMeetingRRule = ({interval, weekdays}: MeetingRecurrence, start: Dayjs) =>
  interval > 0
    ? buildWeeklyRule(
        interval,
        weekdays.map((weekday) => RRULE_WEEKDAYS[weekday]!),
        start,
        Intl.DateTimeFormat().resolvedOptions().timeZone
      )
    : undefined

// the invite the schedule dialog would send for the same slot
export const buildMeetingInvite = (start: Dayjs, invitees: readonly string[]) => ({
  startTimestamp: start.unix(),
  endTimestamp: start.add(PENDING_MEETING_MINUTES, 'minute').unix(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  invitees: [...invitees]
})

export const describeRecurrence = ({interval, weekdays}: MeetingRecurrence) =>
  `every ${interval === 1 ? '' : `${interval} `}${plural(interval, 'week')} on ${describeWeekdays(weekdays)}`

// what Schedule will do, said before it's pressed
export const describeSchedule = (
  recurrence: MeetingRecurrence,
  isInviting: boolean,
  start: Dayjs
) =>
  recurrence.interval > 0
    ? `First meeting ${formatSlot(start)}, then ${describeRecurrence(recurrence)}.`
    : isInviting
      ? `The meeting starts now, and its invite is for ${formatSlot(start)}.`
      : 'A meeting that doesn’t repeat needs a Google Calendar invite to be scheduled.'
