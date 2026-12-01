import getIdlePickState from '../getIdlePickState'

const defaultPickIds = new Set(['retro', 'poker'])
const idleMeetingIds = ['retro', 'poker', 'checkIn']

test('uses the default picks until the viewer changes them', () => {
  expect(getIdlePickState(null, idleMeetingIds, defaultPickIds)).toEqual({
    pickedIds: new Set(['retro', 'poker']),
    isDefault: true
  })
})

test('keeps only the chosen meetings still in the list', () => {
  const chosenIds = new Set(['retro', 'checkIn', 'endedElsewhere'])
  expect(getIdlePickState(chosenIds, idleMeetingIds, defaultPickIds)).toEqual({
    pickedIds: new Set(['retro', 'checkIn']),
    isDefault: false
  })
})

test('counts the picks as the default again once they match it', () => {
  expect(
    getIdlePickState(new Set(['poker', 'retro']), idleMeetingIds, defaultPickIds).isDefault
  ).toBe(true)
  const chosenWithEndedIds = new Set(['retro', 'poker', 'endedElsewhere'])
  expect(getIdlePickState(chosenWithEndedIds, idleMeetingIds, defaultPickIds).isDefault).toBe(true)
  expect(getIdlePickState(new Set(['retro']), idleMeetingIds, defaultPickIds).isDefault).toBe(false)
})
