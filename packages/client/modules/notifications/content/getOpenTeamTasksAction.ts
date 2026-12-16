import getTeamTasksPath from '../../../utils/getTeamTasksPath'

const getOpenTeamTasksAction = (team: {id: string; name: string}, taskTags: readonly string[]) => ({
  label: `Open ${team.name}’s tasks`,
  shortLabel: 'Open tasks',
  wrapLabel: true,
  href: getTeamTasksPath(team.id, taskTags)
})

export default getOpenTeamTasksAction
