import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {DiscussionThreadInput_discussion$key} from '~/__generated__/DiscussionThreadInput_discussion.graphql'
import type {DiscussionThreadInput_viewer$key} from '~/__generated__/DiscussionThreadInput_viewer.graphql'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {SORT_STEP} from '../../utils/constants'
import DiscussionThreadInput from '../DiscussionThreadInput'

const editorDoc = {
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'Ship it on Friday'}]}]
}
const mockCommitLocalUpdate = jest.fn()
const mockCommitAddComment = jest.fn()
const mockClearOnSubmit = jest.fn()
let mockSubmitting: boolean
let mockEditor: {
  isEmpty: boolean
  getJSON: () => typeof editorDoc
  commands: {clearOnSubmit: jest.Mock; focus: jest.Mock}
}
let mockEditorOptions: {onEnter: () => void}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  commitLocalUpdate: (...args: unknown[]) => mockCommitLocalUpdate(...args)
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1'})
}))
jest.mock('../../hooks/useTipTapCommentEditor', () => ({
  useTipTapCommentEditor: (_content: string, options: {onEnter: () => void}) => {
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

const discussion = {
  id: 'disc1',
  meetingId: 'meeting1',
  isAnonymousComment: false,
  editingTaskId: null,
  team: {id: 'team1'},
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

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCommitLocalUpdate.mockReset()
  mockCommitAddComment.mockReset()
  mockClearOnSubmit.mockReset()
  mockSubmitting = false
  mockEditor = {
    isEmpty: false,
    getJSON: () => editorDoc,
    commands: {clearOnSubmit: mockClearOnSubmit, focus: jest.fn()}
  }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderComposer = (replyingTo: typeof commentBeingAnswered | null = null) =>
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
        />
      </TooltipProvider>
    )
  )
const pressEnter = () =>
  act(async () => {
    mockEditorOptions.onEnter()
  })

test('sends the comment the viewer typed', async () => {
  await renderComposer()
  await pressEnter()
  expect(mockCommitAddComment).toHaveBeenCalledTimes(1)
  expect(mockCommitAddComment).toHaveBeenCalledWith({
    variables: {
      comment: {
        content: JSON.stringify(editorDoc),
        isAnonymous: false,
        discussionId: 'disc1',
        threadParentId: undefined,
        threadSortOrder: 3 + SORT_STEP
      }
    }
  })
  expect(mockClearOnSubmit).toHaveBeenCalledTimes(1)
})

test('replies under the comment being answered', async () => {
  await renderComposer(commentBeingAnswered)
  await pressEnter()
  expect(mockCommitAddComment).toHaveBeenCalledWith({
    variables: {comment: expect.objectContaining({threadParentId: 'comment0'})}
  })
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
