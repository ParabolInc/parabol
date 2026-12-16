const getNotificationRowMeta = (time: string, place: string | null) =>
  place ? `${time} · ${place}` : time

export default getNotificationRowMeta
