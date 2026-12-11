import IntegrationProviderId from '../../../../client/shared/gqlIds/IntegrationProviderId'
import type {ChatConnectionResolvers} from '../resolverTypes'

const ChatConnection: ChatConnectionResolvers = {
  connectionId: ({service, connectionId}) =>
    service === 'slack' ? connectionId : IntegrationProviderId.join(Number(connectionId))
}

export default ChatConnection
