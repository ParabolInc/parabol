import {GraphQLError} from 'graphql'
import invalidateRepoIntegrationsCache from '../../../integrations/invalidateRepoIntegrationsCache'
import {isNotifierService} from '../../../integrations/platform/notifierRegistry'
import makeIntegrationDefault from '../../../postgres/queries/makeIntegrationDefault'
import setIntegrationPlaces from '../../../postgres/queries/setIntegrationPlaces'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {MutationResolvers} from '../resolverTypes'

const updateIntegration: MutationResolvers['updateIntegration'] = async (
  _source,
  {integrationId, isDefault, orgIds, teamIds},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const [integrationDbId] = CipherId.fromClient(integrationId)
  const [integration, organizationUsers] = await Promise.all([
    dataLoader.get('integrations').loadNonNull(integrationDbId),
    dataLoader.get('organizationUsersByUserId').load(viewerId)
  ])
  const viewerOrgIds = organizationUsers.map(({orgId}) => orgId)

  // VALIDATION
  if (!integration.isActive) {
    throw new GraphQLError('Connect this login again before changing where it is used', {
      extensions: {code: 'CONFLICT'}
    })
  }
  if (isNotifierService(integration.service)) {
    throw new GraphQLError('A chat tool is used wherever one of its channels is chosen', {
      extensions: {code: 'CONFLICT'}
    })
  }
  const provider = await dataLoader.get('integrationProviders').load(integration.providerId)
  const isLogin = provider?.authStrategy !== 'webhook' && provider?.authStrategy !== 'sharedSecret'
  if (provider?.scope !== 'global' || !isLogin) {
    throw new GraphQLError('This login only works where its provider was set up', {
      extensions: {code: 'CONFLICT'}
    })
  }
  const placeOrgIds = orgIds ?? []
  const placeTeamIds = teamIds ?? []
  if (!isDefault) {
    if (integration.isDefault) {
      throw new GraphQLError('Make another login the default before limiting this one', {
        extensions: {code: 'CONFLICT'}
      })
    }
    if (
      placeOrgIds.some((orgId) => !viewerOrgIds.includes(orgId)) ||
      placeTeamIds.some((teamId) => !authToken.tms.includes(teamId))
    ) {
      throw new GraphQLError('You can only use a login in your own organizations and teams', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }

  // RESOLUTION
  await (isDefault
    ? makeIntegrationDefault(integration, viewerOrgIds)
    : setIntegrationPlaces(integration, placeOrgIds, placeTeamIds))
  dataLoader.clearAll('integrations')
  await Promise.all(
    authToken.tms.map((teamId) =>
      invalidateRepoIntegrationsCache(teamId, viewerId, integration.service, 'added')
    )
  )
  return {integrationId: integrationDbId, userId: viewerId}
}

export default updateIntegration
