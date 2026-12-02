import {sql} from 'kysely'
import type {DataLoaderWorker} from '../graphql/graphql'
import getKysely from '../postgres/getKysely'
import {revokeTeamAccess} from '../utils/blacklistJWT'

const safeArchiveTeam = async (teamId: string, dataLoader: DataLoaderWorker) => {
  const pg = getKysely()
  const now = new Date()
  const teamMembers = await dataLoader.get('teamMembersByTeamId').load(teamId)
  const userIds = teamMembers.map((tm) => tm.userId)
  const {removedSuggestedActions, team} = await pg.transaction().execute(async (trx) => {
    const removedSuggestedActions = await trx
      .updateTable('SuggestedAction')
      .set({removedAt: now})
      .where('teamId', '=', teamId)
      .returning('id')
      .execute()
    const team = await trx
      .updateTable('Team')
      .set({isArchived: true})
      .where('id', '=', teamId)
      .returningAll()
      .executeTakeFirst()
    await trx
      .updateTable('TeamInvitation')
      .set({expiresAt: sql`CURRENT_TIMESTAMP`})
      .where('teamId', '=', teamId)
      .where('acceptedAt', 'is', null)
      .execute()
    // last, so the archive rolls back if its members' earlier sessions can't be kept off the team
    await revokeTeamAccess(teamId, userIds)
    return {removedSuggestedActions, team}
  })
  dataLoader.clearAll(['teamMembers', 'users', 'teams'])
  const users = await Promise.all(userIds.map((userId) => dataLoader.get('users').load(userId)))
  return {
    removedSuggestedActionIds: removedSuggestedActions.map(({id}) => id),
    team: team ?? null,
    users
  }
}

export default safeArchiveTeam
