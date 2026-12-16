import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitLocalUpdate} from 'relay-runtime'
import type {ThreadedCommentBase_comment$key} from '~/__generated__/ThreadedCommentBase_comment.graphql'
import type {ThreadedCommentBase_discussion$key} from '~/__generated__/ThreadedCommentBase_discussion.graphql'
import type {ThreadedCommentBase_viewer$key} from '~/__generated__/ThreadedCommentBase_viewer.graphql'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import ThreadedCommentBase from '../ThreadedCommentBase'
import createDiscussionEnvironment from './createDiscussionEnvironment'

const mockCommitLocalUpdate = jest.fn()
let mockOnReply: () => void

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  commitLocalUpdate: (...args: unknown[]) => mockCommitLocalUpdate(...args)
}))
jest.mock('../../hooks/useTipTapCommentEditor', () => ({
  useTipTapCommentEditor: () => ({editor: {commands: {}}})
}))
jest.mock('../TipTapEditor/TipTapEditor', () => ({TipTapEditor: () => <div />}))
jest.mock('../ThreadedCommentHeader', () => ({
  __esModule: true,
  default: ({onReply}: {onReply: () => void}) => {
    mockOnReply = onReply
    return <div />
  }
}))
jest.mock('../ThreadedCommentFooter', () => ({__esModule: true, default: () => null}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1'})
}))

const comment = {
  id: 'comment1',
  isActive: true,
  content: '{}',
  createdByUserNullable: {preferredName: 'Kai', picture: 'kai.png'},
  reactjis: []
} as unknown as ThreadedCommentBase_comment$key
const discussion = {
  id: 'disc1',
  meetingId: 'meeting1',
  teamId: 'team1',
  replyingTo: null
} as unknown as ThreadedCommentBase_discussion$key
const viewer = {} as unknown as ThreadedCommentBase_viewer$key

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCommitLocalUpdate.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const replyToTheComment = async (isLinkedFromViewer: boolean) => {
  await act(async () =>
    root.render(
      <ThreadedCommentBase
        allowedThreadables={['comment']}
        comment={comment}
        discussion={discussion}
        viewer={viewer}
        getMaxSortOrder={() => 0}
      />
    )
  )
  await act(async () => mockOnReply())
  expect(mockCommitLocalUpdate).toHaveBeenCalledTimes(1)
  const environment = createDiscussionEnvironment(
    {
      disc1: {__id: 'disc1', __typename: 'Discussion', id: 'disc1', replyingTo: null},
      comment1: {__id: 'comment1', __typename: 'Comment', id: 'comment1'}
    },
    isLinkedFromViewer
  )
  commitLocalUpdate(environment, mockCommitLocalUpdate.mock.calls[0][1])
  return environment.getStore().getSource().get('disc1')
}

test('opens a reply under the comment where no meeting query linked the discussion', async () => {
  const updatedDiscussion = await replyToTheComment(false)
  expect(updatedDiscussion?.replyingTo).toEqual({__ref: 'comment1'})
})

test('opens a reply under the comment the same way inside a meeting', async () => {
  const updatedDiscussion = await replyToTheComment(true)
  expect(updatedDiscussion?.replyingTo).toEqual({__ref: 'comment1'})
})
