import type {DataLoaderWorker} from '../../graphql/graphql'
import upsertIntegrationRepoAccess from '../../postgres/queries/upsertIntegrationRepoAccess'
import type {TeamMemberIntegrationAuth} from '../../postgres/types'
import type {RepoAccessGrant} from '../../postgres/types/RepoAccessMeta'
import invalidateRepoIntegrationsCache from '../invalidateRepoIntegrationsCache'
import RepoAccess from './RepoAccess'

/**
 * Renames the grants whose repo the service now lists under another name.
 * A grant is matched by id and never dropped: a repo missing from one listing may only be briefly unreachable
 */
const refreshRepoAccessNames = async (
  auth: TeamMemberIntegrationAuth,
  listedRepos: readonly RepoAccessGrant[],
  dataLoader: DataLoaderWorker
) => {
  const {id: integrationId, teamId, userId, service} = auth
  const grants = RepoAccess.fromMeta(auth.meta).repos
  const listedNames = new Map(listedRepos.map(({id, name}) => [id.toLowerCase(), name]))
  const renamedGrants = grants.map((grant) => ({
    ...grant,
    name: listedNames.get(grant.id.toLowerCase()) ?? grant.name
  }))
  if (renamedGrants.every(({name}, idx) => name === grants[idx]!.name)) return
  await upsertIntegrationRepoAccess(
    integrationId,
    teamId,
    new RepoAccess('selected', renamedGrants)
  )
  dataLoader.clearAll('integrations')
  await invalidateRepoIntegrationsCache(teamId, userId, service, 'added')
}

export default refreshRepoAccessNames
