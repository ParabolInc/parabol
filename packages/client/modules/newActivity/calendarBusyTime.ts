import dayjs, {type Dayjs} from 'dayjs'

export interface BusyTime {
  key: string
  title: string
  start: Dayjs
  end: Dayjs
}

interface CalendarEvent {
  readonly summary?: string | null
  readonly startDate?: string | null
  readonly endDate?: string | null
}

// An all-day event comes back as a bare date read as UTC midnight, which lands on the wrong day
// in most zones, and it blocks no particular hour, so only events within a day count as busy
export const toBusyTimes = (events: readonly CalendarEvent[]): BusyTime[] =>
  events.flatMap(({summary, startDate, endDate}, idx) => {
    if (!startDate || !endDate) return []
    const start = dayjs(startDate)
    const end = dayjs(endDate)
    if (end.diff(start, 'hour', true) >= 24) return []
    return [{key: `${startDate}:${idx}`, title: summary || 'Busy', start, end}]
  })
