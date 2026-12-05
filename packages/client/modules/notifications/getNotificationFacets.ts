import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {getNotificationFacets_notification$key} from '../../__generated__/getNotificationFacets_notification.graphql'

export interface NotificationFacets {
  meetingTeamId: string | null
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
            team {
              id
            }
          }
        }
        ... on NotifyTeamHealthResponseDue {
          meeting {
            team {
              id
            }
          }
        }
        ... on NotifyDiscussionMentioned {
          meeting {
            team {
              id
            }
          }
        }
        ... on NotifyResponseMentioned {
          meeting {
            team {
              id
            }
          }
        }
        ... on NotifyResponseReplied {
          meeting {
            team {
              id
            }
          }
        }
      }
    `,
    notificationRef
  )
  switch (notification.__typename) {
    case 'NotificationMeetingStageTimeLimitEnd':
    case 'NotifyTeamHealthResponseDue':
    case 'NotifyDiscussionMentioned':
    case 'NotifyResponseMentioned':
    case 'NotifyResponseReplied':
      return {meetingTeamId: notification.meeting.team.id}
    default:
      return {meetingTeamId: null}
  }
}

export default getNotificationFacets
