import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import isValid from '../../isValid'
import type {UserResolvers} from '../resolverTypes'

const compareText = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0)

export const historyTeams: NonNullable<UserResolvers['historyTeams']> = async (
  _source,
  _args,
  {authToken, dataLoader}
) => {
  const teamMembers = await getKysely()
    .selectFrom('TeamMember')
    .select(['teamId', 'isNotRemoved'])
    .where('userId', '=', getUserId(authToken))
    .execute()
  const isOnTeamByTeamId = new Map(
    teamMembers.map(({teamId, isNotRemoved}) => [teamId, isNotRemoved])
  )
  const teams = (await dataLoader.get('teams').loadMany([...isOnTeamByTeamId.keys()])).filter(
    isValid
  )
  return teams.sort(
    (left, right) =>
      Number(isOnTeamByTeamId.get(right.id)) - Number(isOnTeamByTeamId.get(left.id)) ||
      Number(left.isArchived) - Number(right.isArchived) ||
      compareText(left.name.toLowerCase(), right.name.toLowerCase()) ||
      compareText(left.id, right.id)
  )
}
