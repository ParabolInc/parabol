import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import StaffReplyBox from '../StaffReplyBox'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
const mockEmit = jest.fn()
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const createdAt = '2026-11-30T14:40:00.000Z'
const addedReply = {
  addSupportMessage: {
    thread: {
      id: 't',
      subject: 'Billing',
      status: 'open',
      threadStatus: 'open',
      isStaffStarted: false,
      lastMessageAt: createdAt,
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: true,
      organization: {id: 'o', name: 'Acme', picture: null, tier: 'team', billingTier: 'team'},
      startedBy: {name: 'Jo'},
      lastMessage: {id: 'm', author: {name: 'Maya', isStaff: true}, plaintextContent: 'Billing'},
      members: [],
      typingAuthors: [],
      messages: [
        {
          id: 'm',
          isInternal: false,
          createdAt,
          content: '{}',
          author: {
            userId: null,
            name: 'Maya',
            picture: 'https://parabol.test/maya.png',
            isStaff: true
          }
        }
      ]
    },
    user: {id: 'u', unreadNotificationCount: 0, supportInbox: {openCount: 3, waitingOnUsCount: 0}}
  }
}

const typingReply = {threadId: 't', isTyping: true, isInternal: false}
const typingNote = {threadId: 't', isTyping: true, isInternal: true}
const typingStopped = {threadId: 't', isTyping: false, isInternal: false}
const acceptTyping = async () => ({data: {setSupportTyping: {thread: {id: 't'}}}})
const neverAnswer = () => new Promise<GraphQLResponse>(() => {})
const answerSentCalls = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))
const fakeIntervalsOnly: Parameters<typeof jest.useFakeTimers>[0] = {
  doNotFake: [
    'Date',
    'setTimeout',
    'clearTimeout',
    'setImmediate',
    'clearImmediate',
    'nextTick',
    'queueMicrotask',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'hrtime',
    'performance'
  ]
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockEmit.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.useRealTimers()
})

const clickButton = (label: string) => {
  const button = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === label
  )!
  act(() => button.click())
}

const renderReplyBox = (
  sendToServer: (variables: Variables) => Promise<GraphQLResponse>,
  onSent = () => {},
  sendTypingToServer: (variables: Variables) => Promise<GraphQLResponse> = acceptTyping
) => {
  const fetchFn = jest.fn((request: RequestParameters, variables: Variables) =>
    request.name === 'useSetSupportTypingMutation'
      ? sendTypingToServer(variables)
      : sendToServer(variables)
  )
  const variablesSentBy = (operationName: string) =>
    fetchFn.mock.calls
      .filter(([request]) => request.name === operationName)
      .map(([, variables]) => variables)
  const sentMessages = () => variablesSentBy('useAddSupportMessageMutation')
  const typingCalls = () => variablesSentBy('useSetSupportTypingMutation')
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <StaffReplyBox threadId='t' onSent={onSent} />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  const editorElement = container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
  const {editor} = editorElement
  const type = (text: string) => act(() => editor.commands.insertContent(text))
  const pressEnter = () => {
    editorElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
  }
  return {editor, type, pressEnter, sentMessages, typingCalls}
}

test('after switching to Internal note, Enter sends a note', async () => {
  const {sentMessages, type, pressEnter} = renderReplyBox(neverAnswer)
  clickButton('Internal note')
  const composerPanel = container.querySelector('[role="tabpanel"]')!
  expect(composerPanel.getAttribute('aria-label')).toBe('Internal note')
  expect(composerPanel.querySelector('.ProseMirror')).not.toBeNull()
  expect(container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(
    'Write an internal note'
  )
  type('Psst')
  await act(async () => pressEnter())
  expect(sentMessages()[0]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Psst'),
    isInternal: true
  })
})

test('a reply is not sent as a note', async () => {
  const {sentMessages, type, pressEnter} = renderReplyBox(neverAnswer)
  type('Hello')
  await act(async () => pressEnter())
  expect(sentMessages()[0]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Hello'),
    isInternal: false
  })
})

test('a send the server refuses keeps the text', async () => {
  const {sentMessages, editor, type, pressEnter} = renderReplyBox(async () => {
    throw new Error('This message is too long')
  })
  type('Hello')
  await act(async () => pressEnter())
  expect(sentMessages()).toHaveLength(1)
  expect(editor.getText()).toBe('Hello')
})

test('a successful send clears the text the way the app clears a sent comment', async () => {
  const onSent = jest.fn()
  const {editor, type, pressEnter} = renderReplyBox(async () => ({data: addedReply}), onSent)
  const clearedOnSubmit = jest.fn()
  editor.on('clearOnSubmit', clearedOnSubmit)
  type('Hello')
  await act(async () => pressEnter())
  expect(editor.isEmpty).toBe(true)
  expect(clearedOnSubmit).toHaveBeenCalledTimes(1)
  expect(onSent).toHaveBeenCalledTimes(1)
})

test('text typed while a send is in flight survives the send', async () => {
  let finishSend: (response: GraphQLResponse) => void = () => {}
  const {editor, type, pressEnter} = renderReplyBox(
    () =>
      new Promise((resolve) => {
        finishSend = resolve
      })
  )
  const clearedOnSubmit = jest.fn()
  editor.on('clearOnSubmit', clearedOnSubmit)
  type('Hello')
  act(() => pressEnter())
  type(' again')
  await act(async () => finishSend({data: addedReply}))
  expect(editor.getText()).toBe('Hello again')
  expect(clearedOnSubmit).not.toHaveBeenCalled()
})

test('typing a reply tells the server once', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hel')
  await answerSentCalls()
  type('lo')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply])
})

test('switching to Internal note while typing moves the typing to the note', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hello')
  clickButton('Internal note')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingNote])
})

test('sending ends the typing', async () => {
  const {type, pressEnter, typingCalls} = renderReplyBox(async () => ({data: addedReply}))
  type('Hello')
  await act(async () => pressEnter())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingStopped])
})

test('leaving the thread while typing ends the typing, even before the start is answered', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hello')
  act(() => root.unmount())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingStopped])
})

test('a refused typing call shows nothing', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer, undefined, async () => {
    throw new Error('Too many requests')
  })
  type('Hello')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply])
  expect(mockEmit).not.toHaveBeenCalledWith('addSnackbar', expect.anything())
})

test('a typing change made while the last one is on its way waits, then sends only the latest', async () => {
  let answerTyping = () => {}
  const {type, typingCalls} = renderReplyBox(
    neverAnswer,
    undefined,
    () =>
      new Promise((resolve) => {
        answerTyping = () => resolve({data: {setSupportTyping: {thread: {id: 't'}}}})
      })
  )
  type('Hello')
  clickButton('Internal note')
  clickButton('Reply')
  clickButton('Internal note')
  expect(typingCalls()).toEqual([typingReply])
  await act(async () => answerTyping())
  expect(typingCalls()).toEqual([typingReply, typingNote])
})

test('typing for minutes on end renews the typing before the server lets it lapse', async () => {
  jest.useFakeTimers(fakeIntervalsOnly)
  const {type, pressEnter, typingCalls} = renderReplyBox(async () => ({data: addedReply}))
  type('Hello')
  await act(async () => jest.advanceTimersByTime(4 * 60_000))
  expect(typingCalls()).toEqual([typingReply, typingReply])
  await act(async () => pressEnter())
  await act(async () => jest.advanceTimersByTime(10 * 60_000))
  expect(typingCalls()).toEqual([typingReply, typingReply, typingStopped])
})
