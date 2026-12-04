import relativeDate from '../../utils/date/relativeDate'

const getNotificationRowMeta = (createdAt: string, place: string | null, now: number) => {
  const time = relativeDate(createdAt, {now: new Date(now)})
  return place ? `${time} · ${place}` : time
}

export default getNotificationRowMeta
