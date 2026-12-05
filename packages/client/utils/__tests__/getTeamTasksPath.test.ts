import getTeamTasksPath from '../getTeamTasksPath'

test.each([
  ['an untagged task', [], '/team/team1/tasks'],
  ['a private task', ['private'], '/team/team1/tasks'],
  ['an archived task', ['archived'], '/team/team1/archive'],
  ['a private archived task', ['private', 'archived'], '/team/team1/archive']
])('links to the team tasks for %s', (_caseName, taskTags, expectedPath) => {
  expect(getTeamTasksPath('team1', taskTags)).toBe(expectedPath)
})
