import {GraphQLError} from 'graphql'
import {isDeliverable} from '../../../notifications/notificationEventWays'
import setNotificationWayForEvents from '../../../notifications/setNotificationWayForEvents'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setNotificationWay: MutationResolvers['setNotificationWay'] = async (
  _source,
  {way, events, teamId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  const undeliverableEvent = events.find((event) => !isDeliverable(event, way))
  if (undeliverableEvent) {
    throw new GraphQLError(`${undeliverableEvent} cannot be sent by ${way}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  // RESOLUTION
  await setNotificationWayForEvents({userId: viewerId, teamId: teamId ?? null, way, events})
  dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
  dataLoader.get('notificationWays').clearAll()
  return {userId: viewerId}
}

export default setNotificationWay
