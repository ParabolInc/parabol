import type RepoAccess from '../../integrations/platform/RepoAccess'
import getKysely from '../getKysely'

/** What a login shares with one team. Each team has its own choice, since a login works on all of the user's teams */
const upsertIntegrationRepoAccess = async (
  integrationId: number,
  teamId: string,
  access: RepoAccess
) => {
  const meta = JSON.stringify(access.toMeta())
  await getKysely()
    .insertInto('IntegrationRepoAccess')
    .values({integrationId, teamId, meta})
    .onConflict((oc) => oc.columns(['integrationId', 'teamId']).doUpdateSet({meta}))
    .execute()
}

export default upsertIntegrationRepoAccess
