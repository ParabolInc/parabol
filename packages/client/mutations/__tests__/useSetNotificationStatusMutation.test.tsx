import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {RecordSourceSelectorProxy} from 'relay-runtime'
import useSetNotificationStatusMutationArtifact from '../../__generated__/useSetNotificationStatusMutation.graphql'
import useSetNotificationStatusMutation from '../useSetNotificationStatusMutation'

const mockCommit = jest.fn()
const mockEmit = jest.fn()
const mockAtmosphere: {authObj: {sub: string; rol: 'impersonate' | null}; eventEmitter: object} = {
  authObj: {sub: 'user1', rol: null},
  eventEmitter: {emit: mockEmit}
}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useSetNotificationStatusMutation.graphql').default
}))
jest.mock('react-relay', () => ({useMutation: () => [mockCommit, false]}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

const statusVariables = {notificationId: 'n1', status: 'READ'} as const

let root: Root
let container: HTMLElement
let execute: ReturnType<typeof useSetNotificationStatusMutation>[0] | undefined

const Probe = () => {
  ;[execute] = useSetNotificationStatusMutation()
  return null
}

beforeEach(() => {
  mockCommit.mockClear()
  mockEmit.mockClear()
  mockAtmosphere.authObj.rol = null
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<Probe />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('an impersonation session commits nothing', () => {
  mockAtmosphere.authObj.rol = 'impersonate'

  execute!({variables: statusVariables})

  expect(mockCommit).not.toHaveBeenCalled()
})

test("commits with the caller's variables and handlers", () => {
  const onCompleted = jest.fn()

  execute!({variables: statusVariables, onCompleted})

  expect(mockCommit).toHaveBeenCalledTimes(1)
  expect(mockCommit.mock.calls[0]![0]).toEqual({
    variables: statusVariables,
    onCompleted,
    onError: expect.any(Function),
    optimisticUpdater: expect.any(Function)
  })
})

test("the caller's onError replaces the snackbar default", () => {
  const onError = jest.fn()

  execute!({variables: statusVariables, onError})

  expect(mockCommit.mock.calls[0]![0].onError).toBe(onError)
})

test('the default onError shows the error in a snackbar', () => {
  execute!({variables: statusVariables})

  mockCommit.mock.calls[0]![0].onError(new Error('Not allowed'))

  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not allowed'})
  )
})

test('the optimistic update sets the status on the notification and touches nothing else', () => {
  execute!({variables: statusVariables})
  const notificationProxy = {setValue: jest.fn()}
  const store = {
    get: jest.fn((id: string) => (id === 'n1' ? notificationProxy : null)),
    getRoot: jest.fn(),
    getRootField: jest.fn(),
    create: jest.fn(),
    delete: jest.fn()
  }

  mockCommit.mock.calls[0]![0].optimisticUpdater(store as unknown as RecordSourceSelectorProxy)

  expect(store.get).toHaveBeenCalledWith('n1')
  expect(notificationProxy.setValue).toHaveBeenCalledTimes(1)
  expect(notificationProxy.setValue).toHaveBeenCalledWith('READ', 'status')
  expect(store.getRoot).not.toHaveBeenCalled()
  expect(store.getRootField).not.toHaveBeenCalled()
  expect(store.create).not.toHaveBeenCalled()
  expect(store.delete).not.toHaveBeenCalled()
})

test('the optimistic update does nothing for a notification the store does not hold', () => {
  execute!({variables: {notificationId: 'missing', status: 'CLICKED'}})
  const store = {get: jest.fn(() => null)}

  expect(() =>
    mockCommit.mock.calls[0]![0].optimisticUpdater(store as unknown as RecordSourceSelectorProxy)
  ).not.toThrow()
})

test('the mutation selects the notifications it changed and the new unread count', () => {
  const selections = JSON.stringify(useSetNotificationStatusMutationArtifact.operation)

  expect(selections).toContain('unreadNotificationCount')
  expect(selections).toContain('notifications')
})
