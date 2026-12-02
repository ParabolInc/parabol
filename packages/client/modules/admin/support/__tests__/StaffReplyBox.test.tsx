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
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))

const createdAt = '2026-11-30T14:40:00.000Z'
const addedReply = {
  addSupportMessage: {
    thread: {
      id: 't',
      subject: 'Billing',
      status: 'open',
      isStaffStarted: false,
      lastMessageAt: createdAt,
      organization: {id: 'o', name: 'Acme', picture: null, tier: 'team', billingTier: 'team'},
      startedBy: {name: 'Jo'},
      lastMessage: {id: 'm', author: {isStaff: true}},
      messages: [
        {
          id: 'm',
          isInternal: false,
          createdAt,
          content: '{}',
          author: {name: 'Maya', picture: 'https://parabol.test/maya.png', isStaff: true}
        }
      ]
    },
    user: {id: 'u', supportInbox: {openCount: 3, waitingOnUsCount: 0}}
  }
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderReplyBox = (
  sendToServer: (variables: Variables) => Promise<GraphQLResponse>,
  onSent = () => {}
) => {
  const fetchFn = jest.fn((_request: RequestParameters, variables: Variables) =>
    sendToServer(variables)
  )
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
  return {fetchFn, editor, type, pressEnter}
}

test('after switching to Internal note, Enter sends a note', () => {
  const {fetchFn, type, pressEnter} = renderReplyBox(() => new Promise(() => {}))
  const noteButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Internal note'
  )!
  act(() => noteButton.click())
  const composerPanel = container.querySelector('[role="tabpanel"]')!
  expect(composerPanel.getAttribute('aria-label')).toBe('Internal note')
  expect(composerPanel.querySelector('.ProseMirror')).not.toBeNull()
  expect(container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(
    'Write an internal note'
  )
  type('Psst')
  act(() => pressEnter())
  expect(fetchFn.mock.calls[0]![1]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Psst'),
    isInternal: true
  })
})

test('a reply is not sent as a note', () => {
  const {fetchFn, type, pressEnter} = renderReplyBox(() => new Promise(() => {}))
  type('Hello')
  act(() => pressEnter())
  expect(fetchFn.mock.calls[0]![1]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Hello'),
    isInternal: false
  })
})

test('a send the server refuses keeps the text', async () => {
  const {fetchFn, editor, type, pressEnter} = renderReplyBox(async () => {
    throw new Error('This message is too long')
  })
  type('Hello')
  await act(async () => pressEnter())
  expect(fetchFn).toHaveBeenCalledTimes(1)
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
