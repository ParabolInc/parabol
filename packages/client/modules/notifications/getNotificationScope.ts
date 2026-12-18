import type {getNotificationFacets_notification$data} from '../../__generated__/getNotificationFacets_notification.graphql'
import getPageDisplayTitle from '../pages/getPageDisplayTitle'
import type {ScopeKind, ScopeOption} from './scope/ScopeFilterValue'

export interface NotificationScope {
  kind: ScopeKind
  option: ScopeOption | null
}

const toScopeOption = ({id, name}: ScopeOption): ScopeOption => ({id, name})

const getNotificationScope = (
  notification: getNotificationFacets_notification$data
): NotificationScope | null => {
  switch (notification.__typename) {
    case 'NotificationMeetingStageTimeLimitEnd':
    case 'NotifyMeetingAutoEnded':
    case 'NotifyMeetingEndingSoon':
    case 'NotifyTeamHealthResponseDue':
    case 'NotifyDiscussionMentioned':
    case 'NotifyResponseMentioned':
    case 'NotifyResponseReplied':
      return {kind: 'team', option: toScopeOption(notification.meeting.team)}
    case 'NotifyTaskInvolves':
    case 'NotifyKickedOut':
    case 'NotifyTeamArchived':
    case 'NotificationTeamInvitation':
      return {kind: 'team', option: toScopeOption(notification.team)}
    case 'NotifyPromoteToOrgLeader':
    case 'NotifyPaymentRejected':
      return {kind: 'organization', option: toScopeOption(notification.organization)}
    case 'NotifyPromptToJoinOrg':
    case 'NotifyRequestToJoinOrg':
      return {kind: 'organization', option: null}
    case 'NotifyPageAccessGranted':
    case 'NotifyPageAccessRequested':
    case 'NotifyPageMentioned': {
      const {id, title, isSyncedBlock} = notification.page
      return {kind: 'page', option: {id, name: getPageDisplayTitle(title, isSyncedBlock)}}
    }
    default:
      return null
  }
}

export default getNotificationScope
