import {generateText} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import isEmptyTipTapDoc from '../../../../client/shared/tiptap/isEmptyTipTapDoc'
import {serverTipTapExtensions} from '../../../../client/shared/tiptap/serverTipTapExtensions'
import {isStandupResponseTooLong} from '../../../../client/shared/tiptap/standupResponseLength'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import {parseEditorDoc} from '../../../utils/convertToTipTap'
import publish from '../../../utils/publish'
import {IntegrationNotifier} from '../../mutations/helpers/notifications/IntegrationNotifier'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'
import createTeamPromptMentionNotifications from './helpers/publishTeamPromptMentions'

const EMPTY_DOC = JSON.stringify({type: 'doc', content: []})

const upsertTeamPromptResponse: MutationResolvers['upsertTeamPromptResponse'] = async (
  _source,
  {meetingId, promptId, content},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const [meeting, prompts, viewerResponses] = await Promise.all([
    dataLoader.get('newMeetings').load(meetingId),
    dataLoader.get('templatePromptsByMeetingId').load(meetingId),
    dataLoader.get('teamPromptResponsesByMeetingIdAndUserId').load({meetingId, userId: viewerId})
  ])
  if (!meeting || meeting.meetingType !== 'teamPrompt')
    throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.endedAt)
    throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})
  if (!prompts.some(({id}) => id === promptId)) {
    throw new GraphQLError('Prompt is not part of this meeting', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  const doc = parseEditorDoc(content)
  const isEmpty = isEmptyTipTapDoc(doc)
  const plaintextContent = generateText(doc, serverTipTapExtensions).trim()
  if (isStandupResponseTooLong(doc))
    throw new GraphQLError('Response is too long', {extensions: {code: 'BAD_USER_INPUT'}})

  const values = isEmpty
    ? {content: EMPTY_DOC, plaintextContent: ''}
    : {content: JSON.stringify(doc), plaintextContent}
  const {id: responseId} = await getKysely()
    .insertInto('TeamPromptResponse')
    .values({meetingId, userId: viewerId, promptId, sortOrder: 0, ...values})
    .onConflict((oc) =>
      oc.columns(['meetingId', 'userId', 'promptId']).doUpdateSet((eb) => ({
        content: eb.ref('excluded.content'),
        plaintextContent: eb.ref('excluded.plaintextContent'),
        sharedAt: isEmpty ? null : sql`"TeamPromptResponse"."sharedAt"`
      }))
    )
    .returning('id')
    .executeTakeFirstOrThrow()
  await touchMeetingActivity(dataLoader, meetingId)

  dataLoader.clearAll('teamPromptResponses')
  const newResponse = await dataLoader.get('teamPromptResponses').loadNonNull(responseId)
  const oldResponse = viewerResponses.find(({id}) => id === responseId)
  if (newResponse.sharedAt) {
    const notifications = await createTeamPromptMentionNotifications(oldResponse, newResponse, {
      teamId: meeting.teamId,
      dataLoader,
      mutatorId
    })
    notifications.forEach((notification) => {
      IntegrationNotifier.sendNotificationToUser?.(dataLoader, notification, notification.userId)
    })
  }

  const data = {meetingId, teamPromptResponseId: responseId}
  if (newResponse.sharedAt || oldResponse?.sharedAt) {
    publish(
      SubscriptionChannel.MEETING,
      meetingId,
      'UpsertTeamPromptResponsePayload',
      data,
      subOptions
    )
    const hasShareStateChanged = !!oldResponse?.sharedAt !== !!newResponse.sharedAt
    if (hasShareStateChanged) {
      publish(
        SubscriptionChannel.TEAM,
        meeting.teamId,
        'UpsertTeamPromptResponsePayload',
        data,
        subOptions
      )
    }
  }
  return data
}

export default upsertTeamPromptResponse
