import ms from 'ms'
import appOrigin from '../../../appOrigin'
import AuthToken from '../../../database/types/AuthToken'
import getMailManager from '../../../email/getMailManager'
import notificationSummaryCreator from '../../../email/notificationSummaryCreator'
import ServerEnvironment from '../../../email/ServerEnvironment'
import filterNotificationsByWay from '../../../notifications/filterNotificationsByWay'
import getKysely from '../../../postgres/getKysely'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {Logger} from '../../../utils/Logger'
import isValid from '../../isValid'
import type {MutationResolvers} from '../resolverTypes'

const DIGEST_EXCLUDED_TYPES = [
  'PAGE_MENTIONED',
  'MEETING_ENDING_SOON',
  'MEETING_AUTO_ENDED'
] as const

const sendBatchNotificationEmails: MutationResolvers['sendBatchNotificationEmails'] = async (
  _source,
  _args,
  context
) => {
  const pg = getKysely()
  // RESOLUTION
  // Note - this may be a lot of data one day. userNotifications is an array
  // of all the users who have not logged in within the last 24 hours and their
  // associated notifications.
  const now = Date.now()
  const yesterday = new Date(now - ms('1d'))
  const usersWithRecentUnread = await pg
    .selectFrom('Notification')
    .select('userId')
    .distinct()
    .where('createdAt', '>', yesterday)
    .where('status', '=', 'UNREAD')
    .where('type', 'not in', DIGEST_EXCLUDED_TYPES)
    .execute()

  // :TODO: (jmtaber129): Filter out team invitations for users who are already on the team.
  // :TODO: (jmtaber129): Filter out "stage timer" notifications if the meeting has already
  // progressed to the next stage.

  const {dataLoader} = context
  const users = (
    await dataLoader.get('users').loadMany(usersWithRecentUnread.map(({userId}) => userId))
  )
    .filter(isValid)
    .filter((user) => !user.isRemoved)

  // :TODO: (jmtaber129): Filter out users whose only notification is a team invitation

  const sentEmailsOrNull = await Promise.all(
    users.map(async (user) => {
      try {
        const {email, preferredName} = user
        const tms = await dataLoader.get('teamIdsByUserId').load(user.id)
        const visibleUnreadNotifications = await pg
          .selectFrom('Notification')
          .select(['id', 'type', 'involvement', 'userId', 'teamId', 'meetingId'])
          .where('userId', '=', user.id)
          .where('createdAt', '>', yesterday)
          .where('status', '=', 'UNREAD')
          .where('type', 'not in', DIGEST_EXCLUDED_TYPES)
          .where(isNotificationVisible(tms))
          .execute()
        const emailedNotifications = await filterNotificationsByWay(
          visibleUnreadNotifications,
          'email',
          dataLoader
        )
        const notificationCount = emailedNotifications.length
        if (notificationCount === 0) return null
        const authToken = new AuthToken({
          sub: user.id,
          tms,
          rol: 'impersonate'
        })
        const environment = new ServerEnvironment({...context, authToken})
        const {subject, html, body} = await notificationSummaryCreator({
          preferredName,
          notificationCount,
          notificationIds: emailedNotifications.map(({id}) => id),
          appOrigin,
          environment
        })
        const mailManager = await getMailManager()
        const isEmailSent = await mailManager.sendEmail({
          to: email,
          subject,
          body,
          html,
          tags: ['type:notificationSummary']
        })
        return isEmailSent ? email : null
      } catch (error) {
        Logger.error('sendBatchNotificationEmails: could not send the digest to a user', error, {
          userId: user.id
        })
        return null
      }
    })
  )
  return sentEmailsOrNull.filter(isValid)
}

export default sendBatchNotificationEmails
