import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {DataLoaderWorker} from '../graphql/graphql'
import publishUnreadCount from '../notifications/publishUnreadCount'
import publish from '../utils/publish'

const publishAuthTokens = async (userIds: string[], dataLoader: DataLoaderWorker) => {
  dataLoader.clearAll(['teamMembers', 'teams'])
  await Promise.all(
    userIds.map(async (userId) => {
      const tms = await dataLoader.get('teamIdsByUserId').load(userId)
      publish(SubscriptionChannel.NOTIFICATION, userId, 'AuthTokenPayload', {tms})
    })
  )
  publishUnreadCount(userIds)
}

export default publishAuthTokens
