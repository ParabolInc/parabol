import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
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
  await act(async () => {
    root.unmount()
    await sleep(30)
  })
  destroyTestRouters()
  document.body.replaceChildren()
})

const renderMenu = async (kind: HistoryShowKind, initialEntry: string) => {
  const scopeId = kind === 'team' ? 't1' : 'o1'
  const router = createTestRouter({
    routes: {'/notifications/history': <HistoryShowMenu kind={kind} scopeId={scopeId} />},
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

const settle = async (change: () => void) => {
  await act(async () => {
    change()
    await sleep(60)
  })
}

const getTrigger = () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!
const pressKey = (key: string) =>
  settle(() => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
const openMenu = async () => {
  await settle(() => getTrigger().focus())
  await pressKey('Enter')
}
const getMenuChildren = () => Array.from(document.querySelector('[role=menu]')!.children)
const getItems = () => Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemcheckbox]'))
const getItem = (label: string) => getItems().find(({textContent}) => textContent === label)!
const getCheckedLabels = () =>
  getItems()
    .filter((item) => item.getAttribute('aria-checked') === 'true')
    .map(({textContent}) => textContent)
const getTooltipText = () => document.querySelector('[role=tooltip]')?.textContent ?? null

const TEAM_ENTRY = '/notifications/history?about=team&teamId=t1&meeting=e1'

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
  await renderMenu('organization', '/notifications/history?about=organization&orgId=o1')
  expect(getTrigger().textContent).toBe('Show: Notifications')
  await openMenu()
  expect(getItems().map(({textContent}) => textContent)).toEqual([
    'Notifications',
    "Meetings from teams you're on"
  ])
  expect(document.querySelector('[role=separator]')).toBeNull()
  expect(getCheckedLabels()).toEqual(['Notifications'])
  await settle(() => getItem("Meetings from teams you're on").click())
  expect(getTrigger().textContent).toBe('Show: Notifications, Meetings')
})

test('unchecking a kind writes show= and keeps the selected item', async () => {
  const {router, navigations} = await renderMenu('team', TEAM_ENTRY)
  await openMenu()
  await settle(() => getItem('Sprint Poker').click())
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 't1',
    meeting: 'e1',
    show: 'retrospective,action,teamPrompt,teamHealth,notifications'
  })
  expect(router.history.length).toBe(1)
  expect(navigations.at(-1)).toBe(
    '/notifications/history?about=team&teamId=t1&meeting=e1&show=retrospective%2Caction%2CteamPrompt%2CteamHealth%2Cnotifications'
  )
  expect(getItems()).toHaveLength(6)
  expect(getItem('Sprint Poker').getAttribute('aria-checked')).toBe('false')
  expect(getTrigger().textContent).toBe('Show: Retros, Check-ins +3')
})

test('the last checked box is disabled and says why', async () => {
  const {router} = await renderMenu('team', `${TEAM_ENTRY}&show=retrospective,poker`)
  await openMenu()
  expect(getItem('Retrospective').hasAttribute('aria-disabled')).toBe(false)
  await settle(() => getItem('Retrospective').click())
  expect(router.state.location.search.show).toBe('poker')
  const lastItem = getItem('Sprint Poker')
  expect(lastItem.getAttribute('aria-disabled')).toBe('true')
  expect(lastItem.className.split(' ')).toContain('opacity-50')
  expect(getTooltipText()).toBeNull()
  await settle(() => lastItem.focus())
  expect(getTooltipText()).toBe('Keep at least one on')
  const tooltipId = document.querySelector('[role=tooltip]')!.id
  expect(lastItem.getAttribute('aria-describedby')).toBe(tooltipId)
  await settle(() => lastItem.click())
  expect(router.state.location.search.show).toBe('poker')
  expect(getCheckedLabels()).toEqual(['Sprint Poker'])
  expect(getTrigger().textContent).toBe('Show: Poker')
})

test('the last box can be reached from the keyboard, and Space on it changes nothing', async () => {
  const {router} = await renderMenu(
    'organization',
    '/notifications/history?about=organization&orgId=o1'
  )
  await openMenu()
  expect(document.activeElement).toBe(getItem('Notifications'))
  expect(getItem('Notifications').getAttribute('aria-disabled')).toBe('true')
  expect(getTooltipText()).toBe('Keep at least one on')
  await pressKey(' ')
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
  await settle(() => getItem('Sprint Poker').click())
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1', meeting: 'e1'})
  expect(router.state.location.searchStr).toBe('?about=team&teamId=t1&meeting=e1')
  expect(getTrigger().textContent).toBe('Show: All activity')
})

const expectOneEscapeToClose = async (kind: HistoryShowKind, initialEntry: string) => {
  await renderMenu(kind, initialEntry)
  await openMenu()
  const lockedItem = getItems().find((item) => item.getAttribute('aria-disabled') === 'true')!
  await settle(() => lockedItem.focus())
  expect(document.activeElement).toBe(lockedItem)
  expect(getTooltipText()).toBe('Keep at least one on')
  await pressKey('Escape')
  await settle(() => {})
  expect(document.querySelector('[role=menu]')).toBeNull()
  expect(getTooltipText()).toBeNull()
  expect(document.activeElement).toBe(getTrigger())
}

test('one Escape closes the default Org menu from its locked item and puts focus back on the trigger', async () => {
  await expectOneEscapeToClose('organization', '/notifications/history?about=organization&orgId=o1')
})

test('one Escape closes a team menu down to one kind from its locked item, too', async () => {
  await expectOneEscapeToClose('team', `${TEAM_ENTRY}&show=poker`)
})
