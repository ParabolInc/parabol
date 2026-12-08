import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, useSyncExternalStore} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery, UseMutationConfig} from 'react-relay'
import type {PastMeetingPaneQuery} from '../../../../__generated__/PastMeetingPaneQuery.graphql'
import type {MeetingTypeEnum} from '../../../../__generated__/SummarySheet_meeting.graphql'
import type {useArchiveTimelineEventMutation} from '../../../../__generated__/useArchiveTimelineEventMutation.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import centredPaneMessageClassName from '../../pane/centredPaneMessageClassName'
import paneActionsRowClassName from '../../pane/paneActionsRowClassName'
import PastMeetingPane from '../PastMeetingPane'

type ArchiveConfig = UseMutationConfig<useArchiveTimelineEventMutation>

const mockBreakpoint = {isWide: true}
const mockPane: {data: object; paneKey: string; listeners: Set<() => void>} = {
  data: {},
  paneKey: 'e1',
  listeners: new Set()
}
const mockArchive = jest.fn<void, [ArchiveConfig]>()
const mockEmit = jest.fn()

const mockSubscribeToPane = (onChange: () => void) => {
  mockPane.listeners.add(onChange)
  return () => mockPane.listeners.delete(onChange)
}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  usePreloadedQuery: () =>
    jest.requireActual('react').useSyncExternalStore(mockSubscribeToPane, () => mockPane.data)
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useArchiveTimelineEventMutation', () => ({
  __esModule: true,
  default: () => [mockArchive, false]
}))
jest.mock('../PastMeetingSummaryExcerptRoot', () => ({
  __esModule: true,
  default: ({timelineEventId}: {timelineEventId: string}) => (
    <span data-excerpt-for={timelineEventId} />
  )
}))
jest.mock('../../../../components/RetroMeetingRecap', () => ({
  __esModule: true,
  default: () => <span data-recap='retrospective' />
}))
jest.mock('../../../../components/CheckInMeetingRecap', () => ({
  __esModule: true,
  default: () => <span data-recap='action' />
}))
jest.mock('../../../../components/StandupMeetingRecap', () => ({
  __esModule: true,
  default: () => <span data-recap='teamPrompt' />
}))
jest.mock('../../../../components/PokerMeetingRecap', () => ({
  __esModule: true,
  default: () => <span data-recap='poker' />
}))
jest.mock('../../../../components/TeamHealthMeetingRecap', () => ({
  __esModule: true,
  default: () => <span data-recap='teamHealth' />
}))

const queryRef = {} as PreloadedQuery<PastMeetingPaneQuery>
const frozenNow = new Date('2026-12-07T09:00:00').getTime()

const recapAliasByType: Record<MeetingTypeEnum, string> = {
  retrospective: 'retroEvent',
  action: 'checkInEvent',
  teamPrompt: 'standupEvent',
  poker: 'pokerEvent',
  teamHealth: 'teamHealthEvent'
}

const retroSummaryPage = {
  id: 'page:7',
  title: 'Sprint 41 Retro summary',
  createdAt: '2026-11-19T16:00:00' as string | null,
  updatedAt: '2026-11-20T10:00:00',
  isDatabase: false,
  isSyncedBlock: false,
  team: {name: 'C Team'},
  ancestors: [],
  access: {viewer: 'owner' as string | null, public: null}
}

interface PastMeetingFixture {
  meetingType?: MeetingTypeEnum
  isActive?: boolean
  isTeamArchived?: boolean
  locked?: boolean
  canUpgrade?: boolean
  summaryPageId?: string | null
  summaryPage?: typeof retroSummaryPage | null
}

const makeTimelineEvent = ({
  meetingType = 'retrospective',
  isActive = true,
  isTeamArchived = false,
  locked = false,
  canUpgrade = true,
  summaryPageId = 'page:7',
  summaryPage = retroSummaryPage
}: PastMeetingFixture = {}) => {
  const meeting = {
    id: 'm1',
    name: 'Sprint 41 Retro',
    meetingType,
    endedAt: '2026-11-19T15:30:00',
    locked,
    summaryPageId,
    meetingMembers: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'].map((id) => ({id})),
    summaryPage
  }
  return {
    id: 'e1',
    createdAt: '2026-11-19T15:31:00',
    isActive,
    eventTeam: {id: 'team1', name: 'C Team', isArchived: isTeamArchived},
    organization: {
      id: 'org1',
      name: 'Acme',
      isPaid: true,
      unpaidMessageHTML: null,
      viewerOrganizationUser: canUpgrade ? {id: 'orgUser1'} : null
    },
    meeting,
    [recapAliasByType[meetingType]]: meetingType === 'teamHealth' ? {id: 'e1'} : {meeting}
  }
}

const PastMeetingPaneAtKey = () => {
  const paneKey = useSyncExternalStore(mockSubscribeToPane, () => mockPane.paneKey)
  return <PastMeetingPane key={paneKey} queryRef={queryRef} />
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
})

afterAll(async () => {
  jest.restoreAllMocks()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockBreakpoint.isWide = true
  mockPane.paneKey = 'e1'
  mockArchive.mockReset()
  mockEmit.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    destroyTestRouters()
    document.body.replaceChildren()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderPane = async (timelineEvent: object | null) => {
  mockPane.data = {viewer: {timelineEvent}}
  const router = createTestRouter({
    routes: {'/notifications/history': <PastMeetingPaneAtKey />},
    initialEntry: '/notifications/history'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const changePane = async (change: Partial<{data: object; paneKey: string}>) => {
  Object.assign(mockPane, change)
  await act(async () => {
    mockPane.listeners.forEach((notify) => notify())
    await sleep(10)
  })
}

const settleTimers = () => act(async () => sleep(30))

const heading = () => container.querySelector('h2')!
const subline = () => container.querySelector('h2 + p')!.textContent
const sectionLabels = () =>
  Array.from(container.querySelectorAll('section h3'), ({textContent}) => textContent)
const getSection = (label: string) =>
  Array.from(container.querySelectorAll('section')).find(
    (section) => section.querySelector('h3')!.textContent === label
  )!
const getLink = (name: string) =>
  Array.from(container.querySelectorAll('a')).find(({textContent}) => textContent === name)
const moreButton = () => container.querySelector<HTMLButtonElement>('button[aria-label="More"]')
const resolvedLine = () => container.querySelector<HTMLElement>('[role="status"]')

test('the open retro board: header, actions, what happened and the dated summary', async () => {
  await renderPane(makeTimelineEvent())
  expect(heading().textContent).toBe('Sprint 41 Retro with C Team')
  expect(subline()).toBe('Retrospective · Ended Nov 19 · 7 members')
  const openSummary = getLink('Open summary')!
  expect(openSummary.getAttribute('href')).toBe('/pages/7')
  expect(getLink('See the discussion')!.getAttribute('href')).toBe('/meet/m1/discuss/1')
  expect(moreButton()).not.toBeNull()
  expect(openSummary.parentElement!.className).toBe(paneActionsRowClassName)
  expect(sectionLabels()).toEqual(['What happened', 'Summary'])
  expect(
    getSection('What happened').querySelector('[data-recap]')!.getAttribute('data-recap')
  ).toBe('retrospective')
  expect(resolvedLine()).toBeNull()
})

test('the heading bolds the meeting name and the team name, as the Inbox headings bold theirs', async () => {
  await renderPane(makeTimelineEvent())
  expect(Array.from(heading().querySelectorAll('b'), ({textContent}) => textContent)).toEqual([
    'Sprint 41 Retro',
    'C Team'
  ])
  expect(heading().textContent).toBe('Sprint 41 Retro with C Team')
})

test('the summary is the real Page preview with no aside and a Created footer', async () => {
  await renderPane(makeTimelineEvent())
  const summarySection = getSection('Summary')
  expect(summarySection.querySelector('h4')!.textContent).toBe('Sprint 41 Retro summary')
  const [crumbRow, , footer] = Array.from(summarySection.querySelector('h3 + div')!.children)
  expect(crumbRow!.lastElementChild!.childElementCount).toBe(0)
  expect(footer!.textContent).toBe('Created Nov 19 · Open page')
  expect(footer!.querySelector('a')!.getAttribute('href')).toBe('/pages/sprint-41-retro-summary-7')
})

test('the summary card holds the excerpt of the summary Page, loaded by the event id', async () => {
  await renderPane(makeTimelineEvent())
  const [, cardBody] = Array.from(getSection('Summary').querySelector('h3 + div')!.children)
  expect(cardBody!.querySelector('[data-excerpt-for]')!.getAttribute('data-excerpt-for')).toBe('e1')
})

test('a summary Page the viewer can’t open loads no excerpt', async () => {
  await renderPane(
    makeTimelineEvent({summaryPage: {...retroSummaryPage, access: {viewer: null, public: null}}})
  )
  expect(container.querySelector('[data-excerpt-for]')).toBeNull()
})

test('a summary Page with no createdAt has no Created in its footer', async () => {
  await renderPane(makeTimelineEvent({summaryPage: {...retroSummaryPage, createdAt: null}}))
  const footer = getSection('Summary').querySelector('h3 + div')!.lastElementChild!
  expect(footer.textContent).not.toContain('Created')
  expect(footer.textContent).toMatch(/^Edited .* · Open page$/)
})

test('a summary Page the viewer can’t open shows the no-access notice', async () => {
  await renderPane(
    makeTimelineEvent({summaryPage: {...retroSummaryPage, access: {viewer: null, public: null}}})
  )
  expect(getSection('Summary').textContent).toBe(
    'SummarySprint 41 Retro summary · You no longer have access to this Page'
  )
})

test('with no summary Page, Open summary makes a new one and there is no Summary', async () => {
  await renderPane(makeTimelineEvent({summaryPageId: null, summaryPage: null}))
  expect(getLink('Open summary')!.getAttribute('href')).toBe('/new-summary/m1')
  expect(sectionLabels()).toEqual(['What happened'])
})

test.each([
  {meetingType: 'action', label: 'See the discussion', href: '/meet/m1/agendaitems/1'},
  {meetingType: 'teamPrompt', label: 'See responses and discussions', href: '/meet/m1/responses'},
  {meetingType: 'poker', label: 'See the estimates', href: '/meet/m1/estimate/1'},
  {meetingType: 'teamHealth', label: 'See results', href: '/meet/m1/result/1'}
] as const)('a $meetingType meeting links to $label', async ({meetingType, label, href}) => {
  await renderPane(makeTimelineEvent({meetingType}))
  expect(getLink(label)!.getAttribute('href')).toBe(href)
  expect(
    getSection('What happened').querySelector('[data-recap]')!.getAttribute('data-recap')
  ).toBe(meetingType)
})

test('locked and can upgrade: the header and the locked card only', async () => {
  await renderPane(makeTimelineEvent({locked: true}))
  expect(heading().textContent).toBe('Sprint 41 Retro with C Team')
  expect(container.querySelector('button')!.textContent).toBe('Unlock Past Meetings')
  expect(getLink('Open summary')).toBeUndefined()
  expect(moreButton()).toBeNull()
  expect(sectionLabels()).toEqual([])
})

test('locked and can’t upgrade: the header and the recap only', async () => {
  await renderPane(makeTimelineEvent({locked: true, canUpgrade: false}))
  expect(heading().textContent).toBe('Sprint 41 Retro with C Team')
  expect(sectionLabels()).toEqual(['What happened'])
  expect(container.querySelector('a, button')).toBeNull()
})

test.each([
  {state: 'archived team', locked: false},
  {state: 'archived team with a locked meeting', locked: true}
])('$state: the header, the note and what happened, nothing to open', async ({locked}) => {
  await renderPane(makeTimelineEvent({isTeamArchived: true, locked}))
  expect(heading().textContent).toBe('Sprint 41 Retro with C Team')
  const note = heading().parentElement!.parentElement!.nextElementSibling!
  expect(note.textContent).toBe(
    'C Team was archived, so its meetings and summary can’t be opened here.'
  )
  expect(note.className.split(' ')).toContain('mt-4')
  expect(sectionLabels()).toEqual(['What happened'])
  expect(container.querySelector('a, button')).toBeNull()
})

test('once archived: the resolved line above the header, and no actions row', async () => {
  await renderPane(makeTimelineEvent({isActive: false}))
  expect(resolvedLine()!.textContent).toBe('Archived for C Team')
  expect(resolvedLine()!.nextElementSibling!.contains(heading())).toBe(true)
  expect(getLink('Open summary')).toBeUndefined()
  expect(getLink('See the discussion')).toBeUndefined()
  expect(moreButton()).toBeNull()
  expect(sectionLabels()).toEqual(['What happened', 'Summary'])
  expect(document.activeElement === document.body).toBe(true)
})

const pressKey = async (key: string) => {
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
  await settleTimers()
}

const chooseArchive = async () => {
  await act(async () => moreButton()!.focus())
  await pressKey('Enter')
  const archiveItem = document.querySelector<HTMLElement>('[role="menuitem"]')!
  expect(archiveItem.textContent).toBe('Archive for C Team')
  await act(async () => archiveItem.click())
  await settleTimers()
  expect(mockArchive).toHaveBeenCalledTimes(1)
  const [archiveConfig] = mockArchive.mock.calls[0]!
  expect(archiveConfig.variables).toEqual({timelineEventId: 'e1'})
  return archiveConfig
}

const archiveInStore = () =>
  changePane({data: {viewer: {timelineEvent: makeTimelineEvent({isActive: false})}}})

test('after this tab’s Archive, focus stays on More until the store archives the meeting, then lands on the resolved line', async () => {
  await renderPane(makeTimelineEvent())
  await chooseArchive()
  expect(resolvedLine()).toBeNull()
  expect(document.activeElement === moreButton()).toBe(true)
  await archiveInStore()
  await settleTimers()
  expect(document.activeElement === resolvedLine()).toBe(true)
  expect(moreButton()).toBeNull()
})

test('archived elsewhere while focus is in the actions row: focus moves to the resolved line', async () => {
  await renderPane(makeTimelineEvent())
  await act(async () => getLink('Open summary')!.focus())
  expect(document.activeElement === getLink('Open summary')).toBe(true)
  await archiveInStore()
  await settleTimers()
  expect(mockArchive).not.toHaveBeenCalled()
  expect(document.activeElement === resolvedLine()).toBe(true)
})

test('archived elsewhere while focus is outside the pane leaves focus alone', async () => {
  const focusedOutside = document.body.appendChild(document.createElement('button'))
  await renderPane(makeTimelineEvent())
  await act(async () => focusedOutside.focus())
  await archiveInStore()
  await settleTimers()
  expect(resolvedLine()).not.toBeNull()
  expect(document.activeElement === focusedOutside).toBe(true)
})

test.each([
  {change: 'the team is archived', fixture: {isTeamArchived: true}},
  {change: 'the meeting is locked', fixture: {locked: true, canUpgrade: false}},
  {change: 'the meeting is locked with an upgrade offer', fixture: {locked: true}}
])(
  'when $change while focus is in the actions row, focus moves to the heading',
  async ({fixture}) => {
    await renderPane(makeTimelineEvent())
    await act(async () => getLink('Open summary')!.focus())
    await changePane({data: {viewer: {timelineEvent: makeTimelineEvent(fixture)}}})
    await settleTimers()
    expect(getLink('Open summary')).toBeUndefined()
    expect(resolvedLine()).toBeNull()
    expect(document.activeElement === heading()).toBe(true)
  }
)

test('archived and locked at once while focus is in the actions row: focus moves to the resolved line', async () => {
  await renderPane(makeTimelineEvent())
  await act(async () => getLink('Open summary')!.focus())
  await changePane({
    data: {viewer: {timelineEvent: makeTimelineEvent({isActive: false, locked: true})}}
  })
  await settleTimers()
  expect(document.activeElement === resolvedLine()).toBe(true)
})

test('after a refused Archive, focus is still on More and the pane is unchanged', async () => {
  await renderPane(makeTimelineEvent())
  const archiveConfig = await chooseArchive()
  expect(document.activeElement === moreButton()).toBe(true)
  await act(async () => archiveConfig.onError!(new Error('Not allowed to archive this meeting')))
  await settleTimers()
  expect(document.activeElement === moreButton()).toBe(true)
  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not allowed to archive this meeting'})
  )
  expect(resolvedLine()).toBeNull()
  expect(getLink('Open summary')).toBeDefined()
})

test('a narrow mount puts focus on the heading', async () => {
  mockBreakpoint.isWide = false
  await renderPane(makeTimelineEvent())
  expect(document.activeElement === heading()).toBe(true)
})

const notFoundMessage = () => container.firstElementChild!

test('a meeting not in History says the meeting was not found', async () => {
  await renderPane(null)
  expect(container.textContent).toBe('That meeting was not found.')
  expect(container.querySelector('h2')).toBeNull()
})

test('the not-found message is one centred element, so the hint after it keeps it centred', async () => {
  await renderPane(null)
  expect(container.childElementCount).toBe(1)
  expect(notFoundMessage().className.split(' ')).toEqual(
    expect.arrayContaining(centredPaneMessageClassName.split(' '))
  )
})

test('below the wide layout the not-found message takes focus, once per meeting', async () => {
  mockBreakpoint.isWide = false
  await renderPane(null)
  expect(notFoundMessage().textContent).toBe('That meeting was not found.')
  expect(document.activeElement === notFoundMessage()).toBe(true)
  expect(notFoundMessage().getAttribute('tabindex')).toBe('-1')
  await act(async () => document.body.focus())
  await changePane({paneKey: 'alsoUnknown'})
  expect(document.activeElement === notFoundMessage()).toBe(true)
})

test('at the wide layout the not-found message leaves focus alone', async () => {
  await renderPane(null)
  expect(container.textContent).toBe('That meeting was not found.')
  expect(document.activeElement === document.body).toBe(true)
})
