import plural from '../../../utils/plural'

const getPastActivitiesLabel = (
  completedMeetingsCount: number,
  organizationName: string | null
) => {
  const pastActivities = `${completedMeetingsCount} past ${plural(completedMeetingsCount, 'activity', 'activities')}`
  return organizationName ? `${organizationName} · ${pastActivities}` : pastActivities
}

export default getPastActivitiesLabel
