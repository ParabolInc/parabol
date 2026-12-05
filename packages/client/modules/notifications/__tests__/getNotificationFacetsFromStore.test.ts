import {
  commitLocalUpdate,
  createOperationDescriptor,
  createReaderSelector,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import NotificationSubscription from '../../../__generated__/NotificationSubscription.graphql'
import NotificationsRouteQuery from '../../../__generated__/NotificationsRouteQuery.graphql'
import type {useInboxNotifications_viewer$data} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import inboxNotificationsViewerFragment from '../../../__generated__/useInboxNotifications_viewer.graphql'
import handleAddNotifications from '../../../mutations/handlers/handleAddNotifications'
import getNotificationFacets from '../getNotificationFacets'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../__generated__/getNotificationFacets_notification.graphql').default
}))

const viewerId = 'user1'
const pageVariables = {first: 500, readAfter: '2026-11-03T00:00:00.000Z'}
const pageOperation = createOperationDescriptor(NotificationsRouteQuery, pageVariables)
const createdAt = '2026-12-03T10:00:00.000Z'

const kickedOut = {
  __typename: 'NotifyKickedOut',
  id: 'notification1',
  type: 'KICKED_OUT',
  status: 'UNREAD',
  createdAt,
  evictor: {id: 'user2', preferredName: 'Dana Lee', picture: ''},
  team: {id: 'team2', name: 'Platform'}
}
const responseMentioned = {
  __typename: 'NotifyResponseMentioned',
  id: 'notification2',
  type: 'RESPONSE_MENTIONED',
  status: 'UNREAD',
  createdAt,
  response: {id: 'response1', user: {id: 'user3', preferredName: 'Lee Park', picture: ''}},
  meeting: {
    __typename: 'TeamPromptMeeting',
    id: 'meeting1',
    name: 'Daily Standup',
    team: {id: 'team1', name: 'C Team'}
  }
}
const pageAccessRequested = {
  __typename: 'NotifyPageAccessRequested',
  id: 'notification3',
  type: 'PAGE_ACCESS_REQUESTED',
  status: 'READ',
  createdAt,
  name: 'Riley Chen',
  email: 'riley@acme.co',
  picture: null,
  role: 'editor',
  page: {id: 'page:1', title: 'Roadmap', isSyncedBlock: false}
}
const notificationsInListOrder = [kickedOut, responseMentioned, pageAccessRequested]
const searchTextsInListOrder = [
  'Dana Lee\nPlatform',
  'Lee Park\nDaily Standup\nC Team',
  'Riley Chen\nriley@acme.co\nRoadmap'
]

const createEnvironment = () =>
  new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })

const loadPage = (environment: Environment, notifications: {id: string}[]) =>
  environment.commitPayload(pageOperation, {
    viewer: {
      id: viewerId,
      organizations: [],
      unreadNotificationCount: notifications.length,
      teams: [],
      notificationList: {
        edges: notifications.map((node) => ({cursor: node.id, node})),
        pageInfo: {hasNextPage: false, endCursor: null}
      }
    }
  })

const insertLive = (environment: Environment, notification: {id: string}) => {
  environment.commitPayload(createOperationDescriptor(NotificationSubscription, {}), {
    notificationSubscription: {
      fieldName: 'AddedNotification',
      AddedNotification: {
        addedNotification: notification,
        user: {id: viewerId, unreadNotificationCount: 1}
      }
    }
  })
  commitLocalUpdate(environment, (store) => {
    handleAddNotifications(store.get(notification.id)!, store)
  })
}

const readSearchTexts = (environment: Environment) => {
  const {data} = environment.lookup(
    createReaderSelector(
      inboxNotificationsViewerFragment,
      viewerId,
      pageVariables,
      pageOperation.request
    )
  )
  const viewer = data as useInboxNotifications_viewer$data
  return viewer.notificationList.edges.map(({node}) => getNotificationFacets(node!).searchText)
}

const unsentSubscriptionFieldNames = new Set(
  NotificationSubscription.operation.selections
    .flatMap((selection) => (selection.kind === 'LinkedField' ? selection.selections : []))
    .flatMap((selection) =>
      selection.kind === 'LinkedField' && selection.name !== 'AddedNotification'
        ? [selection.name]
        : []
    )
)
const missingFieldWarning =
  /^Warning: RelayResponseNormalizer: Payload did not contain a value for field `(\w+): /

const recordErrorsBesidesUnsentSubscriptionFields = () => {
  const otherErrors: unknown[][] = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    const [, missingFieldName] = String(errorArgs[0]).match(missingFieldWarning) ?? []
    if (!missingFieldName || !unsentSubscriptionFieldNames.has(missingFieldName)) {
      otherErrors.push(errorArgs)
    }
  })
  return otherErrors
}

afterEach(() => {
  jest.restoreAllMocks()
})

test('reads each type’s names from notifications loaded with the page', () => {
  const environment = createEnvironment()
  loadPage(environment, notificationsInListOrder)
  expect(readSearchTexts(environment)).toEqual(searchTextsInListOrder)
})

test('reads the same names from notifications the subscription inserts', () => {
  const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
  const environment = createEnvironment()
  loadPage(environment, [])
  for (const notification of [...notificationsInListOrder].reverse()) {
    insertLive(environment, notification)
  }
  expect(readSearchTexts(environment)).toEqual(searchTextsInListOrder)
  expect(otherErrors).toEqual([])
})
