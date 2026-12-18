import type {FragmentRefs} from 'relay-runtime'
import type {NotificationEnum} from '../../../__generated__/NotificationContentPicker_notification.graphql'
import listNotificationNode, {type ListableNotificationNode} from '../listNotificationNode'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  readInlineData: (_fragment: unknown, ref: unknown) => ref
}))

const fragmentSpreads: FragmentRefs<
  'NotificationListRow_notification' | 'getNotificationFacets_notification'
> = {
  NotificationListRow_notification: true,
  getNotificationFacets_notification: true
}

const makeNode = (type: NotificationEnum, facetFields: object): ListableNotificationNode => ({
  ...facetFields,
  id: 'n1',
  status: 'UNREAD',
  type,
  createdAt: '2026-12-03T10:00:00.000Z',
  ' $fragmentSpreads': fragmentSpreads
})

const removalFromPlatform = makeNode('KICKED_OUT', {
  __typename: 'NotifyKickedOut',
  evictor: {id: 'user2', preferredName: 'Dana Lee'},
  organization: {id: 'org2', name: 'Globex'},
  team: {id: 'team2', name: 'Platform'}
})

const noTeams: ReadonlySet<string> = new Set()

test('lists a shown type with its facets', () => {
  expect(listNotificationNode(removalFromPlatform, noTeams)).toEqual({
    kind: 'listed',
    notification: {
      id: 'n1',
      status: 'UNREAD',
      createdAt: '2026-12-03T10:00:00.000Z',
      searchText: 'Dana Lee\nPlatform',
      scope: {kind: 'team', option: {id: 'team2', name: 'Platform'}},
      burstCandidate: {
        evictorId: 'user2',
        organizationId: 'org2',
        organizationName: 'Globex',
        teamName: 'Platform'
      },
      burst: null,
      notificationRef: removalFromPlatform
    }
  })
})
