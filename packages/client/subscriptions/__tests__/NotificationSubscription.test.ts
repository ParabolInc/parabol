import {
  ConnectionHandler,
  commitLocalUpdate,
  createOperationDescriptor,
  createReaderSelector,
  Environment,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import NotificationContentPickerFragment from '../../__generated__/NotificationContentPicker_notification.graphql'
import NotificationListRowFragment from '../../__generated__/NotificationListRow_notification.graphql'
import NotificationSubscriptionArtifact from '../../__generated__/NotificationSubscription.graphql'
import OrganizationsQuery from '../../__generated__/OrganizationsQuery.graphql'
import PaymentRejectedContentFragment from '../../__generated__/PaymentRejectedContent_notification.graphql'
import type Atmosphere from '../../Atmosphere'
import NotificationSubscription from '../NotificationSubscription'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/NotificationSubscription.graphql').default
}))
jest.mock('../../mutations/toasts/popNotificationToast', () => ({
  popNotificationToastOnNext: jest.fn()
}))
jest.mock('../../mutations/toasts/updateNotificationToast', () => ({
  updateNotificationToastOnNext: jest.fn()
}))

const viewerId = 'user1'
const ownOrg = {
  id: 'org1',
  isBillingLeader: true,
  name: 'Alpha Org',
  orgUserCount: {activeUserCount: 1, inactiveUserCount: 0},
  picture: null,
  tier: 'starter',
  billingTier: 'starter'
}
const joinedOrg = {
  id: 'org2',
  isBillingLeader: false,
  name: 'Beta Org',
  orgUserCount: {activeUserCount: 4, inactiveUserCount: 1},
  picture: null,
  tier: 'team',
  billingTier: 'team',
  isPaid: true
}

const createTestAtmosphere = (data: Record<string, unknown>) => {
  const environment = new Environment({
    network: Network.create(
      () => Observable.create(() => {}),
      () =>
        Observable.create((sink) => {
          sink.next({data})
          sink.complete()
        })
    ),
    store: new Store(new RecordSource())
  })
  return Object.assign(environment, {
    registerSubscription: () => 'notificationSubscription',
    unregisterSub: () => {}
  }) as unknown as Atmosphere
}

describe('NotificationSubscription', () => {
  let errorSpy: jest.SpyInstance
  let warnSpy: jest.SpyInstance
  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })

  it('adds an organization joined by accepting an invitation with what the organizations list reads', () => {
    const atmosphere = createTestAtmosphere({
      notificationSubscription: {
        fieldName: 'AcceptTeamInvitationPayload',
        AcceptTeamInvitationPayload: {
          error: null,
          meetingId: null,
          meeting: null,
          teamLead: null,
          team: {
            id: 'team2',
            name: 'Beta Team',
            activeMeetings: [],
            organization: joinedOrg
          }
        }
      }
    })
    const organizationsQuery = createOperationDescriptor(OrganizationsQuery, {})
    atmosphere.commitPayload(organizationsQuery, {
      viewer: {id: viewerId, organizations: [ownOrg]}
    })
    atmosphere.retain(organizationsQuery)

    NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

    const snapshot = atmosphere.lookup(organizationsQuery.fragment)
    const {organizations} = (snapshot.data as {viewer: {organizations: {id: string}[]}}).viewer
    expect(organizations.map(({id}) => id)).toEqual([ownOrg.id, joinedOrg.id])
    expect(snapshot.isMissingData).toBe(false)
  })

  it.each([
    ['AddedNotification', 'addedNotification'],
    ['UpdatedNotification', 'updatedNotification']
  ])('keeps the unread count the server sends with %s', (fieldName, notificationField) => {
    const atmosphere = createTestAtmosphere({
      notificationSubscription: {
        fieldName,
        [fieldName]: {
          [notificationField]: null,
          user: {id: viewerId, unreadNotificationCount: 4}
        }
      }
    })

    NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

    expect(atmosphere.getStore().getSource().get(viewerId)?.unreadNotificationCount).toBe(4)
  })

  it("keeps the entry's readAt and the unread count the server sends with a What's new entry read in another tab", () => {
    const whatsNewEntryId = 'WhatsNew:markReadEntry'
    const atmosphere = createTestAtmosphere({
      notificationSubscription: {
        fieldName: 'MarkWhatsNewReadPayload',
        MarkWhatsNewReadPayload: {
          whatsNewEntry: {id: whatsNewEntryId, readAt: '2026-12-09T10:00:00.000'},
          user: {id: viewerId, unreadNotificationCount: 1}
        }
      }
    })

    NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

    const records = atmosphere.getStore().getSource()
    expect(records.get(whatsNewEntryId)?.readAt).toBe('2026-12-09T10:00:00.000')
    expect(records.get(viewerId)?.unreadNotificationCount).toBe(1)
  })

  it('puts an added notification first in the Inbox with everything its row reads', () => {
    const paymentRejectedNotificationId = 'notification2'
    const atmosphere = createTestAtmosphere({
      notificationSubscription: {
        fieldName: 'AddedNotification',
        AddedNotification: {
          addedNotification: {
            __typename: 'NotifyPaymentRejected',
            id: paymentRejectedNotificationId,
            type: 'PAYMENT_REJECTED',
            status: 'UNREAD',
            createdAt: '2026-12-03T10:00:00.000Z',
            brand: 'Visa',
            last4: '4242',
            organization: {
              id: ownOrg.id,
              name: ownOrg.name,
              creditCard: {brand: 'Visa', last4: '4242'}
            }
          },
          user: {id: viewerId, unreadNotificationCount: 1}
        }
      }
    })
    const inboxConnId = ConnectionHandler.getConnectionID(
      viewerId,
      'useInboxNotifications_notificationList'
    )
    commitLocalUpdate(atmosphere, (store) => {
      const viewer = store.create(viewerId, 'User')
      store.getRoot().setLinkedRecord(viewer, 'viewer')
      const inboxConnection = store.create(inboxConnId, 'NotificationListConnection')
      inboxConnection.setLinkedRecords([], 'edges')
      viewer.setLinkedRecord(inboxConnection, inboxConnId.slice(`client:${viewerId}:`.length))
    })

    NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

    const source = atmosphere.getStore().getSource()
    const [firstEdgeId] = (source.get(inboxConnId)?.edges as {__refs: string[]}).__refs
    expect(source.get(firstEdgeId!)?.node).toEqual({__ref: paymentRejectedNotificationId})
    const subscriptionOwner = createOperationDescriptor(
      NotificationSubscriptionArtifact,
      {}
    ).request
    const rowFragments = [
      NotificationListRowFragment,
      NotificationContentPickerFragment,
      PaymentRejectedContentFragment
    ]
    const missingDataByFragment = rowFragments.map((fragment) => [
      fragment.name,
      atmosphere.lookup(
        createReaderSelector(fragment, paymentRejectedNotificationId, {}, subscriptionOwner)
      ).isMissingData
    ])
    expect(missingDataByFragment).toEqual(rowFragments.map(({name}) => [name, false]))
  })

  it('skips a payload the server could not resolve, so later store updates still apply', () => {
    const atmosphere = createTestAtmosphere({
      notificationSubscription: {
        fieldName: 'MeetingStageTimeLimitPayload',
        MeetingStageTimeLimitPayload: null
      }
    })
    NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

    expect(() =>
      commitLocalUpdate(atmosphere, (store) => {
        store.getRoot().setValue(true, 'isUpdated')
      })
    ).not.toThrow()
  })
})
