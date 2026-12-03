const getTeamTasksPath = (teamId: string, taskTags: readonly string[]) =>
  `/team/${teamId}${taskTags.includes('archived') ? '/archive' : ''}`

export default getTeamTasksPath
