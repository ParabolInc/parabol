import getKysely from '../getKysely'

/** Disconnects logins for good: their tokens and places go, and the rows stay so reports can count past connections */
const removeIntegrations = async (integrationIds: readonly number[]) => {
  if (integrationIds.length === 0) return
  await getKysely()
    .with('removedAssignments', (qc) =>
      qc.deleteFrom('IntegrationAssignment').where('integrationId', 'in', integrationIds)
    )
    .with('removedRepoAccess', (qc) =>
      qc.deleteFrom('IntegrationRepoAccess').where('integrationId', 'in', integrationIds)
    )
    .updateTable('Integration')
    .set({
      isActive: false,
      isDefault: false,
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
