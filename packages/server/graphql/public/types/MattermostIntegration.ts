import loadMattermostLinkedChannelIds from '../../../integrations/mattermost/loadMattermostLinkedChannelIds'
import type {MattermostIntegrationResolvers} from '../resolverTypes'

export type MattermostIntegrationSource = {
  teamId: string
  userId: string
}

const MattermostIntegration: MattermostIntegrationResolvers = {
  linkedChannels: ({teamId}, _args, {dataLoader}) =>
    loadMattermostLinkedChannelIds(dataLoader, teamId)
}

export default MattermostIntegration
