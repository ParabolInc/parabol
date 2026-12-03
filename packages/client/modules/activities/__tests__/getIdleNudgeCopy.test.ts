import getIdleNudgeCopy from '../getIdleNudgeCopy'

const readyBody =
  'They have had no activity for a month or more, and ending them saves what was shared to their summaries.'

test('leads with the meetings the review will pick, then the old ones that need a look and the recent ones', () => {
  expect(getIdleNudgeCopy({readyCount: 10, needsLookCount: 1, recentCount: 7})).toEqual({
    title: '10 meetings are ready to end',
    body: `${readyBody} 1 more old one needs a look first; 7 have been idle under a month.`
  })
})

test('speaks of one meeting in the singular', () => {
  expect(getIdleNudgeCopy({readyCount: 1, needsLookCount: 0, recentCount: 0})).toEqual({
    title: '1 meeting is ready to end',
    body: 'It has had no activity for a month or more, and ending it saves what was shared to its summary.'
  })
})

test.each([
  [
    {readyCount: 3, needsLookCount: 2, recentCount: 1},
    ' 2 more old ones need a look first; 1 has been idle under a month.'
  ],
  [{readyCount: 3, needsLookCount: 1, recentCount: 0}, ' 1 more old one needs a look first.'],
  [{readyCount: 3, needsLookCount: 0, recentCount: 2}, ' 2 have been idle under a month.']
])('adds what the review leaves for %o', (idleNudgeCounts, tail) => {
  expect(getIdleNudgeCopy(idleNudgeCounts).body).toBe(`${readyBody}${tail}`)
})

test('says so when the only old meetings need a look (answer 2)', () => {
  expect(getIdleNudgeCopy({readyCount: 0, needsLookCount: 1, recentCount: 0})).toEqual({
    title: '1 old meeting needs a look',
    body: 'It has had no activity for a month or more, but ending it would archive its team’s done tasks, so the review leaves it for you to pick.'
  })
  expect(getIdleNudgeCopy({readyCount: 0, needsLookCount: 2, recentCount: 7})).toEqual({
    title: '2 old meetings need a look',
    body: 'They have had no activity for a month or more, but ending them would archive their teams’ done tasks, so the review leaves them for you to pick. 7 have been idle under a month.'
  })
})
