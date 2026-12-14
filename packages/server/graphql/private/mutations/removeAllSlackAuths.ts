import getKysely from '../../../postgres/getKysely'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import type {MutationResolvers} from '../resolverTypes'

const removeAllSlackAuths: MutationResolvers['removeAllSlackAuths'] = async () => {
  // RESOLUTION
  const slackIntegrations = await getKysely()
    .selectFrom('Integration')
    .select('id')
    .where('service', '=', 'slack')
    .where('isActive', '=', true)
    .execute()
  await removeIntegrations(slackIntegrations.map(({id}) => id))
  const data = {
    slackAuthRes: JSON.stringify(slackIntegrations),
    slackNotificationRes: JSON.stringify([])
  }
  return data
}

export default removeAllSlackAuths
