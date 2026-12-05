import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {getNotificationFacets_notification$key} from '../../__generated__/getNotificationFacets_notification.graphql'
import getNotificationSearchText from './getNotificationSearchText'

export interface NotificationFacets {
  meetingTeamId: string | null
  searchText: string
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
            name
          }
        }
        ... on NotifyKickedOut {
          evictor {
            preferredName
          }
          team {
            name
          }
        }
        ... on NotifyTeamArchived {
          archivor {
            preferredName
          }
          team {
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
            name
          }
        }
        ... on NotifyPromoteToOrgLeader {
          organization {
            name
          }
        }
        ... on NotifyPaymentRejected {
          organization {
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
            title
          }
        }
        ... on NotifyPageAccessRequested {
          name
          email
          page {
            title
          }
        }
      }
    `,
    notificationRef
  )
  const searchText = getNotificationSearchText(notification)
  switch (notification.__typename) {
    case 'NotificationMeetingStageTimeLimitEnd':
    case 'NotifyTeamHealthResponseDue':
    case 'NotifyDiscussionMentioned':
    case 'NotifyResponseMentioned':
    case 'NotifyResponseReplied':
      return {meetingTeamId: notification.meeting.team.id, searchText}
    default:
      return {meetingTeamId: null, searchText}
  }
}

export default getNotificationFacets
