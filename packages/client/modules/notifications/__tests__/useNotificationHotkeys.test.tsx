import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider, useLocation} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getSelectedNotificationId from '../getSelectedNotificationId'
import useNotificationHotkeys from '../useNotificationHotkeys'
import pressLetterKey from './pressLetterKey'

const inboxIds = ['n1', 'n2', 'n3']

const HotkeyHarness = () => {
  const selectedId = useLocation({select: ({searchStr}) => getSelectedNotificationId(searchStr)})
  useNotificationHotkeys(inboxIds, selectedId)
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
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  document.body.replaceChildren()
})

const renderHarness = async (initialEntry: string) => {
  const router = createTestRouter({
    routes: {'/notifications': <HotkeyHarness />},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const getRow = (id: string) => document.getElementById(getNotificationRowElementId(id))!

test('J moves to the next notification by replace', async () => {
  const {router} = await renderHarness('/notifications?notification=n1')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(1)
})

test('K moves to the previous notification by replace', async () => {
  const {router} = await renderHarness('/notifications?notification=n2')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  expect(router.history.length).toBe(1)
})

test.each(['j', 'k'] as const)(
  'with nothing selected, %s selects the first notification',
  async (key) => {
    const {router} = await renderHarness('/notifications')
    await pressLetterKey(key)
    expect(router.state.location.href).toBe('/notifications?notification=n1')
    expect(router.history.length).toBe(1)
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

test('scrolls the new row into view and leaves focus alone when no row had it', async () => {
  await renderHarness('/notifications?notification=n1')
  await pressLetterKey('j')
  expect(document.activeElement).toBe(document.body)
  expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
  expect(scrollIntoViewMock.mock.contexts[0]).toBe(getRow('n2'))
})
