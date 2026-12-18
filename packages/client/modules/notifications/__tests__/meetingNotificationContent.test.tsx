import DiscussionMentionedContent from '../content/DiscussionMentionedContent'
import MeetingAutoEndedContent from '../content/MeetingAutoEndedContent'
import MeetingEndingSoonContent from '../content/MeetingEndingSoonContent'
import MeetingStageTimeLimitEndContent from '../content/MeetingStageTimeLimitEndContent'
import ResponseMentionedContent from '../content/ResponseMentionedContent'
import ResponseRepliedContent from '../content/ResponseRepliedContent'
import TaskInvolvesContent from '../content/TaskInvolvesContent'
import TeamHealthResponseDueContent from '../content/TeamHealthResponseDueContent'
import {captureNotificationContent} from './captureNotificationContent'

let mockFragmentData: object
const mockNavigate = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockFragmentData
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))
jest.mock('../../../utils/meetings/fromStageIdToUrl', () => ({
  __esModule: true,
  default: () => '/meet/meeting1/discuss/1'
}))

const endingSoonMeeting = {
  id: 'idle1',
  name: 'Sprint 12 Retro',
  autoEndsAt: '2027-01-17T12:00:00',
  team: {name: 'C Team'}
}

test.each([
  [
    'a meeting that will end on its own',
    {meetingCount: 1, meeting: endingSoonMeeting},
    {
      messageText:
        'Sprint 12 Retro on C Team will end on Jan 17, 2027 unless someone does something in it. Opening it isn’t enough.',
      boldTexts: ['Sprint 12 Retro'],
      place: 'C Team',
      action: {label: 'Go to meeting', href: '/meet/idle1'}
    }
  ],
  [
    'several meetings that will end on their own',
    {meetingCount: 3, meeting: endingSoonMeeting},
    {
      messageText:
        'Sprint 12 Retro and 2 other meetings on C Team will end on Jan 17, 2027 unless someone does something in them. Opening them isn’t enough.',
      place: 'C Team',
      action: {label: 'See your meetings', href: '/meetings'}
    }
  ],
  [
    'one other meeting that will end on its own',
    {meetingCount: 2, meeting: endingSoonMeeting},
    {
      messageText:
        'Sprint 12 Retro and 1 other meeting on C Team will end on Jan 17, 2027 unless someone does something in them. Opening them isn’t enough.'
    }
  ],
  [
    'a meeting that has had activity since',
    {meetingCount: 1, meeting: {...endingSoonMeeting, autoEndsAt: null}},
    {
      messageText: 'Sprint 12 Retro had activity, so it will stay open.',
      action: {label: 'Go to meeting', href: '/meet/idle1'}
    }
  ],
  [
    'several meetings, the named one having had activity since',
    {meetingCount: 3, meeting: {...endingSoonMeeting, autoEndsAt: null}},
    {
      messageText:
        'Sprint 12 Retro had activity, so it will stay open. The 2 other meetings in this notice may still end.',
      action: {label: 'See your meetings', href: '/meetings'}
    }
  ]
])('the ending-soon notice for %s', (_name, fragmentData, expected) => {
  mockFragmentData = fragmentData
  const {content, messageText, boldTexts} = captureNotificationContent((render) => (
    <MeetingEndingSoonContent notification={{} as never}>{render}</MeetingEndingSoonContent>
  ))
  expect({...content, messageText, boldTexts}).toMatchObject(expected)
})

test('an ending-soon notice names no number of days and no month in the future', () => {
  mockFragmentData = {meetingCount: 1, meeting: endingSoonMeeting}
  const {messageText} = captureNotificationContent((render) => (
    <MeetingEndingSoonContent notification={{} as never}>{render}</MeetingEndingSoonContent>
  ))
  expect(messageText).not.toMatch(/\d+ days|next month|60|90/)
})

const autoEndedMeeting = {
  id: 'idle1',
  name: 'Sprint 12 Retro',
  summaryPageId: 'page:7',
  team: {name: 'C Team'}
}

test.each([
  [
    'a meeting that was ended',
    {meetingCount: 1, meeting: autoEndedMeeting},
    {
      messageText:
        'Parabol ended Sprint 12 Retro on C Team because it had gone idle. Its summary is filed under Meeting Summaries.',
      boldTexts: ['Sprint 12 Retro'],
      place: 'C Team',
      action: {label: 'Read the summary', onAct: expect.any(Function)}
    }
  ],
  [
    'several meetings that were ended',
    {meetingCount: 3, meeting: autoEndedMeeting},
    {
      messageText:
        'Parabol ended Sprint 12 Retro and 2 other meetings on C Team because they had gone idle. Their summaries are filed under Meeting Summaries.',
      action: {label: 'Read the summaries', onAct: expect.any(Function)}
    }
  ],
  [
    'one other meeting that was ended',
    {meetingCount: 2, meeting: autoEndedMeeting},
    {
      messageText:
        'Parabol ended Sprint 12 Retro and 1 other meeting on C Team because they had gone idle. Their summaries are filed under Meeting Summaries.'
    }
  ],
  [
    'a meeting whose summary page was never made',
    {meetingCount: 1, meeting: {...autoEndedMeeting, summaryPageId: null}},
    {
      messageText: 'Parabol ended Sprint 12 Retro on C Team because it had gone idle.',
      action: {label: 'Read the summary', onAct: expect.any(Function)}
    }
  ]
])('the auto-ended notice for %s', (_name, fragmentData, expected) => {
  mockFragmentData = fragmentData
  const {content, messageText, boldTexts} = captureNotificationContent((render) => (
    <MeetingAutoEndedContent notification={{} as never}>{render}</MeetingAutoEndedContent>
  ))
  expect({...content, messageText, boldTexts}).toMatchObject(expected)
})

test.each([
  ['one meeting', 1],
  ['several meetings', 5]
])(
  'an auto-ended notice for %s says nothing false about how long it was idle or what the end did',
  (_name, meetingCount) => {
    mockFragmentData = {meetingCount, meeting: autoEndedMeeting}
    const {messageText, content} = captureNotificationContent((render) => (
      <MeetingAutoEndedContent notification={{} as never}>{render}</MeetingAutoEndedContent>
    ))
    expect(messageText).not.toMatch(/\d+ days|\b60\b|\b90\b|month|year|archiv|clear|agenda|undo/i)
    expect(content.action).not.toBeNull()
  }
)

test.each([
  ['one meeting', 1],
  ['several meetings', 5]
])(
  'an auto-ended notice for %s does not claim nobody did anything in it',
  (_name, meetingCount) => {
    mockFragmentData = {meetingCount, meeting: autoEndedMeeting}
    const {messageText} = captureNotificationContent((render) => (
      <MeetingAutoEndedContent notification={{} as never}>{render}</MeetingAutoEndedContent>
    ))
    expect(messageText).not.toMatch(/nobody|no one|anything/i)
  }
)

test.each([
  ['the summary page', autoEndedMeeting, {to: '/pages/$pageSlug', params: {pageSlug: '7'}}],
  [
    'the summary route when the page was never made',
    {...autoEndedMeeting, summaryPageId: null},
    {to: '/new-summary/$meetingId', params: {meetingId: 'idle1'}}
  ]
])('the auto-ended notice opens %s through the shared summary link', (_name, meeting, expected) => {
  mockNavigate.mockClear()
  mockFragmentData = {meetingCount: 1, meeting}
  const {content} = captureNotificationContent((render) => (
    <MeetingAutoEndedContent notification={{} as never}>{render}</MeetingAutoEndedContent>
  ))
  if (!content.action || !('onAct' in content.action)) throw new Error('expected an onAct action')
  content.action.onAct(() => {})
  expect(mockNavigate).toHaveBeenCalledWith(expected)
})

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
