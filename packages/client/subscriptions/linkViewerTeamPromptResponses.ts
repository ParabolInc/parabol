import type {SharedUpdater} from '../types/relayMutations'
import getSubscriptionKey from '../utils/relay/getSubscriptionKey'

interface TeamPromptResponseFields {
  userId: string
  sharedAt: string | null
}

interface TeamPromptResponsesTeamPayload {
  meeting: {responses: TeamPromptResponseFields[]}
  responses?: TeamPromptResponseFields[]
  teamPromptResponse?: TeamPromptResponseFields
}

const linkViewerTeamPromptResponses: SharedUpdater<TeamPromptResponsesTeamPayload> = (
  payload,
  {atmosphere}
) => {
  const meeting = payload.getLinkedRecord('meeting')
  if (!meeting) return
  const meetingSubKey = getSubscriptionKey('MeetingSubscription', {meetingId: meeting.getDataID()})
  if (atmosphere.isSubscribed(meetingSubKey)) return
  const linkedResponses = meeting.getLinkedRecords('responses')
  if (!linkedResponses) return
  const answers = payload.getLinkedRecords('responses') ?? [
    payload.getLinkedRecord('teamPromptResponse')
  ]
  const linkedIds = new Set(linkedResponses.map((response) => response.getDataID()))
  const newViewerResponses = answers.filter(
    (response) =>
      response?.getValue('userId') === atmosphere.viewerId && !linkedIds.has(response.getDataID())
  )
  if (newViewerResponses.length === 0) return
  meeting.setLinkedRecords([...linkedResponses, ...newViewerResponses], 'responses')
}

export default linkViewerTeamPromptResponses
