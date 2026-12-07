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

interface MenuProps {
  kind: ScopeKind
  options: readonly ScopeOption[]
  pickedId: string | null
  shouldFocusFirstItem?: boolean
}

const onPick = jest.fn()
const contentRef = createRef<HTMLDivElement>()

let root: Root | undefined
let host: HTMLElement

const renderMenu = async ({kind, options, pickedId, shouldFocusFirstItem = false}: MenuProps) => {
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
        />
      </Menu>
    )
  })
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
    await tick(60)
  })
}

const mountMenu = async (props: MenuProps) => {
  await renderMenu(props)
  await openMenu()
}

beforeEach(async () => {
  onPick.mockClear()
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

const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
const radios = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
const radioNamed = (name: string) => radios().find((radio) => radio.textContent === name)!
const searchBox = () => document.querySelector<HTMLInputElement>('input[name="search"]')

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
