import dayjs, {type Dayjs} from 'dayjs'
import {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {toRRuleDateTime} from '../../shared/rruleUtil'
import {PENDING_MEETING_MINUTES} from './meetingCalendarDays'

export const MIN_EVENT_MINUTES = 30

export interface CalendarEvent {
  key: string
  teamId: string
  meetingType: MeetingTypeEnum
  title: string
  teamName: string
  start: Dayjs
  end: Dayjs
  meetingId: string | null
  series: {
    id: string
    recurrenceRule: string
    // as the server decides: anyone on the team when nobody owns it, else its owner or a billing
    // leader, so a series scheduled across several teams stays theirs
    canAdmin: boolean
    ownerName: string | null
    orgName: string
    // scheduled across several teams, which move together
    isGrouped: boolean
  } | null
}

interface CalendarTeam {
  readonly id: string
  readonly name: string
  readonly organization: {readonly name: string; readonly isBillingLeader: boolean}
  readonly activeMeetingSeries: readonly {
    readonly id: string
    readonly title: string
    readonly meetingType: MeetingTypeEnum
    readonly recurrenceRule: string
    readonly duration: number
    readonly ownerUserId: string | null | undefined
    readonly owner?: {readonly preferredName: string} | null
    readonly groupId: string | null | undefined
  }[]
  readonly activeMeetings: readonly {
    readonly id: string
    readonly name: string
    readonly meetingType: MeetingTypeEnum
    readonly createdAt: string
    readonly scheduledEndTime: string | null | undefined
  }[]
}

// With a zone other than UTC, rrule reads and writes this device's own wall-clock times as if
// they were UTC (its dateInTimeZone), whatever zone the rule is in
const getOccurrences = (recurrenceRule: string, from: Dayjs, to: Dayjs) => {
  const rrule = RRule.fromString(recurrenceRule)
  const {tzid} = rrule.options
  if (!tzid || tzid.toUpperCase() === 'UTC') {
    return rrule.between(from.toDate(), to.toDate(), true).map((date) => dayjs(date))
  }
  return rrule
    .between(toRRuleDateTime(from.local()), toRRuleDateTime(to.local()), true)
    .map((date) => dayjs(dayjs.utc(date).format('YYYY-MM-DDTHH:mm:ss')))
}

// A series' past dates may never have run, so it shows from now on. A meeting in progress runs from
// its start until now, or until it's due to end when that's later
export const getCalendarEvents = (
  teams: readonly CalendarTeam[],
  from: Dayjs,
  to: Dayjs,
  now: Dayjs,
  viewerId: string
): CalendarEvent[] =>
  teams.flatMap(
    ({id: teamId, name: teamName, organization, activeMeetingSeries, activeMeetings}) => [
      ...activeMeetingSeries.flatMap((series) =>
        getOccurrences(series.recurrenceRule, from.isAfter(now) ? from : now, to).map((start) => ({
          key: `${series.id}:${start.valueOf()}`,
          teamId,
          meetingType: series.meetingType,
          title: series.title,
          teamName,
          start,
          // a series scheduled to start later has no duration, nor does one a start payload adds
          // until the refetch, so it shows as long as the meeting that was proposed
          end: start.add(
            series.duration
              ? Math.max(MIN_EVENT_MINUTES, series.duration)
              : PENDING_MEETING_MINUTES,
            'minute'
          ),
          meetingId: null,
          series: {
            id: series.id,
            recurrenceRule: series.recurrenceRule,
            canAdmin:
              (!series.ownerUserId && !series.groupId) ||
              series.ownerUserId === viewerId ||
              organization.isBillingLeader,
            ownerName: series.owner?.preferredName ?? null,
            orgName: organization.name,
            isGrouped: !!series.groupId
          }
        }))
      ),
      ...activeMeetings
        .map((meeting) => {
          const scheduledEnd = meeting.scheduledEndTime ? dayjs(meeting.scheduledEndTime) : null
          return {
            key: meeting.id,
            teamId,
            meetingType: meeting.meetingType,
            title: meeting.name,
            teamName,
            start: dayjs(meeting.createdAt),
            end: scheduledEnd?.isAfter(now) ? scheduledEnd : now,
            meetingId: meeting.id,
            series: null
          }
        })
        .filter(({start, end}) => end.isAfter(from) && start.isBefore(to))
    ]
  )

// A standup or Team Health check stays open for most of a day, and a meeting in progress has no set
// end, so both sit in the all-day row
export const isAllDayEvent = ({start, end, meetingId}: CalendarEvent) =>
  meetingId !== null || end.diff(start, 'hour', true) >= 6

// side-by-side lanes for one day's overlapping events
export const packEventLanes = (events: readonly CalendarEvent[]) => {
  const laneEnds: number[] = []
  const placed = events
    .toSorted((a, b) => a.start.valueOf() - b.start.valueOf())
    .map((event) => {
      const freeLane = laneEnds.findIndex((laneEnd) => laneEnd <= event.start.valueOf())
      const lane = freeLane === -1 ? laneEnds.length : freeLane
      laneEnds[lane] = event.end.valueOf()
      return {event, lane}
    })
  return {placed, laneCount: Math.max(1, laneEnds.length)}
}

// a series repeats at least every 52 weeks, so a year holds its next meeting
const NEXT_MEETING_SEARCH_DAYS = 371

const isWeekday = (date: Dayjs) => date.day() !== 0 && date.day() !== 6

// whether the calendar, which has no weekend days, can show a meeting of this rule
export const hasShownOccurrence = (recurrenceRule: string, now: Dayjs) =>
  getOccurrences(recurrenceRule, now, now.add(NEXT_MEETING_SEARCH_DAYS, 'day')).some(isWeekday)

// Where the calendar opens to show a series: the next meeting it can show. A series scheduled
// across several teams moves as one, so any of them will do
export const getNextSeriesEvent = (
  teams: readonly CalendarTeam[],
  seriesIds: readonly string[],
  now: Dayjs,
  viewerId: string
) => {
  const seriesTeams = teams.flatMap((team) => {
    const activeMeetingSeries = team.activeMeetingSeries.filter(({id}) => seriesIds.includes(id))
    return activeMeetingSeries.length > 0
      ? [{...team, activeMeetingSeries, activeMeetings: []}]
      : []
  })
  const until = now.add(NEXT_MEETING_SEARCH_DAYS, 'day')
  return (
    getCalendarEvents(seriesTeams, now, until, now, viewerId)
      .filter(({start}) => isWeekday(start))
      .toSorted((a, b) => a.start.valueOf() - b.start.valueOf())[0] ?? null
  )
}
