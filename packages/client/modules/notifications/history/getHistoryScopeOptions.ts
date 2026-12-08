import type {HistoryPage_viewer$data} from '../../../__generated__/HistoryPage_viewer.graphql'
import type {ScopeOption, ScopeOptionsByKind} from '../scope/ScopeFilterValue'

export type HistoryScopeLists = Pick<HistoryPage_viewer$data, 'organizations' | 'historyTeams'>

type HistoryTeamStanding = Pick<
  HistoryScopeLists['historyTeams'][number],
  'isArchived' | 'isViewerOnTeam'
>

const TEAM_GROUPS = ['Your teams', 'Archived teams', 'Teams you left'] as const

export const getTeamGroup = ({isArchived, isViewerOnTeam}: HistoryTeamStanding) =>
  isArchived ? 'Archived teams' : isViewerOnTeam ? 'Your teams' : 'Teams you left'

const getHistoryScopeOptions = (
  {organizations, historyTeams}: HistoryScopeLists,
  pageOptions: readonly ScopeOption[]
): ScopeOptionsByKind => ({
  organization: organizations.map(({id, name}) => ({id, name})),
  team: TEAM_GROUPS.flatMap((group) =>
    historyTeams
      .filter((team) => getTeamGroup(team) === group)
      .map(({id, name}) => ({id, name, group}))
  ),
  page: pageOptions
})

export default getHistoryScopeOptions
