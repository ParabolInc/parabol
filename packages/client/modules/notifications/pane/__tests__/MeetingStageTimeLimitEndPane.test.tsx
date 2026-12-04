import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {MeetingStageTimeLimitEndPane_notification$key} from '../../../../__generated__/MeetingStageTimeLimitEndPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import MeetingStageTimeLimitEndPane from '../MeetingStageTimeLimitEndPane'

let mockViewerId: string

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: mockViewerId})
}))
jest.mock('../../../../components/MeetingCard', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('div', null, 'Meeting card')
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockTimeLimitContent)
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))

const mockTimeLimitContent: NotificationContent = {
  avatar: {kind: 'parabol'},
  message: 'Your meeting Retro 12 with C Team is ready to move forward',
  place: 'C Team',
  action: {label: 'Go to meeting', href: '/meet/meeting1'}
}

const openReflectPhase = {
  phaseType: 'reflect',
  stages: [
    {isAsync: true, startAt: '2026-12-04T09:50:00', isComplete: false, readyUserIds: ['u2', 'u3']}
  ]
}
const groupPhase = {
  phaseType: 'group',
  stages: [{isAsync: null, startAt: null, isComplete: false, readyUserIds: []}]
}

const meetingFields = {
  endedAt: null,
  facilitatorUserId: 'u1',
  meetingMembers: [{userId: 'u1'}, {userId: 'u2'}, {userId: 'u3'}, {userId: 'u4'}]
}

const checkInMeeting = {
  ...meetingFields,
  meetingType: 'action',
  phases: [
    {...openReflectPhase, phaseType: 'updates'},
    {...groupPhase, phaseType: 'firstcall'}
  ]
}

const pokerMeeting = {
  ...meetingFields,
  meetingType: 'poker',
  phases: [{...openReflectPhase, phaseType: 'ESTIMATE'}]
}

const retroMeeting = {
  ...meetingFields,
  meetingType: 'retrospective',
  phases: [openReflectPhase, groupPhase],
  reflectionGroups: [
    {id: 'group1', reflections: [{id: 'reflection1'}, {id: 'reflection2'}]},
    {id: 'group2', reflections: [{id: 'reflection3'}]}
  ]
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockViewerId = 'u1'
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderPane = async (meeting: object = retroMeeting) => {
  const notification = {
    id: 'notification1',
    createdAt: '2026-12-04T10:00:05',
    meeting
  } as unknown as MeetingStageTimeLimitEndPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <MeetingStageTimeLimitEndPane notification={notification} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const timeLimitLine = () => container.querySelector('section b')!.parentElement!
const paneNote = () => container.querySelector('section ~ p')
const headerPlaceLine = () => container.querySelector('h2 + p')!

test('shows the meeting card with the line that time is up', async () => {
  await renderPane()
  const meetingSection = container.querySelector('section')!
  expect(meetingSection.querySelector('h3')!.textContent).toBe('Meeting')
  const meetingCard = Array.from(meetingSection.querySelectorAll('div')).find(
    (element) => element.textContent === 'Meeting card' && element.childElementCount === 0
  )!
  expect(meetingCard.parentElement!.className).toContain('-m-3')
  const timeUp = meetingSection.querySelector('b')!
  expect(timeUp.textContent).toBe('Time’s up.')
  expect(timeLimitLine().textContent).toBe(
    'Time’s up. Reflect ended at 10:00 AM · 3 reflections · 2 of 3 teammates marked ready'
  )
  expect(meetingCard.parentElement!.compareDocumentPosition(timeLimitLine())).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
})

test('counts the reflections the retro has now, and none outside a retro', async () => {
  await renderPane(checkInMeeting)
  expect(timeLimitLine().textContent).toBe(
    'Time’s up. Solo Updates ended at 10:00 AM · 2 of 3 teammates marked ready'
  )
})

test('leaves out the ready count in Sprint Poker', async () => {
  await renderPane(pokerMeeting)
  expect(timeLimitLine().textContent).toBe('Time’s up. Estimate ended at 10:00 AM')
})

test('suggests moving on while the stage is still open', async () => {
  await renderPane()
  expect(paneNote()!.textContent).toBe(
    'Nothing moves on by itself. Move to Group when you’re ready.'
  )
  expect(paneNote()!.className).toContain('mt-6')
  expect(paneNote()!.querySelector("svg[aria-hidden='true']")).not.toBeNull()
})

test('suggests moving on only to the facilitator', async () => {
  mockViewerId = 'u2'
  await renderPane()
  expect(timeLimitLine().textContent).toContain('Reflect ended at 10:00 AM')
  expect(paneNote()).toBeNull()
})

test('reads Time’s up alone when no ended stage is found', async () => {
  await renderPane({...retroMeeting, phases: [groupPhase]})
  expect(timeLimitLine().textContent).toBe('Time’s up.')
  expect(paneNote()).toBeNull()
})

test('says the viewer facilitates only while they do', async () => {
  await renderPane()
  expect(headerPlaceLine().textContent).toMatch(/^You’re the facilitator · /)
  await act(async () => root.unmount())
  root = createRoot(container)
  mockViewerId = 'u2'
  await renderPane()
  expect(headerPlaceLine().textContent).toMatch(/^C Team · /)
})
