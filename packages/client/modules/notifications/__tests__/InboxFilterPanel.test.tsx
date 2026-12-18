import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import typeIntoInput from '../../../utils/__tests__/typeIntoInput'
import sleep from '../../../utils/sleep'
import InboxFilterPanel from '../InboxFilterPanel'
import type {ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import useInboxFilters, {type InboxSearchChanges} from '../useInboxFilters'

const teamOptions = [
  {id: 't1', name: 'A Team'},
  {id: 't2', name: 'B Team'},
  {id: 't3', name: 'C Team'}
]
const twoOrganizationOptions = [
  {id: 'o1', name: 'Acme'},
  {id: 'o2', name: 'Globex'}
]
const pageOptions = [{id: 'page:1', name: 'Roadmap'}]
const nineTeamOptions = Array.from({length: 9}, (_, index) => ({
  id: `n8t${index + 1}`,
  name: `N8 Team ${index + 1}`
}))
const optionsWithTwoOrganizations: ScopeOptionsByKind = {
  organization: twoOrganizationOptions,
  team: teamOptions,
  page: pageOptions
}
const optionsWithOneOrganization: ScopeOptionsByKind = {
  organization: [{id: 'o1', name: 'Acme'}],
  team: teamOptions,
  page: pageOptions
}

const inboxWrites: InboxSearchChanges[] = []
const searchInputRef = createRef<HTMLInputElement>()
let scopeOptionsByKind = optionsWithTwoOrganizations

const PanelWithUrlFilters = () => {
  const {rawFilters, refineInbox} = useInboxFilters()
  return (
    <InboxFilterPanel
      panelId='inbox-filter-panel'
      searchInputRef={searchInputRef}
      filters={rawFilters}
      scopeOptionsByKind={scopeOptionsByKind}
      refineInbox={(changes) => {
        inboxWrites.push(changes)
        refineInbox(changes)
      }}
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
  inboxWrites.length = 0
  scopeOptionsByKind = optionsWithTwoOrganizations
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    await sleep(0)
  })
  destroyTestRouters()
  document.body.replaceChildren()
})

const renderPanel = async (initialEntry = '/inbox') => {
  const router = createTestRouter({
    routes: {'/inbox': <PanelWithUrlFilters />},
    initialEntry
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
  })
  return {router}
}

const settle = async (change: () => void) => {
  await act(async () => {
    change()
  })
}

const getPill = (name: string) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('[role=group] button')).find(
    ({textContent}) => textContent === name
  )!
const getPickerTrigger = () =>
  container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
const getPickerLabel = () => getPickerTrigger()!.querySelector('span.truncate')!.textContent
const getClearButton = (name: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)
const getMenu = () => document.querySelector<HTMLElement>('[role=menu]')
const getMenuItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemradio]'))
const getMenuItem = (name: string) => getMenuItems().find(({textContent}) => textContent === name)!
const getMenuSearch = () => document.querySelector<HTMLInputElement>('input[name=search]')

const waitForFocusBackOnTrigger = async () => {
  await act(async () => {
    const deadline = Date.now() + 1000
    while (document.activeElement !== getPickerTrigger() && Date.now() < deadline) await sleep(5)
  })
}

test('pressing Team picks the kind and opens the team picker', async () => {
  const {router} = await renderPanel()
  expect(getPickerTrigger()).toBeNull()
  await settle(() => getPill('Team').click())
  expect(inboxWrites).toEqual([{scope: {kind: 'team', id: null}}])
  expect(router.state.location.search).toEqual({about: 'team'})
  expect(getPill('Team').getAttribute('aria-pressed')).toBe('true')
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(getPickerTrigger()!.getAttribute('aria-expanded')).toBe('true')
  expect(getMenuSearch()).toBeNull()
  expect(document.activeElement).toBe(getMenuItem('All teams'))
})

test('pressing Page from a picked team drops the team and focuses the Page search', async () => {
  const {router} = await renderPanel('/inbox?about=team&teamId=t3')
  expect(getMenu()).toBeNull()
  await settle(() => getPill('Page').click())
  expect(inboxWrites).toEqual([{scope: {kind: 'page', id: null}}])
  expect(router.state.location.search).toEqual({about: 'page'})
  expect(getMenu()!.getAttribute('aria-label')).toBe('Pages')
  expect(document.activeElement).toBe(getMenuSearch())
})

test('pressing Org opens the picker only with two or more organizations', async () => {
  const {router} = await renderPanel()
  await settle(() => getPill('Org').click())
  expect(inboxWrites).toEqual([{scope: {kind: 'organization', id: null}}])
  expect(getMenu()!.getAttribute('aria-label')).toBe('Organizations')
  expect(getMenu()!.firstElementChild!.textContent).toBe('Your organizations')
  expect(getMenuItems().map(({textContent}) => textContent)).toEqual([
    'All organizations',
    'Acme',
    'Globex'
  ])
  await settle(() => getMenuItem('Globex').click())
  expect(inboxWrites.at(-1)).toEqual({scope: {kind: 'organization', id: 'o2'}})
  expect(router.state.location.search).toEqual({about: 'organization', orgId: 'o2'})
  expect(getPickerTrigger()!.textContent).toBe('Organization: Globex')
  expect(getClearButton('Show all organizations')).not.toBeNull()
  await act(async () => root.unmount())
  root = createRoot(container)
  scopeOptionsByKind = optionsWithOneOrganization
  inboxWrites.length = 0
  await renderPanel()
  await settle(() => getPill('Org').click())
  expect(inboxWrites).toEqual([{scope: {kind: 'organization', id: null}}])
  expect(getPill('Org').getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
  expect(getMenu()).toBeNull()
})

test('picking a team writes its id', async () => {
  const {router} = await renderPanel()
  await settle(() => getPill('Team').click())
  await settle(() => getMenuItem('C Team').click())
  await waitForFocusBackOnTrigger()
  expect(inboxWrites).toEqual([
    {scope: {kind: 'team', id: null}},
    {scope: {kind: 'team', id: 't3'}}
  ])
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't3'})
  expect(getMenu()).toBeNull()
  expect(getPickerLabel()).toBe('C Team')
  expect(document.activeElement).toBe(getPickerTrigger())
})

test('the X shows every team again', async () => {
  const {router} = await renderPanel('/inbox?about=team&teamId=t3')
  expect(getPickerLabel()).toBe('C Team')
  const clearButton = getClearButton('Show all teams')!
  await act(async () => clearButton.focus())
  await settle(() => clearButton.click())
  expect(inboxWrites).toEqual([{scope: {kind: 'team', id: null}}])
  expect(router.state.location.search).toEqual({about: 'team'})
  expect(getClearButton('Show all teams')).toBeNull()
  expect(getPickerLabel()).toBe('All teams')
  expect(document.activeElement).toBe(getPickerTrigger())
  expect(document.activeElement).not.toBe(document.body)
})

test('All clears the kind', async () => {
  const {router} = await renderPanel('/inbox?q=maya&about=team&teamId=t3')
  const allPill = getPill('All')
  await act(async () => allPill.focus())
  await settle(() => allPill.click())
  expect(inboxWrites).toEqual([{scope: {kind: 'all'}}])
  expect(router.state.location.search).toEqual({q: 'maya'})
  expect(allPill.getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
  expect(document.activeElement).toBe(allPill)
})

test('no picker under All or a one-organization Org', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  await renderPanel()
  expect(getPill('All').getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
  await act(async () => root.unmount())
  root = createRoot(container)
  await renderPanel('/inbox?about=organization')
  expect(getPill('Org').getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
})

test('pressing the pressed pill keeps the pick and opens the picker again', async () => {
  const {router} = await renderPanel('/inbox?about=team&teamId=t3')
  await settle(() => getPill('Team').click())
  expect(inboxWrites).toEqual([])
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't3'})
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(getMenuItem('C Team').getAttribute('aria-checked')).toBe('true')
})

const dispatchOnTrigger = async (event: Event) => {
  await act(async () => {
    getPickerTrigger()!.dispatchEvent(event)
  })
}

test('a pointer open on the trigger focuses the menu, not All teams, as the team picker does', async () => {
  await renderPanel('/inbox?about=team')
  await dispatchOnTrigger(
    new happyWindow.PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      button: 0
    }) as unknown as Event
  )
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(document.activeElement).toBe(getMenu())
  expect(document.activeElement).not.toBe(getMenuItem('All teams'))
})

test('a keyboard open on the trigger focuses All teams', async () => {
  await renderPanel('/inbox?about=team')
  await act(async () => getPickerTrigger()!.focus())
  await dispatchOnTrigger(
    new happyWindow.KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true
    }) as unknown as Event
  )
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(document.activeElement).toBe(getMenuItem('All teams'))
})

test('typing a team’s name and Enter filters to it', async () => {
  scopeOptionsByKind = {...optionsWithTwoOrganizations, team: nineTeamOptions}
  const {router} = await renderPanel()
  await settle(() => getPill('Team').click())
  expect(document.activeElement).toBe(getMenuSearch())
  await act(async () => {
    typeIntoInput(getMenuSearch()!, 'N8 Team 3')
  })
  expect(getMenuItems().map(({textContent}) => textContent)).toEqual(['N8 Team 3'])
  await settle(() =>
    getMenuSearch()!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  )
  await waitForFocusBackOnTrigger()
  expect(inboxWrites.at(-1)).toEqual({scope: {kind: 'team', id: 'n8t3'}})
  expect(router.state.location.search).toEqual({about: 'team', teamId: 'n8t3'})
  expect(getMenu()).toBeNull()
  expect(getPickerLabel()).toBe('N8 Team 3')
  expect(document.activeElement).toBe(getPickerTrigger())
})
