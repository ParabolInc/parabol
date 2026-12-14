import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const removePushSubscription: MutationResolvers['removePushSubscription'] = async (
  _source,
  {endpoint},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // RESOLUTION
  await getKysely()
    .deleteFrom('PushSubscription')
    .where('userId', '=', viewerId)
    .where('endpoint', '=', endpoint)
    .execute()
  dataLoader.get('pushSubscriptionsByUserId').clear(viewerId)
  return {userId: viewerId}
}

export default removePushSubscription
