import getHistoryShowParam from '../getHistoryShowParam'
import {
  getDefaultHistoryShow,
  HISTORY_ORG_SHOW_CHOICES,
  HISTORY_TEAM_SHOW_CHOICES
} from '../historyShowChoices'
import parseHistoryShow from '../parseHistoryShow'

const TEAM_DEFAULT = [
  'retrospective',
  'action',
  'poker',
  'teamPrompt',
  'teamHealth',
  'notifications'
]

test('a team reads the kinds it names, in menu order', () => {
  expect(parseHistoryShow('team', 'poker,retrospective')).toEqual(['retrospective', 'poker'])
  expect(parseHistoryShow('team', 'notifications,teamHealth,action')).toEqual([
    'action',
    'teamHealth',
    'notifications'
  ])
  expect(parseHistoryShow('organization', 'meetings,notifications')).toEqual([
    'notifications',
    'meetings'
  ])
})

test.each([
  {name: 'nothing', kind: 'team', showParam: undefined},
  {name: 'an empty value', kind: 'team', showParam: ''},
  {name: 'a value that only has commas', kind: 'team', showParam: ',,'},
  {name: 'an unknown value', kind: 'team', showParam: 'bogus'},
  {name: 'only unknown values', kind: 'team', showParam: 'bogus,meetings'},
  {name: 'an organization’s value on a team', kind: 'team', showParam: 'meetings'},
  {name: 'a team’s value on an organization', kind: 'organization', showParam: 'poker'},
  {name: 'a repeated param', kind: 'team', showParam: ['poker', 'action']},
  {name: 'a number', kind: 'team', showParam: 7},
  {name: 'null', kind: 'organization', showParam: null},
  {name: 'an inherited property name', kind: 'team', showParam: 'toString'}
] as const)('$name falls back to the default', ({kind, showParam}) => {
  expect(parseHistoryShow(kind, showParam)).toEqual(getDefaultHistoryShow(kind))
})

test('a value named twice counts once', () => {
  expect(parseHistoryShow('team', 'notifications,notifications')).toEqual(['notifications'])
  expect(parseHistoryShow('team', 'poker,action,poker')).toEqual(['action', 'poker'])
  expect(parseHistoryShow('organization', 'meetings,meetings')).toEqual(['meetings'])
})

test('values that do not fit the kind are left out, the rest are kept', () => {
  expect(parseHistoryShow('team', 'bogus,poker,meetings')).toEqual(['poker'])
  expect(parseHistoryShow('organization', 'poker,notifications')).toEqual(['notifications'])
})

test('the defaults are every choice the scope offers', () => {
  expect(getDefaultHistoryShow('team')).toEqual(TEAM_DEFAULT)
  expect(getDefaultHistoryShow('organization')).toEqual(['notifications'])
})

test('the choices keep their order, labels and short labels', () => {
  expect(HISTORY_TEAM_SHOW_CHOICES).toEqual([
    {value: 'retrospective', label: 'Retrospective', shortLabel: 'Retros'},
    {value: 'action', label: 'Team Check-in', shortLabel: 'Check-ins'},
    {value: 'poker', label: 'Sprint Poker', shortLabel: 'Poker'},
    {value: 'teamPrompt', label: 'Standup', shortLabel: 'Standups'},
    {value: 'teamHealth', label: 'Team Health', shortLabel: 'Team Health'},
    {value: 'notifications', label: 'Notifications', shortLabel: 'Notifications'}
  ])
  expect(HISTORY_ORG_SHOW_CHOICES).toEqual([
    {value: 'notifications', label: 'Notifications', shortLabel: 'Notifications'},
    {value: 'meetings', label: "Meetings from teams you're on", shortLabel: 'Meetings'}
  ])
})

test('the default has no param, anything else is written in menu order', () => {
  expect(getHistoryShowParam('team', getDefaultHistoryShow('team'))).toBeUndefined()
  expect(getHistoryShowParam('organization', ['notifications'])).toBeUndefined()
  expect(getHistoryShowParam('team', ['retrospective', 'poker'])).toBe('retrospective,poker')
  expect(getHistoryShowParam('team', ['notifications'])).toBe('notifications')
  expect(getHistoryShowParam('organization', ['notifications', 'meetings'])).toBe(
    'notifications,meetings'
  )
  expect(getHistoryShowParam('organization', ['meetings'])).toBe('meetings')
})

test('a written param reads back as the same values', () => {
  const picks = [
    ['retrospective', 'poker'],
    ['notifications'],
    ['teamHealth', 'notifications']
  ] as const
  for (const values of picks) {
    expect(parseHistoryShow('team', getHistoryShowParam('team', values))).toEqual(values)
  }
})

test('the param lists values in menu order, whatever order they come in', () => {
  expect(getHistoryShowParam('team', ['poker', 'retrospective'])).toBe('retrospective,poker')
  expect(getHistoryShowParam('team', ['notifications', 'teamHealth', 'action'])).toBe(
    'action,teamHealth,notifications'
  )
  expect(getHistoryShowParam('organization', ['meetings', 'notifications'])).toBe(
    'notifications,meetings'
  )
})

test('an empty list writes no param, so it can never read back as an empty show=', () => {
  expect(getHistoryShowParam('team', [])).toBeUndefined()
  expect(getHistoryShowParam('organization', [])).toBeUndefined()
})
