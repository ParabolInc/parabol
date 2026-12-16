import dayjs, {type Dayjs} from 'dayjs'
import {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {toRRuleDateTime} from '../../shared/rruleUtil'

export const MIN_EVENT_MINUTES = 30

export interface CalendarEvent {
  key: string
  teamId: string
  meetingType: MeetingTypeEnum
  title: string
  teamName: string
  start: Dayjs
  end: Dayjs
  isInProgress: boolean
}

interface CalendarTeam {
  readonly id: string
  readonly name: string
  readonly activeMeetingSeries: readonly {
    readonly id: string
    readonly title: string
    readonly meetingType: MeetingTypeEnum
    readonly recurrenceRule: string
    readonly duration: number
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

// A series' past dates may never have run, so it shows from now on; a meeting in progress shows
// where it started
export const getCalendarEvents = (
  teams: readonly CalendarTeam[],
  from: Dayjs,
  to: Dayjs,
  now: Dayjs
): CalendarEvent[] =>
  teams.flatMap(({id: teamId, name: teamName, activeMeetingSeries, activeMeetings}) => [
    ...activeMeetingSeries.flatMap((series) =>
      getOccurrences(series.recurrenceRule, from.isAfter(now) ? from : now, to).map((start) => ({
        key: `${series.id}:${start.valueOf()}`,
        teamId,
        meetingType: series.meetingType,
        title: series.title,
        teamName,
        start,
        // a start payload adds a series with the dashboard's fields, so its duration lands with
        // the calendar's refetch
        end: start.add(Math.max(MIN_EVENT_MINUTES, series.duration || 0), 'minute'),
        isInProgress: false
      }))
    ),
    ...activeMeetings
      .map((meeting) => {
        const start = dayjs(meeting.createdAt)
        const end = meeting.scheduledEndTime
          ? dayjs(meeting.scheduledEndTime)
          : start.add(1, 'hour')
        return {
          key: meeting.id,
          teamId,
          meetingType: meeting.meetingType,
          title: meeting.name,
          teamName,
          start,
          end,
          isInProgress: true
        }
      })
      .filter(({start, end}) => end.isAfter(from) && start.isBefore(to))
  ])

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
