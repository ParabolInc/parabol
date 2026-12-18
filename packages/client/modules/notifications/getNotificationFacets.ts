import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {getNotificationFacets_notification$key} from '../../__generated__/getNotificationFacets_notification.graphql'
import getNotificationBurstCandidate, {
  type NotificationBurstCandidate
} from './getNotificationBurstCandidate'
import getNotificationScope, {type NotificationScope} from './getNotificationScope'
import getNotificationSearchText from './getNotificationSearchText'

export interface NotificationFacets {
  meetingTeamId: string | null
  searchText: string
  scope: NotificationScope | null
  burstCandidate: NotificationBurstCandidate | null
}

const getNotificationFacets = (
  notificationRef: getNotificationFacets_notification$key
): NotificationFacets => {
  const notification = readInlineData(
    graphql`
      fragment getNotificationFacets_notification on Notification @inline {
        __typename
        ... on NotificationMeetingStageTimeLimitEnd {
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyMeetingAutoEnded {
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyMeetingEndingSoon {
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyTeamHealthResponseDue {
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyDiscussionMentioned {
          author {
            preferredName
          }
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyResponseMentioned {
          response {
            user {
              preferredName
            }
          }
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyResponseReplied {
          author {
            preferredName
          }
          meeting {
            name
            team {
              id
              name
            }
          }
        }
        ... on NotifyTaskInvolves {
          changeAuthor {
            user {
              preferredName
            }
          }
          team {
            id
            name
          }
        }
        ... on NotifyKickedOut {
          evictor {
            id
            preferredName
          }
          organization {
            id
            name
          }
          team {
            id
            name
          }
        }
        ... on NotifyTeamArchived {
          archivor {
            preferredName
          }
          team {
            id
            name
          }
        }
        ... on NotificationTeamInvitation {
          invitation {
            inviter {
              preferredName
            }
          }
          team {
            id
            name
          }
        }
        ... on NotifyPromoteToOrgLeader {
          organization {
            id
            name
          }
        }
        ... on NotifyPaymentRejected {
          organization {
            id
            name
          }
        }
        ... on NotifyPromptToJoinOrg {
          activeDomain
        }
        ... on NotifyRequestToJoinOrg {
          name
          email
        }
        ... on NotifyPageAccessGranted {
          ownerName
          page {
            id
            title
            isSyncedBlock
          }
        }
        ... on NotifyPageAccessRequested {
          name
          email
          page {
            id
            title
            isSyncedBlock
          }
        }
        ... on NotifyPageMentioned {
          mentionAuthor: author {
            preferredName
          }
          page {
            id
            title
            isSyncedBlock
          }
        }
      }
    `,
    notificationRef
  )
  const searchText = getNotificationSearchText(notification)
  const scope = getNotificationScope(notification)
  const burstCandidate = getNotificationBurstCandidate(notification)
  switch (notification.__typename) {
    case 'NotificationMeetingStageTimeLimitEnd':
    case 'NotifyMeetingAutoEnded':
    case 'NotifyMeetingEndingSoon':
    case 'NotifyTeamHealthResponseDue':
    case 'NotifyDiscussionMentioned':
    case 'NotifyResponseMentioned':
    case 'NotifyResponseReplied':
      return {meetingTeamId: notification.meeting.team.id, searchText, scope, burstCandidate}
    default:
      return {meetingTeamId: null, searchText, scope, burstCandidate}
  }
}

export default getNotificationFacets
