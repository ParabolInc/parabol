import type {DataLoaderWorker} from '../graphql/graphql'

export default async function getRecipientsOnTeam(
  candidateUserIds: string[],
  teamId: string,
  dataLoader: DataLoaderWorker
): Promise<string[]> {
  if (candidateUserIds.length === 0) return []
  const teamMembers = await dataLoader.get('teamMembersByTeamId').load(teamId)
  const teamUserIds = new Set(teamMembers.map(({userId}) => userId))
  return [...new Set(candidateUserIds)].filter((userId) => teamUserIds.has(userId))
}
