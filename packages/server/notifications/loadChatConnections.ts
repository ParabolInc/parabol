import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import {isNotifierService} from '../integrations/platform/notifierRegistry'
import type {IntegrationAuth} from '../postgres/types'

export type ChatConnection = IntegrationAuth

/** A user's chat tools: each Slack workspace they connected and each webhook they turned on, in the order they first connected them */
const loadChatConnections = async (
  dataLoader: DataLoaderInstance,
  userId: string
): Promise<ChatConnection[]> => {
  const integrationAuths = await dataLoader.get('integrationAuthsByUserId').load(userId)
  return integrationAuths
    .filter(({service}) => isNotifierService(service))
    .sort((authA, authB) => authA.id - authB.id)
}

export default loadChatConnections
