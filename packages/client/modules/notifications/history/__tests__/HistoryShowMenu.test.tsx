import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import waitUntilInAct from '../../../../utils/__tests__/waitUntilInAct'
import sleep from '../../../../utils/sleep'
import HistoryShowMenu from '../HistoryShowMenu'
import type {HistoryShowKind} from '../historyShowChoices'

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
  await act(() => sleep(0))
  destroyTestRouters()
  document.body.replaceChildren()
})

const renderMenu = async (kind: HistoryShowKind, initialEntry: string) => {
  const scopeId = kind === 'team' ? 't1' : 'o1'
  const router = createTestRouter({
    routes: {'/inbox/history': <HistoryShowMenu kind={kind} scopeId={scopeId} />},
    initialEntry
  })
  const navigations: string[] = []
  router.subscribe('onBeforeNavigate', ({toLocation}) => navigations.push(toLocation.href))
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
  return {router, navigations}
}

const getTrigger = () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!
const getMenu = () => document.querySelector<HTMLElement>('[role=menu]')
const pressKey = (key: string) =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
const openMenu = async () => {
  await act(async () => getTrigger().focus())
  await pressKey('Enter')
  await waitUntilInAct(() => {
    const menu = getMenu()
    return !!menu && menu !== document.activeElement && menu.contains(document.activeElement)
  })
}
const getMenuChildren = () => Array.from(getMenu()!.children)
const getItems = () => Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemcheckbox]'))
const getItem = (label: string) => getItems().find(({textContent}) => textContent === label)!
const getCheckedLabels = () =>
  getItems()
    .filter((item) => item.getAttribute('aria-checked') === 'true')
    .map(({textContent}) => textContent)
const getTooltipText = () => document.querySelector('[role=tooltip]')?.textContent ?? null
const waitForTooltip = () => waitUntilInAct(() => getTooltipText() !== null)
const clickItem = async (label: string, isDone: () => boolean) => {
  await act(async () => getItem(label).click())
  await waitUntilInAct(isDone)
}
const expectNoNavigation = () => act(() => sleep(10))

const TEAM_ENTRY = '/inbox/history?about=team&teamId=t1&meeting=e1'

test('a team offers the five meeting kinds, a divider, then Notifications, all checked by default', async () => {
  await renderMenu('team', TEAM_ENTRY)
  expect(getTrigger().textContent).toBe('Show: All activity')
  await openMenu()
  expect(
    getMenuChildren().map((element) =>
      element.getAttribute('role') === 'separator' ? '—' : element.textContent
    )
  ).toEqual([
    'Retrospective',
    'Team Check-in',
    'Sprint Poker',
    'Standup',
    'Team Health',
    '—',
    'Notifications'
  ])
  expect(getCheckedLabels()).toEqual([
    'Retrospective',
    'Team Check-in',
    'Sprint Poker',
    'Standup',
    'Team Health',
    'Notifications'
  ])
})

test('an organization offers Notifications, checked, and "Meetings from teams you’re on", unchecked', async () => {
  await renderMenu('organization', '/inbox/history?about=organization&orgId=o1')
  expect(getTrigger().textContent).toBe('Show: Notifications')
  await openMenu()
  expect(getItems().map(({textContent}) => textContent)).toEqual([
    'Notifications',
    "Meetings from teams you're on"
  ])
  expect(document.querySelector('[role=separator]')).toBeNull()
  expect(getCheckedLabels()).toEqual(['Notifications'])
  await clickItem(
    "Meetings from teams you're on",
    () => getTrigger().textContent !== 'Show: Notifications'
  )
  expect(getTrigger().textContent).toBe('Show: Notifications, Meetings')
})

test('unchecking a kind writes show= and keeps the selected item', async () => {
  const {router, navigations} = await renderMenu('team', TEAM_ENTRY)
  await openMenu()
  await clickItem(
    'Sprint Poker',
    () => getItem('Sprint Poker').getAttribute('aria-checked') === 'false'
  )
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 't1',
    meeting: 'e1',
    show: 'retrospective,action,teamPrompt,teamHealth,notifications'
  })
  expect(router.history.length).toBe(1)
  expect(navigations.at(-1)).toBe(
    '/inbox/history?about=team&teamId=t1&meeting=e1&show=retrospective%2Caction%2CteamPrompt%2CteamHealth%2Cnotifications'
  )
  expect(getItems()).toHaveLength(6)
  expect(getTrigger().textContent).toBe('Show: Retros, Check-ins +3')
})

test('the last checked box is disabled and says why', async () => {
  const {router} = await renderMenu('team', `${TEAM_ENTRY}&show=retrospective,poker`)
  await openMenu()
  expect(getItem('Retrospective').hasAttribute('aria-disabled')).toBe(false)
  await clickItem('Retrospective', () => router.state.location.search.show === 'poker')
  const lastItem = getItem('Sprint Poker')
  expect(lastItem.getAttribute('aria-disabled')).toBe('true')
  expect(getTooltipText()).toBeNull()
  await act(async () => lastItem.focus())
  await waitForTooltip()
  expect(getTooltipText()).toBe('Keep at least one on')
  const tooltipId = document.querySelector('[role=tooltip]')!.id
  expect(lastItem.getAttribute('aria-describedby')).toBe(tooltipId)
  await act(async () => lastItem.click())
  await expectNoNavigation()
  expect(router.state.location.search.show).toBe('poker')
  expect(getCheckedLabels()).toEqual(['Sprint Poker'])
  expect(getTrigger().textContent).toBe('Show: Poker')
})

test('the last box can be reached from the keyboard, and Space on it changes nothing', async () => {
  const {router} = await renderMenu('organization', '/inbox/history?about=organization&orgId=o1')
  await openMenu()
  expect(document.activeElement).toBe(getItem('Notifications'))
  expect(getItem('Notifications').getAttribute('aria-disabled')).toBe('true')
  await waitForTooltip()
  expect(getTooltipText()).toBe('Keep at least one on')
  await pressKey(' ')
  await expectNoNavigation()
  expect(router.state.location.search.show).toBeUndefined()
  expect(getCheckedLabels()).toEqual(['Notifications'])
})

test('checking everything again removes show from the URL', async () => {
  const {router} = await renderMenu(
    'team',
    `${TEAM_ENTRY}&show=retrospective,action,teamPrompt,teamHealth,notifications`
  )
  expect(getTrigger().textContent).toBe('Show: Retros, Check-ins +3')
  await openMenu()
  await clickItem('Sprint Poker', () => router.state.location.search.show === undefined)
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1', meeting: 'e1'})
  expect(router.state.location.searchStr).toBe('?about=team&teamId=t1&meeting=e1')
  expect(getTrigger().textContent).toBe('Show: All activity')
})

const expectOneEscapeToClose = async (kind: HistoryShowKind, initialEntry: string) => {
  await renderMenu(kind, initialEntry)
  await openMenu()
  const lockedItem = getItems().find((item) => item.getAttribute('aria-disabled') === 'true')!
  await act(async () => lockedItem.focus())
  await waitForTooltip()
  expect(document.activeElement).toBe(lockedItem)
  expect(getTooltipText()).toBe('Keep at least one on')
  await pressKey('Escape')
  await waitUntilInAct(() => getMenu() === null && document.activeElement === getTrigger())
  expect(getTooltipText()).toBeNull()
}

test('one Escape closes the default Org menu from its locked item and puts focus back on the trigger', async () => {
  await expectOneEscapeToClose('organization', '/inbox/history?about=organization&orgId=o1')
})

test('one Escape closes a team menu down to one kind from its locked item, too', async () => {
  await expectOneEscapeToClose('team', `${TEAM_ENTRY}&show=poker`)
})
