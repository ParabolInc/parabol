import {getDemoPhases} from '../demoPhases'

const keysOf = (...args: Parameters<typeof getDemoPhases>) =>
  getDemoPhases(...args).map(({key}) => key)

test('a retro shows the phases its settings turn on, in meeting order', () => {
  const allPhases = ['checkin', 'TEAM_HEALTH', 'updates', 'reflect', 'group', 'vote', 'discuss']
  expect(keysOf('retrospective', allPhases, true)).toEqual([
    'checkin',
    'teamHealthCheck',
    'reviewTasks',
    'reflect',
    'group',
    'vote',
    'discuss'
  ])
  expect(keysOf('retrospective', ['reflect', 'group', 'vote', 'discuss', 'SUMMARY'], true)).toEqual(
    ['reflect', 'group', 'vote', 'discuss']
  )
})

test('the reflect phase says whether cards carry names', () => {
  const describe = (isAnonymous: boolean) =>
    getDemoPhases('retrospective', ['reflect'], isAnonymous)[0]?.description
  expect(describe(true)).toBe('Write cards anonymously')
  expect(describe(false)).toBe('Write cards with names')
})

test('poker and check-ins follow their settings; the first and last calls stay out', () => {
  expect(keysOf('poker', ['checkin', 'SCOPE', 'ESTIMATE'], true)).toEqual([
    'checkin',
    'scope',
    'estimate'
  ])
  expect(keysOf('poker', ['SCOPE', 'ESTIMATE'], true)).toEqual(['scope', 'estimate'])
  expect(
    keysOf('action', ['checkin', 'updates', 'firstcall', 'agendaitems', 'lastcall'], true)
  ).toEqual(['checkin', 'soloUpdates', 'agenda'])
})

test('standups and Team Health always run the same phases', () => {
  expect(keysOf('teamPrompt', [], true)).toEqual(['responses', 'summary'])
  expect(keysOf('teamHealth', ['anything'], false)).toEqual(['respond', 'results'])
})

test('every phase has a step to show', () => {
  const allPhases = getDemoPhases(
    'retrospective',
    ['checkin', 'TEAM_HEALTH', 'updates', 'reflect', 'group', 'vote', 'discuss'],
    true
  )
  for (const phase of allPhases) expect(phase.stepDurations.length).toBeGreaterThan(0)
})
