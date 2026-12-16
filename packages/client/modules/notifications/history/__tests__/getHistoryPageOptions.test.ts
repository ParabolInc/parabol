import getHistoryPageOptions from '../getHistoryPageOptions'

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

test('Pages show their team as a second line, a lock when locked, and a fallback title', () => {
  const page = getHistoryPageOptions([
    makePage('p1', 'Roadmap', {teamName: 'Platform'}),
    makePage('p2', 'Payroll', {viewerRole: null}),
    makePage('p3', null, {isSyncedBlock: true, viewerRole: null}),
    makePage('p4', '')
  ])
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
  const page = getHistoryPageOptions(historyPages)
  expect(page.map(({id}) => id)).toEqual(historyPages.map(({id}) => id))
})
