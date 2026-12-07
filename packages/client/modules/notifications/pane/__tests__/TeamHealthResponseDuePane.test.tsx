import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TeamHealthResponseDuePane_notification$key} from '../../../../__generated__/TeamHealthResponseDuePane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import TeamHealthResponseDuePane from '../TeamHealthResponseDuePane'

let mockContent: NotificationContent

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../components/MeetingCard', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('div', null, 'Meeting card')
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockContent)
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const openReminderContent: NotificationContent = {
  avatar: {kind: 'parabol'},
  message: 'Team Health · November for C Team closes Fri 5:00 PM',
  place: 'C Team',
  action: {label: 'Share your responses', href: '/meet/m1/respond'}
}

const respondedReminderContent: NotificationContent = {
  ...openReminderContent,
  resolvedLabel: 'Responded',
  resolvedSentence: 'You’ve responded. Results show when it closes.'
}

const closedUnansweredReminderContent: NotificationContent = {
  ...openReminderContent,
  action: {
    label: 'See Team Health responses',
    shortLabel: 'See Health responses',
    href: '/meet/m1/result/1'
  }
}

const teamMember = (userId: string) => ({
  userId,
  user: {preferredName: userId, picture: `${userId}.png`}
})

const openTeamHealthMeeting = {
  id: 'm1',
  isViewerComplete: false,
  currentStreak: 0,
  respondentCount: 2,
  respondentUserIds: [],
  team: {teamMembers: ['maya', 'sam', 'lee', 'kai'].map(teamMember)},
  meetingMembers: [
    {userId: 'maya', isSpectating: false},
    {userId: 'kai', isSpectating: true}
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
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderPane = async (content: NotificationContent, meeting: object) => {
  mockContent = content
  const notification = {
    id: 'notification1',
    createdAt: '2026-12-04T10:00:05',
    meeting
  } as unknown as TeamHealthResponseDuePane_notification$key
  const router = createTestRouter({
    routes: {
      '/notifications': <TeamHealthResponseDuePane notification={notification} />,
      '/meet/$meetingId/$': null
    },
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const activitySection = () => container.querySelector('section')!
const drawerToggle = () => container.querySelector<HTMLButtonElement>('[aria-controls]')!
const drawerPanel = () => document.getElementById(drawerToggle().getAttribute('aria-controls')!)!
const seeTeamHealthLinks = () =>
  Array.from(container.querySelectorAll('a')).filter(
    (link) => link.textContent === 'See Team Health'
  )

test("tucks the team's progress and the anonymity note in a drawer under the activity card", async () => {
  await renderPane(openReminderContent, openTeamHealthMeeting)
  expect(activitySection().querySelector('h3')!.textContent).toBe('Activity')
  const meetingCard = Array.from(activitySection().querySelectorAll('div')).find(
    (element) => element.textContent === 'Meeting card' && element.childElementCount === 0
  )!
  expect(meetingCard.compareDocumentPosition(drawerPanel())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(drawerToggle().textContent).toBe('2 of 3 voted · closes soonHide details')
  expect(drawerToggle().getAttribute('aria-expanded')).toBe('true')
  expect(drawerPanel().textContent).toContain('2 of 3 teammates voted')
  const note = drawerPanel().querySelector('p')!
  expect(note.textContent).toBe(
    'Answers stay anonymous. People are named only once more than 3 have responded.'
  )
  expect(note.querySelector("svg[aria-hidden='true']")).not.toBeNull()
})

test('leads the drawer summary with Responded or Closed once that is true', async () => {
  await renderPane(respondedReminderContent, {...openTeamHealthMeeting, isViewerComplete: true})
  expect(drawerToggle().textContent).toMatch(/^Responded · 2 of 3 voted/)
  await act(async () => root.unmount())
  root = createRoot(container)
  await renderPane(closedUnansweredReminderContent, {
    ...openTeamHealthMeeting,
    endedAt: '2026-12-05T17:00:00'
  })
  expect(drawerToggle().textContent).toMatch(/^Closed · 2 of 3 voted/)
})

test('shows the streak only while there is one', async () => {
  await renderPane(openReminderContent, {...openTeamHealthMeeting, currentStreak: 4})
  expect(activitySection().textContent).toContain('Your team is on a 4-cycle streak')
  await act(async () => root.unmount())
  root = createRoot(container)
  await renderPane(openReminderContent, {...openTeamHealthMeeting, currentStreak: 0})
  expect(activitySection().textContent).not.toContain('streak')
})

test('says it was sent to people who haven’t finished', async () => {
  await renderPane(openReminderContent, openTeamHealthMeeting)
  expect(container.querySelector('h2 + p')!.textContent).toMatch(
    /^Sent to people who haven’t finished · /
  )
})

test('before answering, asks for responses and offers nothing else', async () => {
  await renderPane(openReminderContent, openTeamHealthMeeting)
  expect(container.querySelector('.bg-surface-cta')!.textContent).toBe('Share your responses')
  expect(seeTeamHealthLinks()).toHaveLength(0)
  expect(container.querySelector('[role=status]')).toBeNull()
})

test('after answering, offers See Team Health beside the responded line', async () => {
  await renderPane(respondedReminderContent, {...openTeamHealthMeeting, isViewerComplete: true})
  expect(container.querySelector('[role=status]')!.textContent).toBe(
    'You’ve responded. Results show when it closes.'
  )
  const [seeTeamHealthLink] = seeTeamHealthLinks()
  expect(seeTeamHealthLink!.getAttribute('href')).toBe('/meet/m1/result/1')
  expect(seeTeamHealthLink!.className).toContain('border-hairline-strong')
  expect(seeTeamHealthLink!.className).toContain('focus-visible:outline-accent-strong')
  expect(seeTeamHealthLink!.parentElement!.className).toContain('sidebar-left:pl-14')
  expect(container.textContent).not.toContain('Share your responses')
  expect(container.querySelector('.bg-surface-cta')).toBeNull()
})

test('once the cycle closed unanswered, the main action names the responses in full', async () => {
  await renderPane(closedUnansweredReminderContent, openTeamHealthMeeting)
  const mainAction = container.querySelector('.bg-surface-cta')!
  expect(mainAction.textContent).toBe('See Team Health responses')
  expect(mainAction.getAttribute('href')).toBe('/meet/m1/result/1')
  expect(seeTeamHealthLinks()).toHaveLength(0)
  expect(container.querySelector('[role=status]')).toBeNull()
})
