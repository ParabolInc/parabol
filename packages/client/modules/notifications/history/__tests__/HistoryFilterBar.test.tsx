import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act, createRef, useSyncExternalStore} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import Redirect from '../../../../routing/Redirect'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import typeIntoInput from '../../../../utils/__tests__/typeIntoInput'
import sleep from '../../../../utils/sleep'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import type {ScopeOption, ScopeOptionsByKind} from '../../scope/ScopeFilterValue'
import HistoryFilterBar from '../HistoryFilterBar'
import type {HistoryRow} from '../HistoryRow'
import {getHistoryScopeVariables} from '../historyQueryVariables'
import useHistoryFilters from '../useHistoryFilters'

jest.mock('../../../../routing/Redirect', () => ({
  __esModule: true,
  default: jest.fn(jest.requireActual('../../../../routing/Redirect').default)
}))

const redirectMock = jest.mocked(Redirect)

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
const onSearchPages = jest.fn()
let scopeOptionsByKind = optionsWithTwoOrganizations
let loadedRows: readonly HistoryRow[] = []
let viewerTeamIds: ReadonlySet<string> = new Set()
let newestPageOptions: readonly ScopeOption[] = []
let isScopeLoaded = true
let isSupportOffered = false
const optionListeners = new Set<() => void>()

const subscribeToOptions = (onChange: () => void) => {
  optionListeners.add(onChange)
  return () => optionListeners.delete(onChange)
}

const BarWithUrlFilters = () => {
  const {scope, refineHistory} = useHistoryFilters()
  const shownOptionsByKind = useSyncExternalStore(subscribeToOptions, () => scopeOptionsByKind)
  return (
    <HistoryFilterBar
      scope={scope}
      scopeOptionsByKind={shownOptionsByKind}
      rows={loadedRows}
      viewerTeamIds={viewerTeamIds}
      newestPageOptions={newestPageOptions}
      isScopeLoaded={isScopeLoaded}
      isSupportOffered={isSupportOffered}
      allPillRef={allPillRef}
      onRefineScope={refineHistory}
      onSearchPages={onSearchPages}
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
  viewerTeamIds = new Set()
  newestPageOptions = []
  isScopeLoaded = true
  isSupportOffered = false
  onSearchPages.mockClear()
  redirectMock.mockClear()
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
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

const setSupportChat = (isChatEnabled: boolean) => {
  Object.assign(happyWindow, {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}})
  isSupportOffered = isChatEnabled
}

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
  Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]')).find(
    ({textContent}) => !textContent?.startsWith('Show: ')
  ) ?? null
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

test('with one organization, Org filters by kind and has no picker', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  const {router} = await renderBar()
  await settle(() => getPill('Org').click())
  expect(router.state.location.search).toEqual({about: 'organization'})
  expect(getPill('Org').getAttribute('aria-pressed')).toBe('true')
  expect(getPickerTrigger()).toBeNull()
  expect(getMenu()).toBeNull()
})

test('with two organizations, Org opens a picker with both', async () => {
  await renderBar()
  await settle(() => getPill('Org').click())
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

test('the heal hands Redirect a plain search object, keeping the notification and the meeting', async () => {
  const initialEntry = '/notifications/history?notification=n1&meeting=e1&about=page&pageId=p404'
  const {router, navigations} = await renderBar(initialEntry)
  const redirectSearches = redirectMock.mock.calls.map(([{search}]) => search)
  expect(redirectSearches.length).toBeGreaterThan(0)
  redirectSearches.forEach((search) => {
    expect(typeof search).toBe('object')
    expect(search).toEqual({notification: 'n1', meeting: 'e1', about: 'page'})
  })
  expect(navigations).toEqual([
    initialEntry,
    '/notifications/history?notification=n1&meeting=e1&about=page'
  ])
  expect(router.state.location.search).toEqual({notification: 'n1', meeting: 'e1', about: 'page'})
})

test('picking a team keeps an open meeting and an open notification', async () => {
  const {router} = await renderBar('/notifications/history?about=team&meeting=e1&notification=n1')
  await settle(() => getPill('Team').click())
  await settle(() => getMenuItem('Zeta').click())
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 't2',
    meeting: 'e1',
    notification: 'n1'
  })
})

test('an id the rows don’t know is not healed while those rows belong to another filter', async () => {
  isScopeLoaded = false
  const initialEntry = '/notifications/history?about=page&pageId=p404'
  const {router, navigations} = await renderBar(initialEntry)
  expect(navigations).toEqual([initialEntry])
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p404'})
})

const changeOptions = async (nextOptionsByKind: ScopeOptionsByKind) => {
  await settle(() => {
    scopeOptionsByKind = nextOptionsByKind
    optionListeners.forEach((notify) => notify())
  })
}
const getSearchBox = () => document.querySelector<HTMLInputElement>('input[name="search"]')
const getGroupItemNames = (title: string) => {
  const group = Array.from(document.querySelectorAll('[role=group][aria-labelledby]')).find(
    (element) =>
      document.getElementById(element.getAttribute('aria-labelledby')!)?.textContent === title
  )
  return Array.from(group?.querySelectorAll('[role=menuitemradio]') ?? [], ({textContent}) =>
    textContent?.replace('No access', '')
  )
}
const launchNotes = {id: 'p7', name: 'Launch notes', detail: 'Platform', isLocked: true}

test('a Page picked from a search keeps its name once the search resets, and never heals', async () => {
  scopeOptionsByKind = {...optionsWithTwoOrganizations, page: [launchNotes]}
  const {router, navigations} = await renderBar()
  await settle(() => getPill('Page').click())
  await settle(() => getMenuItem('Launch notesPlatformNo access').click())
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p7'})
  expect(getPickerLabel()).toBe('Launch notes')
  await changeOptions(optionsWithTwoOrganizations)
  expect(getPickerLabel()).toBe('Launch notes')
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p7'})
  expect(navigations).toHaveLength(3)
  await settle(() => getPill('Page').click())
  expect(getMenuItem('Launch notesPlatformNo access').getAttribute('aria-checked')).toBe('true')
})

test.each([
  {viewer: 'is on', teamIds: ['t9'], group: 'Your teams'},
  {viewer: 'is not on', teamIds: [], group: 'Teams you left'}
])(
  'a team named from a row the viewer $viewer is listed under $group',
  async ({teamIds, group}) => {
    viewerTeamIds = new Set(teamIds)
    loadedRows = [
      {
        ...makeInboxNotification('n2', 'READ', {
          scope: {kind: 'team', option: {id: 't9', name: 'Delta'}}
        }),
        kind: 'notification'
      }
    ]
    await renderBar('/notifications/history?about=team&teamId=t9')
    expect(getPickerLabel()).toBe('Delta')
    await settle(() => getPill('Team').click())
    expect(getGroupItemNames(group)).toContain('Delta')
  }
)

test('typing in the Page picker searches Pages, capped at 200 characters', async () => {
  await renderBar()
  await settle(() => getPill('Page').click())
  expect(getSearchBox()!.getAttribute('maxlength')).toBe('200')
  await settle(() => typeIntoInput(getSearchBox()!, 'road'))
  expect(onSearchPages).toHaveBeenLastCalledWith('road')
})

test('typing in the Team picker searches nothing on the server and has no cap', async () => {
  scopeOptionsByKind = {
    ...optionsWithTwoOrganizations,
    team: Array.from({length: 9}, (_, index) => ({id: `t${index}`, name: `Team ${index}`}))
  }
  await renderBar()
  await settle(() => getPill('Team').click())
  expect(getSearchBox()!.hasAttribute('maxlength')).toBe(false)
  await settle(() => typeIntoInput(getSearchBox()!, 'Team 1'))
  expect(onSearchPages).not.toHaveBeenCalled()
})

test('a Page from the URL that a search leaves out keeps its name and is not healed', async () => {
  scopeOptionsByKind = {...optionsWithTwoOrganizations, page: []}
  newestPageOptions = [{id: 'p1', name: 'Roadmap', detail: 'Platform', isLocked: false}]
  const initialEntry = '/notifications/history?about=page&pageId=p1'
  const {router, navigations} = await renderBar(initialEntry)
  expect(navigations).toEqual([initialEntry])
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p1'})
  expect(getPickerLabel()).toBe('Roadmap')
})

const getPillNames = () =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('[role=group] button')).map(
    ({textContent}) => textContent
  )

test('with support chat off the pills are unchanged, and a Support URL shows everything', async () => {
  setSupportChat(false)
  await renderBar('/notifications/history?about=support')
  expect(getPillNames()).toEqual(['All', 'Org', 'Team', 'Page'])
  expect(getPill('All').getAttribute('aria-pressed')).toBe('true')
})

test('with support chat on, Support comes last, writes about=support and has no picker', async () => {
  setSupportChat(true)
  const {router} = await renderBar('/notifications/history?about=team&teamId=t1&supportThread=s1')
  expect(getPillNames()).toEqual(['All', 'Org', 'Team', 'Page', 'Support'])
  await settle(() => getPill('Support').click())
  expect(router.state.location.search).toEqual({about: 'support', supportThread: 's1'})
  expect(getPill('Support').getAttribute('aria-pressed')).toBe('true')
  expect(getPill('All').getAttribute('aria-pressed')).toBe('false')
  expect(getPickerTrigger()).toBeNull()
  expect(getMenu()).toBeNull()
  await settle(() => getPill('All').click())
  expect(router.state.location.search).toEqual({supportThread: 's1'})
})

test('a Support URL keeps Support pressed on load, without a heal', async () => {
  setSupportChat(true)
  const initialEntry = '/notifications/history?about=support'
  const {navigations} = await renderBar(initialEntry)
  expect(getPill('Support').getAttribute('aria-pressed')).toBe('true')
  expect(navigations).toEqual([initialEntry])
  expect(redirectMock).not.toHaveBeenCalled()
})

const getShowTrigger = () =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]')).find(
    ({textContent}) => textContent?.startsWith('Show: ')
  ) ?? null

test.each([
  {scope: 'All', entry: '/notifications/history', label: null},
  {scope: 'Support', entry: '/notifications/history?about=support', label: null},
  {scope: 'a Page', entry: '/notifications/history?about=page&pageId=p1', label: null},
  {scope: 'an unpicked team', entry: '/notifications/history?about=team', label: null},
  {scope: 'an unpicked org', entry: '/notifications/history?about=organization', label: null},
  {
    scope: 'a team',
    entry: '/notifications/history?about=team&teamId=t1',
    label: 'Show: All activity'
  },
  {
    scope: 'an org',
    entry: '/notifications/history?about=organization&orgId=o1',
    label: 'Show: Notifications'
  }
])(
  'the Show menu appears once a team or org is picked, and never for All, Support, a Page or an unpicked team ($scope)',
  async ({entry, label}) => {
    setSupportChat(true)
    await renderBar(entry)
    expect(getShowTrigger()?.textContent ?? null).toBe(label)
    if (label) {
      const pickerRow = getShowTrigger()!.parentElement!
      expect(pickerRow.className.split(' ')).toContain('flex-wrap')
      expect(pickerRow.firstElementChild).toBe(getPickerTrigger())
      expect(pickerRow.lastElementChild).toBe(getShowTrigger())
      expect(getShowTrigger()!.className.split(' ')).toEqual(
        expect.arrayContaining(['shrink-0', '@max-xl:w-full', '@max-xl:justify-between'])
      )
      expect(getShowTrigger()!.className.split(' ')).not.toContain('min-w-0')
    }
  }
)

test('picking another scope resets the menu to that scope’s default', async () => {
  const {router} = await renderBar('/notifications/history?about=team&teamId=t1&show=poker')
  expect(getShowTrigger()!.textContent).toBe('Show: Poker')
  await settle(() => getPill('Team').click())
  await settle(() => getMenuItem('Zeta').click())
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't2'})
  expect(getShowTrigger()!.textContent).toBe('Show: All activity')
  await settle(() => getPill('Org').click())
  await settle(() => getMenuItem('Acme').click())
  expect(router.state.location.search).toEqual({about: 'organization', orgId: 'o1'})
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications')
})

const openShowMenu = async () => {
  await settle(() => getShowTrigger()!.focus())
  await settle(() => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
}
const getShowItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemcheckbox]'), (item) => ({
    label: item.textContent,
    checked: item.getAttribute('aria-checked')
  }))
const getShowItem = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemcheckbox]')).find(
    ({textContent}) => textContent === label
  )!

test('a one-org viewer on the Org pill gets the Show menu for that org, with no picker', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  const {router, navigations} = await renderBar()
  await settle(() => getPill('Org').click())
  expect(router.state.location.search).toEqual({about: 'organization'})
  expect(getPickerTrigger()).toBeNull()
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications')
  expect(getShowTrigger()!.className.split(' ')).toContain('@max-xl:w-full')
  await openShowMenu()
  expect(getShowItems()).toEqual([
    {label: 'Notifications', checked: 'true'},
    {label: "Meetings from teams you're on", checked: 'false'}
  ])
  await settle(() => getShowItem("Meetings from teams you're on").click())
  expect(router.state.location.search).toEqual({
    about: 'organization',
    orgId: 'o1',
    show: 'notifications,meetings'
  })
  expect(navigations.at(-1)).toBe(
    '/notifications/history?about=organization&orgId=o1&show=notifications%2Cmeetings'
  )
  expect(getHistoryScopeVariables(router.state.location.search)).toEqual({
    scope: {orgIds: ['o1']},
    meetingTypes: ['retrospective', 'action', 'poker', 'teamPrompt', 'teamHealth'],
    includeNotifications: true
  })
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications, Meetings')
  expect(getPickerTrigger()).toBeNull()
  expect(redirectMock).not.toHaveBeenCalled()
})

test('an orgId already in the URL stays when a one-org viewer goes back to the default, and nothing heals', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  const initialEntry = '/notifications/history?about=organization&orgId=o1&show=meetings'
  const {router, navigations} = await renderBar(initialEntry)
  expect(getShowTrigger()!.textContent).toBe('Show: Meetings')
  await openShowMenu()
  await settle(() => getShowItem('Notifications').click())
  await settle(() => getShowItem("Meetings from teams you're on").click())
  expect(router.state.location.search).toEqual({about: 'organization', orgId: 'o1'})
  expect(router.state.location.searchStr).toBe('?about=organization&orgId=o1')
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications')
  expect(getPickerTrigger()).toBeNull()
  expect(getPill('Org').getAttribute('aria-pressed')).toBe('true')
  expect(navigations).toHaveLength(3)
  expect(redirectMock).not.toHaveBeenCalled()
})

test('a show param without the org id is not what loads, so the menu reads the default', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  await renderBar('/notifications/history?about=organization&show=meetings')
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications')
})

test('a two-org viewer with no org picked sees the picker and no Show menu', async () => {
  await renderBar('/notifications/history?about=organization')
  expect(getPickerTrigger()).not.toBeNull()
  expect(getShowTrigger()).toBeNull()
})

test('a one-org viewer who turns Meetings on then off is back on the bare Org pill', async () => {
  scopeOptionsByKind = optionsWithOneOrganization
  const {router} = await renderBar()
  await settle(() => getPill('Org').click())
  await openShowMenu()
  await settle(() => getShowItem("Meetings from teams you're on").click())
  expect(router.state.location.search).toEqual({
    about: 'organization',
    orgId: 'o1',
    show: 'notifications,meetings'
  })
  await settle(() => getShowItem("Meetings from teams you're on").click())
  expect(router.state.location.searchStr).toBe('?about=organization')
  expect(getHistoryScopeVariables(router.state.location.search)).toEqual({
    scope: null,
    meetingTypes: null,
    includeNotifications: null
  })
  expect(getShowTrigger()!.textContent).toBe('Show: Notifications')
  expect(getPickerTrigger()).toBeNull()
  expect(redirectMock).not.toHaveBeenCalled()
})
