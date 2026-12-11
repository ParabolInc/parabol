import setNotificationWayOnEveryTeam from '../../../notifications/setNotificationWayOnEveryTeam'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const toggleSummaryEmail: MutationResolvers['toggleSummaryEmail'] = async (
  _source,
  _args,
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // RESOLUTION
  const ways = await dataLoader
    .get('notificationWays')
    .load({userId: viewerId, teamId: null, event: 'meetingEnd'})
  await setNotificationWayOnEveryTeam(viewerId, 'meetingEnd', 'email', !ways.includes('email'))
  dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
  dataLoader.get('notificationWays').clearAll()

  return true as const
}

export default toggleSummaryEmail
