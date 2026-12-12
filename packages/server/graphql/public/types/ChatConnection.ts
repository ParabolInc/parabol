import IntegrationProviderId from '../../../../client/shared/gqlIds/IntegrationProviderId'
import type {ChatConnectionResolvers} from '../resolverTypes'

const ChatConnection: ChatConnectionResolvers = {
  connectionId: ({service, connectionId}) =>
    service === 'slack' ? connectionId : IntegrationProviderId.join(Number(connectionId)),
  provider: async ({service, connectionId}, _args, {dataLoader}) =>
    service === 'slack'
      ? null
      : ((await dataLoader.get('integrationProviders').load(Number(connectionId))) ?? null)
}

export default ChatConnection
