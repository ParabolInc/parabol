import type {JSONContent} from '@tiptap/core'
import generateUID from '../../../../generateUID'
import getRecipientsOnTeam from '../../../../notifications/getRecipientsOnTeam'
import insertAndPublishNotifications from '../../../../notifications/insertAndPublishNotifications'
import type {TeamPromptResponse} from '../../../../postgres/types'
import type {DataLoaderWorker} from '../../../graphql'

const getMentionedUserIdsFromContent = (content: JSONContent): string[] => {
  if (content.type === 'mention' && content.attrs?.id) {
    return [content.attrs.id]
  }

  if (!content.content) {
    return []
  }

  return content.content.flatMap(getMentionedUserIdsFromContent)
}

const createTeamPromptMentionNotifications = async (
  oldResponse: TeamPromptResponse | undefined,
  newResponse: TeamPromptResponse,
  {
    teamId,
    dataLoader,
    mutatorId
  }: {teamId: string; dataLoader: DataLoaderWorker; mutatorId?: string}
) => {
  // Get mentions from previous and new content.
  const newResponseMentions = getMentionedUserIdsFromContent(newResponse.content)
  const oldResponseMentions = oldResponse ? getMentionedUserIdsFromContent(oldResponse.content) : []

  // Create notifications that should be added.
  const addedMentions = newResponseMentions.filter(
    (mention) => !oldResponseMentions.includes(mention) && newResponse.userId !== mention
  )

  if (addedMentions.length === 0) {
    return []
  }

  const recipientIds = await getRecipientsOnTeam(addedMentions, teamId, dataLoader)
  const notificationsToAdd = recipientIds.map((recipientId) => ({
    id: generateUID(),
    type: 'RESPONSE_MENTIONED' as const,
    userId: recipientId,
    responseId: newResponse.id,
    meetingId: newResponse.meetingId
  }))

  await insertAndPublishNotifications(notificationsToAdd, mutatorId)
  return notificationsToAdd
}

export default createTeamPromptMentionNotifications
