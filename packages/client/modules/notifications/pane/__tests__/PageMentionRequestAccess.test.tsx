import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PageMentionRequestAccess from '../PageMentionRequestAccess'

const mockSendRequest = jest.fn()
const mockRequestHook = jest.fn()
let mockIsSending = false

jest.mock('../../useRequestPageAccessFromNotification', () => ({
  __esModule: true,
  default: (...args: unknown[]) => {
    mockRequestHook(...args)
    return [mockSendRequest, mockIsSending]
  }
}))

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockSendRequest.mockReset()
  mockRequestHook.mockClear()
  mockIsSending = false
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root.render(<PageMentionRequestAccess notificationId='notification1' pageId='page:7' />)
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const buttonLabelled = (label: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === label)
const noteField = () => container.querySelector('textarea')
const openForm = async () => {
  await act(async () => buttonLabelled('Request access')!.click())
}
const typeNote = async (note: string) => {
  const field = noteField()!
  await act(async () => {
    Object.getOwnPropertyDescriptor(happyWindow.HTMLTextAreaElement.prototype, 'value')!.set!.call(
      field,
      note
    )
    field.dispatchEvent(new Event('input', {bubbles: true}))
  })
}

test('asks the hook about this notification and Page, and starts with only Request access', () => {
  expect(mockRequestHook).toHaveBeenCalledWith('notification1', 'page:7')
  expect(buttonLabelled('Request access')).toBeDefined()
  expect(noteField()).toBeNull()
})

test('Request access opens a note form, focused', async () => {
  await openForm()
  const field = noteField()!
  const label = container.querySelector('label')!
  expect(label.textContent).toBe('Add a note')
  expect(label.htmlFor).toBe(field.id)
  expect(field.id).not.toBe('')
  expect(field.placeholder).toBe('Optional')
  expect(field.maxLength).toBe(255)
  expect(document.activeElement).toBe(field)
  expect(field.closest('.basis-full')).not.toBeNull()
  expect(buttonLabelled('Request access')).toBeUndefined()
  expect(Array.from(container.querySelectorAll('button'), (button) => button.textContent)).toEqual([
    'Cancel',
    'Send request'
  ])
})

test('Send request sends the note', async () => {
  await openForm()
  await typeNote('For the Q1 plan')
  await act(async () => buttonLabelled('Send request')!.click())
  expect(mockSendRequest).toHaveBeenCalledTimes(1)
  expect(mockSendRequest).toHaveBeenCalledWith('For the Q1 plan')
})

test('Send request sends an empty note too', async () => {
  await openForm()
  await act(async () => buttonLabelled('Send request')!.click())
  expect(mockSendRequest).toHaveBeenCalledWith('')
})

test('sending leaves the form, the note and the focus where they are until the request lands', async () => {
  await openForm()
  await typeNote('For the Q1 plan')
  const sendButton = buttonLabelled('Send request')!
  act(() => sendButton.focus())
  await act(async () => sendButton.click())
  expect(noteField()!.value).toBe('For the Q1 plan')
  expect(document.activeElement).toBe(sendButton)
})

test('Cancel closes the form and refocuses Request access', async () => {
  await openForm()
  const cancelButton = buttonLabelled('Cancel')!
  act(() => cancelButton.focus())
  await act(async () => cancelButton.click())
  expect(noteField()).toBeNull()
  expect(document.activeElement).toBe(buttonLabelled('Request access'))
})

test('Escape in the note closes the form and refocuses Request access', async () => {
  await openForm()
  const field = noteField()!
  await act(async () => {
    field.dispatchEvent(
      new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})
    )
  })
  expect(noteField()).toBeNull()
  expect(document.activeElement).toBe(buttonLabelled('Request access'))
})

test('a note typed before Cancel is gone when the form opens again', async () => {
  await openForm()
  await typeNote('For the Q1 plan')
  await act(async () => buttonLabelled('Cancel')!.click())
  await openForm()
  expect(noteField()!.value).toBe('')
})

test('Send request is aria-disabled while sending, and does nothing', async () => {
  await openForm()
  mockIsSending = true
  await act(async () =>
    root.render(<PageMentionRequestAccess notificationId='notification1' pageId='page:7' />)
  )
  const sendButton = buttonLabelled('Send request')!
  expect(sendButton.getAttribute('aria-disabled')).toBe('true')
  expect(sendButton.disabled).toBe(false)
  await act(async () => sendButton.click())
  expect(mockSendRequest).not.toHaveBeenCalled()
})
