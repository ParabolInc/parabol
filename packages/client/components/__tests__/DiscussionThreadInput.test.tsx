import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {DiscussionThreadInput_discussion$key} from '../../__generated__/DiscussionThreadInput_discussion.graphql'
import type {DiscussionThreadInput_viewer$key} from '../../__generated__/DiscussionThreadInput_viewer.graphql'
import AddCommentMutation from '../../mutations/AddCommentMutation'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import DiscussionThreadInput from '../DiscussionThreadInput'

const mockStore = {replyingToId: null as string | null}
const mockDiscussionRecord = {
  getLinkedRecord: () =>
    mockStore.replyingToId ? {getDataID: () => mockStore.replyingToId} : undefined,
  setValue: (value: null) => {
    mockStore.replyingToId = value
  },
  getValue: () => false
}

const typedDoc = {
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'Hi'}]}]
}

const makeEditor = () => {
  const destroyHandlers: (() => void)[] = []
  const editor = {
    isEmpty: false,
    isDestroyed: false,
    getJSON: () => typedDoc,
    on: (_event: 'destroy', handler: () => void) => destroyHandlers.push(handler),
    commands: {
      clearOnSubmit: () => {
        editor.isEmpty = true
      },
      setContent: jest.fn(() => {
        editor.isEmpty = false
      }),
      focus: jest.fn()
    },
    destroy: () => {
      destroyHandlers.forEach((handler) => handler())
      editor.isDestroyed = true
    }
  }
  return editor
}
let mockEditor = makeEditor()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  useFragment: (_fragment: unknown, ref: unknown) => ref,
  commitLocalUpdate: (_environment: unknown, update: (store: unknown) => void) =>
    update({get: () => mockDiscussionRecord})
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'u1', eventEmitter: {emit: () => {}}})
}))
jest.mock('../../hooks/useTipTapCommentEditor', () => ({
  useTipTapCommentEditor: () => ({editor: mockEditor})
}))
jest.mock('../../hooks/useTipTapTypingStatus', () => ({useTipTapTypingStatus: () => false}))
jest.mock('../../hooks/useInitialLocalState', () => ({__esModule: true, default: () => {}}))
jest.mock('../../mutations/AddCommentMutation', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../TipTapEditor/TipTapEditor', () => ({TipTapEditor: () => <div />}))
jest.mock('../Avatar/Avatar', () => ({__esModule: true, default: () => null}))
jest.mock('../SendCommentButton', () => ({
  __esModule: true,
  default: ({onSubmit}: {onSubmit: () => void}) => (
    <button data-send onClick={onSubmit}>
      Send
    </button>
  )
}))

type SendHandlers = {onError: (error: Error) => void; onCompleted: (res: unknown) => void}

const viewer = {id: 'u1', picture: 'u1.png', preferredName: 'Jordan'}
const discussion = {
  id: 'discussion1',
  meetingId: 'meeting1',
  isAnonymousComment: false,
  editingTaskId: null,
  team: {id: 'team1'},
  replyingTo: {
    id: 'comment1',
    createdByUser: {id: 'u1', preferredName: 'Jordan'},
    threadParentId: null
  }
}

let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>

const renderReply = () =>
  act(async () =>
    root.render(
      <DiscussionThreadInput
        allowedThreadables={['comment']}
        getMaxSortOrder={() => 0}
        discussion={discussion as unknown as DiscussionThreadInput_discussion$key}
        viewer={viewer as unknown as DiscussionThreadInput_viewer$key}
        isReply
        autoFocus={false}
      />
    )
  )

const sendReply = async () => {
  await renderReply()
  const sendButton = container.querySelector('[data-send]') as unknown as {click: () => void}
  await act(async () => sendButton.click())
  return jest.mocked(AddCommentMutation).mock.calls.at(-1)![2] as unknown as SendHandlers
}

beforeEach(() => {
  jest.mocked(AddCommentMutation).mockClear()
  mockEditor = makeEditor()
  mockStore.replyingToId = 'comment1'
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('a reply that fails goes back in its composer', async () => {
  const {onError} = await sendReply()
  expect(mockEditor.isEmpty).toBe(true)
  await act(async () => onError(new Error('This is too long to send.')))
  expect(mockEditor.commands.setContent).toHaveBeenCalledWith(typedDoc, {emitUpdate: false})
  expect(mockStore.replyingToId).toBe('comment1')
})

test('a reply composer closes once its reply is sent', async () => {
  const {onCompleted} = await sendReply()
  await act(async () => onCompleted({}))
  expect(mockStore.replyingToId).toBe(null)
})

test('text typed while a reply sends stays open', async () => {
  const {onCompleted} = await sendReply()
  mockEditor.isEmpty = false
  await act(async () => onCompleted({}))
  expect(mockStore.replyingToId).toBe('comment1')
})

const unmountThenDestroyEditor = async () => {
  await act(async () => root.unmount())
  mockEditor.destroy()
}

test('a reply to another comment, opened while one sends, stays open', async () => {
  const {onCompleted} = await sendReply()
  mockStore.replyingToId = 'comment2'
  await unmountThenDestroyEditor()
  await act(async () => onCompleted({}))
  expect(mockStore.replyingToId).toBe('comment2')
})

test('a reply composer that goes away while its reply sends takes its target with it', async () => {
  await sendReply()
  await unmountThenDestroyEditor()
  expect(mockStore.replyingToId).toBe(null)
})

test('a reply composer that goes away with nothing sending leaves its target to the one reopened', async () => {
  await renderReply()
  mockEditor.isEmpty = true
  await unmountThenDestroyEditor()
  expect(mockStore.replyingToId).toBe('comment1')
})
