import getKysely from '../../../postgres/getKysely'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import getDeletedEmail from '../../../utils/getDeletedEmail'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import type {DataLoaderWorker} from '../../graphql'
import removeFromOrg from './removeFromOrg'

const removeUserIntegrations = async (userId: string) => {
  const integrations = await getKysely()
    .selectFrom('Integration')
    .select('id')
    .where('userId', '=', userId)
    // team-level webhook/sharedSecret rows (Mattermost, MS Teams) outlive the member who connected them
    .where('providerId', 'not in', (eb) =>
      eb
        .selectFrom('IntegrationProvider')
        .select('id')
        .where('authStrategy', 'in', ['webhook', 'sharedSecret'])
    )
    .execute()
  await removeIntegrations(integrations.map(({id}) => id))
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
  const orgUsers = await dataLoader.get('organizationUsersByUserId').load(userIdToDelete)
  const orgIds = orgUsers.map((orgUser) => orgUser.orgId)

  await Promise.all(
    orgIds.map((orgId) => removeFromOrg([userIdToDelete], orgId, undefined, dataLoader))
  )
  await Promise.all([removeUserIntegrations(userIdToDelete), removePageAcces(userIdToDelete)])
  await revalidateYjsConnections({userIds: [userIdToDelete]})

  return getDeletedEmail(userIdToDelete)
}

export default softDeleteUser
