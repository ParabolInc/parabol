import type {MeetingsDashActiveMeetings$data} from '~/__generated__/MeetingsDashActiveMeetings.graphql'
import getMeetingSeriesGroups, {type MeetingSeriesGroup} from '~/utils/getMeetingSeriesGroups'
import isMeetingEndingSoon from './isMeetingEndingSoon'

export type NowTeam = Omit<MeetingsDashActiveMeetings$data, ' $fragmentType'>
type OwnSeries = NowTeam['activeMeetingSeries'][number]
export type NowSeries = Omit<OwnSeries, 'groupSeries'>
export type NowMeeting =
  | NowTeam['activeMeetings'][number]
  | NonNullable<OwnSeries['mostRecentMeeting']>
export type NowCard =
  | {kind: 'meeting'; key: string; meeting: NowMeeting}
  | {kind: 'scheduledSeries'; key: string; series: NowSeries}
  | {kind: 'seriesGroup'; key: string; group: MeetingSeriesGroup<NowSeries>}
export interface NowCardsInput {
  teams: readonly NowTeam[]
  viewerId: string
  teamFilterIds: readonly string[] | null
  isIdle: (meeting: NowMeeting) => boolean
}

const newestFirst = (a: {createdAt: string}, b: {createdAt: string}) =>
  a.createdAt > b.createdAt ? -1 : 1

const getAllSeries = (teams: readonly NowTeam[]) => {
  const seriesById = new Map<string, NowSeries>()
  const ownSeries = teams.flatMap((team) => team.activeMeetingSeries)
  ownSeries.forEach((series) => {
    if (!series.cancelledAt) seriesById.set(series.id, series)
  })
  ownSeries.forEach((series) => {
    series.groupSeries.forEach((sibling) => {
      if (sibling.cancelledAt || seriesById.has(sibling.id)) return
      seriesById.set(sibling.id, {...sibling, mostRecentMeeting: null})
    })
  })
  return [...seriesById.values()]
}

const toMeetingCard = (meeting: NowMeeting): NowCard => ({
  kind: 'meeting',
  key: meeting.id,
  meeting
})

const toScheduledSeriesCard = (series: NowSeries): NowCard => ({
  kind: 'scheduledSeries',
  key: `series-${series.id}`,
  series
})

const toGroupCard = (group: MeetingSeriesGroup<NowSeries>): NowCard => {
  const [onlySeries] = group.series
  if (onlySeries && group.series.length === 1) {
    return onlySeries.mostRecentMeeting
      ? toMeetingCard(onlySeries.mostRecentMeeting)
      : toScheduledSeriesCard(onlySeries)
  }
  return {kind: 'seriesGroup', key: `group-${group.groupId}`, group}
}

const getNowCards = ({teams, viewerId, teamFilterIds, isIdle}: NowCardsInput): NowCard[] => {
  const allSeries = getAllSeries(teams)
  const seriesGroups = getMeetingSeriesGroups(
    allSeries.filter((series) => series.ownerUserId === viewerId)
  ).filter((group) => group.series.length > 1)
  const groupedSeriesIds = new Set(
    seriesGroups.flatMap((group) => group.series.map((series) => series.id))
  )
  const ungroupedSeries = allSeries.filter((series) => !groupedSeriesIds.has(series.id))
  const seriesMeetings = ungroupedSeries
    .filter((series) => !!series.mostRecentMeeting)
    .sort(newestFirst)
    .flatMap(({mostRecentMeeting}) => (mostRecentMeeting ? [mostRecentMeeting] : []))
  const otherMeetings = teams
    .flatMap((team) => team.activeMeetings)
    .filter(Boolean)
    .filter((meeting) => !meeting.meetingSeries || meeting.meetingSeries.cancelledAt)
    .sort(newestFirst)
  const scheduledSeries = ungroupedSeries
    .filter((series) => !series.mostRecentMeeting)
    .sort(newestFirst)
  const meetings = [...seriesMeetings, ...otherMeetings]
  const isInFilteredTeam = ({teamId}: {teamId: string}) =>
    !teamFilterIds || teamFilterIds.includes(teamId)
  const filteredGroups = seriesGroups
    .map((group) => ({...group, series: group.series.filter(isInFilteredTeam)}))
    .filter((group) => group.series.length > 0)
  return [
    ...filteredGroups.map(toGroupCard),
    ...scheduledSeries.filter(isInFilteredTeam).map(toScheduledSeriesCard),
    ...meetings.filter(isInFilteredTeam).map(toMeetingCard)
  ].filter(
    (card) =>
      card.kind !== 'meeting' || (!isIdle(card.meeting) && !isMeetingEndingSoon(card.meeting))
  )
}

export default getNowCards
