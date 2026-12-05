import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TeamArchivedPane_notification$key} from '../../../../__generated__/TeamArchivedPane_notification.graphql'
import type {TeamArchivedPane_viewer$key} from '../../../../__generated__/TeamArchivedPane_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import paneObjectCardClassName from '../paneObjectCardClassName'
import TeamArchivedPane from '../TeamArchivedPane'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockArchivedTeamContent)
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const mockArchivedTeamContent: NotificationContent = {
  avatar: {kind: 'person', picture: 'maya.png'},
  message: 'Maya archived the team Growth',
  place: 'Growth',
  action: null
}

const archivedGrowthTeam = {id: 'team1', name: 'Growth', orgId: 'org1'}
const viewerOnAcme = {
  organizations: [
    {id: 'org2', name: 'Globex'},
    {id: 'org1', name: 'Acme'}
  ]
}
const viewerOffAcme = {organizations: [{id: 'org2', name: 'Globex'}]}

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

const renderPane = async (viewer: object = viewerOnAcme, archivedTeam = archivedGrowthTeam) => {
  const notification = {
    id: 'notification1',
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    completedMeetingsCount: 12,
    team: archivedTeam
  } as unknown as TeamArchivedPane_notification$key
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <TeamArchivedPane
          notification={notification}
          viewer={viewer as unknown as TeamArchivedPane_viewer$key}
        />
      )
    },
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const teamSection = () => container.querySelector('section')!
const archivedTag = () =>
  Array.from(teamSection().querySelectorAll('div')).find(
    (element) => element.textContent === 'Archived'
  )!
const pastActivitiesLine = () => archivedTag().parentElement!.nextElementSibling!
const paneNote = () => container.querySelector('section ~ p')

test('shows the team tile, its name, Archived and the organization with its past activities', async () => {
  await renderPane()
  expect(teamSection().querySelector('h3')!.textContent).toBe('Team')
  const tileWrapper = teamSection().querySelector("[aria-hidden='true']")!
  expect(tileWrapper.tagName).toBe('DIV')
  const tile = tileWrapper.firstElementChild!
  expect(tile.textContent).toBe('GR')
  expect(tile.className.split(' ')).toEqual(
    expect.arrayContaining(['h-10', 'w-10', 'rounded-md', 'text-base'])
  )
  const teamCard = tileWrapper.parentElement!
  expect(teamCard.className).toContain(paneObjectCardClassName)
  const nameRow = archivedTag().parentElement!
  expect(nameRow.firstChild!.textContent).toBe('Growth')
  expect(archivedTag().className).toContain('bg-surface-well')
  expect(pastActivitiesLine().textContent).toBe('Acme · 12 past activities')
})

test('wraps a long one-word team name inside the card', async () => {
  const longOneWordTeamName = 'Interdepartmentalplatformreliabilityengineering'
  await renderPane(viewerOnAcme, {...archivedGrowthTeam, name: longOneWordTeamName})
  const teamName = archivedTag().previousElementSibling!
  expect(teamName.textContent).toBe(longOneWordTeamName)
  expect(teamName.className.split(' ')).toContain('min-w-0')
  const teamText = archivedTag().parentElement!.parentElement!
  expect(teamText.className.split(' ')).toEqual(
    expect.arrayContaining(['min-w-0', 'wrap-break-word'])
  )
})

test('leaves the organization out when the viewer is no longer on it', async () => {
  await renderPane(viewerOffAcme)
  expect(pastActivitiesLine().textContent).toBe('12 past activities')
})

test('explains that no one can start activities on the team', async () => {
  await renderPane()
  expect(paneNote()!.textContent).toBe('No one can start activities on Growth now.')
  expect(paneNote()!.className).toContain('mt-6')
  expect(paneNote()!.querySelector("svg[aria-hidden='true']")).not.toBeNull()
  expect(container.querySelector('a, button')).toBeNull()
})

test('shows the time alone under the sentence', async () => {
  await renderPane()
  expect(container.querySelector('h2')!.textContent).toBe('Maya archived the team Growth')
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
})
