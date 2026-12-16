import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import IntegrationProviderId from '~/shared/gqlIds/IntegrationProviderId'
import AzureDevOpsServerManager from '../../../integrations/azureDevOps/AzureDevOpsServerManager'
import invalidateRepoIntegrationsCache from '../../../integrations/invalidateRepoIntegrationsCache'
import JiraServerOAuth1Manager, {
  type OAuth1Auth
} from '../../../integrations/jiraServer/JiraServerOAuth1Manager'
import type {OAuth2TokenResponse} from '../../../integrations/OAuth2Manager'
import createOAuth2Manager from '../../../integrations/platform/createOAuth2Manager'
import {
  getNotifyCapability,
  isNotifierService
} from '../../../integrations/platform/notifierRegistry'
import toExpiresAt from '../../../integrations/platform/toExpiresAt'
import upsertTeamNotificationChannel from '../../../notifications/upsertTeamNotificationChannel'
import getKysely from '../../../postgres/getKysely'
import upsertIntegration from '../../../postgres/queries/upsertIntegration'
import type {JsonObject} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

interface OAuth2Auth {
  accessToken: string
  refreshToken: string | undefined
  scopes: string
  expiresAt?: Date | null
}

const toOAuth2Auth = (authResponse: OAuth2TokenResponse | Error): OAuth2Auth | Error => {
  if (authResponse instanceof Error) return authResponse
  const {expiresIn, ...tokens} = authResponse
  return {...tokens, expiresAt: toExpiresAt(expiresIn)}
}

// A call's transcript is matched to a meeting by time alone, so a call service's login only works where it was connected
const CALL_SERVICES: ReadonlySet<string> = new Set(['gmeet', 'zoom'])

const addIntegration: MutationResolvers['addIntegration'] = async (
  _source,
  {providerId, oauthCodeOrPat, oauthVerifier, teamId},
  context
) => {
  const {authToken, dataLoader, socketId: mutatorId} = context
  const viewerId = getUserId(authToken)
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const providerDbId = IntegrationProviderId.split(providerId)
  if (!Number.isInteger(providerDbId)) {
    throw new GraphQLError(`Invalid integration provider id: ${providerId}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const integrationProvider = await dataLoader.get('integrationProviders').load(providerDbId)
  if (!integrationProvider) {
    throw new GraphQLError(`Unable to find appropriate integration provider for ${providerId}`, {
      extensions: {code: 'NOT_FOUND'}
    })
  }

  // VALIDATION
  const {authStrategy, service: providerService, scope} = integrationProvider
  if (scope === 'team') {
    const {teamId: providerTeamId} = integrationProvider
    const isOnProviderTeam = !!providerTeamId && authToken.tms.includes(providerTeamId)
    if (teamId ? teamId !== providerTeamId : !isOnProviderTeam) {
      throw new GraphQLError('teamId mismatch', {extensions: {code: 'BAD_USER_INPUT'}})
    }
  } else if (scope === 'org') {
    const {orgId} = integrationProvider
    const isProviderAvailable = teamId
      ? (await dataLoader.get('teams').loadNonNull(teamId)).orgId === orgId
      : !!orgId &&
        !!(await dataLoader.get('organizationUsersByUserIdOrgId').load({orgId, userId: viewerId}))
    if (!isProviderAvailable) {
      throw new GraphQLError('provider not available for this team', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
  }
  if (!teamId && (authStrategy === 'webhook' || authStrategy === 'sharedSecret')) {
    throw new GraphQLError('A webhook is turned on for one team at a time', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  let tokenMetadata: OAuth2Auth | OAuth1Auth | Error | undefined
  let providerUserId: string | null = null
  let accountName: string | null = null
  let meta: JsonObject | null = null
  let pickedChannelId: string | undefined
  if (authStrategy === 'oauth2') {
    if (!oauthCodeOrPat)
      throw new GraphQLError('Missing OAuth2 code', {extensions: {code: 'BAD_USER_INPUT'}})
    if (integrationProvider.service === 'azureDevOps') {
      if (!oauthVerifier) {
        throw new GraphQLError('Missing OAuth2 Verifier required for Azure DevOps authentication', {
          extensions: {code: 'BAD_USER_INPUT'}
        })
      }
      const manager = new AzureDevOpsServerManager(null, integrationProvider)
      const authRes = await manager.authorize(oauthCodeOrPat, oauthVerifier)
      if (authRes instanceof Error)
        throw new GraphQLError(authRes.message, {extensions: {code: 'BAD_USER_INPUT'}})
      const {
        providerUserId: authProviderUserId,
        accountName: authAccountName,
        meta: authMeta,
        ...tokens
      } = authRes
      tokenMetadata = toOAuth2Auth(tokens)
      providerUserId = authProviderUserId
      accountName = authAccountName ?? null
      meta = authMeta ?? null
    }
    const manager = createOAuth2Manager(integrationProvider)
    if (manager) {
      const authRes = await manager.authorize(oauthCodeOrPat)
      if (authRes instanceof Error)
        throw new GraphQLError(authRes.message, {extensions: {code: 'BAD_USER_INPUT'}})
      const {
        providerUserId: authProviderUserId,
        accountName: authAccountName,
        meta: authMeta,
        pickedChannelId: authPickedChannelId,
        ...tokens
      } = authRes
      tokenMetadata = toOAuth2Auth(tokens)
      providerUserId = authProviderUserId
      accountName = authAccountName ?? null
      meta = authMeta ?? null
      pickedChannelId = authPickedChannelId
    }
  }
  if (authStrategy === 'oauth1') {
    if (!oauthCodeOrPat || !oauthVerifier)
      throw new GraphQLError('Missing OAuth1 token or verifier', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    if (providerService === 'jiraServer') {
      const {serverBaseUrl, consumerKey, consumerSecret} = integrationProvider
      const manager = new JiraServerOAuth1Manager(serverBaseUrl, consumerKey, consumerSecret)
      tokenMetadata = await manager.accessToken(oauthCodeOrPat, oauthVerifier)
    }
  }

  if (tokenMetadata instanceof Error) {
    throw new GraphQLError(tokenMetadata.message, {extensions: {code: 'BAD_USER_INPUT'}})
  }

  // RESOLUTION
  const integrationId = await pg.transaction().execute(async (trx) => {
    // the lock lasts until the login is saved, so a server change either fails this check or deactivates the login
    const currentProvider = await trx
      .selectFrom('IntegrationProvider')
      .select('serverBaseUrl')
      .where('id', '=', providerDbId)
      .forShare()
      .executeTakeFirst()
    if (currentProvider?.serverBaseUrl !== integrationProvider.serverBaseUrl) {
      throw new GraphQLError('The server for this integration changed. Please connect again', {
        extensions: {code: 'CONFLICT'}
      })
    }
    return upsertIntegration(trx, {
      userId: viewerId,
      provider: integrationProvider,
      teamId: teamId ?? null,
      isUsedWhereConnected:
        isNotifierService(providerService) || CALL_SERVICES.has(providerService),
      providerUserId,
      accountName,
      meta,
      tokens: tokenMetadata
    })
  })

  dataLoader.clearAll('integrations')
  const notify = getNotifyCapability(providerService)
  if (teamId && notify && isNotifierService(providerService)) {
    // the team the chat tool was connected from starts posting, and the member's own alerts go to them directly
    const integrationAuth = await dataLoader.get('integrationAuths').loadNonNull(integrationId)
    const firstChannelId = await notify.getFirstChannelId?.(integrationAuth, pickedChannelId)
    await upsertTeamNotificationChannel({
      userId: viewerId,
      teamId,
      service: providerService,
      integrationId,
      channelId: firstChannelId ?? null,
      directChannelId: null
    })
    dataLoader.get('notificationChannelsByUserId').clear(viewerId)
    dataLoader.get('notificationChannelsByTeamId').clear(teamId)
  }

  await Promise.all(
    authToken.tms.map((viewerTeamId) =>
      invalidateRepoIntegrationsCache(viewerTeamId, viewerId, providerService, 'added')
    )
  )

  const data = {integrationId, userId: viewerId, teamId: teamId ?? null, service: providerService}
  publish(SubscriptionChannel.NOTIFICATION, viewerId, 'AddIntegrationPayload', data, subOptions)
  return data
}

export default addIntegration
