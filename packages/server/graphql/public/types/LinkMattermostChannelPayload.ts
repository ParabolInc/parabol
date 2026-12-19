import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import type {LinkMattermostChannelPayloadResolvers} from '../resolverTypes'

export type LinkMattermostChannelPayloadSource = {
  teamId: string
  userId: string
}

const LinkMattermostChannelPayload: LinkMattermostChannelPayloadResolvers = {
  teamMember: ({teamId, userId}, _args, {dataLoader}) =>
    dataLoader.get('teamMembers').loadNonNull(toTeamMemberId(teamId, userId))
}

export default LinkMattermostChannelPayload
