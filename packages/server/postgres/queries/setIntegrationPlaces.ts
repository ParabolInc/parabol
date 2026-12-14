import getKysely from '../getKysely'
import type {Integration} from '../types'

/** Puts a login to use in exactly these organizations and teams. A place another login held moves to this one */
const setIntegrationPlaces = async (
  integration: Pick<Integration, 'id' | 'userId' | 'service'>,
  orgIds: readonly string[],
  teamIds: readonly string[]
) => {
  const {id: integrationId, userId, service} = integration
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx
        .deleteFrom('IntegrationAssignment')
        .where('integrationId', '=', integrationId)
        .execute()
      if (orgIds.length > 0) {
        await trx
          .insertInto('IntegrationAssignment')
          .values(orgIds.map((orgId) => ({integrationId, userId, service, orgId})))
          .onConflict((oc) =>
            oc.columns(['userId', 'service', 'orgId']).doUpdateSet({integrationId})
          )
          .execute()
      }
      if (teamIds.length > 0) {
        await trx
          .insertInto('IntegrationAssignment')
          .values(teamIds.map((teamId) => ({integrationId, userId, service, teamId})))
          .onConflict((oc) =>
            oc.columns(['userId', 'service', 'teamId']).doUpdateSet({integrationId})
          )
          .execute()
      }
    })
}

export default setIntegrationPlaces
