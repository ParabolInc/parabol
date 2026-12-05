import DiscussionMentionedContent from '../content/DiscussionMentionedContent'
import MeetingStageTimeLimitEndContent from '../content/MeetingStageTimeLimitEndContent'
import ResponseMentionedContent from '../content/ResponseMentionedContent'
import ResponseRepliedContent from '../content/ResponseRepliedContent'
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
        isViewerComplete: false,
        endedAt: null,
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
      task: {id: 'task1', tags: [], status: 'active'}
    },
    {
      messageText: 'Sam Kim assigned you a task on C Team',
      boldTexts: ['Sam Kim', 'C Team'],
      place: 'C Team',
      action: {
        label: 'Open C Team’s tasks',
        shortLabel: 'Open tasks',
        wrapLabel: true,
        href: '/team/team1/tasks'
      },
      resolvedLabel: undefined,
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
      task: {id: 'task1', tags: ['archived'], status: 'active'}
    },
    {
      messageText: 'Sam Kim mentioned you in a task on C Team',
      place: 'C Team',
      action: {
        label: 'Open C Team’s tasks',
        shortLabel: 'Open tasks',
        wrapLabel: true,
        href: '/team/team1/archive'
      }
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
    {action: null, resolvedLabel: undefined}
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

test('reads as marked done whoever marked it', () => {
  mockFragmentData = {
    involvement: 'ASSIGNEE',
    changeAuthor: {user: {preferredName: 'Sam Kim', picture: null}},
    team: {id: 'team1', name: 'C Team'},
    task: {id: 'task1', tags: [], status: 'done'}
  }
  const {content} = captureNotificationContent((render) => (
    <TaskInvolvesContent notification={{} as never}>{render}</TaskInvolvesContent>
  ))
  expect(content.resolvedLabel).toBe('Marked done')
  expect(content.action).toEqual({
    label: 'Open C Team’s tasks',
    shortLabel: 'Open tasks',
    wrapLabel: true,
    href: '/team/team1/tasks'
  })
})

test.each([
  ['stuck', [], undefined, '/team/team1/tasks'],
  ['future', [], undefined, '/team/team1/tasks'],
  ['done', ['archived'], 'Marked done', '/team/team1/archive']
])(
  'reads as marked done only once the task is done (%s, tags %j)',
  (status, tags, expectedResolvedLabel, expectedHref) => {
    mockFragmentData = {
      involvement: 'ASSIGNEE',
      changeAuthor: {user: {preferredName: 'Sam Kim', picture: null}},
      team: {id: 'team1', name: 'C Team'},
      task: {id: 'task1', tags, status}
    }
    const {content} = captureNotificationContent((render) => (
      <TaskInvolvesContent notification={{} as never}>{render}</TaskInvolvesContent>
    ))
    expect(content.resolvedLabel).toBe(expectedResolvedLabel)
    expect(content.action).toEqual({
      label: 'Open C Team’s tasks',
      shortLabel: 'Open tasks',
      wrapLabel: true,
      href: expectedHref
    })
  }
)

const teamHealthReminderMeeting = {
  id: 'm1',
  name: 'Team Health · November',
  scheduledEndTime: null,
  team: {name: 'C Team'}
}

const captureTeamHealthReminder = (meeting: object) => {
  mockFragmentData = {meeting: {...teamHealthReminderMeeting, ...meeting}}
  return captureNotificationContent((render) => (
    <TeamHealthResponseDueContent notification={{} as never}>{render}</TeamHealthResponseDueContent>
  ))
}

const captureTeamHealthContent = (cycleState: {
  isViewerComplete: boolean
  endedAt: string | null
}) => captureTeamHealthReminder(cycleState).content

test('an open Team Health the viewer has not finished keeps Share your responses', () => {
  const content = captureTeamHealthContent({isViewerComplete: false, endedAt: null})
  expect(content.action).toEqual({label: 'Share your responses', href: '/meet/m1/respond'})
  expect(content.resolvedLabel).toBeUndefined()
  expect(content.resolvedSentence).toBeUndefined()
})

test('reads as responded once the viewer answered every question', () => {
  const content = captureTeamHealthContent({isViewerComplete: true, endedAt: null})
  expect(content.resolvedLabel).toBe('Responded')
  expect(content.resolvedSentence).toBe('You’ve responded. Results show when it closes.')
})

test('a closed Team Health the viewer answered says only that they responded', () => {
  const content = captureTeamHealthContent({
    isViewerComplete: true,
    endedAt: '2026-12-04T17:00:00'
  })
  expect(content.resolvedLabel).toBe('Responded')
  expect(content.resolvedSentence).toBe('You’ve responded.')
})

test('a closed Team Health the viewer never answered links to its responses', () => {
  const content = captureTeamHealthContent({
    isViewerComplete: false,
    endedAt: '2026-12-04T17:00:00'
  })
  expect(content.action).toEqual({
    label: 'See Team Health responses',
    shortLabel: 'See Health responses',
    href: '/meet/m1/result/1'
  })
  expect(content.resolvedLabel).toBeUndefined()
  expect(content.resolvedSentence).toBeUndefined()
})

test('a closed reminder says when it closed', () => {
  const {messageText, boldTexts} = captureTeamHealthReminder({
    scheduledEndTime: '2026-12-08T17:00:00',
    isViewerComplete: false,
    endedAt: '2026-12-04T10:09:00'
  })
  expect(messageText).toBe('Team Health · November for C Team closed Fri 10:09 AM')
  expect(boldTexts).toEqual(['Team Health · November'])
})
