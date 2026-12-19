import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act, type ComponentProps, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitLocalUpdate} from 'relay-runtime'
import type {DiscussionThreadInput_discussion$key} from '~/__generated__/DiscussionThreadInput_discussion.graphql'
import type {DiscussionThreadInput_viewer$key} from '~/__generated__/DiscussionThreadInput_viewer.graphql'
import {plaintextToTipTap} from '../../shared/tiptap/plaintextToTipTap'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {SORT_STEP} from '../../utils/constants'
import DiscussionThreadInput from '../DiscussionThreadInput'
import createDiscussionEnvironment from './createDiscussionEnvironment'

const editorDoc = {
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'Ship it on Friday'}]}]
}
const mockCommitLocalUpdate = jest.fn()
const mockCommitAddComment = jest.fn()
const mockCreateTask = jest.fn()
const mockClearOnSubmit = jest.fn()
const mockShowSnackbar = jest.fn()
let mockSubmitting: boolean
let mockEditor: {
  isEmpty: boolean
  isDestroyed: boolean
  getJSON: () => typeof editorDoc
  on: (event: 'destroy', handler: () => void) => void
  destroy: () => void
  commands: {clearOnSubmit: jest.Mock; focus: jest.Mock; setContent: jest.Mock}
}
let mockEditorOptions: {onEnter: () => void}
let mockEditorContent: string

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  commitLocalUpdate: (...args: unknown[]) => mockCommitLocalUpdate(...args)
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1', eventEmitter: {emit: mockShowSnackbar}})
}))
jest.mock('../../hooks/useTipTapCommentEditor', () => ({
  useTipTapCommentEditor: (content: string, options: {onEnter: () => void}) => {
    mockEditorContent = content
    mockEditorOptions = options
    return {editor: mockEditor}
  }
}))
jest.mock('../../hooks/useTipTapTypingStatus', () => ({useTipTapTypingStatus: () => {}}))
jest.mock('../../hooks/useInitialLocalState', () => ({__esModule: true, default: () => {}}))
jest.mock('../TipTapEditor/TipTapEditor', () => ({TipTapEditor: () => <div />}))
jest.mock('../../mutations/useAddCommentMutation', () => ({
  __esModule: true,
  default: () => [mockCommitAddComment, mockSubmitting]
}))
jest.mock('../../mutations/useSuggestPollMutation', () => ({
  __esModule: true,
  default: () => [() => {}, false]
}))
jest.mock('../../mutations/CreateTaskMutation', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockCreateTask(...args)
}))

const discussion = {
  id: 'disc1',
  meetingId: 'meeting1',
  isAnonymousComment: false,
  editingTaskId: null,
  team: {id: 'team1', organization: {useAI: true}},
  replyingTo: null
}
const viewer = {
  id: 'user1',
  picture: 'jo.png',
  preferredName: 'Jo'
} as unknown as DiscussionThreadInput_viewer$key
const commentBeingAnswered = {
  id: 'comment0',
  threadParentId: null,
  createdByUser: {id: 'user2', preferredName: 'Sam'}
}
const commentHandedOver = {
  id: 'comment2',
  threadParentId: null,
  createdByUser: {id: 'user2', preferredName: 'Kai'}
}

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCommitLocalUpdate.mockReset()
  mockCommitAddComment.mockReset()
  mockCreateTask.mockReset()
  mockClearOnSubmit.mockReset()
  mockShowSnackbar.mockReset()
  mockSubmitting = false
  const destroyHandlers: (() => void)[] = []
  mockEditor = {
    isEmpty: false,
    isDestroyed: false,
    getJSON: () => editorDoc,
    on: (_event, handler) => destroyHandlers.push(handler),
    destroy: () => {
      destroyHandlers.forEach((handler) => handler())
      mockEditor.isDestroyed = true
    },
    commands: {clearOnSubmit: mockClearOnSubmit, focus: jest.fn(), setContent: jest.fn()}
  }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderComposer = (
  replyingTo: typeof commentBeingAnswered | null = null,
  props: Partial<ComponentProps<typeof DiscussionThreadInput>> = {}
) =>
  act(async () =>
    root.render(
      <TooltipProvider>
        <DiscussionThreadInput
          allowedThreadables={['comment']}
          getMaxSortOrder={() => 3}
          discussion={
            {...discussion, replyingTo} as unknown as DiscussionThreadInput_discussion$key
          }
          viewer={viewer}
          isReply={!!replyingTo}
          {...props}
        />
      </TooltipProvider>
    )
  )
const pressEnter = () =>
  act(async () => {
    mockEditorOptions.onEnter()
  })
type SendConfig = {
  variables: {comment: {threadParentId?: string}}
  onError: (error: Error) => void
  onCompleted: (response: unknown, errors?: {message: string}[] | null) => void
}
const lastSend = () => mockCommitAddComment.mock.calls.at(-1)![0] as SendConfig
const sentThreadParentId = () =>
  (mockCommitAddComment.mock.calls[0][0] as {variables: {comment: {threadParentId?: string}}})
    .variables.comment.threadParentId
const sendButton = () => container.querySelector('button')!
const anonymousSwitch = () => container.querySelector<HTMLElement>('span.rounded-full')!
const runCapturedUpdate = (isLinkedFromViewer: boolean, discussionFields: object) => {
  const environment = createDiscussionEnvironment(
    {
      disc1: {__id: 'disc1', __typename: 'Discussion', id: 'disc1', ...discussionFields},
      comment0: {__id: 'comment0', __typename: 'Comment', id: 'comment0'}
    },
    isLinkedFromViewer
  )
  commitLocalUpdate(environment, mockCommitLocalUpdate.mock.calls[0][1])
  return environment.getStore().getSource().get('disc1')
}

test('sends the comment the viewer typed', async () => {
  await renderComposer()
  await pressEnter()
  expect(mockCommitAddComment).toHaveBeenCalledTimes(1)
  expect(lastSend().variables).toEqual({
    comment: {
      content: JSON.stringify(editorDoc),
      isAnonymous: false,
      discussionId: 'disc1',
      threadParentId: undefined,
      threadSortOrder: 3 + SORT_STEP
    }
  })
  expect(mockClearOnSubmit).toHaveBeenCalledTimes(1)
})

test('puts focus back in the editor after a send', async () => {
  const editorCommands: string[] = []
  mockClearOnSubmit.mockImplementation(() => editorCommands.push('clearOnSubmit'))
  mockEditor.commands.focus.mockImplementation((position: string) =>
    editorCommands.push(`focus ${position}`)
  )
  await renderComposer()
  await pressEnter()
  expect(editorCommands).toEqual(['clearOnSubmit', 'focus end'])
})

test('puts focus back in the editor after a send from the Send button', async () => {
  await renderComposer()
  await act(async () => sendButton().click())
  expect(mockCommitAddComment).toHaveBeenCalledTimes(1)
  expect(mockEditor.commands.focus).toHaveBeenCalledWith('end')
})

test.each([
  ['a comment is on its way', {isSubmitting: true, isEmpty: false}],
  ['the comment is empty', {isSubmitting: false, isEmpty: true}]
])('leaves focus alone when nothing is sent because %s', async (_why, {isSubmitting, isEmpty}) => {
  mockSubmitting = isSubmitting
  mockEditor.isEmpty = isEmpty
  await renderComposer()
  await pressEnter()
  expect(mockEditor.commands.focus).not.toHaveBeenCalled()
})

test('replies under the comment being answered', async () => {
  await renderComposer(commentBeingAnswered)
  await pressEnter()
  expect(sentThreadParentId()).toBe('comment0')
  expect(mockCommitLocalUpdate).not.toHaveBeenCalled()
  mockEditor.isEmpty = true
  await act(async () => lastSend().onCompleted({}))
  expect(mockCommitLocalUpdate).toHaveBeenCalledTimes(1)
})

test('sends nothing while a comment is on its way', async () => {
  mockSubmitting = true
  await renderComposer()
  await pressEnter()
  expect(mockCommitAddComment).not.toHaveBeenCalled()
})

test('sends nothing for an empty comment', async () => {
  mockEditor.isEmpty = true
  await renderComposer()
  await pressEnter()
  expect(mockCommitAddComment).not.toHaveBeenCalled()
})

test('answers the comment it is handed, starting with an @mention of its author', async () => {
  await renderComposer(null, {replyTarget: commentHandedOver})
  expect(JSON.parse(mockEditorContent)).toEqual({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {type: 'mention', attrs: {id: 'user2', label: 'Kai'}},
          {type: 'text', text: ' '}
        ]
      }
    ]
  })
  await pressEnter()
  expect(sentThreadParentId()).toBe('comment2')
})

test("answers a reply's thread when handed a reply", async () => {
  await renderComposer(null, {
    replyTarget: {...commentHandedOver, id: 'comment5', threadParentId: 'comment2'}
  })
  await pressEnter()
  expect(sentThreadParentId()).toBe('comment2')
})

test('starts empty when the comment it is handed is anonymous', async () => {
  await renderComposer(null, {replyTarget: {...commentHandedOver, createdByUser: null}})
  expect(mockEditorContent).toBe(JSON.stringify(plaintextToTipTap('')))
  await pressEnter()
  expect(sentThreadParentId()).toBe('comment2')
})

test('sends a top-level comment when handed no comment, even with a reply open in the discussion', async () => {
  await renderComposer(commentBeingAnswered, {replyTarget: null, isReply: false})
  expect(mockEditorContent).toBe(JSON.stringify(plaintextToTipTap('')))
  await pressEnter()
  expect(mockCommitAddComment).toHaveBeenCalledTimes(1)
  expect(sentThreadParentId()).toBeUndefined()
})

test('files a task under the comment it is handed', async () => {
  await renderComposer(null, {
    allowedThreadables: ['comment', 'task'],
    isReply: true,
    replyTarget: commentHandedOver
  })
  const addTaskButton = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Add a task'
  )!
  await act(async () => addTaskButton.click())
  expect(mockCreateTask).toHaveBeenCalledWith(
    expect.anything(),
    {newTask: expect.objectContaining({threadParentId: 'comment2'})},
    expect.objectContaining({onError: expect.any(Function)})
  )
})

test("can't send from a box that takes no comments", async () => {
  await renderComposer(null, {allowedThreadables: [], replyTarget: commentHandedOver})
  expect(sendButton().disabled).toBe(true)
  await pressEnter()
  expect(mockCommitAddComment).not.toHaveBeenCalled()
})

test('keeps Send on in a box that takes comments', async () => {
  await renderComposer(null, {replyTarget: commentHandedOver})
  expect(sendButton().disabled).toBe(false)
})

test('hands its editor to the caller', async () => {
  const editorRef = createRef<Editor>()
  await renderComposer(null, {editorRef})
  expect(editorRef.current).toBe(mockEditor)
})

test.each([
  ['where no meeting query linked the discussion', false],
  ['the same way inside a meeting', true]
])('clears the comment it answered %s', async (_where, isLinkedFromViewer) => {
  await renderComposer(commentBeingAnswered)
  await pressEnter()
  mockEditor.isEmpty = true
  await act(async () => lastSend().onCompleted({}))
  const updatedDiscussion = runCapturedUpdate(isLinkedFromViewer, {replyingTo: {__ref: 'comment0'}})
  expect(updatedDiscussion?.replyingTo).toBeNull()
})

test.each([
  ['where no meeting query linked it', false],
  ['the same way inside a meeting', true]
])('toggles anonymity on the discussion %s', async (_where, isLinkedFromViewer) => {
  await renderComposer()
  await act(async () => anonymousSwitch().click())
  const updatedDiscussion = runCapturedUpdate(isLinkedFromViewer, {isAnonymousComment: false})
  expect(updatedDiscussion?.isAnonymousComment).toBe(true)
})

describe('while a reply sends', () => {
  let replyingToId: string | null
  const discussionRecord = {
    getLinkedRecord: () => (replyingToId ? {getDataID: () => replyingToId} : undefined),
    setValue: (value: null) => {
      replyingToId = value
    }
  }

  beforeEach(() => {
    replyingToId = 'comment0'
    mockClearOnSubmit.mockImplementation(() => {
      mockEditor.isEmpty = true
    })
    mockCommitLocalUpdate.mockImplementation(
      (_environment: unknown, update: (store: unknown) => void) =>
        update({get: () => discussionRecord})
    )
  })

  const sendReply = async () => {
    await renderComposer(commentBeingAnswered)
    await pressEnter()
    return lastSend()
  }
  const unmountThenDestroyEditor = async () => {
    await act(async () => root.unmount())
    mockEditor.destroy()
  }

  test('a reply that fails goes back in its composer and says why', async () => {
    const {onError} = await sendReply()
    expect(mockEditor.isEmpty).toBe(true)
    await act(async () => onError(new Error('This is too long to send.')))
    expect(mockEditor.commands.setContent).toHaveBeenCalledWith(editorDoc, {emitUpdate: false})
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'addSnackbar',
      expect.objectContaining({message: 'This is too long to send.'})
    )
    expect(replyingToId).toBe('comment0')
  })

  test('a reply composer closes once its reply is sent', async () => {
    const {onCompleted} = await sendReply()
    await act(async () => onCompleted({}))
    expect(replyingToId).toBe(null)
  })

  test('text typed while a reply sends stays open', async () => {
    const {onCompleted} = await sendReply()
    mockEditor.isEmpty = false
    await act(async () => onCompleted({}))
    expect(replyingToId).toBe('comment0')
  })

  test('a reply to another comment, opened while one sends, stays open', async () => {
    const {onCompleted} = await sendReply()
    replyingToId = 'comment2'
    await unmountThenDestroyEditor()
    await act(async () => onCompleted({}))
    expect(replyingToId).toBe('comment2')
  })

  test('a reply composer that goes away while its reply sends takes its target with it', async () => {
    await sendReply()
    await unmountThenDestroyEditor()
    expect(replyingToId).toBe(null)
  })

  test('a reply composer that goes away with nothing sending leaves its target to the one reopened', async () => {
    await renderComposer(commentBeingAnswered)
    mockEditor.isEmpty = true
    await unmountThenDestroyEditor()
    expect(replyingToId).toBe('comment0')
  })
})

describe('on screen', () => {
  let scrollIntoView: jest.SpyInstance
  let getBoundingClientRect: jest.SpyInstance

  beforeEach(() => {
    getBoundingClientRect = jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 100, 40))
    scrollIntoView = jest.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
  })

  afterEach(() => {
    getBoundingClientRect.mockRestore()
    scrollIntoView.mockRestore()
  })

  test('leaves focus and scroll alone when asked', async () => {
    await renderComposer(null, {autoFocus: false, shouldScrollIntoView: false})
    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(mockEditor.commands.focus).not.toHaveBeenCalled()
  })

  test('still scrolls into view by default', async () => {
    await renderComposer()
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(mockEditor.commands.focus).toHaveBeenCalledWith('end')
  })
})
