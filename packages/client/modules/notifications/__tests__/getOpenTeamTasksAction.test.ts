import getOpenTeamTasksAction from '../content/getOpenTeamTasksAction'

test("opens the team's tasks, or its archive for an archived task", () => {
  const team = {id: 'team1', name: 'C Team'}
  expect(getOpenTeamTasksAction(team, [])).toEqual({
    label: 'Open C Team’s tasks',
    shortLabel: 'Open tasks',
    wrapLabel: true,
    href: '/team/team1/tasks'
  })
  expect(getOpenTeamTasksAction(team, ['archived'])).toEqual({
    label: 'Open C Team’s tasks',
    shortLabel: 'Open tasks',
    wrapLabel: true,
    href: '/team/team1/archive'
  })
})
