import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import SUPPORT_STAFF_CHANNEL from '../../../support/SUPPORT_STAFF_CHANNEL'
import getPubSub from '../../../utils/getPubSub'
import {broadcastSubscription} from '../broadcastSubscription'
import type {SubscriptionResolvers} from '../resolverTypes'

const supportSubscription: SubscriptionResolvers['supportSubscription'] = {
  subscribe: async (_source, _args, context) => {
    const iterator = await getPubSub().subscribe([
      `${SubscriptionChannel.SUPPORT}.${SUPPORT_STAFF_CHANNEL}`
    ])
    return broadcastSubscription(iterator, context)
  }
}

export default supportSubscription
