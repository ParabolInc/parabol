import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import MarkAllReadButton from '../MarkAllReadButton'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxNotification from './makeInboxNotification'

const mockExecute = jest.fn()
let mockSubmitting = false

jest.mock('../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockExecute, mockSubmitting]
}))

const newestLoadedCreatedAt = '2026-12-03T10:00:00.123Z'
const onMarkStarted = jest.fn()
const onMarked = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockExecute.mockClear()
  onMarkStarted.mockClear()
  onMarked.mockClear()
  mockSubmitting = false
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

interface RenderOptions {
  isFiltered?: boolean
  displayedNotifications?: readonly InboxNotification[]
}

const renderButton = async ({
  isFiltered = false,
  displayedNotifications = []
}: RenderOptions = {}) => {
  await act(async () =>
    root.render(
      <MarkAllReadButton
        isFiltered={isFiltered}
        displayedNotifications={displayedNotifications}
        newestLoadedCreatedAt={newestLoadedCreatedAt}
        onMarkStarted={onMarkStarted}
        onMarked={onMarked}
      />
    )
  )
  return container.querySelector('button')!
}

const clickAndGetCompletion = async (renderOptions?: RenderOptions) => {
  const button = await renderButton(renderOptions)
  await act(async () => button.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  return onCompleted as (response: object, errors: readonly {message: string}[] | null) => void
}

test('marks everything before just after the newest loaded notification', async () => {
  const onCompleted = await clickAndGetCompletion()
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({
    variables: {before: '2026-12-03T10:00:00.124Z', status: 'READ'},
    onCompleted: expect.any(Function)
  })
  expect(onMarked).not.toHaveBeenCalled()
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledTimes(1)
})

test('calls onMarked when the response carries an empty error list', async () => {
  const onCompleted = await clickAndGetCompletion()
  onCompleted({}, [])
  expect(onMarked).toHaveBeenCalledTimes(1)
})

test('keeps rows in place when marking fails', async () => {
  const onCompleted = await clickAndGetCompletion()
  onCompleted({}, [{message: 'nope'}])
  expect(onMarked).not.toHaveBeenCalled()
})

test('says it is busy while marking, without being disabled', async () => {
  mockSubmitting = true
  const button = await renderButton()
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(button.disabled).toBe(false)
  expect(button.className).toContain('aria-disabled:opacity-50')
  expect(button.className).not.toContain('aria-disabled:pointer-events-none')
})

test('is not busy while nothing is being marked', async () => {
  const button = await renderButton()
  expect(button.getAttribute('aria-disabled')).toBe('false')
  expect(button.disabled).toBe(false)
})

test('stays the same focusable element while marking', async () => {
  const button = await renderButton()
  mockSubmitting = true
  await renderButton()
  expect(container.querySelector('button')).toBe(button)
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(button.disabled).toBe(false)
})

test('marks nothing more while a mark is in flight', async () => {
  const button = await renderButton()
  await act(async () => button.click())
  mockSubmitting = true
  await renderButton()
  await act(async () => button.click())
  await act(async () => button.click())
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(onMarkStarted).toHaveBeenCalledTimes(1)
})

test('tells its owner when marking starts, before the call goes out', async () => {
  const calls: string[] = []
  onMarkStarted.mockImplementationOnce(() => calls.push('started'))
  mockExecute.mockImplementationOnce(() => calls.push('executed'))
  const button = await renderButton()
  await act(async () => button.click())
  expect(calls).toEqual(['started', 'executed'])
})

test('reads Mark all read in the accent text look', async () => {
  const button = await renderButton()
  expect(button.textContent).toBe('Mark all read')
  expect(button.type).toBe('button')
  expect(button.className).toContain('text-accent-strong')
  expect(button.className).toContain('font-semibold')
  expect(button.className).toContain('focus-visible:outline-accent-strong')
})

test('shows its text in the primary color wherever it shows the hover fill', async () => {
  const button = await renderButton()
  const classNames = button.className.split(' ')
  expect(classNames).toEqual(
    expect.arrayContaining([
      'hover:bg-surface-hover',
      'focus:bg-surface-hover',
      'active:bg-surface-hover',
      'hover:text-fg-primary',
      'focus:text-fg-primary',
      'active:text-fg-primary'
    ])
  )
})

const searchedNotifications = [
  makeInboxNotification('n2', 'UNREAD'),
  makeInboxNotification('n4', 'READ'),
  makeInboxNotification('n3', 'UNREAD'),
  makeInboxNotification('n1', 'READ')
]

test('while searching, marks only the shown unread notifications', async () => {
  const onCompleted = await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: searchedNotifications
  })
  expect(mockExecute).toHaveBeenCalledTimes(1)
  const [{variables}] = mockExecute.mock.calls[0]!
  expect(variables).toEqual({notificationIds: ['n2', 'n3'], status: 'READ'})
  expect(variables).not.toHaveProperty('before')
  expect(onMarkStarted).toHaveBeenCalledTimes(1)
  expect(onMarked).not.toHaveBeenCalled()
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledTimes(1)
})

test('caps a filtered mark at 500 ids', async () => {
  const shownUnreadNotifications = Array.from({length: 501}, (_, index) =>
    makeInboxNotification(`n${index}`, 'UNREAD')
  )
  await clickAndGetCompletion({isFiltered: true, displayedNotifications: shownUnreadNotifications})
  const [{variables}] = mockExecute.mock.calls[0]!
  expect(variables.notificationIds).toHaveLength(500)
  expect(variables.notificationIds).toEqual(
    shownUnreadNotifications.slice(0, 500).map(({id}) => id)
  )
})

test('an unfiltered mark releases every shown row once it lands', async () => {
  const onCompleted = await clickAndGetCompletion({
    displayedNotifications: [
      makeInboxNotification('n2', 'UNREAD'),
      makeInboxNotification('n1', 'READ')
    ]
  })
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledWith(['n2', 'n1'])
})

test('a filtered mark releases the ids it sent and the shown rows already read, none past 500', async () => {
  const shownUnreadNotifications = Array.from({length: 501}, (_, index) =>
    makeInboxNotification(`n${index}`, 'UNREAD')
  )
  const onCompleted = await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: [
      ...shownUnreadNotifications,
      makeInboxNotification('read1', 'READ'),
      makeInboxNotification('clicked1', 'CLICKED')
    ]
  })
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledTimes(1)
  expect(onMarked).toHaveBeenCalledWith([
    ...shownUnreadNotifications.slice(0, 500).map(({id}) => id),
    'read1',
    'clicked1'
  ])
})

test('a filtered mark passes an optimistic update that touches nothing', async () => {
  await clickAndGetCompletion({isFiltered: true, displayedNotifications: searchedNotifications})
  const [{optimisticUpdater}] = mockExecute.mock.calls[0]!
  const store = {get: jest.fn(), getRoot: jest.fn(), create: jest.fn(), delete: jest.fn()}
  optimisticUpdater(store)
  expect(store.get).not.toHaveBeenCalled()
  expect(store.getRoot).not.toHaveBeenCalled()
  expect(store.create).not.toHaveBeenCalled()
  expect(store.delete).not.toHaveBeenCalled()
})

test('a filtered mark keeps failures from releasing rows', async () => {
  const onCompleted = await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: searchedNotifications
  })
  onCompleted({}, [{message: 'nope'}])
  expect(onMarked).not.toHaveBeenCalled()
})

const makeBurstRow = (
  notificationIds: readonly string[],
  status: 'UNREAD' | 'READ',
  unreadIds: readonly string[]
) =>
  makeInboxNotification(notificationIds[0]!, status, {
    burst: {notificationIds, unreadIds, teamNames: notificationIds.map((id) => `Team ${id}`)}
  })

test('while searching, marks every unread notification in a shown burst', async () => {
  await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: [
      makeBurstRow(['k1', 'k2', 'k3'], 'UNREAD', ['k1', 'k3']),
      makeInboxNotification('n2', 'UNREAD'),
      makeInboxNotification('n1', 'READ')
    ]
  })
  const [{variables}] = mockExecute.mock.calls[0]!
  expect(variables).toEqual({notificationIds: ['k1', 'k3', 'n2'], status: 'READ'})
})

test('while searching, releases a held burst whose newest removal was already read', async () => {
  const onCompleted = await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: [
      makeBurstRow(['k1', 'k2'], 'UNREAD', ['k2']),
      makeInboxNotification('n1', 'READ')
    ]
  })
  expect(mockExecute.mock.calls[0]![0].variables).toEqual({
    notificationIds: ['k2'],
    status: 'READ'
  })
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledWith(['k1', 'k2', 'n1'])
})

test('while searching, keeps a burst it could not mark whole under the cap', async () => {
  const shownUnreadNotifications = Array.from({length: 499}, (_, index) =>
    makeInboxNotification(`n${index}`, 'UNREAD')
  )
  const onCompleted = await clickAndGetCompletion({
    isFiltered: true,
    displayedNotifications: [
      ...shownUnreadNotifications,
      makeBurstRow(['k1', 'k2'], 'UNREAD', ['k1', 'k2'])
    ]
  })
  expect(mockExecute.mock.calls[0]![0].variables.notificationIds.at(-1)).toBe('k1')
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledWith(shownUnreadNotifications.map(({id}) => id))
})

test('an unfiltered mark releases every notification in a shown burst', async () => {
  const onCompleted = await clickAndGetCompletion({
    displayedNotifications: [
      makeBurstRow(['k1', 'k2'], 'UNREAD', ['k2']),
      makeInboxNotification('n1', 'READ')
    ]
  })
  onCompleted({}, null)
  expect(onMarked).toHaveBeenCalledWith(['k1', 'k2', 'n1'])
})
