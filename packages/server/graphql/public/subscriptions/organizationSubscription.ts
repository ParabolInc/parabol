import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId, isAuthenticated} from '../../../utils/authorization'
import getPubSub from '../../../utils/getPubSub'
import {broadcastSubscription} from '../broadcastSubscription'
import type {SubscriptionResolvers} from '../resolverTypes'

const organizationSubscription: SubscriptionResolvers['organizationSubscription'] = {
  subscribe: async (_source, _args, context) => {
    const {authToken} = context
    // AUTH
    if (!isAuthenticated(authToken)) {
      throw new GraphQLError('Not authenticated', {extensions: {code: 'UNAUTHENTICATED'}})
    }
    const viewerId = getUserId(authToken)
    const pg = getKysely()

    const organizationUsers = await pg
      .selectFrom('OrganizationUser')
      .select('orgId')
      .where('userId', '=', viewerId)
      .where('removedAt', 'is', null)
      .execute()
    const orgIds = organizationUsers.map(({orgId}) => orgId)

    // RESOLUTION
    const channelNames = orgIds.map((id) => `${SubscriptionChannel.ORGANIZATION}.${id}`)
    const iter = await getPubSub().subscribe(channelNames)
    return broadcastSubscription(iter, context)
  }
}
export default organizationSubscription
