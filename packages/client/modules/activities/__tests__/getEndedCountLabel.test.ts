import getEndedCountLabel from '../getEndedCountLabel'

test('says how many ended, in the noun it is given', () => {
  expect(getEndedCountLabel(10, 10, 'meeting')).toBe('Ended 10 meetings')
  expect(getEndedCountLabel(1, 1, 'meeting')).toBe('Ended 1 meeting')
  expect(getEndedCountLabel(9, 10, 'idle meeting')).toBe('Ended 9 of 10 idle meetings')
})

test('says plainly when none ended', () => {
  expect(getEndedCountLabel(0, 3, 'meeting')).toBe('Couldn’t end 3 meetings')
  expect(getEndedCountLabel(0, 1, 'idle meeting')).toBe('Couldn’t end 1 idle meeting')
})
