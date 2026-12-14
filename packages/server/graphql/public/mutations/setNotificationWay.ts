import {GraphQLError} from 'graphql'
import {isDeliverable} from '../../../notifications/notificationEventWays'
import setNotificationWayForEvent from '../../../notifications/setNotificationWay'
import setNotificationWayForEvents from '../../../notifications/setNotificationWayForEvents'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setNotificationWay: MutationResolvers['setNotificationWay'] = async (
  _source,
  {way, events, event, isOn, teamId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  const isOneEvent = !!event && typeof isOn === 'boolean'
  if (isOneEvent === !!events) {
    throw new GraphQLError('Give events, or event and isOn, not both', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const undeliverableEvent = [...(events ?? []), ...(event ? [event] : [])].find(
    (changedEvent) => !isDeliverable(changedEvent, way)
  )
  if (undeliverableEvent) {
    throw new GraphQLError(`${undeliverableEvent} cannot be sent by ${way}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  // RESOLUTION
  const choice = {userId: viewerId, teamId: teamId ?? null, way}
  if (events) {
    await setNotificationWayForEvents({...choice, events})
  } else if (event && typeof isOn === 'boolean') {
    await setNotificationWayForEvent({...choice, event, isOn})
  }
  dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
  dataLoader.get('notificationWays').clearAll()
  return {userId: viewerId}
}

export default setNotificationWay
