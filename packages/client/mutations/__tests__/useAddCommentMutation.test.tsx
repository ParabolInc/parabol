import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  ConnectionHandler,
  type Environment,
  type GraphQLResponse,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useAddCommentMutation from '../useAddCommentMutation'
import addedCommentPayload from './addedCommentPayload'
import createHandAnsweredEnvironment from './createHandAnsweredEnvironment'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/useAddCommentMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1', eventEmitter: {emit: mockEmit}})
}))

const threadConnectionId = ConnectionHandler.getConnectionID('disc1', 'DiscussionThread_thread')
const {content: commentContent} = addedCommentPayload.addComment.comment
const commentInput = {
  content: commentContent,
  isAnonymous: false,
  discussionId: 'disc1',
  threadSortOrder: 1
}
const invalidDiscussionThread = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'Invalid discussion thread',
      extensions: {code: 'BAD_USER_INPUT'}
    }
  ])

let root: Root
let container: HTMLElement
let environment: Environment
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerAddComment: (response: GraphQLResponse) => void
let refuseAddComment: (error: Error) => void
let executeAddComment: ReturnType<typeof useAddCommentMutation>[0]
let isAddingComment: boolean

const AddCommentProbe = () => {
  ;[executeAddComment, isAddingComment] = useAddCommentMutation()
  return null
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  ;({
    environment,
    sentVariables,
    answer: answerAddComment,
    refuse: refuseAddComment
  } = createHandAnsweredEnvironment({
    'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: 'user1'}},
    user1: {__id: 'user1', __typename: 'User', id: 'user1'},
    meeting1: {__id: 'meeting1', __typename: 'RetrospectiveMeeting', id: 'meeting1'},
    disc1: {
      __id: 'disc1',
      __typename: 'Discussion',
      id: 'disc1',
      commentCount: 0,
      __DiscussionThread_thread_connection: {__ref: threadConnectionId}
    },
    [threadConnectionId]: {
      __id: threadConnectionId,
      __typename: 'ThreadableConnection',
      edges: {__refs: []}
    },
    comment0: {
      __id: 'comment0',
      __typename: 'Comment',
      id: 'comment0',
      threadSortOrder: 0,
      replies: {__refs: []}
    }
  }))
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <AddCommentProbe />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const storedRecord = (recordId: string) => environment.getStore().getSource().get(recordId)
const threadNodeIds = () => {
  const edgeIds = (storedRecord(threadConnectionId)?.edges as {__refs: string[]}).__refs
  return edgeIds.map((edgeId) => (storedRecord(edgeId)?.node as {__ref: string}).__ref)
}

test('sends the composer’s comment', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}})
  })
  expect(sentVariables).toEqual([
    {
      comment: {
        content: commentContent,
        isAnonymous: false,
        discussionId: 'disc1',
        threadSortOrder: 1
      }
    }
  ])
})

test('shows the comment in its thread at once, by the viewer', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}})
  })
  const [optimisticCommentId] = threadNodeIds()
  expect(threadNodeIds()).toHaveLength(1)
  expect(optimisticCommentId).toMatch(/-tmp$/)
  expect(storedRecord(optimisticCommentId!)).toMatchObject({
    content: commentContent,
    createdBy: 'user1',
    isActive: true,
    isViewerComment: true,
    createdByUser: {__ref: 'user1'}
  })
  expect(storedRecord('disc1')?.commentCount).toBe(1)
  expect(isAddingComment).toBe(true)
})

test('keeps an anonymous comment anonymous', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: {...commentInput, isAnonymous: true}}})
  })
  const [optimisticCommentId] = threadNodeIds()
  const optimisticComment = storedRecord(optimisticCommentId!)
  expect(optimisticComment?.createdBy).toBeNull()
  expect(optimisticComment?.createdByUser).toBeUndefined()
})

test('shows a reply under the comment it answers, without counting it', async () => {
  await act(async () => {
    executeAddComment({
      variables: {comment: {...commentInput, threadParentId: 'comment0'}}
    })
  })
  expect(storedRecord('comment0')?.replies).toEqual({__refs: [expect.stringMatching(/-tmp$/)]})
  expect(threadNodeIds()).toEqual([])
  expect(storedRecord('disc1')?.commentCount).toBe(0)
})

test('swaps in the server’s comment once it lands', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}})
  })
  await act(async () => answerAddComment({data: addedCommentPayload}))
  expect(threadNodeIds()).toEqual(['comment1'])
  expect(storedRecord('disc1')?.commentCount).toBe(1)
  expect(storedRecord('meeting1')?.isCommentUnread).toBe(true)
  expect(mockEmit).not.toHaveBeenCalled()
  expect(isAddingComment).toBe(false)
})

test('takes the comment back and snacks when the server refuses', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}})
  })
  await act(async () => refuseAddComment(invalidDiscussionThread()))
  expect(threadNodeIds()).toEqual([])
  expect(storedRecord('disc1')?.commentCount).toBe(0)
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'mutationError:Invalid discussion thread',
    message: 'Invalid discussion thread',
    autoDismiss: 5
  })
  expect(isAddingComment).toBe(false)
})

test('snacks an error that comes with the server’s answer', async () => {
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}})
  })
  await act(async () =>
    answerAddComment({
      data: addedCommentPayload,
      errors: [{name: 'GraphQLError', message: 'Reactjis could not load'}]
    })
  )
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'mutationError:Reactjis could not load',
    message: 'Reactjis could not load',
    autoDismiss: 5
  })
})

test('lets the caller replace the handlers', async () => {
  const callerOnError = jest.fn()
  await act(async () => {
    executeAddComment({variables: {comment: commentInput}, onError: callerOnError})
  })
  const refusal = invalidDiscussionThread()
  await act(async () => refuseAddComment(refusal))
  expect(callerOnError).toHaveBeenCalledWith(refusal)
  expect(mockEmit).not.toHaveBeenCalled()
})
