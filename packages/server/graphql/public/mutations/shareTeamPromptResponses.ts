import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import isEmptyTipTapDoc from '../../../../client/shared/tiptap/isEmptyTipTapDoc'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import {IntegrationNotifier} from '../../mutations/helpers/notifications/IntegrationNotifier'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'
import createTeamPromptMentionNotifications from './helpers/publishTeamPromptMentions'

const shareTeamPromptResponses: MutationResolvers['shareTeamPromptResponses'] = async (
  _source,
  {meetingId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const [meeting, viewerResponses] = await Promise.all([
    dataLoader.get('newMeetings').load(meetingId),
    dataLoader.get('teamPromptResponsesByMeetingIdAndUserId').load({meetingId, userId: viewerId})
  ])
  if (!meeting || meeting.meetingType !== 'teamPrompt')
    throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.endedAt)
    throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})
  const drafts = viewerResponses.filter(
    ({sharedAt, content}) => !sharedAt && !isEmptyTipTapDoc(content)
  )
  const hasSharedAnswer = viewerResponses.some(({sharedAt}) => !!sharedAt)
  if (drafts.length === 0 && !hasSharedAnswer) {
    throw new GraphQLError('Answer at least one prompt to share', {extensions: {code: 'CONFLICT'}})
  }
  const updatedRows =
    drafts.length > 0
      ? await getKysely()
          .updateTable('TeamPromptResponse')
          .set({sharedAt: sql`CURRENT_TIMESTAMP`})
          .where(
            'id',
            'in',
            drafts.map(({id}) => id)
          )
          .where('sharedAt', 'is', null)
          .returning('id')
          .execute()
      : []
  if (drafts.length > 0) dataLoader.clearAll('teamPromptResponses')
  const updatedIds = new Set(updatedRows.map(({id}) => id))
  const sharedResponses = drafts.filter(({id}) => updatedIds.has(id))
  if (sharedResponses.length > 0) {
    await touchMeetingActivity(dataLoader, meetingId)
    const notifications = (
      await Promise.all(
        sharedResponses.map((response) =>
          createTeamPromptMentionNotifications(undefined, response, {
            teamId: meeting.teamId,
            dataLoader,
            mutatorId
          })
        )
      )
    ).flat()
    notifications.forEach((notification) => {
      IntegrationNotifier.sendNotificationToUser?.(dataLoader, notification, notification.userId)
    })
    const isFirstShare = viewerResponses.every(({sharedAt}) => !sharedAt)
    if (isFirstShare) {
      IntegrationNotifier.standupResponseSubmitted(dataLoader, meetingId, meeting.teamId, viewerId)
    }
  }

  const data = {meetingId, userId: viewerId}
  publish(
    SubscriptionChannel.MEETING,
    meetingId,
    'ShareTeamPromptResponsesPayload',
    data,
    subOptions
  )
  if (sharedResponses.length > 0) {
    publish(
      SubscriptionChannel.TEAM,
      meeting.teamId,
      'ShareTeamPromptResponsesPayload',
      data,
      subOptions
    )
  }
  return data
}

export default shareTeamPromptResponses
