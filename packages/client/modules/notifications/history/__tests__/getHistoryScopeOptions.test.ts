import getHistoryScopeOptions, {type HistoryScopeLists} from '../getHistoryScopeOptions'

const makeTeam = (id: string, name: string, isArchived: boolean, isViewerOnTeam: boolean) => ({
  id,
  name,
  isArchived,
  isViewerOnTeam
})

const makePage = (
  id: string,
  title: string | null,
  {
    isSyncedBlock = false,
    viewerRole = 'viewer' as 'viewer' | null,
    teamName = null as string | null
  } = {}
) => ({
  id,
  title,
  isSyncedBlock,
  access: {viewer: viewerRole},
  team: teamName === null ? null : {name: teamName}
})

const makeLists = (lists: Partial<HistoryScopeLists>) =>
  ({organizations: [], historyTeams: [], historyPages: [], ...lists}) as HistoryScopeLists

test('teams come in three groups: yours, archived, then those you left, each in the given order', () => {
  const {team} = getHistoryScopeOptions(
    makeLists({
      historyTeams: [
        makeTeam('alpha', 'Alpha', false, true),
        makeTeam('zeta', 'Zeta', true, false),
        makeTeam('gamma', 'Gamma', false, false),
        makeTeam('omega', 'Omega', true, false)
      ]
    })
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
    makeLists({historyTeams: [makeTeam('beta', 'Beta', true, true)]})
  )
  expect(team).toEqual([{id: 'beta', name: 'Beta', group: 'Archived teams'}])
})

test('organizations are the viewer’s own, in the given order', () => {
  const {organization} = getHistoryScopeOptions(
    makeLists({
      organizations: [
        {id: 'o2', name: 'Globex'},
        {id: 'o1', name: 'Acme'}
      ]
    })
  )
  expect(organization).toEqual([
    {id: 'o2', name: 'Globex'},
    {id: 'o1', name: 'Acme'}
  ])
})

test('Pages show their team as a second line, a lock when locked, and a fallback title', () => {
  const {page} = getHistoryScopeOptions(
    makeLists({
      historyPages: [
        makePage('p1', 'Roadmap', {teamName: 'Platform'}),
        makePage('p2', 'Payroll', {viewerRole: null}),
        makePage('p3', null, {isSyncedBlock: true, viewerRole: null}),
        makePage('p4', '')
      ]
    })
  )
  expect(page).toEqual([
    {id: 'p1', name: 'Roadmap', detail: 'Platform', isLocked: false},
    {id: 'p2', name: 'Payroll', detail: null, isLocked: true},
    {id: 'p3', name: 'Synced block', detail: null, isLocked: true},
    {id: 'p4', name: '<Untitled>', detail: null, isLocked: false}
  ])
})

test('Pages keep the order and length the server sends', () => {
  const historyPages = Array.from({length: 50}, (_, index) =>
    makePage(`p${index}`, `Page ${index}`)
  )
  const {page} = getHistoryScopeOptions(makeLists({historyPages}))
  expect(page.map(({id}) => id)).toEqual(historyPages.map(({id}) => id))
})
