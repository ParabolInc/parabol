import invalidateRepoIntegrationsCache from '../../../integrations/invalidateRepoIntegrationsCache'
import removeIntegrationFromTeam from '../../../postgres/queries/removeIntegrationFromTeam'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import {selectTeamMemberIntegrationAuth} from '../../../postgres/select'
import type {Integrationproviderserviceenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const removeTeamMemberIntegrationAuth: MutationResolvers['removeTeamMemberIntegrationAuth'] =
  async (_source, args, context) => {
    const {teamId} = args
    const service = args.service as Integrationproviderserviceenum
    const {authToken, dataLoader} = context
    const viewerId = getUserId(authToken)

    // RESOLUTION
    const auth = await selectTeamMemberIntegrationAuth([teamId], [viewerId])
      .where('service', '=', service)
      .executeTakeFirst()
    if (auth) {
      const provider = await dataLoader.get('integrationProviders').load(auth.providerId)
      const isWebhook =
        provider?.authStrategy === 'webhook' || provider?.authStrategy === 'sharedSecret'
      await (isWebhook ? removeIntegrationFromTeam(auth.id, teamId) : removeIntegrations([auth.id]))
      dataLoader.clearAll('integrations')
    }
    await Promise.all(
      authToken.tms.map((viewerTeamId) =>
        invalidateRepoIntegrationsCache(
          viewerTeamId,
          viewerId,
          service,
          viewerTeamId === teamId ? 'removed' : 'added'
        )
      )
    )

    const data = {userId: viewerId, teamId, service}
    return data
  }

export default removeTeamMemberIntegrationAuth
