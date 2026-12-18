import '../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactElement, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import TimelineEventCompletedActionMeeting from '../TimelineEventCompletedActionMeeting'
import TimelineEventCompletedRetroMeeting from '../TimelineEventCompletedRetroMeeting'
import TimelineEventPokerComplete from '../TimelineEventPokerComplete'
import TimelineEventTeamHealthComplete from '../TimelineEventTeamHealthComplete'
import TimelineEventTeamPromptComplete from '../TimelineEventTeamPromptComplete'

let mockTimelineEvent: object

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_node: object, ref: object) => (ref === timelineEventRef ? mockTimelineEvent : ref)
}))
jest.mock('../TimelineEventCard', () => ({
  __esModule: true,
  default: ({
    children,
    iconName,
    IconSVG,
    title
  }: {
    children: ReactNode
    iconName?: string
    IconSVG?: ReactNode
    title: ReactNode
  }) => (
    <div data-icon-name={iconName} data-has-icon-svg={IconSVG ? 'true' : 'false'}>
      {title}
      {children}
    </div>
  )
}))
jest.mock('../StyledLink', () => ({
  __esModule: true,
  default: ({
    children,
    className,
    to,
    params = {}
  }: {
    children: ReactNode
    className?: string
    to: string
    params?: Record<string, string>
  }) => (
    <a
      className={className}
      href={to.replace(
        /\$(\w*)/g,
        (_match, paramName: string) => params[paramName || '_splat'] ?? ''
      )}
    >
      {children}
    </a>
  )
}))

const timelineEventRef = {
  ' $fragmentSpreads': {
    TimelineEventCompletedRetroMeeting_timelineEvent: true,
    TimelineEventCompletedActionMeeting_timelineEvent: true,
    TimelineEventTeamPromptComplete_timelineEvent: true,
    TimelineEventPokerComplete_timelineEvent: true,
    TimelineEventTeamHealthComplete_timelineEvent: true
  }
} as const

const team = {id: 'team1', name: 'Parabol', orgId: 'org1'}
const organizationWithMembership = {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}}
const organizationWithoutMembership = {id: 'org1', viewerOrganizationUser: null}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderMarkup = (card: ReactElement, timelineEvent: object) => {
  mockTimelineEvent = timelineEvent
  act(() => root.render(card))
  return container.innerHTML
}

describe('retro card', () => {
  const retroMeeting = {
    id: 'meeting1',
    name: 'Sprint Retro',
    reflectionCount: 12,
    topicCount: 1,
    commentCount: 3,
    taskCount: 1,
    summaryPageId: 'page:1234'
  }
  const card = <TimelineEventCompletedRetroMeeting timelineEvent={timelineEventRef} />

  test('unlocked', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...retroMeeting, locked: false, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="history" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Sprint Retro with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">12 reflections</span> and grouped them into <span class="font-semibold">1 topic</span>.<br>You added <span class="font-semibold">3 comments</span> and created <span class="font-semibold">1 task</span>.<br><a class="font-semibold" href="/meet/meeting1/discuss/1">See the discussion</a> in your meeting or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked without a summary Page', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...retroMeeting,
        summaryPageId: null,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toContain('href="/new-summary/meeting1"')
  })

  test('locked, viewer in the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...retroMeeting, locked: true, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="lock" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Sprint Retro with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">12 reflections</span> and grouped them into <span class="font-semibold">1 topic</span>.<br>You added <span class="font-semibold">3 comments</span> and created <span class="font-semibold">1 task</span>.<br><a class="font-semibold" href="/me/organizations/org1">Upgrade now</a> to get access to the summary and discussion</div></div>'
    )
  })

  test('locked, viewer outside the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...retroMeeting, locked: true, organization: organizationWithoutMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="history" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Sprint Retro with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">12 reflections</span> and grouped them into <span class="font-semibold">1 topic</span>.<br>You added <span class="font-semibold">3 comments</span> and created <span class="font-semibold">1 task</span>.<br></div></div>'
    )
  })
})

describe('check-in card', () => {
  const checkInMeeting = {
    id: 'meeting2',
    name: 'Weekly Check-in',
    createdAt: '2026-12-01T10:00:00',
    endedAt: '2026-12-01T11:30:00',
    agendaItemCount: 1,
    commentCount: 0,
    taskCount: 2,
    summaryPageId: 'page:1234'
  }
  const card = <TimelineEventCompletedActionMeeting timelineEvent={timelineEventRef} />

  test('unlocked', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...checkInMeeting, locked: false, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="change_history" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Weekly Check-in with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">It lasted 1 hour, 30 minutes and generated <span class="font-semibold">2 tasks</span>, <span class="font-semibold">1 agenda item</span> and <span class="font-semibold">0 comments.</span><br><a class="font-semibold" href="/meet/meeting2/agendaitems/1">See the discussion</a> in your meeting or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked without a summary Page', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...checkInMeeting,
        summaryPageId: null,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toContain('href="/new-summary/meeting2"')
  })

  test('locked, viewer in the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...checkInMeeting, locked: true, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="lock" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Weekly Check-in with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">It lasted 1 hour, 30 minutes and generated <span class="font-semibold">2 tasks</span>, <span class="font-semibold">1 agenda item</span> and <span class="font-semibold">0 comments.</span><br><a class="font-semibold" href="/me/organizations/org1">Upgrade now</a> to see the discussion in your meeting or review a summary</div></div>'
    )
  })

  test('locked, viewer outside the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...checkInMeeting, locked: true, organization: organizationWithoutMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="change_history" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Weekly Check-in with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">It lasted 1 hour, 30 minutes and generated <span class="font-semibold">2 tasks</span>, <span class="font-semibold">1 agenda item</span> and <span class="font-semibold">0 comments.</span><br></div></div>'
    )
  })
})

describe('standup card', () => {
  const standupMeeting = {
    id: 'meeting3',
    name: 'Daily Standup',
    responseCount: 1,
    commentCount: 4,
    taskCount: 0,
    summaryPageId: 'page:1234'
  }
  const card = <TimelineEventTeamPromptComplete timelineEvent={timelineEventRef} />

  test('unlocked', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...standupMeeting, locked: false, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="group_work" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Daily Standup with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">1 response</span>.<br>You all wrote <span class="font-semibold">4 replies</span> and assigned <span class="font-semibold">0 tasks</span>.<br><a class="font-semibold" href="/meet/meeting3/responses">See responses and discussions</a> or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked, with two responses and one reply and task', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...standupMeeting,
        responseCount: 2,
        commentCount: 1,
        taskCount: 1,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toBe(
      '<div data-icon-name="group_work" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Daily Standup with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">2 responses</span>.<br>You all wrote <span class="font-semibold">1 reply</span> and assigned <span class="font-semibold">1 task</span>.<br><a class="font-semibold" href="/meet/meeting3/responses">See responses and discussions</a> or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked without a summary Page', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...standupMeeting,
        summaryPageId: null,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toContain('href="/new-summary/meeting3"')
  })

  test('locked, viewer in the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...standupMeeting, locked: true, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="lock" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Daily Standup with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">1 response</span>.<br>You all wrote <span class="font-semibold">4 replies</span> and assigned <span class="font-semibold">0 tasks</span>.<br><a class="font-semibold" href="/me/organizations/org1">Upgrade now</a> to see responses and discussion or review a summary</div></div>'
    )
  })

  test('locked, viewer outside the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...standupMeeting, locked: true, organization: organizationWithoutMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="group_work" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Daily Standup with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team shared <span class="font-semibold">1 response</span>.<br>You all wrote <span class="font-semibold">4 replies</span> and assigned <span class="font-semibold">0 tasks</span>.<br></div></div>'
    )
  })
})

describe('poker card', () => {
  const pokerMeeting = {
    id: 'meeting4',
    name: 'Sprint Poker',
    storyCount: 1,
    commentCount: 0,
    phases: [],
    summaryPageId: 'page:1234'
  }
  const card = <TimelineEventPokerComplete timelineEvent={timelineEventRef} />

  test('unlocked', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...pokerMeeting, locked: false, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-has-icon-svg="true"><span class="font-semibold text-fg-primary text-sm">Sprint Poker with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">You voted on <span class="font-semibold">1 story</span> and added <span class="font-semibold">0 comments</span>.<br><a class="font-semibold" href="/meet/meeting4/estimate/1">See the estimates</a> in your meeting or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked, with two stories and one comment', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...pokerMeeting,
        storyCount: 2,
        commentCount: 1,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toBe(
      '<div data-has-icon-svg="true"><span class="font-semibold text-fg-primary text-sm">Sprint Poker with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">You voted on <span class="font-semibold">2 stories</span> and added <span class="font-semibold">1 comment</span>.<br><a class="font-semibold" href="/meet/meeting4/estimate/1">See the estimates</a> in your meeting or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked without a summary Page', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {
        ...pokerMeeting,
        summaryPageId: null,
        locked: false,
        organization: organizationWithMembership
      }
    })
    expect(markup).toContain('href="/new-summary/meeting4"')
  })

  test('locked, viewer in the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...pokerMeeting, locked: true, organization: organizationWithMembership}
    })
    expect(markup).toBe(
      '<div data-icon-name="lock" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Sprint Poker with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">You voted on <span class="font-semibold">1 story</span> and added <span class="font-semibold">0 comments</span>.<br><a class="font-semibold" href="/me/organizations/org1">Upgrade now</a> to get access to the estimates and summary</div></div>'
    )
  })

  test('locked, viewer outside the organization', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...pokerMeeting, locked: true, organization: organizationWithoutMembership}
    })
    expect(markup).toBe(
      '<div data-has-icon-svg="true"><span class="font-semibold text-fg-primary text-sm">Sprint Poker with Parabol Complete</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">You voted on <span class="font-semibold">1 story</span> and added <span class="font-semibold">0 comments</span>.<br></div></div>'
    )
  })
})

describe('team health card', () => {
  const teamHealthMeeting = {id: 'meeting5', name: 'Team Health', summaryPageId: 'page:1234'}
  const card = <TimelineEventTeamHealthComplete timelineEvent={timelineEventRef} />

  test('unlocked', () => {
    const markup = renderMarkup(card, {team, meeting: {...teamHealthMeeting, locked: false}})
    expect(markup).toBe(
      '<div data-icon-name="monitor_heart" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Team Health with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team checked in on how it’s doing.<br><a class="font-semibold" href="/meet/meeting5/result/1">See results</a> or <a class="font-semibold" href="/pages/1234">review a summary</a></div></div>'
    )
  })

  test('unlocked without a summary Page', () => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...teamHealthMeeting, summaryPageId: null, locked: false}
    })
    expect(markup).toContain('href="/new-summary/meeting5"')
  })

  test('locked', () => {
    const markup = renderMarkup(card, {team, meeting: {...teamHealthMeeting, locked: true}})
    expect(markup).toBe(
      '<div data-icon-name="lock" data-has-icon-svg="false"><span class="font-semibold text-fg-primary text-sm">Team Health with Parabol</span><div class="px-4 pb-4 text-sm min-[600px]:pl-14">Your team checked in on how it’s doing.<br></div></div>'
    )
  })
})

describe('a meeting Parabol ended', () => {
  const endedBySweep = {autoEndsAt: '2026-12-10T09:00:00', endedAt: '2026-12-10T09:05:00'}
  const endedByPersonBeforeItsDate = {
    autoEndsAt: '2026-12-11T09:00:00',
    endedAt: '2026-12-10T09:05:00'
  }
  const baseMeeting = {
    id: 'meeting6',
    name: 'Idle Meeting',
    createdAt: '2026-12-01T10:00:00',
    reflectionCount: 1,
    topicCount: 1,
    agendaItemCount: 1,
    responseCount: 1,
    storyCount: 1,
    commentCount: 0,
    taskCount: 0,
    summaryPageId: 'page:1234',
    locked: false,
    organization: organizationWithMembership
  }
  const cards = [
    ['retro', <TimelineEventCompletedRetroMeeting key='retro' timelineEvent={timelineEventRef} />],
    [
      'check-in',
      <TimelineEventCompletedActionMeeting key='check-in' timelineEvent={timelineEventRef} />
    ],
    ['standup', <TimelineEventTeamPromptComplete key='standup' timelineEvent={timelineEventRef} />],
    ['poker', <TimelineEventPokerComplete key='poker' timelineEvent={timelineEventRef} />],
    [
      'team health',
      <TimelineEventTeamHealthComplete key='team health' timelineEvent={timelineEventRef} />
    ]
  ] as const

  test.each(cards)('the %s card gives the reason, ahead of what happened', (_label, card) => {
    renderMarkup(card, {team, meeting: {...baseMeeting, ...endedBySweep}})
    const body = container.querySelector('.pb-4')!
    expect(body.firstElementChild!.textContent).toBe('Ended by Parabol because it had gone idle')
    expect(body.firstElementChild!.querySelector('img')!.getAttribute('alt')).toBe('')
    expect(body.textContent).not.toMatch(/lasted|\d+ (second|minute|hour|day|week|month|year)/)
  })

  test('the check-in card gives its totals, not how long the meeting lasted', () => {
    renderMarkup(cards[1][1], {team, meeting: {...baseMeeting, ...endedBySweep}})
    expect(container.querySelector('.pb-4')!.textContent).toContain(
      'Ended by Parabol because it had gone idleIt generated 0 tasks, 1 agenda item and 0 comments.'
    )
  })

  test.each(cards)('the %s card says nothing when a person ended it', (_label, card) => {
    const markup = renderMarkup(card, {
      team,
      meeting: {...baseMeeting, ...endedByPersonBeforeItsDate}
    })
    expect(markup).not.toContain('Parabol because')
    expect(container.querySelector('img')).toBeNull()
  })
})
