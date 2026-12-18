import {generateText, type JSONContent} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import {getAllNodesAttributesByType} from '../../../../client/shared/tiptap/getAllNodesAttributesByType'
import {serverTipTapExtensions} from '../../../../client/shared/tiptap/serverTipTapExtensions'
import generateUID from '../../../generateUID'
import getRecipientsOnTeam from '../../../notifications/getRecipientsOnTeam'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import type {Discussion} from '../../../postgres/types'
import {getUserId} from '../../../utils/authorization'
import {convertToTipTap} from '../../../utils/convertToTipTap'
import publish from '../../../utils/publish'
import type {DataLoaderWorker} from '../../graphql'
import {IntegrationNotifier} from '../../mutations/helpers/notifications/IntegrationNotifier'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'
import getNextThreadSortOrder from './helpers/getNextThreadSortOrder'

const getMentionNotifications = async (
  jsonContent: JSONContent,
  viewerId: string,
  discussion: Discussion,
  commentId: string,
  meetingId: string,
  dataLoader: DataLoaderWorker
) => {
  const subjectUserId =
    discussion.discussionTopicType === 'teamPromptResponse'
      ? TeamMemberId.split(discussion.discussionTopicId).userId
      : null

  const mentionedUserIds = getAllNodesAttributesByType<{id: string; label: string}>(
    jsonContent,
    'mention'
  )
    .map((mention) => mention.id)
    .filter((mentionedUserId) => ![viewerId, subjectUserId].includes(mentionedUserId))
  const recipientIds = await getRecipientsOnTeam(mentionedUserIds, discussion.teamId, dataLoader)
  return recipientIds.map((recipientId) => ({
    id: generateUID(),
    type: 'DISCUSSION_MENTIONED' as const,
    userId: recipientId,
    meetingId: meetingId,
    authorId: viewerId,
    commentId,
    discussionId: discussion.id
  }))
}

const addComment: MutationResolvers['addComment'] = async (
  _source,
  {comment},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const {discussionId, threadSortOrder, isAnonymous, threadParentId} = comment
  const discussion = await dataLoader.get('discussions').load(discussionId)
  if (!discussion) {
    throw new GraphQLError('Invalid discussion thread', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {meetingId} = discussion
  if (!meetingId) {
    throw new GraphQLError('Discussion does not take place in a meeting', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  // VALIDATION
  const content = convertToTipTap(comment.content)
  const plaintextContent = generateText(content, serverTipTapExtensions)

  const commentId = generateUID()
  await getKysely()
    .insertInto('Comment')
    .values({
      id: commentId,
      content,
      isAnonymous: isAnonymous ?? undefined,
      plaintextContent: plaintextContent.slice(0, 2000),
      createdBy: viewerId,
      threadSortOrder:
        threadSortOrder ?? (await getNextThreadSortOrder(discussionId, threadParentId)),
      threadParentId,
      discussionId
    })
    .returning('id')
    .execute()
  await touchMeetingActivity(dataLoader, meetingId)

  if (discussion.discussionTopicType === 'teamPromptResponse') {
    const {userId: responseUserId} = TeamMemberId.split(discussion.discussionTopicId)

    const shouldNotifyResponseAuthor =
      responseUserId !== viewerId &&
      (await getRecipientsOnTeam([responseUserId], discussion.teamId, dataLoader)).length > 0
    if (shouldNotifyResponseAuthor) {
      const notification = {
        id: generateUID(),
        type: 'RESPONSE_REPLIED' as const,
        userId: responseUserId,
        meetingId: meetingId,
        authorId: viewerId,
        commentId
      }

      await insertAndPublishNotifications([notification], mutatorId)

      IntegrationNotifier.sendNotificationToUser?.(dataLoader, notification, notification.userId)
    }
  }

  const notificationsToAdd = await getMentionNotifications(
    content,
    viewerId,
    discussion,
    commentId,
    meetingId,
    dataLoader
  )
  await insertAndPublishNotifications(notificationsToAdd, mutatorId)

  const data = {commentId, meetingId}
  publish(SubscriptionChannel.MEETING, meetingId, 'AddCommentPayload', data, subOptions)
  return data
}

export default addComment
