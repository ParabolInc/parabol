import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import type {Integrationproviderserviceenum} from '../../../postgres/types/pg'
import type {AddIntegrationPayloadResolvers} from '../resolverTypes'

export type AddIntegrationPayloadSource = {
  integrationId: number
  service: Integrationproviderserviceenum
  teamId: string | null
  userId: string
}

const AddIntegrationPayload: AddIntegrationPayloadResolvers = {
  integration: ({integrationId}, _args, {dataLoader}) => {
    return dataLoader.get('integrations').loadNonNull(integrationId)
  },
  teamMember: ({teamId, userId}, _args, {dataLoader}) => {
    if (!teamId) return null
    return dataLoader.get('teamMembers').loadNonNull(toTeamMemberId(teamId, userId))
  },
  user: async ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default AddIntegrationPayload
