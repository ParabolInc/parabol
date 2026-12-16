const getTeamTasksPath = (teamId: string, taskTags: readonly string[]) =>
  `/team/${teamId}/${taskTags.includes('archived') ? 'archive' : 'tasks'}`

export default getTeamTasksPath
