import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useState} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../Menu'
import {MenuContent} from '../MenuContent'
import {MenuItem} from '../MenuItem'
import {MenuSearch} from '../MenuSearch'

const TEAMMATES = ['Avery', 'Blake', 'Casey', 'Dana', 'Drew', 'Emery']

interface Props {
  itemAboveSearch?: string
  searchMaxLength?: number
  onPick: (name: string) => void
}

const TeammateMenu = ({itemAboveSearch, searchMaxLength, onPick}: Props) => {
  const [query, setQuery] = useState('')
  const matchingTeammates = TEAMMATES.filter((name) =>
    name.toLowerCase().includes(query.toLowerCase())
  )
  return (
    <Menu trigger={<button type='button'>Assign</button>}>
      <MenuContent>
        {itemAboveSearch && (
          <MenuItem onClick={() => onPick(itemAboveSearch)}>{itemAboveSearch}</MenuItem>
        )}
        <MenuSearch
          placeholder='Search team members'
          maxLength={searchMaxLength}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {matchingTeammates.map((name) => (
          <MenuItem key={name} onClick={() => onPick(name)}>
            {name}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

let root: Root | undefined
let onPick: jest.Mock

const dispatch = async (target: Element, event: Event) => {
  await act(async () => {
    target.dispatchEvent(event)
    await tick()
  })
}

const pressKey = (key: string) =>
  dispatch(
    document.activeElement!,
    new happyWindow.KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true
    }) as unknown as Event
  )

const openMenu = async (itemAboveSearch?: string, searchMaxLength?: number) => {
  onPick = jest.fn()
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
    root.render(
      <TeammateMenu
        itemAboveSearch={itemAboveSearch}
        searchMaxLength={searchMaxLength}
        onPick={onPick}
      />
    )
  })
  const trigger = host.querySelector('button')!
  await act(async () => trigger.focus())
  await pressKey('Enter')
  await act(async () => {
    await tick(60)
  })
}

const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
const search = () =>
  document.querySelector<HTMLInputElement>('input[placeholder="Search team members"]')!
const itemNames = () =>
  Array.from(document.querySelectorAll('[role="menuitem"]')).map((menuItem) => menuItem.textContent)
const focusedName = () =>
  document.activeElement === search() ? 'search box' : document.activeElement?.textContent

const typeInSearch = async (text: string) => {
  const setValue = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(search()), 'value')?.set
  await act(async () => {
    setValue?.call(search(), text)
    search().dispatchEvent(new happyWindow.Event('input', {bubbles: true}) as unknown as Event)
  })
}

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

test('the search box has focus when the menu opens', async () => {
  await openMenu()
  expect(focusedName()).toBe('search box')
})

test('ArrowDown in the search box moves focus to the first teammate', async () => {
  await openMenu()
  await pressKey('ArrowDown')
  expect(focusedName()).toBe('Avery')
})

test('ArrowUp in the search box moves focus to the last teammate', async () => {
  await openMenu()
  await pressKey('ArrowUp')
  expect(focusedName()).toBe('Emery')
})

test('ArrowUp on the first teammate returns focus to the search box', async () => {
  await openMenu()
  await pressKey('ArrowDown')
  expect(focusedName()).toBe('Avery')
  await pressKey('ArrowUp')
  expect(focusedName()).toBe('search box')
})

test('arrows between teammates still move one at a time', async () => {
  await openMenu()
  await pressKey('ArrowDown')
  await pressKey('ArrowDown')
  expect(focusedName()).toBe('Blake')
  await pressKey('ArrowUp')
  expect(focusedName()).toBe('Avery')
})

test('Enter on a teammate picks them and closes the menu', async () => {
  await openMenu()
  await pressKey('ArrowDown')
  await pressKey('ArrowDown')
  await pressKey('Enter')
  expect(onPick).toHaveBeenCalledWith('Blake')
  expect(menu()).toBeNull()
})

test('typing filters the list without type-ahead taking focus from the search box', async () => {
  await openMenu()
  await pressKey('d')
  await typeInSearch('d')
  expect(focusedName()).toBe('search box')
  expect(itemNames()).toEqual(['Dana', 'Drew'])
  await pressKey('ArrowDown')
  expect(focusedName()).toBe('Dana')
})

test('ArrowDown skips an item that sits above the search box', async () => {
  await openMenu('Unassigned')
  await pressKey('ArrowDown')
  expect(focusedName()).toBe('Avery')
  await pressKey('ArrowUp')
  expect(focusedName()).toBe('search box')
})

test('Escape in the search box closes the menu', async () => {
  await openMenu()
  await pressKey('Escape')
  expect(menu()).toBeNull()
})

test('with a maxLength, a 201-character paste is cut to 200', async () => {
  await openMenu(undefined, 200)
  await typeInSearch('a'.repeat(201))
  expect(search().getAttribute('maxlength')).toBe('200')
  expect(search().value).toHaveLength(200)
})

test('without a maxLength, the search takes the whole paste, as before', async () => {
  await openMenu()
  await typeInSearch('a'.repeat(201))
  expect(search().hasAttribute('maxlength')).toBe(false)
  expect(search().value).toHaveLength(201)
})
