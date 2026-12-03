import DiscussionMentionedContent from '../content/DiscussionMentionedContent'
import MeetingStageTimeLimitEndContent from '../content/MeetingStageTimeLimitEndContent'
import ResponseMentionedContent from '../content/ResponseMentionedContent'
import ResponseRepliedContent from '../content/ResponseRepliedContent'
import SHOWN_NOTIFICATION_TYPES from '../content/shownNotificationTypes'
import TaskInvolvesContent from '../content/TaskInvolvesContent'
import TeamHealthResponseDueContent from '../content/TeamHealthResponseDueContent'
import {captureNotificationContent} from './captureNotificationContent'

let mockFragmentData: object

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockFragmentData
}))
jest.mock('../../../utils/meetings/fromStageIdToUrl', () => ({
  __esModule: true,
  default: () => '/meet/meeting1/discuss/1'
}))

test.each([
  [
    'a stage time limit',
    MeetingStageTimeLimitEndContent,
    {meeting: {id: 'meeting1', name: 'Sprint 42 Retro', team: {name: 'C Team'}}},
    {
      messageText: 'Your meeting Sprint 42 Retro with C Team is ready to move forward',
      boldTexts: ['Sprint 42 Retro', 'C Team'],
      place: 'C Team',
      action: {label: 'Go to meeting', href: '/meet/meeting1'},
      avatar: {kind: 'parabol'}
    }
  ],
  [
    'a Team Health reminder',
    TeamHealthResponseDueContent,
    {
      meeting: {
        id: 'health1',
        name: 'Team Health · November',
        scheduledEndTime: null,
        team: {name: 'C Team'}
      }
    },
    {
      messageText: 'Team Health · November for C Team closes soon',
      boldTexts: ['Team Health · November'],
      place: 'C Team',
      action: {label: 'Share your responses', href: '/meet/health1/respond'},
      avatar: {kind: 'parabol'}
    }
  ],
  [
    'an assigned task',
    TaskInvolvesContent,
    {
      involvement: 'ASSIGNEE',
      changeAuthor: {user: {preferredName: 'Sam Kim', picture: 'sam.png'}},
      team: {id: 'team1', name: 'C Team'},
      task: {id: 'task1', tags: []}
    },
    {
      messageText: 'Sam Kim assigned you a task on C Team',
      boldTexts: ['Sam Kim', 'C Team'],
      place: 'C Team',
      action: {label: 'Open C Team’s tasks', href: '/team/team1'},
      avatar: {kind: 'person', picture: 'sam.png'}
    }
  ],
  [
    'an archived task that mentions you',
    TaskInvolvesContent,
    {
      involvement: 'MENTIONEE',
      changeAuthor: {user: {preferredName: 'Sam Kim', picture: null}},
      team: {id: 'team1', name: 'C Team'},
      task: {id: 'task1', tags: ['archived']}
    },
    {
      messageText: 'Sam Kim mentioned you in a task on C Team',
      place: 'C Team',
      action: {label: 'Open C Team’s tasks', href: '/team/team1/archive'}
    }
  ],
  [
    'a deleted or private task',
    TaskInvolvesContent,
    {
      involvement: 'ASSIGNEE',
      changeAuthor: {user: {preferredName: 'Sam Kim', picture: null}},
      team: {id: 'team1', name: 'C Team'},
      task: null
    },
    {action: null}
  ],
  [
    'an anonymous discussion mention',
    DiscussionMentionedContent,
    {
      author: null,
      meeting: {id: 'meeting1', name: 'Sprint 42 Retro', team: {name: 'C Team'}},
      discussion: {stage: {__typename: 'DiscussPhaseStage', id: 'discuss1'}}
    },
    {
      messageText: 'Anonymous mentioned you in a discussion in Sprint 42 Retro',
      boldTexts: ['Anonymous', 'Sprint 42 Retro'],
      place: 'C Team',
      action: {label: 'Open discussion', href: '/meet/meeting1/discuss/1'},
      avatar: {kind: 'anonymous'}
    }
  ],
  [
    'a mention in a standup answer',
    ResponseMentionedContent,
    {
      response: {id: 'response1', user: {preferredName: 'Lee Park', picture: null}},
      meeting: {id: 'standup1', name: 'Daily Standup', team: {name: 'C Team'}}
    },
    {
      messageText: 'Lee Park mentioned you in their response in Daily Standup',
      action: {label: 'See their response', href: '/meet/standup1/responses?responseId=response1'}
    }
  ],
  [
    'an anonymous reply to your answer',
    ResponseRepliedContent,
    {
      author: null,
      response: {id: 'response1'},
      meeting: {id: 'standup1', name: 'Daily Standup', team: {name: 'C Team'}}
    },
    {
      messageText: 'Anonymous replied to your response in Daily Standup',
      avatar: {kind: 'anonymous'},
      action: {label: 'See the discussion', href: '/meet/standup1/responses?responseId=response1'}
    }
  ]
])('describes %s', (_caseName, ContentComponent, fixture, expectedContent) => {
  mockFragmentData = fixture
  const capturedNotification = captureNotificationContent((render) => (
    <ContentComponent notification={{} as never}>{render}</ContentComponent>
  ))
  expect({
    ...capturedNotification.content,
    messageText: capturedNotification.messageText,
    boldTexts: capturedNotification.boldTexts
  }).toMatchObject(expectedContent)
})

test('lists the types the page can show', () => {
  expect([...SHOWN_NOTIFICATION_TYPES].sort()).toEqual([
    'DISCUSSION_MENTIONED',
    'KICKED_OUT',
    'MEETING_STAGE_TIME_LIMIT_END',
    'PAGE_ACCESS_GRANTED',
    'PAGE_ACCESS_REQUESTED',
    'PAYMENT_REJECTED',
    'PROMOTE_TO_BILLING_LEADER',
    'PROMPT_TO_JOIN_ORG',
    'REQUEST_TO_JOIN_ORG',
    'RESPONSE_MENTIONED',
    'RESPONSE_REPLIED',
    'TASK_INVOLVES',
    'TEAM_ARCHIVED',
    'TEAM_HEALTH_RESPONSE_DUE',
    'TEAM_INVITATION'
  ])
})
