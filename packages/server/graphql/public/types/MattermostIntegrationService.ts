import loadMattermostLinkedChannelIds from '../../../integrations/mattermost/loadMattermostLinkedChannelIds'
import type {MattermostIntegrationServiceResolvers} from '../resolverTypes'

const MattermostIntegrationService: MattermostIntegrationServiceResolvers = {
  linkedChannelIds: ({teamId}, _args, {dataLoader}) =>
    loadMattermostLinkedChannelIds(dataLoader, teamId)
}

export default MattermostIntegrationService
