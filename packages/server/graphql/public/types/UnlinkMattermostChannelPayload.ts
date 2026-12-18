import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import type {UnlinkMattermostChannelPayloadResolvers} from '../resolverTypes'

export type UnlinkMattermostChannelPayloadSource = {
  teamId: string
  userId: string
}

const UnlinkMattermostChannelPayload: UnlinkMattermostChannelPayloadResolvers = {
  teamMember: ({teamId, userId}, _args, {dataLoader}) =>
    dataLoader.get('teamMembers').loadNonNull(toTeamMemberId(teamId, userId))
}

export default UnlinkMattermostChannelPayload
