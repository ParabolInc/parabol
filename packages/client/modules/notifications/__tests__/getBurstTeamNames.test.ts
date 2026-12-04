import getBurstTeamNames from '../getBurstTeamNames'

test.each([null, undefined])('a single removal (burst %p) names no burst teams', (burst) => {
  expect(getBurstTeamNames(burst)).toBeNull()
})

test('a burst of one names no burst teams', () => {
  expect(getBurstTeamNames({notificationIds: ['k1'], unreadIds: [], teamNames: ['Design']})).toBe(
    null
  )
})

test('a burst of two or more names its teams in its own order', () => {
  const designResearchOps = ['Design', 'Research', 'Ops']
  expect(
    getBurstTeamNames({
      notificationIds: ['k1', 'k2', 'k3'],
      unreadIds: ['k2'],
      teamNames: designResearchOps
    })
  ).toBe(designResearchOps)
})
