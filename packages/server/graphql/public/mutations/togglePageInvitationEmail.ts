import setNotificationWayOnEveryTeam from '../../../notifications/setNotificationWayOnEveryTeam'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const togglePageInvitationEmail: MutationResolvers['togglePageInvitationEmail'] = async (
  _source,
  _args,
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // RESOLUTION
  const ways = await dataLoader
    .get('notificationWays')
    .load({userId: viewerId, teamId: null, event: 'PAGE_SHARED'})
  await setNotificationWayOnEveryTeam(viewerId, 'PAGE_SHARED', 'email', !ways.includes('email'))
  dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
  dataLoader.get('notificationWays').clearAll()

  return true as const
}

export default togglePageInvitationEmail
