import getKysely from '../postgres/getKysely'

/**
 * A person who leaves a team stops posting for it with their own logins.
 * A webhook was made for the team's channel, so it keeps posting after whoever turned it on has left
 */
const removeLoginNotificationChannels = async (userIds: readonly string[], teamId: string) => {
  if (userIds.length === 0) return
  await getKysely()
    .deleteFrom('NotificationChannel')
    .where('userId', 'in', userIds)
    .where('teamId', '=', teamId)
    .where('integrationId', 'in', (eb) =>
      eb
        .selectFrom('Integration')
        .innerJoin('IntegrationProvider', 'IntegrationProvider.id', 'Integration.providerId')
        .select('Integration.id')
        .where('Integration.userId', 'in', userIds)
        .where('IntegrationProvider.authStrategy', '!=', 'webhook')
    )
    .execute()
}

export default removeLoginNotificationChannels
