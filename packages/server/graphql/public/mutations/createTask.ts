import {generateText} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import type {Insertable} from 'kysely'
import MeetingMemberId from 'parabol-client/shared/gqlIds/MeetingMemberId'
import {getAllNodesAttributesByType} from 'parabol-client/shared/tiptap/getAllNodesAttributesByType'
import {getTagsFromTipTapTask} from 'parabol-client/shared/tiptap/getTagsFromTipTapTask'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import dndNoise from 'parabol-client/utils/dndNoise'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import generateUID from '../../../generateUID'
import updatePrevUsedRepoIntegrationsCache from '../../../integrations/updatePrevUsedRepoIntegrationsCache'
import getRecipientsOnTeam from '../../../notifications/getRecipientsOnTeam'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import type {Task, TeamMember} from '../../../postgres/types/index.d'
import type {Notification} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import {convertToTipTap} from '../../../utils/convertToTipTap'
import publish from '../../../utils/publish'
import type {DataLoaderWorker} from '../../graphql'
import createIntegrationIssue from '../../mutations/helpers/createIntegrationIssue'
import getUsersToIgnore from '../../mutations/helpers/getUsersToIgnore'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {ResourceGrants} from '../ResourceGrants'
import type {MutationResolvers} from '../resolverTypes'
import getNextThreadSortOrder from './helpers/getNextThreadSortOrder'

const validateTaskMeetingId = async (
  meetingId: string | null | undefined,
  teamId: string,
  viewerId: string,
  dataLoader: DataLoaderWorker,
  resourceGrants: ResourceGrants | undefined
) => {
  if (!meetingId) return undefined
  const meetingMemberId = MeetingMemberId.join(meetingId, viewerId)
  const meetingMember = await dataLoader.get('meetingMembers').load(meetingMemberId)
  if (!meetingMember) return 'Viewer is not in meeting'
  if (meetingMember.teamId !== teamId) return 'Meeting teamId does not match task teamId'
  if (resourceGrants) {
    const meeting = await dataLoader.get('newMeetings').load(meetingId)
    if (!meeting || !(await resourceGrants.hasTeam(meeting.teamId))) {
      return 'Access token does not grant access to this meeting'
    }
  }
  return undefined
}

export const validateTaskUserIsTeamMember = async (
  userId: string | null | undefined,
  teamId: string,
  dataLoader: DataLoaderWorker
) => {
  if (!userId) return undefined
  const teamMemberId = toTeamMemberId(teamId, userId)
  const teamMember = await dataLoader.get('teamMembers').load(teamMemberId)
  return teamMember ? undefined : 'Invalid user ID'
}

const validateTaskDiscussionId = async (
  discussionId: string | null | undefined,
  teamId: string,
  meetingId: string | null | undefined,
  dataLoader: DataLoaderWorker
) => {
  if (!discussionId) return undefined
  const discussion = await dataLoader.get('discussions').load(discussionId)
  if (!discussion) return 'Invalid discussion'
  if (discussion.meetingId !== meetingId)
    return 'Discussion meetingId does not match task meetingId'
  if (discussion.teamId !== teamId) return 'Discussion teamId does not match task teamId'
  return undefined
}

const handleAddTaskNotifications = async (
  teamMembers: TeamMember[],
  task: Pick<Task, 'id' | 'content' | 'tags' | 'userId'>,
  viewerId: string,
  teamId: string,
  meetingId: string | undefined | null,
  subOptions: {operationId: string; mutatorId: string},
  dataLoader: DataLoaderWorker
) => {
  const {id: taskId, content, tags, userId} = task
  const usersIdsToIgnore = await getUsersToIgnore(meetingId)

  // Handle notifications
  const changeAuthorId = toTeamMemberId(teamId, viewerId)
  const notificationsToAdd = [] as Insertable<Notification>[]
  if (userId && viewerId !== userId && !usersIdsToIgnore.includes(userId)) {
    notificationsToAdd.push({
      id: generateUID(),
      type: 'TASK_INVOLVES' as const,
      involvement: 'ASSIGNEE' as const,
      taskId,
      changeAuthorId,
      teamId,
      userId
    })
  }

  const jsonContent = JSON.parse(content)
  const mentionedUserIds = getAllNodesAttributesByType<{id: string; label: string}>(
    jsonContent,
    'mention'
  )
    .map((mention) => mention.id)
    .filter(
      (mentionedUserId) =>
        mentionedUserId !== viewerId &&
        mentionedUserId !== userId &&
        !usersIdsToIgnore.includes(mentionedUserId)
    )
  const mentioneeIds = await getRecipientsOnTeam(mentionedUserIds, teamId, dataLoader)
  mentioneeIds.forEach((mentioneeId) => {
    notificationsToAdd.push({
      id: generateUID(),
      type: 'TASK_INVOLVES' as const,
      userId: mentioneeId,
      involvement: 'MENTIONEE',
      taskId,
      changeAuthorId,
      teamId
    })
  })

  const insertedNotifications = await insertAndPublishNotifications(
    notificationsToAdd,
    subOptions.mutatorId
  )
  const notificationIds = insertedNotifications.map(({id}) => id)
  const data = {taskId, notificationIds}

  insertedNotifications.forEach((notification) => {
    publish(
      SubscriptionChannel.NOTIFICATION,
      notification.userId,
      'CreateTaskPayload',
      data,
      subOptions
    )
  })

  const isPrivate = tags.includes('private')
  teamMembers.forEach((teamMember) => {
    if (!isPrivate || teamMember.userId === userId) {
      publish(SubscriptionChannel.TASK, teamMember.userId, 'CreateTaskPayload', data, subOptions)
    }
  })

  return notificationIds
}

const createTask: MutationResolvers['createTask'] = async (
  _source,
  {newTask, area: _area},
  context,
  info
) => {
  const {authToken, dataLoader, socketId: mutatorId, resourceGrants} = context
  const pg = getKysely()
  const operationId = dataLoader.share()
  const viewerId = getUserId(authToken)

  const {
    meetingId,
    discussionId,
    threadParentId,
    threadSortOrder,
    sortOrder,
    status,
    teamId,
    userId
  } = newTask
  const errors = await Promise.all([
    validateTaskDiscussionId(discussionId, teamId, meetingId, dataLoader),
    validateTaskMeetingId(meetingId, teamId, viewerId, dataLoader, resourceGrants),
    validateTaskUserIsTeamMember(userId, teamId, dataLoader)
  ])
  const firstError = errors.find(Boolean)
  if (firstError) {
    throw new GraphQLError(firstError as string, {extensions: {code: 'BAD_USER_INPUT'}})
  }

  const content = convertToTipTap(newTask.content)
  const plaintextContent = generateText(content, serverTipTapExtensions)

  // see if the task already exists
  const integrationRes = await createIntegrationIssue(
    newTask.integration,
    content,
    viewerId,
    teamId,
    context,
    info
  )
  if (integrationRes.error) {
    throw new GraphQLError(integrationRes.error.message, {
      extensions: {code: 'SERVICE_UNAVAILABLE'}
    })
  }

  // RESOLUTION
  const {integrationHash, integration, integrationRepoId, service} = integrationRes
  if (integrationRepoId && service) {
    updatePrevUsedRepoIntegrationsCache(service, integrationRepoId, {
      dataLoader,
      teamId,
      userId: viewerId,
      context,
      info
    })
  }
  const task = {
    id: generateUID(),
    content: JSON.stringify(content),
    plaintextContent,
    createdBy: viewerId,
    meetingId,
    sortOrder: sortOrder || dndNoise(),
    status,
    teamId,
    discussionId,
    integrationHash,
    integration: JSON.stringify(integration),
    threadSortOrder:
      threadSortOrder ??
      (discussionId ? await getNextThreadSortOrder(discussionId, threadParentId) : undefined),
    threadParentId: threadParentId ?? undefined,
    userId: userId || null,
    tags: getTagsFromTipTapTask(content)
  }
  const {id: taskId} = task
  const teamMembers = await dataLoader.get('teamMembersByTeamId').load(teamId)
  await pg.insertInto('Task').values(task).execute()
  if (meetingId) await touchMeetingActivity(dataLoader, meetingId)

  const notificationIds = await handleAddTaskNotifications(
    teamMembers,
    task,
    viewerId,
    teamId,
    meetingId,
    {
      operationId,
      mutatorId
    },
    dataLoader
  ).catch(() => [] as string[])

  return {taskId, notificationIds}
}

export default createTask
