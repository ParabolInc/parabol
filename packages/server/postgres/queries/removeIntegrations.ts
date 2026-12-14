import getKysely from '../getKysely'

/**
 * Disconnects logins for good: their tokens go, and the rows and their places stay so reports can count past connections.
 * A chat tool's login forgets each channel chosen with it
 */
const removeIntegrations = async (integrationIds: readonly number[]) => {
  if (integrationIds.length === 0) return
  await getKysely()
    .with('removedRepoAccess', (qc) =>
      qc.deleteFrom('IntegrationRepoAccess').where('integrationId', 'in', integrationIds)
    )
    .with('removedChannels', (qc) =>
      qc.deleteFrom('NotificationChannel').where('integrationId', 'in', integrationIds)
    )
    .updateTable('Integration')
    .set({
      isActive: false,
      accessToken: null,
      refreshToken: null,
      accessTokenSecret: null,
      meta: null,
      expiredAt: null
    })
    .where('id', 'in', integrationIds)
    .execute()
}

export default removeIntegrations
