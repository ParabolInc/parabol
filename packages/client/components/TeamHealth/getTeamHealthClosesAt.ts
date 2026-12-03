import dayjs from 'dayjs'

const getTeamHealthClosesAt = (scheduledEndTime: string | null | undefined) =>
  scheduledEndTime ? dayjs(scheduledEndTime).format('ddd h:mm A') : 'soon'

export default getTeamHealthClosesAt
