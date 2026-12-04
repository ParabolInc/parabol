import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import MarkAllReadButton from '../MarkAllReadButton'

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

const renderButton = async () => {
  await act(async () =>
    root.render(
      <MarkAllReadButton
        newestLoadedCreatedAt={newestLoadedCreatedAt}
        onMarkStarted={onMarkStarted}
        onMarked={onMarked}
      />
    )
  )
  return container.querySelector('button')!
}

const clickAndGetCompletion = async () => {
  const button = await renderButton()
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

test('keeps keyboard focus while marking', async () => {
  const button = await renderButton()
  act(() => button.focus())
  mockSubmitting = true
  await renderButton()
  expect(container.querySelector('button')).toBe(button)
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(button)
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
