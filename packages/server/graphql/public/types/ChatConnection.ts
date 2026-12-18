import {getNotifyCapability} from '../../../integrations/platform/notifierRegistry'
import {CipherId} from '../../../utils/CipherId'
import type {ChatConnectionResolvers} from '../resolverTypes'

const ChatConnection: ChatConnectionResolvers = {
  connectionId: ({id}) => CipherId.toClient(id, 'integration'),
  name: async (integrationAuth, _args, {dataLoader}) => {
    const {service, providerId} = integrationAuth
    const provider = await dataLoader.get('integrationProviders').load(providerId)
    return (
      getNotifyCapability(service)?.getConnectionName(integrationAuth, provider ?? null) ?? service
    )
  },
  accountId: ({providerUserId}) => providerUserId,
  directChannelId: (integrationAuth) =>
    getNotifyCapability(integrationAuth.service)?.getDirectChannelId?.(integrationAuth) ?? null,
  // a token the Mattermost plugin gave only posts to its one channel, so it never leaves the server
  accessToken: async ({providerId, accessToken}, _args, {dataLoader}) => {
    const provider = await dataLoader.get('integrationProviders').load(providerId)
    return provider?.authStrategy === 'oauth2' ? accessToken : null
  },
  provider: async ({providerId}, _args, {dataLoader}) => {
    const provider = await dataLoader.get('integrationProviders').load(providerId)
    return provider?.authStrategy === 'webhook' ? provider : null
  }
}

export default ChatConnection
