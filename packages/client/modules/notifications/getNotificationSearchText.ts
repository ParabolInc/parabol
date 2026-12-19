import type {getNotificationFacets_notification$data} from '../../__generated__/getNotificationFacets_notification.graphql'

type SearchableName = string | null | undefined

const getMeetingNames = ({name, team}: {name: string; team: {name: string}}) => [name, team.name]

const getSearchableNames = (
  notification: getNotificationFacets_notification$data
): SearchableName[] => {
  switch (notification.__typename) {
    case 'NotifyDiscussionMentioned':
    case 'NotifyResponseReplied':
      return [notification.author?.preferredName, ...getMeetingNames(notification.meeting)]
    case 'NotifyResponseMentioned':
      return [notification.response.user.preferredName, ...getMeetingNames(notification.meeting)]
    case 'NotificationMeetingStageTimeLimitEnd':
    case 'NotifyMeetingAutoEnded':
    case 'NotifyMeetingEndingSoon':
    case 'NotifyTeamHealthResponseDue':
      return getMeetingNames(notification.meeting)
    case 'NotifyTaskInvolves':
      return [notification.changeAuthor.user.preferredName, notification.team.name]
    case 'NotifyKickedOut':
      return [notification.evictor.preferredName, notification.team.name]
    case 'NotifyTeamArchived':
      return [notification.archivor?.preferredName, notification.team.name]
    case 'NotificationTeamInvitation':
      return [notification.invitation.inviter.preferredName, notification.team.name]
    case 'NotifyPromoteToOrgLeader':
    case 'NotifyPaymentRejected':
      return [notification.organization.name]
    case 'NotifyPromptToJoinOrg':
      return [notification.activeDomain]
    case 'NotifyRequestToJoinOrg':
      return [notification.name, notification.email]
    case 'NotifyPageAccessGranted':
      return [notification.ownerName, notification.page.title]
    case 'NotifyPageAccessRequested':
      return [notification.name, notification.email, notification.page.title]
    case 'NotifyPageMentioned':
      return [notification.mentionAuthor.preferredName, notification.page.title]
    default:
      return []
  }
}

const getNotificationSearchText = (notification: getNotificationFacets_notification$data) =>
  getSearchableNames(notification)
    .filter((name): name is string => !!name)
    .join('\n')

export default getNotificationSearchText
