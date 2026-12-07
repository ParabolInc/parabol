import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {KickedOutPane_notification$key} from '../../../../__generated__/KickedOutPane_notification.graphql'
import type {KickedOutPane_viewer$key} from '../../../../__generated__/KickedOutPane_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationBurst} from '../../groupNotificationBursts'
import KickedOutPane from '../KickedOutPane'
import paneObjectCardClassName from '../paneObjectCardClassName'

let mockIsActivitiesEnabled = true
const mockSetNotificationStatus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useIsActivitiesEnabled', () => ({
  __esModule: true,
  default: () => mockIsActivitiesEnabled
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const makeRemovalFrom = (teamName: string) => ({
  id: `removal-${teamName}`,
  createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
  team: {name: teamName},
  KickedOutContent_notification: {
    evictor: {preferredName: 'Dana Lee', picture: 'dana.png'},
    organization: {name: 'Globex'},
    team: {name: teamName}
  }
})

const designResearchOpsBurst: NotificationBurst = {
  notificationIds: ['removal-Design', 'removal-Research', 'removal-Ops'],
  unreadIds: ['removal-Design', 'removal-Research', 'removal-Ops'],
  teamNames: ['Design', 'Research', 'Ops']
}

const singleRemovalNote =
  'You no longer see Platform’s activities, tasks or the Pages shared with it. Your tasks there moved to the team lead.'
const burstNote =
  'You no longer see these teams’ activities, tasks or the Pages shared with them. Your tasks there moved to each team’s lead.'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockIsActivitiesEnabled = true
  mockSetNotificationStatus.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderPane = async (teamName: string, burst: NotificationBurst | null) => {
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <KickedOutPane
          notification={makeRemovalFrom(teamName) as unknown as KickedOutPane_notification$key}
          viewer={{} as unknown as KickedOutPane_viewer$key}
          burst={burst}
        />
      ),
      '/meetings': <div />
    },
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const sectionLabels = () =>
  Array.from(container.querySelectorAll('section > h3')).map(({textContent}) => textContent)
const sectionLabelled = (label: string) =>
  Array.from(container.querySelectorAll('section')).find(
    (section) => section.querySelector('h3')!.textContent === label
  )!
const whatChangedNote = () => sectionLabelled('What changed').querySelector('p')!
const removedTeamRows = () =>
  Array.from(sectionLabelled('Teams').querySelectorAll('li')).map((row) =>
    Array.from(row.children).map(({textContent}) => textContent)
  )

test('a single removal explains what changed for that team', async () => {
  await renderPane('Platform', null)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Dana Lee removed you from the Platform team'
  )
  expect(sectionLabels()).toEqual(['What changed'])
  expect(whatChangedNote().textContent).toBe(singleRemovalNote)
  expect(whatChangedNote().querySelector("svg[aria-hidden='true']")).not.toBeNull()
  expect(container.querySelector('ul')).toBeNull()
})

test('a burst lists each team, newest first, and explains what changed for them all', async () => {
  await renderPane('Design', designResearchOpsBurst)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Dana Lee removed you from 3 teams in Globex'
  )
  expect(sectionLabels()).toEqual(['Teams', 'What changed'])
  expect(removedTeamRows()).toEqual([
    ['Design', 'Removed'],
    ['Research', 'Removed'],
    ['Ops', 'Removed']
  ])
  expect(sectionLabelled('Teams').querySelector('ul')!.className).toContain(paneObjectCardClassName)
  expect(whatChangedNote().textContent).toBe(burstNote)
})

test('a burst opened from a link to an older removal still reads as the whole burst', async () => {
  await renderPane('Research', designResearchOpsBurst)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Dana Lee removed you from 3 teams in Globex'
  )
  expect(removedTeamRows()).toEqual([
    ['Design', 'Removed'],
    ['Research', 'Removed'],
    ['Ops', 'Removed']
  ])
  expect(whatChangedNote().textContent).toBe(burstNote)
})

test.each([
  {isActivitiesEnabled: true, label: 'Go to Activities'},
  {isActivitiesEnabled: false, label: 'Go to Meetings'}
])('offers a way on that marks nothing: $label', async ({isActivitiesEnabled, label}) => {
  mockIsActivitiesEnabled = isActivitiesEnabled
  const {router} = await renderPane('Design', designResearchOpsBurst)
  const links = container.querySelectorAll('a')
  expect(links).toHaveLength(1)
  const meetingsLink = links[0]!
  expect(meetingsLink.textContent).toBe(label)
  expect(meetingsLink.getAttribute('href')).toBe('/meetings')
  expect(meetingsLink.className).toContain('border-hairline-strong')
  expect(meetingsLink.parentElement!.className).toContain('sidebar-left:pl-14')
  expect(container.querySelector('.bg-surface-cta')).toBeNull()
  await act(async () => {
    meetingsLink.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings')
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test.each([
  {caseName: 'a single removal', teamName: 'Platform', burst: null},
  {caseName: 'a burst', teamName: 'Design', burst: designResearchOpsBurst}
])('shows the time alone under the sentence: $caseName', async ({teamName, burst}) => {
  await renderPane(teamName, burst)
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
})
