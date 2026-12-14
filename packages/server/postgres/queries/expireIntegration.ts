import {sql} from 'kysely'
import getKysely from '../getKysely'

/** The login keeps its default and its places, so reconnecting the same account puts everything back */
const expireIntegration = async (integrationId: number) => {
  await getKysely()
    .updateTable('Integration')
    .set({isActive: false, expiredAt: sql`now()`})
    .where('id', '=', integrationId)
    .where('isActive', '=', true)
    .execute()
}

export default expireIntegration
