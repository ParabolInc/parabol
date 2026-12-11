import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import deleteConflictingIntegratedTask from '../../../postgres/queries/deleteConflictingIntegratedTask'
import type {Integrationproviderserviceenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const changeTaskTeam: MutationResolvers['changeTaskTeam'] = async (
  _source,
  {taskId, teamId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const viewerId = getUserId(authToken)
  const task = await dataLoader.get('tasks').load(taskId)
  if (!task) {
    throw new GraphQLError('Task not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const {tags, teamId: oldTeamId} = task
  const [oldTeamMembers, newTeamMembers] = await Promise.all([
    dataLoader.get('teamMembersByTeamId').load(oldTeamId),
    dataLoader.get('teamMembersByTeamId').load(teamId)
  ])
  if (task.userId && !newTeamMembers.some(({userId}) => userId === task.userId)) {
    throw new GraphQLError('The task’s assignee is not on that team', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  // RESOLUTION

  const {integration} = task
  let viewerSourceTeamAuth: {id: number; service: Integrationproviderserviceenum} | null = null
  if (integration) {
    // The task might have been pushed by someone else for viewer (`userId !== accessUserId`).
    // In that case we still try to use the viewer's target team authentication, but fall back to the
    // accessUser's in case it is present for the target team.
    const targetTeamAuthKey = {teamId, userId: viewerId}
    const authKeys = [
      {teamId: task.teamId, userId: viewerId},
      targetTeamAuthKey,
      {teamId, userId: integration.accessUserId}
    ]
    const [sourceTeamAuth, targetTeamAuth, accessUsersTargetTeamAuth] =
      task.integration?.service === 'jira'
        ? await Promise.all(authKeys.map((key) => dataLoader.get('freshAtlassianAuth').load(key)))
        : task.integration?.service === 'github'
          ? await Promise.all(authKeys.map((key) => dataLoader.get('githubAuth').load(key)))
          : authKeys.map(() => null)

    if (!targetTeamAuth && !sourceTeamAuth && !accessUsersTargetTeamAuth) {
      throw new GraphQLError('No valid integration found', {extensions: {code: 'NOT_FOUND'}})
    }

    // Transfer integration to target team
    if (task.integration) {
      if (sourceTeamAuth && !targetTeamAuth) {
        viewerSourceTeamAuth = sourceTeamAuth
        integration.accessUserId = viewerId
      } else if (targetTeamAuth) {
        // in case the task was pushed by someone else before
        integration.accessUserId = viewerId
      }
      // else the task might also be integrated and the accessUser has the integration set up for the target team, do nothing in that case
    }
  }

  // If there is a task with the same integration hash in the new team, then delete it first.
  // This is done so there are no duplicates and also solves the issue of the conflicting task being
  // private or archived.
  const deletedTask = await pg.transaction().execute(async (trx) => {
    if (viewerSourceTeamAuth) {
      // the viewer has no login on the new team, so the one that reaches this issue goes to work there too
      const {id: integrationId, service} = viewerSourceTeamAuth
      await trx
        .insertInto('IntegrationAssignment')
        .values({integrationId, userId: viewerId, service, teamId})
        .onConflict((oc) =>
          oc.columns(['userId', 'service', 'teamId']).doUpdateSet({integrationId})
        )
        .execute()
    }
    const deleted = task.integrationHash
      ? await deleteConflictingIntegratedTask(
          {teamId, integrationHash: task.integrationHash, taskId},
          trx
        )
      : undefined
    await trx
      .updateTable('Task')
      .set({
        teamId,
        integration: integration ? JSON.stringify(integration) : null
      })
      .where('id', '=', taskId)
      .executeTakeFirst()
    return deleted
  })

  if (viewerSourceTeamAuth) dataLoader.clearAll('integrations')
  if (deletedTask) {
    const isPrivate = task.tags.includes('private')
    const data = {task}
    newTeamMembers.forEach(({userId}) => {
      if (!isPrivate || userId === task.userId) {
        publish(SubscriptionChannel.TASK, userId, 'DeleteTaskPayload', data, subOptions)
      }
    })
  }
  dataLoader.clearAll('tasks')
  const isPrivate = tags.includes('private')
  const data = {taskId}
  const teamMembers = oldTeamMembers.concat(newTeamMembers)
  teamMembers.forEach(({userId}) => {
    if (!isPrivate || userId === task.userId) {
      publish(SubscriptionChannel.TASK, userId, 'ChangeTaskTeamPayload', data, subOptions)
    }
  })
  return data
}

export default changeTaskTeam
