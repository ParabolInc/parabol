import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../../../ui/Menu/Menu'
import pickerMenuContentClassName from '../../../../ui/Menu/pickerMenuContentClassName'
import type {ScopeKind, ScopeOption} from '../ScopeFilterValue'
import ScopePickerMenu from '../ScopePickerMenu'

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

const THREE_TEAMS: ScopeOption[] = [
  {id: 't1', name: 'A Team'},
  {id: 't2', name: 'B Team'},
  {id: 't3', name: 'C Team'}
]

const makeOptions = (optionCount: number): ScopeOption[] =>
  Array.from({length: optionCount}, (_, index) => ({
    id: `option${index + 1}`,
    name: `Option ${index + 1}`
  }))

const THREE_PAGES: ScopeOption[] = [
  {id: 'page:2', name: 'Release checklist'},
  {id: 'page:3', name: 'Retro notes'},
  {id: 'page:1', name: 'Roadmap'}
]

const GROUPED_TEAMS: ScopeOption[] = [
  {id: 't1', name: 'Draft team', group: 'Your teams'},
  {id: 't2', name: 'Beta', group: 'Your teams'},
  {id: 't3', name: 'Charlie', group: 'Your teams'},
  {id: 't4', name: 'Delta', group: 'Your teams'},
  {id: 't5', name: 'Echo', group: 'Archived teams'},
  {id: 't6', name: 'Foxtrot', group: 'Archived teams'},
  {id: 't7', name: 'Golf', group: 'Archived teams'},
  {id: 't8', name: 'Hotel', group: 'Teams you left'},
  {id: 't9', name: 'Raft crew', group: 'Teams you left'}
]

interface MenuProps {
  kind: ScopeKind
  options: readonly ScopeOption[]
  pickedId: string | null
  shouldFocusFirstItem?: boolean
  searchMaxLength?: number
}

const onPick = jest.fn()
const onQueryChange = jest.fn()
const contentRef = createRef<HTMLDivElement>()

let root: Root | undefined
let host: HTMLElement

const renderMenu = async ({
  kind,
  options,
  pickedId,
  shouldFocusFirstItem = false,
  searchMaxLength
}: MenuProps) => {
  await act(async () => {
    root!.render(
      <Menu trigger={<button type='button'>Open</button>}>
        <ScopePickerMenu
          ref={contentRef}
          kind={kind}
          options={options}
          pickedId={pickedId}
          shouldFocusFirstItem={shouldFocusFirstItem}
          onPick={onPick}
          onQueryChange={onQueryChange}
          searchMaxLength={searchMaxLength}
        />
      </Menu>
    )
  })
}

const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
const radios = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
const radioNamed = (name: string) => radios().find((radio) => radio.textContent === name)!
const searchBox = () => document.querySelector<HTMLInputElement>('input[name="search"]')

const sectionTitles = () =>
  Array.from(menu()!.querySelectorAll('div'))
    .filter((element) => element.classList.contains('uppercase'))
    .map((title) => title.textContent)

const waitForMenu = async () => {
  for (let attempt = 0; attempt < 100 && !menu(); attempt++) {
    await act(async () => tick(10))
  }
  expect(menu()).not.toBeNull()
}

const openMenu = async () => {
  await act(async () => host.querySelector('button')!.focus())
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
  await waitForMenu()
}

const mountMenu = async (props: MenuProps) => {
  await renderMenu(props)
  await openMenu()
}

beforeEach(async () => {
  onPick.mockClear()
  onQueryChange.mockClear()
  host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
  })
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
    root = undefined
    await tick()
  })
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const typeInSearch = async (text: string) => {
  const setValue = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(searchBox()), 'value')?.set
  await act(async () => {
    setValue?.call(searchBox(), text)
    searchBox()!.dispatchEvent(new happyWindow.Event('input', {bubbles: true}) as unknown as Event)
  })
}

test('a Your teams heading and an All teams item first, checked while nothing is picked', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: null})
  expect(menu()!.getAttribute('aria-label')).toBe('Teams')
  expect(menu()!.firstElementChild!.textContent).toBe('Your teams')
  expect(radios().map((radio) => radio.textContent)).toEqual([
    'All teams',
    'A Team',
    'B Team',
    'C Team'
  ])
  expect(radios().map((radio) => radio.getAttribute('aria-checked'))).toEqual([
    'true',
    'false',
    'false',
    'false'
  ])
})

test('an Inbox Team menu keeps one Your teams heading and no group titles, second lines or lock', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: null})
  expect(sectionTitles()).toEqual(['Your teams'])
  expect(menu()!.firstElementChild!.matches('div.uppercase')).toBe(true)
  expect(radios().map((radio) => radio.textContent)).toEqual([
    'All teams',
    'A Team',
    'B Team',
    'C Team'
  ])
  expect(menu()!.textContent).toBe('Your teamsAll teamsA TeamB TeamC Team')
  radios()
    .slice(1)
    .forEach((teamRadio) => {
      expect(teamRadio.querySelector('span.truncate')!.children).toHaveLength(0)
    })
  expect(menu()!.querySelector('.sr-only')).toBeNull()
  const svgsOutsideCheckedItem = Array.from(menu()!.querySelectorAll('svg')).filter(
    (svg) => !svg.closest('[role="menuitemradio"][aria-checked="true"]')
  )
  expect(svgsOutsideCheckedItem).toHaveLength(0)
})

test('checks the picked team instead of All teams', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: 't2'})
  expect(radios().map((radio) => radio.getAttribute('aria-checked'))).toEqual([
    'false',
    'false',
    'true',
    'false'
  ])
})

test('picking a team passes its id and closes the menu', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: null})
  await act(async () => radioNamed('B Team').click())
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith('t2')
  expect(menu()).toBeNull()
})

test('picking All teams passes null and closes the menu', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: 't2'})
  await act(async () => radioNamed('All teams').click())
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith(null)
  expect(menu()).toBeNull()
})

test('searches above 8 teams and not at 8', async () => {
  await mountMenu({kind: 'team', options: makeOptions(8), pickedId: null})
  expect(searchBox()).toBeNull()
  await act(async () => root!.unmount())
  document.body.replaceChildren()
  host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
  })
  await mountMenu({kind: 'team', options: makeOptions(9), pickedId: null})
  expect(searchBox()!.getAttribute('placeholder')).toBe('Search teams')
})

test('always searches Pages, with Find a Page', async () => {
  await mountMenu({kind: 'page', options: [{id: 'page:1', name: 'Roadmap'}], pickedId: null})
  expect(searchBox()!.getAttribute('placeholder')).toBe('Find a Page')
  expect(menu()!.getAttribute('aria-label')).toBe('Pages')
  expect(menu()!.firstElementChild!.textContent).toBe('Pages with something for you')
  expect(radios().map((radio) => radio.textContent)).toEqual(['All Pages', 'Roadmap'])
})

test('typing narrows the list and hides the All item, which matches no query', async () => {
  await mountMenu({kind: 'team', options: makeOptions(9), pickedId: null})
  await typeInSearch('option 7')
  expect(radios().map((radio) => radio.textContent)).toEqual(['Option 7'])
})

test('clearing the search brings the All item back', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  expect(radios().map((radio) => radio.textContent)).toEqual(['Roadmap', 'Retro notes'])
  await typeInSearch('')
  expect(radios().map((radio) => radio.textContent)).toEqual([
    'All Pages',
    'Release checklist',
    'Retro notes',
    'Roadmap'
  ])
})

test('a search with no match says No teams found!', async () => {
  await mountMenu({kind: 'team', options: makeOptions(9), pickedId: null})
  await typeInSearch('zzz')
  expect(menu()!.textContent).toContain('No teams found!')
  expect(radios()).toEqual([])
})

test('a Page search with no match says No Page notifications found.', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('zzz')
  expect(menu()!.textContent).toContain('No Page notifications found.')
  expect(radios()).toEqual([])
})

const pressKeyOn = async (element: HTMLElement, key: string, isComposing = false) => {
  await act(async () => {
    element.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        isComposing,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await tick(60)
  })
}
const pressInSearch = (key: string) => pressKeyOn(searchBox()!, key)

test('Enter in the search picks the first match and closes the menu', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressInSearch('Enter')
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith('page:1')
  expect(menu()).toBeNull()
})

test('Enter in the search picks nothing when nothing matches', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('zzz')
  await pressInSearch('Enter')
  expect(onPick).not.toHaveBeenCalled()
  expect(menu()).not.toBeNull()
  expect(document.activeElement).toBe(searchBox())
})

test('Enter in an empty search picks nothing', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: 'page:3'})
  await pressInSearch('Enter')
  expect(onPick).not.toHaveBeenCalled()
  expect(menu()).not.toBeNull()
})

test('Enter while an input method is composing picks nothing', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressKeyOn(searchBox()!, 'Enter', true)
  expect(onPick).not.toHaveBeenCalled()
  expect(menu()).not.toBeNull()
})

test('ArrowDown from the search goes to the first match', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressInSearch('ArrowDown')
  expect(document.activeElement).toBe(radioNamed('Roadmap'))
})

test('Enter on a focused match picks it once', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressInSearch('ArrowDown')
  await pressKeyOn(radioNamed('Roadmap'), 'ArrowDown')
  expect(document.activeElement).toBe(radioNamed('Retro notes'))
  await pressKeyOn(radioNamed('Retro notes'), 'Enter')
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith('page:3')
})

const renderOpenMenu = async ({kind, options, pickedId, shouldFocusFirstItem}: MenuProps) => {
  await act(async () => {
    root!.render(
      <Menu open trigger={<button type='button'>Open</button>}>
        <ScopePickerMenu
          kind={kind}
          options={options}
          pickedId={pickedId}
          shouldFocusFirstItem={shouldFocusFirstItem ?? true}
          onPick={onPick}
        />
      </Menu>
    )
    await tick(60)
  })
}

test('opened with no search, the first item takes focus', async () => {
  await renderOpenMenu({kind: 'team', options: THREE_TEAMS, pickedId: 't2'})
  expect(searchBox()).toBeNull()
  expect(document.activeElement).toBe(radioNamed('All teams'))
})

test('opened by a pointer with no search, the menu keeps focus and no item is focused', async () => {
  await renderOpenMenu({
    kind: 'team',
    options: THREE_TEAMS,
    pickedId: 't2',
    shouldFocusFirstItem: false
  })
  expect(document.activeElement).toBe(menu())
})

test('opened with a search, the search takes focus', async () => {
  await renderOpenMenu({kind: 'page', options: [{id: 'page:1', name: 'Roadmap'}], pickedId: null})
  expect(document.activeElement).toBe(searchBox())
})

test('keeps the shared picker menu frame and forwards its ref to the menu', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: null})
  expect(contentRef.current).toBe(menu())
  expect(menu()!.className.split(' ')).toEqual(
    expect.arrayContaining(pickerMenuContentClassName.split(' '))
  )
})

const itemsAndTitlesInOrder = () =>
  Array.from(menu()!.querySelectorAll<HTMLElement>('[role="menuitemradio"], div.uppercase')).map(
    (element) => element.textContent
  )

test('grouped options get a title before each group in order, instead of the single heading', async () => {
  await mountMenu({kind: 'team', options: GROUPED_TEAMS, pickedId: null})
  expect(sectionTitles()).toEqual(['Your teams', 'Archived teams', 'Teams you left'])
  expect(itemsAndTitlesInOrder()).toEqual([
    'All teams',
    'Your teams',
    'Draft team',
    'Beta',
    'Charlie',
    'Delta',
    'Archived teams',
    'Echo',
    'Foxtrot',
    'Golf',
    'Teams you left',
    'Hotel',
    'Raft crew'
  ])
})

const namedGroups = () =>
  Array.from(menu()!.querySelectorAll<HTMLElement>('[role="group"][aria-labelledby]')).map(
    (group) => ({
      name: document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent,
      items: Array.from(group.querySelectorAll('[role="menuitemradio"]')).map(
        (radio) => radio.textContent
      )
    })
  )

test('each group is a group named by its title, holding only its own items', async () => {
  await mountMenu({kind: 'team', options: GROUPED_TEAMS, pickedId: null})
  expect(namedGroups()).toEqual([
    {name: 'Your teams', items: ['Draft team', 'Beta', 'Charlie', 'Delta']},
    {name: 'Archived teams', items: ['Echo', 'Foxtrot', 'Golf']},
    {name: 'Teams you left', items: ['Hotel', 'Raft crew']}
  ])
  await typeInSearch('ra')
  expect(namedGroups()).toEqual([
    {name: 'Your teams', items: ['Draft team']},
    {name: 'Teams you left', items: ['Raft crew']}
  ])
})

test('ungrouped options get no named group around them', async () => {
  await mountMenu({kind: 'team', options: THREE_TEAMS, pickedId: null})
  expect(menu()!.querySelectorAll('[role="group"]')).toHaveLength(1)
  expect(menu()!.querySelector('[role="group"][aria-labelledby]')).toBeNull()
})

test('an ungrouped option among grouped ones sits outside every group, with no blank title', async () => {
  const options = [
    {id: 't1', name: 'Alpha', group: 'Your teams'},
    {id: 't9', name: 'Named from a row'},
    {id: 't2', name: 'Bravo', group: 'Teams you left'},
    {id: 't8', name: 'Also from a row'}
  ]
  await mountMenu({kind: 'team', options, pickedId: null})
  expect(namedGroups()).toEqual([
    {name: 'Your teams', items: ['Alpha']},
    {name: 'Teams you left', items: ['Bravo']}
  ])
  expect(sectionTitles()).toEqual(['Your teams', 'Teams you left'])
  expect(itemsAndTitlesInOrder()).toEqual([
    'All teams',
    'Your teams',
    'Alpha',
    'Named from a row',
    'Also from a row',
    'Teams you left',
    'Bravo'
  ])
})

test('a search keeps the groups in order, titles only the groups that match, and Enter picks the first one shown', async () => {
  await mountMenu({kind: 'team', options: GROUPED_TEAMS, pickedId: null})
  await typeInSearch('ra')
  expect(itemsAndTitlesInOrder()).toEqual([
    'Your teams',
    'Draft team',
    'Teams you left',
    'Raft crew'
  ])
  await pressInSearch('Enter')
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith('t1')
  expect(menu()).toBeNull()
})

test('a locked option reads No access to screen readers and stays pickable', async () => {
  await mountMenu({
    kind: 'page',
    options: [
      {id: 'page:1', name: 'Roadmap'},
      {id: 'page:2', name: 'Payroll', isLocked: true}
    ],
    pickedId: null
  })
  const [, roadmap, payroll] = radios()
  expect(roadmap!.querySelector('.sr-only')).toBeNull()
  expect(roadmap!.querySelector('svg')).toBeNull()
  expect(payroll!.querySelector('.sr-only')!.textContent).toBe('No access')
  expect(payroll!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  expect(payroll!.getAttribute('aria-disabled')).toBeNull()
  await act(async () => payroll!.click())
  expect(onPick).toHaveBeenCalledWith('page:2')
})

test('a detail renders as a second line under the name, and a null detail adds none', async () => {
  await mountMenu({
    kind: 'page',
    options: [
      {id: 'page:1', name: 'Roadmap', detail: 'Platform'},
      {id: 'page:2', name: 'Notes', detail: null}
    ],
    pickedId: null
  })
  const [, roadmap, notes] = radios()
  const lines = Array.from(roadmap!.querySelector('.flex-col')!.children).map(
    (line) => line.textContent
  )
  expect(lines).toEqual(['Roadmap', 'Platform'])
  expect(notes!.textContent).toBe('Notes')
  expect(notes!.querySelector('.flex-col')).toBeNull()
})

test('onQueryChange receives the typed text after the menu filters', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  expect(onQueryChange).not.toHaveBeenCalled()
  await typeInSearch('ro')
  expect(onQueryChange).toHaveBeenCalledTimes(1)
  expect(onQueryChange).toHaveBeenLastCalledWith('ro')
  expect(radios().map((radio) => radio.textContent)).toEqual(['Roadmap', 'Retro notes'])
  await typeInSearch('')
  expect(onQueryChange).toHaveBeenLastCalledWith('')
  expect(radios().map((radio) => radio.textContent)).toContain('All Pages')
})

test('closing the menu after a search tells onQueryChange the query is empty again', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressInSearch('Escape')
  expect(menu()).toBeNull()
  expect(onQueryChange.mock.calls).toEqual([['ro'], ['']])
})

test('picking from a search also resets the query', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await typeInSearch('ro')
  await pressInSearch('Enter')
  expect(onPick).toHaveBeenCalledWith('page:1')
  expect(onQueryChange.mock.calls).toEqual([['ro'], ['']])
})

test('closing the menu with nothing typed reports no query', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  await pressInSearch('Escape')
  expect(menu()).toBeNull()
  expect(onQueryChange).not.toHaveBeenCalled()
})

test('a search max length caps the search box', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null, searchMaxLength: 200})
  expect(searchBox()!.getAttribute('maxlength')).toBe('200')
})

test('without a search max length the search box has no cap', async () => {
  await mountMenu({kind: 'page', options: THREE_PAGES, pickedId: null})
  expect(searchBox()!.hasAttribute('maxlength')).toBe(false)
})
