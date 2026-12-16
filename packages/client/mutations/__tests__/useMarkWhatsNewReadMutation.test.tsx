import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import type {Environment, GraphQLResponse, Variables} from 'relay-runtime'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useMarkWhatsNewReadMutation from '../useMarkWhatsNewReadMutation'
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
    jest.requireActual('../../__generated__/useMarkWhatsNewReadMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

const viewerId = 'user1'
const entryId = 'WhatsNew:markReadEntry'
const markReadVariables = {entryId}
const readAt = '2026-12-09T10:00:00.000'
const markedReadPayload = {
  markWhatsNewRead: {
    whatsNewEntry: {id: entryId, readAt},
    user: {id: viewerId, unreadNotificationCount: 2}
  }
}
const entryPastExpiry = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: "What's new entry not found",
      extensions: {code: 'NOT_FOUND'}
    }
  ])
const serverFailure = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'Something went wrong',
      extensions: {code: 'INTERNAL_SERVER_ERROR'}
    }
  ])

let environment: Environment
let unmountProbe: () => Promise<void>
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerMarkRead: (response: GraphQLResponse) => void
let refuseMarkRead: (error: Error) => void
let executeMarkRead: ReturnType<typeof useMarkWhatsNewReadMutation>[0]
let isMarkingRead: boolean

const MarkWhatsNewReadProbe = () => {
  ;[executeMarkRead, isMarkingRead] = useMarkWhatsNewReadMutation()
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
    answer: answerMarkRead,
    refuse: refuseMarkRead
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
    [entryId]: {
      __id: entryId,
      __typename: 'WhatsNewEntry',
      id: entryId,
      readAt: null
    }
  }))
  unmountProbe = await renderInEnvironment(environment, <MarkWhatsNewReadProbe />)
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

test("marking read stores the entry's readAt and the server's unread count", async () => {
  await act(async () => {
    executeMarkRead({variables: markReadVariables})
  })
  expect(sentVariables).toEqual([markReadVariables])
  expect(isMarkingRead).toBe(true)
  expect(storedRecord(entryId)?.readAt).toBeNull()
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(3)
  await act(async () => answerMarkRead({data: markedReadPayload}))
  expect(isMarkingRead).toBe(false)
  expect(storedRecord(entryId)?.readAt).toBe(readAt)
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(2)
  expect(mockEmit).not.toHaveBeenCalled()
})

test('an impersonation session marks nothing', async () => {
  mockAtmosphere.authObj.rol = 'impersonate'
  await act(async () => {
    executeMarkRead({variables: markReadVariables})
  })
  expect(sentVariables).toEqual([])
  expect(isMarkingRead).toBe(false)
  expect(storedRecord(entryId)?.readAt).toBeNull()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('an entry past its expiry fails quietly', async () => {
  await act(async () => {
    executeMarkRead({variables: markReadVariables})
  })
  await act(async () => refuseMarkRead(entryPastExpiry()))
  expect(mockEmit).not.toHaveBeenCalled()
  expect(storedRecord(entryId)?.readAt).toBeNull()
  expect(storedRecord(viewerId)?.unreadNotificationCount).toBe(3)
})

test.each([
  ['a server error', serverFailure(), 'Something went wrong'],
  ['a network error', new Error('Network request failed'), 'Network request failed']
])('any other failure shows the snack: %s', async (_failureName, failure, message) => {
  await act(async () => {
    executeMarkRead({variables: markReadVariables})
  })
  await act(async () => refuseMarkRead(failure))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: `mutationError:${message}`,
    message,
    autoDismiss: 5
  })
  expect(storedRecord(entryId)?.readAt).toBeNull()
})

test("the caller's onError replaces the quiet failure and the snack", async () => {
  const callerOnError = jest.fn()
  await act(async () => {
    executeMarkRead({variables: markReadVariables, onError: callerOnError})
  })
  const refusal = entryPastExpiry()
  await act(async () => refuseMarkRead(refusal))
  expect(callerOnError).toHaveBeenCalledWith(refusal)
  expect(mockEmit).not.toHaveBeenCalled()
})
