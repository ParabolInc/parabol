import getKysely from '../getKysely'
import removeIntegrations from './removeIntegrations'

/** Stops a login being used on one team it was assigned to. The login goes with its last place, unless it is the default */
const removeIntegrationFromTeam = async (integrationId: number, teamId: string) => {
  const pg = getKysely()
  await pg
    .deleteFrom('IntegrationAssignment')
    .where('integrationId', '=', integrationId)
    .where('teamId', '=', teamId)
    .execute()
  const usedElsewhere = await pg
    .selectFrom('Integration')
    .select('id')
    .where('id', '=', integrationId)
    .where(({eb, or, exists, selectFrom}) =>
      or([
        eb('isDefault', '=', true),
        exists(
          selectFrom('IntegrationAssignment')
            .select('IntegrationAssignment.id')
            .where('IntegrationAssignment.integrationId', '=', integrationId)
        )
      ])
    )
    .executeTakeFirst()
  if (!usedElsewhere) await removeIntegrations([integrationId])
}

export default removeIntegrationFromTeam
