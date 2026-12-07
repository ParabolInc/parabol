import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider, useLocation, useNavigate} from '@tanstack/react-router'
import {act, useRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getSelectedNotificationId from '../getSelectedNotificationId'
import useNotificationHotkeys from '../useNotificationHotkeys'
import pressLetterKey from './pressLetterKey'

const inboxIds = ['n1', 'n2', 'n3']
const selectRowSpy = jest.fn()

const HotkeyHarness = ({isWide}: {isWide: boolean}) => {
  const selectedId = useLocation({select: ({searchStr}) => getSelectedNotificationId(searchStr)})
  const paneRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const selectRow = (rowId: string, replace: boolean) => {
    selectRowSpy(rowId, replace)
    navigate({to: '/notifications', search: (prev) => ({...prev, notification: rowId}), replace})
  }
  useNotificationHotkeys({rowIds: inboxIds, selectedId, isWide, paneRef, selectRow})
  return (
    <>
      <input aria-label='Search' />
      <ul>
        {inboxIds.map((id) => (
          <li key={id}>
            <a id={getNotificationRowElementId(id)} href={`/notifications?notification=${id}`}>
              {id}
            </a>
          </li>
        ))}
      </ul>
      <div ref={paneRef}>
        <button type='button'>Open discussion</button>
      </div>
    </>
  )
}

const scrollIntoViewMock = jest.fn()
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
})

afterAll(async () => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  scrollIntoViewMock.mockClear()
  selectRowSpy.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  document.body.replaceChildren()
})

const renderHarness = async (initialEntry: string, isWide = true) => {
  const router = createTestRouter({
    routes: {'/notifications': <HotkeyHarness isWide={isWide} />},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const getRow = (id: string) => document.getElementById(getNotificationRowElementId(id))!
const getPaneAction = () => container.querySelector('button')!

const layouts = [
  {layout: 'below 1024 px', isWide: false},
  {layout: 'at 1024 px and wider', isWide: true}
]

test.each(layouts)('J moves to the next notification by replace $layout', async ({isWide}) => {
  const {router} = await renderHarness('/notifications?notification=n1', isWide)
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(1)
})

test.each(layouts)('K moves to the previous notification by replace $layout', async ({isWide}) => {
  const {router} = await renderHarness('/notifications?notification=n2', isWide)
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  expect(router.history.length).toBe(1)
})

test.each([
  {key: 'j', selectedId: 'n1', adjacentId: 'n2'},
  {key: 'k', selectedId: 'n3', adjacentId: 'n2'}
] as const)(
  '$key from $selectedId asks selectRow for $adjacentId',
  async ({key, selectedId, adjacentId}) => {
    await renderHarness(`/notifications?notification=${selectedId}`)
    await pressLetterKey(key)
    expect(selectRowSpy.mock.calls).toEqual([[adjacentId, true]])
  }
)

test('below 1024 px, selectRow is asked to replace once a row is selected', async () => {
  await renderHarness('/notifications?notification=n1', false)
  await pressLetterKey('j')
  expect(selectRowSpy.mock.calls).toEqual([['n2', true]])
})

test('below 1024 px, selectRow is asked to push when nothing is selected', async () => {
  await renderHarness('/notifications', false)
  await pressLetterKey('j')
  expect(selectRowSpy.mock.calls).toEqual([['n1', false]])
})

test.each([
  {key: 'j', layout: 'pushes below 1024 px', isWide: false, expectedHistoryLength: 2},
  {key: 'k', layout: 'pushes below 1024 px', isWide: false, expectedHistoryLength: 2},
  {key: 'j', layout: 'replaces at 1024 px and wider', isWide: true, expectedHistoryLength: 1},
  {key: 'k', layout: 'replaces at 1024 px and wider', isWide: true, expectedHistoryLength: 1}
] as const)(
  'with nothing selected, $key selects the first notification and $layout',
  async ({key, isWide, expectedHistoryLength}) => {
    const {router} = await renderHarness('/notifications', isWide)
    await pressLetterKey(key)
    expect(router.state.location.href).toBe('/notifications?notification=n1')
    expect(router.history.length).toBe(expectedHistoryLength)
  }
)

test.each([
  {end: 'J at the last notification', key: 'j', selectedId: 'n3'},
  {end: 'K at the first notification', key: 'k', selectedId: 'n1'}
] as const)('$end stays put', async ({key, selectedId}) => {
  const {router} = await renderHarness(`/notifications?notification=${selectedId}`)
  const locationKey = router.state.location.state.__TSR_key
  await pressLetterKey(key)
  expect(router.state.location.href).toBe(`/notifications?notification=${selectedId}`)
  expect(router.state.location.state.__TSR_key).toBe(locationKey)
  expect(selectRowSpy).not.toHaveBeenCalled()
  expect(scrollIntoViewMock).not.toHaveBeenCalled()
})

test.each(['menu', 'dialog', 'alertdialog'])(
  'skips J and K while a menu or dialog is open (%s)',
  async (role) => {
    const {router} = await renderHarness('/notifications?notification=n2')
    const overlay = document.createElement('div')
    overlay.setAttribute('role', role)
    document.body.appendChild(overlay)
    await pressLetterKey('j')
    await pressLetterKey('k')
    expect(router.state.location.href).toBe('/notifications?notification=n2')
    overlay.remove()
    await pressLetterKey('j')
    expect(router.state.location.href).toBe('/notifications?notification=n3')
  }
)

test('ignores J typed into a text field', async () => {
  const {router} = await renderHarness('/notifications?notification=n1')
  const searchInput = container.querySelector('input')!
  act(() => searchInput.focus())
  await pressLetterKey('j', searchInput)
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  expect(document.activeElement).toBe(searchInput)
})

test('focus follows the selection when a row had it', async () => {
  await renderHarness('/notifications?notification=n1')
  act(() => getRow('n1').focus())
  await pressLetterKey('j')
  expect(document.activeElement).toBe(getRow('n2'))
  expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
  expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
  expect(scrollIntoViewMock.mock.contexts[0]).toBe(getRow('n2'))
})

test('focus follows the selection from a row that is not the selected one', async () => {
  await renderHarness('/notifications?notification=n1')
  act(() => getRow('n3').focus())
  await pressLetterKey('j')
  expect(document.activeElement).toBe(getRow('n2'))
})

test('focus moves from inside the pane to the new row', async () => {
  await renderHarness('/notifications?notification=n1')
  act(() => getPaneAction().focus())
  await pressLetterKey('j')
  expect(document.activeElement).toBe(getRow('n2'))
  expect(scrollIntoViewMock.mock.contexts[0]).toBe(getRow('n2'))
})

test('scrolls the new row into view and leaves focus alone when no row had it', async () => {
  await renderHarness('/notifications?notification=n1')
  await pressLetterKey('j')
  expect(document.activeElement).toBe(document.body)
  expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
  expect(scrollIntoViewMock.mock.contexts[0]).toBe(getRow('n2'))
})
