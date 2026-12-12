import getPaneNeighbourTargets from '../getPaneNeighbourTargets'
import type {PaneTarget} from '../getPaneQuery'

const kindById = new Map<string, PaneTarget['kind']>([
  ['n1', 'notification'],
  ['w1', 'whatsNew'],
  ['m1', 'meeting'],
  ['s1', 'supportThread']
])
const getKind = (id: string) => kindById.get(id) ?? null
const rowIds = ['n1', 'w1', 'm1', 's1']

test('the rows directly above and below, of their own kinds', () => {
  expect(getPaneNeighbourTargets(rowIds, getKind, 'w1')).toEqual([
    {kind: 'notification', id: 'n1'},
    {kind: 'meeting', id: 'm1'}
  ])
  expect(getPaneNeighbourTargets(['n1', 'unknown', 'm1'], getKind, 'n1')).toEqual([])
})

test('the first row has only the one below and the last only the one above', () => {
  expect(getPaneNeighbourTargets(rowIds, getKind, 'n1')).toEqual([{kind: 'whatsNew', id: 'w1'}])
  expect(getPaneNeighbourTargets(rowIds, getKind, 's1')).toEqual([{kind: 'meeting', id: 'm1'}])
})

test('no selection or one not in the list preloads nothing', () => {
  expect(getPaneNeighbourTargets(rowIds, getKind, null)).toEqual([])
  expect(getPaneNeighbourTargets(rowIds, getKind, 'gone')).toEqual([])
  expect(getPaneNeighbourTargets([], getKind, null)).toEqual([])
})
