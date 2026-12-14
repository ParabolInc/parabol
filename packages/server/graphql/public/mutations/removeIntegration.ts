import invalidateRepoIntegrationsCache from '../../../integrations/invalidateRepoIntegrationsCache'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {MutationResolvers} from '../resolverTypes'

const removeIntegration: MutationResolvers['removeIntegration'] = async (
  _source,
  {integrationId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const [integrationDbId] = CipherId.fromClient(integrationId)
  const integration = await dataLoader.get('integrations').loadNonNull(integrationDbId)

  // RESOLUTION
  await removeIntegrations([integrationDbId])
  dataLoader.clearAll('integrations')
  dataLoader.get('notificationChannelsByUserId').clear(viewerId)
  dataLoader.get('notificationChannelsByTeamId').clearAll()
  await Promise.all(
    authToken.tms.map((teamId) =>
      invalidateRepoIntegrationsCache(teamId, viewerId, integration.service, 'added')
    )
  )
  return {userId: viewerId}
}

export default removeIntegration
