import type {UpdateIntegrationPayloadResolvers} from '../resolverTypes'

export type UpdateIntegrationPayloadSource = {
  integrationId: number
  userId: string
}

const UpdateIntegrationPayload: UpdateIntegrationPayloadResolvers = {
  integration: ({integrationId}, _args, {dataLoader}) => {
    return dataLoader.get('integrations').loadNonNull(integrationId)
  },
  user: ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default UpdateIntegrationPayload
