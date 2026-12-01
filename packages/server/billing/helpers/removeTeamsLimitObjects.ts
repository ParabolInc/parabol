import type {DataLoaderWorker} from '../../graphql/graphql'
import updateNotification from '../../graphql/public/mutations/helpers/updateNotification'
import getKysely from '../../postgres/getKysely'

const removeTeamsLimitObjects = async (orgId: string, dataLoader: DataLoaderWorker) => {
  const operationId = dataLoader.share()
  const subOptions = {operationId}

  const removeNotificationTypes = ['TEAMS_LIMIT_EXCEEDED', 'TEAMS_LIMIT_REMINDER'] as const
  const pg = getKysely()

  const updateNotificationsChanges = await pg
    .updateTable('Notification')
    .set({status: 'CLICKED'})
    .where('orgId', '=', orgId)
    .where('type', 'in', removeNotificationTypes)
    .returning(['id', 'userId'])
    .execute()

  updateNotificationsChanges?.forEach((change) => {
    updateNotification(change, subOptions)
  })
}

export default removeTeamsLimitObjects
