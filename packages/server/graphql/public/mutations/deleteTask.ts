import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import publishUnreadCount from '../../../notifications/publishUnreadCount'
import getKysely from '../../../postgres/getKysely'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const deleteTask: MutationResolvers['deleteTask'] = async (
  _source,
  {taskId},
  {dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  // AUTH
  const task = await dataLoader.get('tasks').load(taskId)
  if (!task) {
    throw new GraphQLError('Task not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const {teamId} = task
  // RESOLUTION
  const teamMembers = await dataLoader.get('teamMembersByTeamId').load(teamId)
  const subscribedUserIds = teamMembers.map(({userId}) => userId)
  const removedNotifications = await pg.transaction().execute(async (trx) => {
    const taskNotifications = await trx
      .deleteFrom('Notification')
      .where('taskId', '=', taskId)
      .returning('userId')
      .execute()
    await trx.deleteFrom('Task').where('id', '=', taskId).execute()
    return taskNotifications
  })
  const {tags, userId: taskUserId} = task

  const data = {task}
  const isPrivate = tags.includes('private')
  subscribedUserIds.forEach((userId) => {
    if (!isPrivate || userId === taskUserId) {
      publish(SubscriptionChannel.TASK, userId, 'DeleteTaskPayload', data, subOptions)
    }
  })
  publishUnreadCount(
    removedNotifications.map(({userId}) => userId),
    mutatorId
  )
  return data
}

export default deleteTask
