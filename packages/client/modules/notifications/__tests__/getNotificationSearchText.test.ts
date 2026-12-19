import type {getNotificationFacets_notification$data} from '../../../__generated__/getNotificationFacets_notification.graphql'
import getNotificationSearchText from '../getNotificationSearchText'

const toNotificationData = (notification: object) =>
  notification as getNotificationFacets_notification$data

const sprintRetro = {name: 'Sprint 42 Retro', team: {id: 'team1', name: 'C Team'}}
const dailyStandup = {name: 'Daily Standup', team: {id: 'team1', name: 'C Team'}}

const searchTextCases: {
  type: string
  notification: object
  names: string[]
}[] = [
  {
    type: 'DISCUSSION_MENTIONED',
    notification: {
      __typename: 'NotifyDiscussionMentioned',
      author: {preferredName: 'Ana Lopez'},
      meeting: sprintRetro
    },
    names: ['Ana Lopez', 'Sprint 42 Retro', 'C Team']
  },
  {
    type: 'DISCUSSION_MENTIONED with no author',
    notification: {__typename: 'NotifyDiscussionMentioned', author: null, meeting: sprintRetro},
    names: ['Sprint 42 Retro', 'C Team']
  },
  {
    type: 'RESPONSE_MENTIONED',
    notification: {
      __typename: 'NotifyResponseMentioned',
      response: {user: {preferredName: 'Lee Park'}},
      meeting: dailyStandup
    },
    names: ['Lee Park', 'Daily Standup', 'C Team']
  },
  {
    type: 'RESPONSE_REPLIED with no author',
    notification: {__typename: 'NotifyResponseReplied', author: null, meeting: dailyStandup},
    names: ['Daily Standup', 'C Team']
  },
  {
    type: 'MEETING_STAGE_TIME_LIMIT_END',
    notification: {__typename: 'NotificationMeetingStageTimeLimitEnd', meeting: sprintRetro},
    names: ['Sprint 42 Retro', 'C Team']
  },
  {
    type: 'MEETING_AUTO_ENDED',
    notification: {__typename: 'NotifyMeetingAutoEnded', meeting: sprintRetro},
    names: ['Sprint 42 Retro', 'C Team']
  },
  {
    type: 'MEETING_ENDING_SOON',
    notification: {__typename: 'NotifyMeetingEndingSoon', meeting: sprintRetro},
    names: ['Sprint 42 Retro', 'C Team']
  },
  {
    type: 'TEAM_HEALTH_RESPONSE_DUE',
    notification: {__typename: 'NotifyTeamHealthResponseDue', meeting: sprintRetro},
    names: ['Sprint 42 Retro', 'C Team']
  },
  {
    type: 'TASK_INVOLVES',
    notification: {
      __typename: 'NotifyTaskInvolves',
      changeAuthor: {user: {preferredName: 'Sam Kim'}},
      team: {name: 'C Team'}
    },
    names: ['Sam Kim', 'C Team']
  },
  {
    type: 'KICKED_OUT',
    notification: {
      __typename: 'NotifyKickedOut',
      evictor: {preferredName: 'Dana Lee'},
      team: {name: 'Platform'}
    },
    names: ['Dana Lee', 'Platform']
  },
  {
    type: 'TEAM_ARCHIVED',
    notification: {__typename: 'NotifyTeamArchived', archivor: null, team: {name: 'Growth'}},
    names: ['Growth']
  },
  {
    type: 'TEAM_ARCHIVED with an archivor',
    notification: {
      __typename: 'NotifyTeamArchived',
      archivor: {preferredName: 'Dana Lee'},
      team: {name: 'Growth'}
    },
    names: ['Dana Lee', 'Growth']
  },
  {
    type: 'TEAM_INVITATION',
    notification: {
      __typename: 'NotificationTeamInvitation',
      invitation: {inviter: {preferredName: 'Ana Lopez'}},
      team: {name: 'Platform'}
    },
    names: ['Ana Lopez', 'Platform']
  },
  {
    type: 'PROMOTE_TO_BILLING_LEADER',
    notification: {__typename: 'NotifyPromoteToOrgLeader', organization: {name: 'Acme'}},
    names: ['Acme']
  },
  {
    type: 'PAYMENT_REJECTED',
    notification: {__typename: 'NotifyPaymentRejected', organization: {name: 'Acme'}},
    names: ['Acme']
  },
  {
    type: 'PROMPT_TO_JOIN_ORG',
    notification: {__typename: 'NotifyPromptToJoinOrg', activeDomain: 'acme.co'},
    names: ['acme.co']
  },
  {
    type: 'REQUEST_TO_JOIN_ORG with no name',
    notification: {__typename: 'NotifyRequestToJoinOrg', name: null, email: 'kai@acme.co'},
    names: ['kai@acme.co']
  },
  {
    type: 'REQUEST_TO_JOIN_ORG with a name',
    notification: {__typename: 'NotifyRequestToJoinOrg', name: 'Kai Ng', email: 'kai@acme.co'},
    names: ['Kai Ng', 'kai@acme.co']
  },
  {
    type: 'PAGE_ACCESS_GRANTED',
    notification: {
      __typename: 'NotifyPageAccessGranted',
      ownerName: 'Ana Lopez',
      page: {title: 'Roadmap'}
    },
    names: ['Ana Lopez', 'Roadmap']
  },
  {
    type: 'PAGE_ACCESS_REQUESTED with an untitled page',
    notification: {
      __typename: 'NotifyPageAccessRequested',
      name: 'Riley Chen',
      email: 'riley@acme.co',
      page: {title: ''}
    },
    names: ['Riley Chen', 'riley@acme.co']
  },
  {
    type: 'PAGE_ACCESS_REQUESTED with a titled page',
    notification: {
      __typename: 'NotifyPageAccessRequested',
      name: 'Riley Chen',
      email: 'riley@acme.co',
      page: {title: 'Roadmap'}
    },
    names: ['Riley Chen', 'riley@acme.co', 'Roadmap']
  },
  {
    type: 'PAGE_MENTIONED with an untitled page',
    notification: {
      __typename: 'NotifyPageMentioned',
      mentionAuthor: {preferredName: 'Ana Lopez'},
      page: {title: ''}
    },
    names: ['Ana Lopez']
  }
]

test.each(searchTextCases)('$type names $names', ({notification, names}) => {
  expect(getNotificationSearchText(toNotificationData(notification)).split('\n')).toEqual(names)
})

test('a Page mention is found by its author and its Page', () => {
  const pageMention = {
    __typename: 'NotifyPageMentioned',
    mentionAuthor: {preferredName: 'Ana Lopez'},
    page: {title: 'Roadmap'}
  }
  expect(getNotificationSearchText(toNotificationData(pageMention))).toBe('Ana Lopez\nRoadmap')
})

test('a type the page doesn’t show has no search text', () => {
  expect(getNotificationSearchText(toNotificationData({__typename: '%other'}))).toBe('')
})
