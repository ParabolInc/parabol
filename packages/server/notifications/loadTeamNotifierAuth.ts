import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import type {TeamMemberIntegrationAuth} from '../postgres/types'
import type {ChatService} from './notificationEventWays'

interface TeamMemberService {
  dataLoader: DataLoaderInstance
  teamId: string
  userId: string
  service: ChatService
}

/**
 * The login a person's chat tool posts with for a team: the one their channel for the team names,
 * or their default for its organization. Null when the tool posts nowhere for the team on their behalf
 */
const loadTeamNotifierAuth = async ({
  dataLoader,
  teamId,
  userId,
  service
}: TeamMemberService): Promise<TeamMemberIntegrationAuth | null> => {
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const memberChannel = teamChannels.find(
    (channel) => channel.userId === userId && channel.service === service
  )
  if (!memberChannel) return null
  const integrationAuth = await dataLoader.get('integrationAuths').load(memberChannel.integrationId)
  return integrationAuth ? {...integrationAuth, teamId} : null
}

export default loadTeamNotifierAuth
