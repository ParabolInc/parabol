import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {RecordSourceSelectorProxy} from 'relay-runtime'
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

test('the default onError shows the error in a snackbar', () => {
  execute!({variables: statusVariables})

  mockCommit.mock.calls[0]![0].onError(new Error('Not allowed'))

  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not allowed'})
  )
})

test('the optimistic update sets the status on the notification', () => {
  execute!({variables: statusVariables})
  const notificationProxy = {setValue: jest.fn()}
  const store = {
    get: jest.fn((id: string) => (id === 'n1' ? notificationProxy : null))
  }

  mockCommit.mock.calls[0]![0].optimisticUpdater(store as unknown as RecordSourceSelectorProxy)

  expect(store.get).toHaveBeenCalledWith('n1')
  expect(notificationProxy.setValue).toHaveBeenCalledTimes(1)
  expect(notificationProxy.setValue).toHaveBeenCalledWith('READ', 'status')
})

test('the optimistic update does nothing for a notification the store does not hold', () => {
  execute!({variables: {notificationId: 'missing', status: 'CLICKED'}})
  const store = {get: jest.fn(() => null)}

  expect(() =>
    mockCommit.mock.calls[0]![0].optimisticUpdater(store as unknown as RecordSourceSelectorProxy)
  ).not.toThrow()
})

test('sets each named notification status optimistically', () => {
  execute!({variables: {notificationIds: ['n1', 'n2'], status: 'READ'}})
  const firstNotificationProxy = {setValue: jest.fn()}
  const secondNotificationProxy = {setValue: jest.fn()}
  const store = {
    get: jest.fn((id: string) =>
      id === 'n1' ? firstNotificationProxy : id === 'n2' ? secondNotificationProxy : null
    )
  }

  mockCommit.mock.calls[0]![0].optimisticUpdater(store as unknown as RecordSourceSelectorProxy)

  expect(store.get.mock.calls).toEqual([['n1'], ['n2']])
  expect(firstNotificationProxy.setValue).toHaveBeenCalledTimes(1)
  expect(firstNotificationProxy.setValue).toHaveBeenCalledWith('READ', 'status')
  expect(secondNotificationProxy.setValue).toHaveBeenCalledTimes(1)
  expect(secondNotificationProxy.setValue).toHaveBeenCalledWith('READ', 'status')
})
