import {commitMutation as commitMutationReal} from 'react-relay'
import type Atmosphere from '../../Atmosphere'
import SetNotificationStatusMutation from '../SetNotificationStatusMutation'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({commitMutation: jest.fn(() => ({dispose: () => {}}))}))

const commitMutation = jest.mocked(commitMutationReal)
const atmosphereAs = (rol: 'impersonate' | null) =>
  ({authObj: {sub: 'user1', rol}, eventEmitter: {emit: jest.fn()}}) as unknown as Atmosphere
const statusVariables = {notificationId: 'notification1', status: 'READ'} as const

beforeEach(() => commitMutation.mockClear())

test('an impersonation session sends nothing', () => {
  const skippedDisposable = SetNotificationStatusMutation(
    atmosphereAs('impersonate'),
    statusVariables,
    {}
  )

  expect(commitMutation).not.toHaveBeenCalled()
  expect(() => skippedDisposable.dispose()).not.toThrow()
})

test("a person's own session sends the mutation", () => {
  SetNotificationStatusMutation(atmosphereAs(null), statusVariables, {})

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(commitMutation.mock.calls[0]![1]).toMatchObject({variables: statusVariables})
})
