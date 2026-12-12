import getHistoryShowLabel from '../getHistoryShowLabel'
import {getDefaultHistoryShow} from '../historyShowChoices'

test('everything on reads All activity', () => {
  expect(getHistoryShowLabel('team', getDefaultHistoryShow('team'))).toBe('Show: All activity')
})

test('two picks read their short names', () => {
  expect(getHistoryShowLabel('team', ['retrospective', 'poker'])).toBe('Show: Retros, Poker')
  expect(getHistoryShowLabel('team', ['notifications'])).toBe('Show: Notifications')
})

test('past two it adds +N', () => {
  expect(getHistoryShowLabel('team', ['retrospective', 'action', 'poker'])).toBe(
    'Show: Retros, Check-ins +1'
  )
  expect(
    getHistoryShowLabel('team', ['retrospective', 'action', 'poker', 'teamPrompt', 'teamHealth'])
  ).toBe('Show: Retros, Check-ins +3')
  expect(
    getHistoryShowLabel('team', [
      'retrospective',
      'action',
      'poker',
      'teamPrompt',
      'teamHealth',
      'notifications'
    ])
  ).toBe('Show: All activity')
})

test('the short names follow menu order, whatever order the values come in', () => {
  expect(getHistoryShowLabel('team', ['notifications', 'teamHealth', 'action'])).toBe(
    'Show: Check-ins, Team Health +1'
  )
})

test('an organization reads Notifications, Meetings or both', () => {
  expect(getHistoryShowLabel('organization', ['notifications'])).toBe('Show: Notifications')
  expect(getHistoryShowLabel('organization', ['meetings', 'notifications'])).toBe(
    'Show: Notifications, Meetings'
  )
  expect(getHistoryShowLabel('organization', ['meetings'])).toBe('Show: Meetings')
})
