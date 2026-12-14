import type {RemoveIntegrationPayloadResolvers} from '../resolverTypes'

export type RemoveIntegrationPayloadSource = {
  userId: string
}

const RemoveIntegrationPayload: RemoveIntegrationPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default RemoveIntegrationPayload
