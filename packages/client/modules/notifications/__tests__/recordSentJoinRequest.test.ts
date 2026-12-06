import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import recordSentJoinRequest from '../recordSentJoinRequest'

const sentJoinRequestId = 'client:notification1:sentJoinRequest'

let recordSource: RecordSource
let environment: Environment

const createEnvironment = (domainJoinRequest: {__ref: string} | null) => {
  recordSource = new RecordSource({
    notification1: {
      __id: 'notification1',
      __typename: 'NotifyPromptToJoinOrg',
      id: 'notification1',
      status: 'UNREAD',
      activeDomain: 'acme.co',
      domainJoinRequest
    }
  })
  environment = new Environment({
    network: Network.create(() => {
      throw new Error('recordSentJoinRequest must not touch the network')
    }),
    store: new Store(recordSource)
  })
}

const record = (notificationId: string) =>
  commitLocalUpdate(environment, (store) => recordSentJoinRequest(store, notificationId))

test('links a sent request to the prompt', () => {
  createEnvironment(null)
  record('notification1')
  expect(recordSource.get('notification1')?.domainJoinRequest).toEqual({__ref: sentJoinRequestId})
  expect(recordSource.get(sentJoinRequestId)).toEqual({
    __id: sentJoinRequestId,
    __typename: 'DomainJoinRequest',
    id: sentJoinRequestId
  })
})

test('reuses its own request when the prompt lost the link', () => {
  createEnvironment(null)
  record('notification1')
  commitLocalUpdate(environment, (store) =>
    store.get('notification1')?.setValue(null, 'domainJoinRequest')
  )
  expect(recordSource.get('notification1')?.domainJoinRequest).toBeNull()
  record('notification1')
  expect(recordSource.get('notification1')?.domainJoinRequest).toEqual({__ref: sentJoinRequestId})
})

test('leaves a request the server already sent alone', () => {
  createEnvironment({__ref: 'domainJoinRequest1'})
  recordSource.set('domainJoinRequest1', {
    __id: 'domainJoinRequest1',
    __typename: 'DomainJoinRequest',
    id: 'domainJoinRequest1'
  })
  const recordIdsBefore = recordSource.getRecordIDs()
  record('notification1')
  expect(recordSource.get('notification1')?.domainJoinRequest).toEqual({
    __ref: 'domainJoinRequest1'
  })
  expect(recordSource.getRecordIDs()).toEqual(recordIdsBefore)
})

test("does nothing for a notification that isn't loaded", () => {
  createEnvironment(null)
  const recordIdsBefore = recordSource.getRecordIDs()
  record('notification2')
  expect(recordSource.getRecordIDs()).toEqual(recordIdsBefore)
  expect(recordSource.get('notification1')?.domainJoinRequest).toBeNull()
})
