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
import type {SupportThreadReplyBox_thread$key} from '../../../../__generated__/SupportThreadReplyBox_thread.graphql'
import type {SupportThreadReplyBox_viewer$key} from '../../../../__generated__/SupportThreadReplyBox_viewer.graphql'
import addSupportMessageResponse from '../../../support/__tests__/addSupportMessageResponse'
import SupportThreadReplyBox from '../SupportThreadReplyBox'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))

const maya = {name: 'Maya', isStaff: true}
const jordan = {name: 'Jordan', isStaff: false}
const openThread = {id: 'supportThread:open', status: 'open', members: [jordan, maya]}
const unansweredThread = {...openThread, members: [jordan]}
const resolvedThread = {...openThread, status: 'resolved'}
const viewer = {highestTier: 'starter'}

const typingStarted = {threadId: 'supportThread:open', isTyping: true, isInternal: false}
const typingStopped = {threadId: 'supportThread:open', isTyping: false, isInternal: false}
const acceptTyping = async () => ({data: {setSupportTyping: {thread: {id: 'supportThread:open'}}}})
const neverAnswer = () => new Promise<GraphQLResponse>(() => {})
const answerSentCalls = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))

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
  thread: object,
  sendToServer: (variables: Variables) => Promise<GraphQLResponse> = neverAnswer,
  onSent = () => {}
) => {
  const fetchFn = jest.fn((request: RequestParameters, variables: Variables) =>
    request.name === 'useSetSupportTypingMutation' ? acceptTyping() : sendToServer(variables)
  )
  const variablesSentBy = (operationName: string) =>
    fetchFn.mock.calls
      .filter(([request]) => request.name === operationName)
      .map(([, variables]) => variables)
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <SupportThreadReplyBox
            thread={thread as unknown as SupportThreadReplyBox_thread$key}
            viewer={viewer as unknown as SupportThreadReplyBox_viewer$key}
            onSent={onSent}
          />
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
  return {
    editor,
    type,
    pressEnter,
    sentMessages: () => variablesSentBy('useAddSupportMessageMutation'),
    typingCalls: () => variablesSentBy('useSetSupportTypingMutation')
  }
}

const placeholder = () =>
  container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')

test('sends the reply and clears the composer', async () => {
  const onSent = jest.fn()
  const {editor, type, pressEnter, sentMessages} = renderReplyBox(
    openThread,
    async () => ({data: addSupportMessageResponse}),
    onSent
  )
  type('Could we get 2 more weeks?')
  await act(async () => pressEnter())
  expect(sentMessages()).toEqual([
    {
      threadId: 'supportThread:open',
      content: expect.stringContaining('Could we get 2 more weeks?'),
      isInternal: false
    }
  ])
  expect(editor.isEmpty).toBe(true)
  expect(onSent).toHaveBeenCalledTimes(1)
})

test.each([
  ['Reply to Maya…', 'with Maya in the thread', openThread],
  ['Reply to Parabol Support…', 'with no staff', unansweredThread],
  ['Write to reopen…', 'when resolved', resolvedThread]
])('placeholder %s %s', (expectedPlaceholder, _when, thread) => {
  renderReplyBox(thread)
  expect(placeholder()).toBe(expectedPlaceholder)
})

test.each([
  ['Reply to Maya…', openThread],
  ['Write to reopen…', resolvedThread]
])('screen readers name the reply editor %s', (accessibleName, thread) => {
  renderReplyBox(thread)
  expect(container.querySelector('.ProseMirror')!.getAttribute('aria-label')).toBe(accessibleName)
})

test('a resolved thread shows This conversation is resolved. Write again to reopen it.', () => {
  renderReplyBox(resolvedThread)
  expect(container.textContent).toContain(
    'This conversation is resolved. Write again to reopen it.'
  )
})

test('an open thread has no resolved note', () => {
  renderReplyBox(openThread)
  expect(container.textContent).not.toContain('This conversation is resolved.')
})

test('typing is sent on input and stopped after send and on unmount', async () => {
  const {type, pressEnter, typingCalls} = renderReplyBox(openThread, async () => ({
    data: addSupportMessageResponse
  }))
  type('Hel')
  await answerSentCalls()
  type('lo')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingStarted])
  await act(async () => pressEnter())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingStarted, typingStopped])
  type('One more thing')
  await answerSentCalls()
  act(() => root.unmount())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingStarted, typingStopped, typingStarted, typingStopped])
})

test('the reply box cancels the detail column’s bottom padding at every width', () => {
  renderReplyBox(openThread)
  const foot = container.firstElementChild!
  expect(foot.classList).toContain('-mb-12')
  expect(foot.classList).toContain('sidebar-left:-mb-16')
  expect(foot.className).not.toContain('max-md:')
})

test('a long draft scrolls inside the composer, which never grows past 40% of the viewport', () => {
  renderReplyBox(openThread)
  const draftScroller = container.querySelector('.ProseMirror')!.closest('.overflow-auto')!
  expect(draftScroller.classList).toContain('max-h-[min(15rem,40dvh)]')
})
