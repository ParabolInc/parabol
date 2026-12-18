import dayjs from 'dayjs'

const getIdleCauseLabel = (lastActivityAt: Date, now: Date) => {
  const idleDays = dayjs(now).diff(lastActivityAt, 'day')
  return `Idle ${idleDays} ${idleDays === 1 ? 'day' : 'days'}`
}

export default getIdleCauseLabel
