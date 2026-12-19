import getHistoryScopeOptions, {type HistoryScopeLists} from '../getHistoryScopeOptions'

const makeTeam = (id: string, name: string, isArchived: boolean, isViewerOnTeam: boolean) => ({
  id,
  name,
  isArchived,
  isViewerOnTeam
})

const makeLists = (lists: Partial<HistoryScopeLists>) =>
  ({organizations: [], historyTeams: [], ...lists}) as HistoryScopeLists

test('teams come in three groups: yours, archived, then those you left, each in the given order', () => {
  const {team} = getHistoryScopeOptions(
    makeLists({
      historyTeams: [
        makeTeam('alpha', 'Alpha', false, true),
        makeTeam('zeta', 'Zeta', true, false),
        makeTeam('gamma', 'Gamma', false, false),
        makeTeam('omega', 'Omega', true, false)
      ]
    }),
    []
  )
  expect(team).toEqual([
    {id: 'alpha', name: 'Alpha', group: 'Your teams'},
    {id: 'zeta', name: 'Zeta', group: 'Archived teams'},
    {id: 'omega', name: 'Omega', group: 'Archived teams'},
    {id: 'gamma', name: 'Gamma', group: 'Teams you left'}
  ])
})

test('an archived team you are still on is under Archived teams', () => {
  const {team} = getHistoryScopeOptions(
    makeLists({historyTeams: [makeTeam('beta', 'Beta', true, true)]}),
    []
  )
  expect(team).toEqual([{id: 'beta', name: 'Beta', group: 'Archived teams'}])
})
