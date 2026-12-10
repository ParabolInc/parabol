import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import type {Environment, GraphQLResponse, Variables} from 'relay-runtime'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useSetSupportThreadSeenMutation from '../useSetSupportThreadSeenMutation'
import createHandAnsweredEnvironment from './createHandAnsweredEnvironment'
import renderInEnvironment from './renderInEnvironment'

const mockEmit = jest.fn()
const mockAtmosphere: {authObj: {rol: 'impersonate' | null}; eventEmitter: {emit: jest.Mock}} = {
  authObj: {rol: null},
  eventEmitter: {emit: mockEmit}
}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useSetSupportThreadSeenMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

const viewerId = 'user1'
const supportThreadId = 'supportThread:a1'
const markSeenVariables = {threadId: supportThreadId, messageId: 'supportMessage:m2'}
const markedSeenPayload = {
  setSupportThreadSeen: {
    thread: {
      id: supportThreadId,
      status: 'open',
      threadStatus: 'open',
      subject: 'Billing',
      lastMessageAt: '2026-12-09T10:05:00.000',
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: true,
      organization: {id: 'org1', name: 'Acme'},
      lastMessage: {
        id: 'supportMessage:m2',
        plaintextContent: 'Done.',
        author: {userId: null, name: 'Maya', isStaff: true}
      },
      members: [{name: 'Maya', isStaff: true}],
      typingAuthors: []
    },
    user: {id: viewerId, unreadNotificationCount: 1}
  }
}

let environment: Environment
let unmountProbe: () => Promise<void>
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerMarkSeen: (response: GraphQLResponse) => void
let refuseMarkSeen: (error: Error) => void
let executeMarkSeen: ReturnType<typeof useSetSupportThreadSeenMutation>[0]
let isMarkingSeen: boolean

const MarkSeenProbe = () => {
  ;[executeMarkSeen, isMarkingSeen] = useSetSupportThreadSeenMutation()
  return null
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  mockAtmosphere.authObj.rol = null
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  ;({
    environment,
    sentVariables,
    answer: answerMarkSeen,
    refuse: refuseMarkSeen
  } = createHandAnsweredEnvironment({
    'client:root': {
      __id: 'client:root',
      __typename: '__Root',
      viewer: {__ref: viewerId}
    },
    [viewerId]: {
      __id: viewerId,
      __typename: 'User',
      id: viewerId,
      unreadNotificationCount: 3
    },
    [supportThreadId]: {
      __id: supportThreadId,
      __typename: 'SupportThread',
      id: supportThreadId,
      unreadCount: 2
    }
  }))
  unmountProbe = await renderInEnvironment(environment, <MarkSeenProbe />)
})

afterEach(async () => {
  try {
    await unmountProbe()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const storedRecord = (recordId: string) => environment.getStore().getSource().get(recordId)

test("marking seen stores the thread's unreadCount and the viewer's count", async () => {
  await act(async () => {
    executeMarkSeen({variables: markSeenVariables})
  })
  expect(sentVariables).toEqual([markSeenVariables])
  expect(isMarkingSeen).toBe(true)
  expect(storedRecord(supportThreadId)?.unreadCount).toBe(2)
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(3)
  await act(async () => answerMarkSeen({data: markedSeenPayload}))
  expect(isMarkingSeen).toBe(false)
  expect(storedRecord(supportThreadId)?.unreadCount).toBe(0)
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(1)
  expect(mockEmit).not.toHaveBeenCalled()
})

test('an impersonation session marks nothing', async () => {
  mockAtmosphere.authObj.rol = 'impersonate'
  await act(async () => {
    executeMarkSeen({variables: markSeenVariables})
  })
  expect(sentVariables).toEqual([])
  expect(isMarkingSeen).toBe(false)
  expect(storedRecord(supportThreadId)?.unreadCount).toBe(2)
})

test.each([
  [
    'a server error',
    new GraphQLServerError([
      {name: 'GraphQLError', message: 'Thread not found', extensions: {code: 'NOT_FOUND'}}
    ])
  ],
  ['a network error', new Error('Network request failed')]
])('a failure shows no snack: %s', async (_failureName, failure) => {
  await act(async () => {
    executeMarkSeen({variables: markSeenVariables})
  })
  await act(async () => refuseMarkSeen(failure))
  expect(isMarkingSeen).toBe(false)
  expect(mockEmit).not.toHaveBeenCalled()
  expect(storedRecord(supportThreadId)?.unreadCount).toBe(2)
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(3)
})
