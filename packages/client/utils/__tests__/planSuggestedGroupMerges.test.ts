import planSuggestedGroupMerges, {type MergeableGroup} from '../smartGroup/planSuggestedGroupMerges'

const group = (
  id: string,
  reflectionIds: string[],
  sortOrder: number,
  titleIsUserDefined = false
): MergeableGroup => ({
  id,
  titleIsUserDefined,
  sortOrder,
  reflections: reflectionIds.map((reflectionId) => ({id: reflectionId}))
})

test('merges single cards into the first one on the board, with the suggested title', () => {
  const groups = [group('g1', ['a'], 2), group('g2', ['b'], 1), group('g3', ['c'], 3)]
  expect(
    planSuggestedGroupMerges([{title: 'Flaky Tests', reflectionIds: ['a', 'b', 'c']}], groups)
  ).toEqual([{targetGroupId: 'g2', sourceGroupIds: ['g1', 'g3'], title: 'Flaky Tests'}])
})

test('merges into the biggest group', () => {
  const groups = [group('g1', ['a'], 0), group('g2', ['b', 'c'], 1)]
  expect(planSuggestedGroupMerges([{title: 'CI', reflectionIds: ['a', 'b', 'c']}], groups)).toEqual(
    [{targetGroupId: 'g2', sourceGroupIds: ['g1'], title: 'CI'}]
  )
})

test('moves a group whole when the suggestion names only some of its cards', () => {
  const groups = [group('g1', ['a'], 0), group('g2', ['b', 'c'], 1)]
  expect(planSuggestedGroupMerges([{title: 'CI', reflectionIds: ['a', 'b']}], groups)).toEqual([
    {targetGroupId: 'g2', sourceGroupIds: ['g1'], title: 'CI'}
  ])
})

test('keeps the name a team gave its group', () => {
  const groups = [group('g1', ['a', 'b'], 0), group('g2', ['c'], 1, true)]
  expect(planSuggestedGroupMerges([{title: 'CI', reflectionIds: ['a', 'b', 'c']}], groups)).toEqual(
    [{targetGroupId: 'g2', sourceGroupIds: ['g1'], title: null}]
  )
})

test('joins suggestions that share a group, so none is left over', () => {
  const groups = [group('g1', ['a'], 0), group('g2', ['b', 'c'], 1), group('g3', ['d'], 2)]
  expect(
    planSuggestedGroupMerges(
      [
        {title: 'CI', reflectionIds: ['a', 'b']},
        {title: 'Deploys', reflectionIds: ['c', 'd']}
      ],
      groups
    )
  ).toEqual([{targetGroupId: 'g2', sourceGroupIds: ['g1', 'g3'], title: 'CI'}])
})

test('lists merges from the top of the column down', () => {
  const groups = [
    group('g1', ['a'], 3),
    group('g2', ['b'], 4),
    group('g3', ['c'], 1),
    group('g4', ['d'], 2)
  ]
  expect(
    planSuggestedGroupMerges(
      [
        {title: 'Lower', reflectionIds: ['a', 'b']},
        {title: 'Upper', reflectionIds: ['c', 'd']}
      ],
      groups
    ).map(({title}) => title)
  ).toEqual(['Upper', 'Lower'])
})

test('skips suggestions already satisfied and ignores deleted cards', () => {
  const groups = [group('g1', ['a', 'b'], 0), group('g2', ['c'], 1)]
  expect(
    planSuggestedGroupMerges(
      [
        {title: 'Done', reflectionIds: ['a', 'b']},
        {title: null, reflectionIds: ['c', 'gone']}
      ],
      groups
    )
  ).toEqual([])
})
