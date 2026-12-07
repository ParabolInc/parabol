import type {HistoryPage_viewer$data} from '../../../__generated__/HistoryPage_viewer.graphql'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import type {ScopeOptionsByKind} from '../scope/ScopeFilterValue'

export type HistoryScopeLists = Pick<
  HistoryPage_viewer$data,
  'organizations' | 'historyTeams' | 'historyPages'
>

type HistoryTeam = HistoryScopeLists['historyTeams'][number]

const TEAM_GROUPS = ['Your teams', 'Archived teams', 'Teams you left'] as const

const getTeamGroup = ({isArchived, isViewerOnTeam}: HistoryTeam) =>
  isArchived ? 'Archived teams' : isViewerOnTeam ? 'Your teams' : 'Teams you left'

const getHistoryScopeOptions = ({
  organizations,
  historyTeams,
  historyPages
}: HistoryScopeLists): ScopeOptionsByKind => ({
  organization: organizations.map(({id, name}) => ({id, name})),
  team: TEAM_GROUPS.flatMap((group) =>
    historyTeams
      .filter((team) => getTeamGroup(team) === group)
      .map(({id, name}) => ({id, name, group}))
  ),
  page: historyPages.map(({id, title, isSyncedBlock, access, team}) => ({
    id,
    name: getPageDisplayTitle(title, isSyncedBlock),
    detail: team?.name ?? null,
    isLocked: !access.viewer
  }))
})

export default getHistoryScopeOptions
