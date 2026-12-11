import getKysely from '../getKysely'
import type {Integration} from '../types'

/**
 * Makes a login the one used everywhere no other login is assigned. Nothing moves: the previous default is assigned
 * the organizations it was serving, so only the places the user joins later go to the new default
 */
const makeIntegrationDefault = async (
  integration: Pick<Integration, 'id' | 'userId' | 'service'>,
  orgIds: readonly string[]
) => {
  const {id: integrationId, userId, service} = integration
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      const previousDefault = await trx
        .selectFrom('Integration')
        .select('id')
        .where('userId', '=', userId)
        .where('service', '=', service)
        .where('isDefault', '=', true)
        .where('isActive', '=', true)
        .where('id', '!=', integrationId)
        .forUpdate()
        .executeTakeFirst()
      if (previousDefault) {
        if (orgIds.length > 0) {
          await trx
            .insertInto('IntegrationAssignment')
            .values(
              orgIds.map((orgId) => ({integrationId: previousDefault.id, userId, service, orgId}))
            )
            .onConflict((oc) => oc.columns(['userId', 'service', 'orgId']).doNothing())
            .execute()
        }
        await trx
          .updateTable('Integration')
          .set({isDefault: false})
          .where('id', '=', previousDefault.id)
          .execute()
      }
      await trx
        .updateTable('Integration')
        .set({isDefault: true})
        .where('id', '=', integrationId)
        .execute()
    })
}

export default makeIntegrationDefault
