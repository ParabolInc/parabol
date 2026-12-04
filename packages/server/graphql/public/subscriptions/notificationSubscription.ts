import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {getUserId, isAuthenticated} from '../../../utils/authorization'
import checkBlacklistJWT from '../../../utils/checkBlacklistJWT'
import getPubSub from '../../../utils/getPubSub'
import {broadcastSubscription} from '../broadcastSubscription'
import type {SubscriptionResolvers} from '../resolverTypes'

const notificationSubscription: SubscriptionResolvers['notificationSubscription'] = {
  subscribe: async (_source, _args, context) => {
    const {authToken} = context
    // AUTH
    if (!isAuthenticated(authToken)) {
      throw new GraphQLError('Not authenticated', {extensions: {code: 'UNAUTHENTICATED'}})
    }

    // RESOLUTION
    const viewerId = getUserId(authToken)
    const channelName = `${SubscriptionChannel.NOTIFICATION}.${viewerId}`

    const iter = await getPubSub().subscribe([channelName])
    // a session the cutoff left in force, like one issued with or after the caller's, isn't told it ended
    const isSessionStillValid = async (rootValue: Record<string, {fieldName: string}>) =>
      rootValue.notificationSubscription?.fieldName === 'InvalidateSessionsPayload' &&
      !(await checkBlacklistJWT(context.authToken, true))
    return broadcastSubscription(iter, context, isSessionStillValid)
  }
}
export default notificationSubscription
