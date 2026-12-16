import type {getNotificationFacets_notification$data} from '../../../__generated__/getNotificationFacets_notification.graphql'
import SHOWN_NOTIFICATION_TYPES from '../content/shownNotificationTypes'
import getNotificationScope, {type NotificationScope} from '../getNotificationScope'

const toNotificationData = (notification: object) =>
  notification as getNotificationFacets_notification$data

const cTeam = {id: 'team1', name: 'C Team'}
const platform = {id: 'team2', name: 'Platform'}
const acme = {id: 'org1', name: 'Acme'}
const sprintRetro = {name: 'Sprint 42 Retro', team: cTeam}
const cTeamScope: NotificationScope = {kind: 'team', option: cTeam}
const platformScope: NotificationScope = {kind: 'team', option: platform}
const acmeScope: NotificationScope = {kind: 'organization', option: acme}
const joinScope: NotificationScope = {kind: 'organization', option: null}

const scopeCases: {type: string; notification: object; scope: NotificationScope}[] = [
  {
    type: 'DISCUSSION_MENTIONED',
    notification: {__typename: 'NotifyDiscussionMentioned', author: null, meeting: sprintRetro},
    scope: cTeamScope
  },
  {
    type: 'RESPONSE_MENTIONED',
    notification: {
      __typename: 'NotifyResponseMentioned',
      response: {user: {preferredName: 'Lee Park'}},
      meeting: sprintRetro
    },
    scope: cTeamScope
  },
  {
    type: 'RESPONSE_REPLIED',
    notification: {__typename: 'NotifyResponseReplied', author: null, meeting: sprintRetro},
    scope: cTeamScope
  },
  {
    type: 'MEETING_STAGE_TIME_LIMIT_END',
    notification: {__typename: 'NotificationMeetingStageTimeLimitEnd', meeting: sprintRetro},
    scope: cTeamScope
  },
  {
    type: 'TEAM_HEALTH_RESPONSE_DUE',
    notification: {__typename: 'NotifyTeamHealthResponseDue', meeting: sprintRetro},
    scope: cTeamScope
  },
  {
    type: 'TASK_INVOLVES',
    notification: {
      __typename: 'NotifyTaskInvolves',
      changeAuthor: {user: {preferredName: 'Sam Kim'}},
      team: platform
    },
    scope: platformScope
  },
  {
    type: 'KICKED_OUT',
    notification: {
      __typename: 'NotifyKickedOut',
      evictor: {preferredName: 'Dana Lee'},
      team: platform
    },
    scope: platformScope
  },
  {
    type: 'TEAM_ARCHIVED',
    notification: {__typename: 'NotifyTeamArchived', archivor: null, team: platform},
    scope: platformScope
  },
  {
    type: 'TEAM_INVITATION',
    notification: {
      __typename: 'NotificationTeamInvitation',
      invitation: {inviter: {preferredName: 'Ana Lopez'}},
      team: platform
    },
    scope: platformScope
  },
  {
    type: 'PROMOTE_TO_BILLING_LEADER',
    notification: {__typename: 'NotifyPromoteToOrgLeader', organization: acme},
    scope: acmeScope
  },
  {
    type: 'PAYMENT_REJECTED',
    notification: {__typename: 'NotifyPaymentRejected', organization: acme},
    scope: acmeScope
  },
  {
    type: 'PROMPT_TO_JOIN_ORG',
    notification: {__typename: 'NotifyPromptToJoinOrg', activeDomain: 'acme.co'},
    scope: joinScope
  },
  {
    type: 'REQUEST_TO_JOIN_ORG',
    notification: {__typename: 'NotifyRequestToJoinOrg', name: 'Kai Ng', email: 'kai@acme.co'},
    scope: joinScope
  },
  {
    type: 'PAGE_ACCESS_GRANTED',
    notification: {
      __typename: 'NotifyPageAccessGranted',
      ownerName: 'Ana Lopez',
      page: {id: 'page:7', title: 'Roadmap', isSyncedBlock: false}
    },
    scope: {kind: 'page', option: {id: 'page:7', name: 'Roadmap'}}
  },
  {
    type: 'PAGE_ACCESS_REQUESTED',
    notification: {
      __typename: 'NotifyPageAccessRequested',
      name: 'Riley Chen',
      email: 'riley@acme.co',
      page: {id: 'page:9', title: '', isSyncedBlock: false}
    },
    scope: {kind: 'page', option: {id: 'page:9', name: '<Untitled>'}}
  },
  {
    type: 'PAGE_MENTIONED',
    notification: {
      __typename: 'NotifyPageMentioned',
      mentionAuthor: {preferredName: 'Ana Lopez'},
      page: {id: 'page:7', title: 'Roadmap', isSyncedBlock: false}
    },
    scope: {kind: 'page', option: {id: 'page:7', name: 'Roadmap'}}
  }
]

test.each(scopeCases)('$type is about $scope.kind', ({notification, scope}) => {
  expect(getNotificationScope(toNotificationData(notification))).toEqual(scope)
})

test('has one row for every type the Inbox shows', () => {
  expect(new Set(scopeCases.map(({type}) => type))).toEqual(SHOWN_NOTIFICATION_TYPES)
  expect(scopeCases).toHaveLength(SHOWN_NOTIFICATION_TYPES.size)
})

test.each(['NotifyPageAccessGranted', 'NotifyPageAccessRequested', 'NotifyPageMentioned'])(
  '%s names an untitled synced block Synced block',
  (typename) => {
    const notification = {
      __typename: typename,
      page: {id: 'page:9', title: '', isSyncedBlock: true}
    }
    expect(getNotificationScope(toNotificationData(notification))).toEqual({
      kind: 'page',
      option: {id: 'page:9', name: 'Synced block'}
    })
  }
)

test('a Page mention files under its Page', () => {
  const pageMention = {
    __typename: 'NotifyPageMentioned',
    mentionAuthor: {preferredName: 'Ana Lopez'},
    page: {id: 'page1', title: 'Roadmap', isSyncedBlock: false}
  }
  expect(getNotificationScope(toNotificationData(pageMention))).toEqual({
    kind: 'page',
    option: {id: 'page1', name: 'Roadmap'}
  })
})

test('a type the page doesn’t show has no scope', () => {
  expect(getNotificationScope(toNotificationData({__typename: '%other'}))).toBeNull()
})
