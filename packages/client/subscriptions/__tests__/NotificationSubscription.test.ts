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

  describe('support conversations', () => {
    const listedThreadId = 'supportThread:listed'
    const supportThreadId = 'supportThread:a1'
    const staffReplyAt = '2026-12-09T10:05:00.000'
    const supportThread = {
      id: supportThreadId,
      status: 'open',
      threadStatus: 'open',
      subject: 'Billing',
      lastMessageAt: staffReplyAt,
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 1,
      isStaffOnline: true,
      organization: {id: ownOrg.id, name: ownOrg.name},
      lastMessage: {
        id: 'supportMessage:latest',
        plaintextContent: 'Done.',
        author: {name: 'Maya', isStaff: true}
      }
    }
    const supportMembers = [
      {userId: viewerId, name: 'Jo', picture: null, isStaff: false},
      {userId: null, name: 'Maya', picture: null, isStaff: true}
    ]
    const countedUser = {id: viewerId, unreadNotificationCount: 2}

    const seedViewerThreads = (atmosphere: Atmosphere) => {
      commitLocalUpdate(atmosphere, (store) => {
        const viewer = store.create(viewerId, 'User')
        store.getRoot().setLinkedRecord(viewer, 'viewer')
        viewer.setValue(1, 'unreadNotificationCount')
        const listedThread = store.create(listedThreadId, 'SupportThread')
        const thread = store.create(supportThreadId, 'SupportThread')
        thread.setValue(0, 'unreadCount')
        thread.setValue('2026-12-09T09:00:00.000', 'lastMessageAt')
        viewer.setLinkedRecords([listedThread], 'supportThreads')
      })
    }

    const viewerThreadIds = (atmosphere: Atmosphere) => {
      const viewerThreads = atmosphere.getStore().getSource().get(viewerId)?.supportThreads as {
        __refs: string[]
      }
      return viewerThreads.__refs
    }

    it("a staff reply event updates the thread and the viewer's unread count", () => {
      const atmosphere = createTestAtmosphere({
        notificationSubscription: {
          fieldName: 'AddSupportMessagePayload',
          AddSupportMessagePayload: {
            thread: {
              ...supportThread,
              messages: [
                {
                  id: 'supportMessage:m2',
                  isInternal: false,
                  createdAt: staffReplyAt,
                  content: '{}',
                  author: {name: 'Maya', picture: null, isStaff: true}
                }
              ]
            },
            user: countedUser
          }
        }
      })
      seedViewerThreads(atmosphere)

      NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

      const records = atmosphere.getStore().getSource()
      expect(records.get(supportThreadId)).toMatchObject({
        unreadCount: 1,
        lastMessageAt: staffReplyAt
      })
      expect(records.get(viewerId)?.unreadNotificationCount).toBe(2)
      expect(viewerThreadIds(atmosphere)).toEqual([listedThreadId])
    })

    it('a staff-started thread event adds the thread to viewer.supportThreads once', () => {
      const atmosphere = createTestAtmosphere({
        notificationSubscription: {
          fieldName: 'CreateSupportThreadPayload',
          CreateSupportThreadPayload: {thread: supportThread, user: countedUser}
        }
      })
      seedViewerThreads(atmosphere)

      NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})
      NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

      expect(viewerThreadIds(atmosphere)).toEqual([listedThreadId, supportThreadId])
      expect(atmosphere.getStore().getSource().get(viewerId)?.unreadNotificationCount).toBe(2)
    })

    it('being added to a thread adds it to viewer.supportThreads', () => {
      const atmosphere = createTestAtmosphere({
        notificationSubscription: {
          fieldName: 'AddSupportThreadMemberPayload',
          AddSupportThreadMemberPayload: {
            thread: {...supportThread, members: supportMembers},
            user: countedUser
          }
        }
      })
      seedViewerThreads(atmosphere)

      NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

      expect(viewerThreadIds(atmosphere)).toEqual([listedThreadId, supportThreadId])
      expect(atmosphere.getStore().getSource().get(viewerId)?.unreadNotificationCount).toBe(2)
    })

    it('an edited staff reply changes the preview and subject, and leaves unreadNotificationCount and the pinned rows alone', () => {
      const lastMessageId = 'supportMessage:latest'
      const editedAt = '2026-12-09T10:30:00.000'
      const staffAuthor = {userId: null, name: 'Maya', picture: null, isStaff: true}
      const atmosphere = createTestAtmosphere({
        notificationSubscription: {
          fieldName: 'UpdateSupportMessagePayload',
          UpdateSupportMessagePayload: {
            thread: {
              ...supportThread,
              subject: 'Refund for the annual plan',
              unreadCount: 0,
              lastMessageAt: '2026-12-09T09:00:00.000',
              lastMessage: {
                id: lastMessageId,
                plaintextContent: 'Refunded.',
                author: staffAuthor
              },
              members: supportMembers,
              typingAuthors: []
            },
            message: {
              id: lastMessageId,
              content: '{}',
              createdAt: staffReplyAt,
              editedAt,
              isInternal: false,
              author: staffAuthor
            }
          }
        }
      })
      seedViewerThreads(atmosphere)
      commitLocalUpdate(atmosphere, (store) => {
        const viewer = store.get(viewerId)
        const listedThread = store.get(listedThreadId)
        const thread = store.get(supportThreadId)
        if (!viewer || !listedThread || !thread) return
        viewer.setLinkedRecords([thread, listedThread], 'supportThreads')
        thread.setValue('Billing', 'subject')
        const lastMessage = store.create(lastMessageId, 'SupportMessage')
        lastMessage.setValue('Done.', 'plaintextContent')
        thread.setLinkedRecord(lastMessage, 'lastMessage')
      })

      NotificationSubscription(atmosphere, {}, {navigate: jest.fn()})

      const records = atmosphere.getStore().getSource()
      expect(records.get(supportThreadId)).toMatchObject({
        subject: 'Refund for the annual plan',
        unreadCount: 0,
        lastMessageAt: '2026-12-09T09:00:00.000'
      })
      expect(records.get(lastMessageId)).toMatchObject({
        plaintextContent: 'Refunded.',
        editedAt
      })
      expect(records.get(viewerId)?.unreadNotificationCount).toBe(1)
      expect(viewerThreadIds(atmosphere)).toEqual([supportThreadId, listedThreadId])
    })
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
