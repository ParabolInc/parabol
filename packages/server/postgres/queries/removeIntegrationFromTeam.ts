import getKysely from '../getKysely'
import removeIntegrations from './removeIntegrations'

/** Turns a webhook off for one team. The login goes with the last team that used it */
const removeIntegrationFromTeam = async (integrationId: number, teamId: string) => {
  const pg = getKysely()
  await pg
    .deleteFrom('IntegrationAssignment')
    .where('integrationId', '=', integrationId)
    .where('teamId', '=', teamId)
    .execute()
  const otherAssignment = await pg
    .selectFrom('IntegrationAssignment')
    .select('id')
    .where('integrationId', '=', integrationId)
    .limit(1)
    .executeTakeFirst()
  if (!otherAssignment) await removeIntegrations([integrationId])
}

export default removeIntegrationFromTeam
