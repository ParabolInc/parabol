import getKysely from '../../../postgres/getKysely'
import getDeletedEmail from '../../../utils/getDeletedEmail'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import type {DataLoaderWorker} from '../../graphql'
import removeFromOrg from './removeFromOrg'
import removeSlackAuths from './removeSlackAuths'

const removeIntegrationAuths = async (userId: string, teamIds: string[]) => {
  if (teamIds.length === 0) return
  await getKysely()
    .updateTable('TeamMemberIntegrationAuth')
    .set({isActive: false})
    .where('userId', '=', userId)
    .where('teamId', 'in', teamIds)
    .where('isActive', '=', true)
    // team-level webhook/sharedSecret rows (Mattermost, MS Teams) outlive the member who connected them
    .where('providerId', 'not in', (eb) =>
      eb
        .selectFrom('IntegrationProvider')
        .select('id')
        .where('authStrategy', 'in', ['webhook', 'sharedSecret'])
    )
    .execute()
}

const removePageAcces = async (userId: string) => {
  const pg = getKysely()
  // Do this first because deleting from PageAccess will cause n triggers & we want to do it all at once
  await pg.deleteFrom('PageUserSortOrder').where('userId', '=', userId).execute()
  await Promise.all([
    pg.deleteFrom('PageAccess').where('userId', '=', userId).execute(),
    pg.deleteFrom('PageUserAccess').where('userId', '=', userId).execute(),
    pg.deleteFrom('PageAccessRequest').where('userId', '=', userId).execute()
  ])
}

const softDeleteUser = async (userIdToDelete: string, dataLoader: DataLoaderWorker) => {
  const [orgUsers, teamMembers] = await Promise.all([
    dataLoader.get('organizationUsersByUserId').load(userIdToDelete),
    // read first, because leaving an org also ends the memberships of its archived teams
    dataLoader
      .get('teamMembersByUserId')
      .load(userIdToDelete)
  ])
  const orgIds = orgUsers.map((orgUser) => orgUser.orgId)

  await Promise.all(
    orgIds.map((orgId) => removeFromOrg([userIdToDelete], orgId, undefined, dataLoader))
  )
  const teamIds = teamMembers.map(({teamId}) => teamId)

  await Promise.all([
    removeIntegrationAuths(userIdToDelete, teamIds),
    removeSlackAuths(userIdToDelete, teamIds, true),
    removePageAcces(userIdToDelete)
  ])
  await revalidateYjsConnections({userIds: [userIdToDelete]})

  return getDeletedEmail(userIdToDelete)
}

export default softDeleteUser
