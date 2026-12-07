import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import type {ScopeOptionsByKind} from '../../scope/ScopeFilterValue'
import HistoryFilterBar from '../HistoryFilterBar'
import type {HistoryRow} from '../HistoryRow'
import useHistoryFilters from '../useHistoryFilters'

const teamOptions = [
  {id: 't1', name: 'Alpha', group: 'Your teams'},
  {id: 't2', name: 'Zeta', group: 'Archived teams'},
  {id: 't3', name: 'Gamma', group: 'Teams you left'}
]
const optionsWithTwoOrganizations: ScopeOptionsByKind = {
  organization: [
    {id: 'o1', name: 'Acme'},
    {id: 'o2', name: 'Globex'}
  ],
  team: teamOptions,
  page: [{id: 'p1', name: 'Roadmap', detail: 'Platform', isLocked: false}]
}
const optionsWithOneOrganization: ScopeOptionsByKind = {
  ...optionsWithTwoOrganizations,
  organization: [{id: 'o1', name: 'Acme'}]
}
const rowAboutOldPage: HistoryRow = {
  ...makeInboxNotification('n1', 'READ', {
    scope: {kind: 'page', option: {id: 'p9', name: 'Old plans'}}
  }),
  kind: 'notification'
}

const allPillRef = createRef<HTMLButtonElement>()
let scopeOptionsByKind = optionsWithTwoOrganizations
let loadedRows: readonly HistoryRow[] = []
let isScopeLoaded = true

const BarWithUrlFilters = () => {
  const {scope, refineHistory} = useHistoryFilters()
  return (
    <HistoryFilterBar
      scope={scope}
      scopeOptionsByKind={scopeOptionsByKind}
      rows={loadedRows}
      isScopeLoaded={isScopeLoaded}
      allPillRef={allPillRef}
      onRefineScope={refineHistory}
    />
  )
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
  scopeOptionsByKind = optionsWithTwoOrganizations
  loadedRows = []
  isScopeLoaded = true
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

const renderBar = async (initialEntry = '/notifications/history') => {
  const router = createTestRouter({
    routes: {'/notifications/history': <BarWithUrlFilters />},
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

const getPill = (name: string) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('[role=group] button')).find(
    ({textContent}) => textContent === name
  )!
const getPickerTrigger = () =>
  container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
const getPickerLabel = () => getPickerTrigger()!.querySelector('span.truncate')!.textContent
const getMenu = () => document.querySelector<HTMLElement>('[role=menu]')
const getMenuItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemradio]'))
const getMenuItem = (name: string) => getMenuItems().find(({textContent}) => textContent === name)!

test('the bar is a bordered block with the pills at its top, All pressed with nothing picked', async () => {
  await renderBar()
  const bar = container.firstElementChild!
  expect(bar.className).toBe('border-hairline border-b px-4 py-3')
  const pillGroup = bar.firstElementChild!
  expect(pillGroup.getAttribute('aria-label')).toBe('Show items about')
  expect(pillGroup.className.split(' ')).not.toContain('mt-3')
  expect(getPill('All').getAttribute('aria-pressed')).toBe('true')
  expect(allPillRef.current).toBe(getPill('All'))
  expect(getPickerTrigger()).toBeNull()
})

test('pressing Team opens the team picker from the pill, with focus on its first item', async () => {
  const {router} = await renderBar('/notifications/history?notification=n1')
  await settle(() => getPill('Team').click())
  expect(router.state.location.search).toEqual({notification: 'n1', about: 'team'})
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(document.activeElement).toBe(getMenuItem('All teams'))
  expect(getMenuItems().map(({textContent}) => textContent)).toEqual([
    'All teams',
    'Alpha',
    'Zeta',
    'Gamma'
  ])
})

test('picking a team writes its id and shows its name; the X clears to All teams', async () => {
  const {router} = await renderBar()
  await settle(() => getPill('Team').click())
  await settle(() => getMenuItem('Zeta').click())
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't2'})
  expect(getPickerLabel()).toBe('Zeta')
  await settle(() =>
    container.querySelector<HTMLButtonElement>('button[aria-label="Show all teams"]')!.click()
  )
  expect(router.state.location.search).toEqual({about: 'team'})
  expect(getPickerLabel()).toBe('All teams')
})

test('with one organization, Organization filters by kind and has no picker', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  const {router} = await renderBar()
  await settle(() => getPill('Organization').click())
  expect(router.state.location.search).toEqual({about: 'organization'})
  expect(getPill('Organization').getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
  expect(getMenu()).toBeNull()
})

test('with two organizations, Organization opens a picker with both', async () => {
  await renderBar()
  await settle(() => getPill('Organization').click())
  expect(getMenuItems().map(({textContent}) => textContent)).toEqual([
    'All organizations',
    'Acme',
    'Globex'
  ])
})

test('a Page the options miss is named from a loaded row, and stays picked', async () => {
  loadedRows = [rowAboutOldPage]
  const initialEntry = '/notifications/history?about=page&pageId=p9'
  const {router, navigations} = await renderBar(initialEntry)
  expect(getPickerLabel()).toBe('Old plans')
  expect(navigations).toEqual([initialEntry])
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p9'})
})

test('an id in neither the options nor the rows heals once to its kind, replacing the entry', async () => {
  const initialEntry = '/notifications/history?notification=n1&about=page&pageId=p404'
  const {router, navigations} = await renderBar(initialEntry)
  expect(navigations).toEqual([initialEntry, '/notifications/history?notification=n1&about=page'])
  expect(router.state.location.search).toEqual({notification: 'n1', about: 'page'})
  expect(router.history.length).toBe(1)
  expect(getPickerLabel()).toBe('All Pages')
})

test('an id the rows don’t know is not healed while those rows belong to another filter', async () => {
  isScopeLoaded = false
  const initialEntry = '/notifications/history?about=page&pageId=p404'
  const {router, navigations} = await renderBar(initialEntry)
  expect(navigations).toEqual([initialEntry])
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p404'})
})
