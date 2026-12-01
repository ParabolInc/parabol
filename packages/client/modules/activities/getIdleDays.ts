import {DAY} from '~/utils/date/relativeDate'

export const IDLE_DAYS = 5
export const OLD_IDLE_DAYS = 30

export interface IdleClockMeeting {
  updatedAt: string | null | undefined
  scheduledEndTime: string | null | undefined
}

const getIdleDays = (meeting: IdleClockMeeting, now: number) => {
  const {updatedAt, scheduledEndTime} = meeting
  if (!updatedAt) return null
  const updatedAtTime = Date.parse(updatedAt)
  if (Number.isNaN(updatedAtTime)) return null
  if (scheduledEndTime && Date.parse(scheduledEndTime) > now) return null
  const idleDays = Math.floor((now - updatedAtTime) / DAY)
  return idleDays >= IDLE_DAYS ? idleDays : null
}

export default getIdleDays
