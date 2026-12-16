import type {Dayjs} from 'dayjs'
import {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {toRRuleDateTime} from '../../shared/rruleUtil'
import {formatSlot, PENDING_MEETING_MINUTES} from './meetingCalendarDays'

// a meeting being scheduled from the calendar, placed in a slot until it's confirmed
export interface PendingMeeting {
  type: MeetingTypeEnum
  templateId: string | undefined
  templateName: string | undefined
  teamId: string
  teamTemplateId: string | null | undefined
  // Team Health starts for several teams of an organization at once
  healthTeamIds: readonly string[]
  start: Dayjs
  // null until the link or the viewer picks one, so the type's usual cadence applies
  repeat: MeetingRepeat | null
  notices: readonly string[]
}

export type MeetingRepeat = 'none' | 'weekly' | 'biweekly' | 'fourWeeks' | 'weekdays'

export const MEETING_REPEAT_LABELS: Record<MeetingRepeat, string> = {
  none: 'Doesn’t repeat',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  fourWeeks: 'Every 4 weeks',
  weekdays: 'Every weekday'
}

// only these types start with a recurrence rule; the first is the one offered first
const TYPE_REPEATS: Partial<Record<MeetingTypeEnum, MeetingRepeat[]>> = {
  retrospective: ['biweekly', 'weekly'],
  teamPrompt: ['weekdays', 'weekly'],
  teamHealth: ['fourWeeks', 'biweekly']
}

// a meeting that doesn't repeat starts now, so scheduling it only means sending its invite
export const getRepeatOptions = (type: MeetingTypeEnum, canInvite: boolean): MeetingRepeat[] => [
  ...(TYPE_REPEATS[type] ?? []),
  ...(canInvite ? (['none'] as const) : [])
]

const RRULE_WEEKDAYS = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA]

// the rule the schedule dialog's recurrence settings would build for the same choice
export const buildMeetingRRule = (repeat: Exclude<MeetingRepeat, 'none'>, start: Dayjs) =>
  new RRule({
    freq: RRule.WEEKLY,
    interval: repeat === 'fourWeeks' ? 4 : repeat === 'biweekly' ? 2 : 1,
    byweekday: repeat === 'weekdays' ? RRULE_WEEKDAYS.slice(1, 6) : [RRULE_WEEKDAYS[start.day()]!],
    dtstart: toRRuleDateTime(start),
    tzid: Intl.DateTimeFormat().resolvedOptions().timeZone
  })

// the invite the schedule dialog would send for the same slot
export const buildMeetingInvite = (start: Dayjs, invitees: readonly string[]) => ({
  startTimestamp: start.unix(),
  endTimestamp: start.add(PENDING_MEETING_MINUTES, 'minute').unix(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  invitees: [...invitees]
})

// what Schedule will do, said before it's pressed
export const describeSchedule = (repeat: MeetingRepeat, isInviting: boolean, start: Dayjs) =>
  repeat !== 'none'
    ? `First meeting ${formatSlot(start)}, then ${MEETING_REPEAT_LABELS[repeat].toLowerCase()}.`
    : isInviting
      ? `The meeting starts now, and its invite is for ${formatSlot(start)}.`
      : 'A meeting that doesn’t repeat needs a Google Calendar invite to be scheduled.'
