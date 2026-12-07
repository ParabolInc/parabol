import getIdleBarCopy, {type IdleBarCopyInput} from '../getIdleBarCopy'

const copyOf = (overrides: Partial<IdleBarCopyInput> = {}) =>
  getIdleBarCopy({
    pickedCount: 4,
    totalCount: 7,
    defaultPickCount: 4,
    isDefault: true,
    isRetryPicks: false,
    needsLookMeetingTypes: [],
    ...overrides
  })

test('counts the picks and names the End button by them', () => {
  expect(copyOf().selectedLabel).toBe('4 of 7 picked')
  expect(copyOf().endLabel).toBe('End 4 meetings')
  expect(copyOf({pickedCount: 1}).endLabel).toBe('End 1 meeting')
  expect(copyOf({pickedCount: 0}).endLabel).toBe('End meetings')
})

test('says what was picked for you, in the board’s words when only check-ins were left out', () => {
  expect(copyOf({needsLookMeetingTypes: ['action']}).hint).toBe(
    'Picked for you: everything idle a month or more, except a check-in that would clear its team’s agenda.'
  )
  expect(copyOf({needsLookMeetingTypes: ['retrospective']}).hint).toBe(
    'Picked for you: everything idle a month or more, except meetings that would archive their team’s done tasks.'
  )
  expect(copyOf({needsLookMeetingTypes: ['action', 'retrospective']}).hint).toBe(
    'Picked for you: everything idle a month or more, except meetings that would archive their team’s done tasks.'
  )
  expect(copyOf().hint).toBe('Picked for you: everything idle a month or more.')
})

test('says when nothing is picked for you, and why', () => {
  const emptyDefaultFields = {pickedCount: 0, defaultPickCount: 0}
  expect(copyOf({...emptyDefaultFields, needsLookMeetingTypes: ['action']}).hint).toBe(
    'Nothing is picked for you: the old ones need a look first.'
  )
  expect(copyOf(emptyDefaultFields).hint).toBe(
    'Nothing is picked for you: no meeting has been idle a month or more.'
  )
})

test('says when the picks changed, and offers to put them back', () => {
  const changedCopy = copyOf({pickedCount: 5, isDefault: false})
  expect(changedCopy.hint).toBe('You changed the picks.')
  expect(changedCopy.resetLabel).toBe('Reset to the 4 picked for you')
  expect(copyOf({pickedCount: 2, defaultPickCount: 0, isDefault: false}).resetLabel).toBe(
    'Clear picks'
  )
})

test('says when the picks are the meetings that could not be ended', () => {
  expect(copyOf({isDefault: false, isRetryPicks: true}).hint).toBe(
    'Picked: the meetings that could not be ended.'
  )
})
