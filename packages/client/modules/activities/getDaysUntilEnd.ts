import dayjs from 'dayjs'

export const FINAL_WEEK_DAYS = 7

const getDaysUntilEnd = (autoEndsAt: Date, now: Date) =>
  dayjs(autoEndsAt).startOf('day').diff(dayjs(now).startOf('day'), 'day')

export default getDaysUntilEnd
