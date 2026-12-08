import type {FragmentRefs} from 'relay-runtime'
import type {NotificationEnum} from '../../../__generated__/NotificationContentPicker_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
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

const makeNode = (
  type: NotificationEnum,
  facetFields: object,
  status: NotificationStatusEnum = 'UNREAD'
): ListableNotificationNode => ({
  ...facetFields,
  id: 'n1',
  status,
  type,
  createdAt: '2026-12-03T10:00:00.000Z',
  ' $fragmentSpreads': fragmentSpreads
})

const removalFromPlatformFacetFields = {
  __typename: 'NotifyKickedOut',
  evictor: {id: 'user2', preferredName: 'Dana Lee'},
  organization: {id: 'org2', name: 'Globex'},
  team: {id: 'team2', name: 'Platform'}
}
const removalFromPlatform = makeNode('KICKED_OUT', removalFromPlatformFacetFields)

const discussionMentionedInTeam = (teamId: string) =>
  makeNode('DISCUSSION_MENTIONED', {
    __typename: 'NotifyDiscussionMentioned',
    author: null,
    meeting: {name: 'Sprint 42 Retro', team: {id: teamId, name: 'C Team'}}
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

test('carries the status the notification has', () => {
  const readRemoval = makeNode('KICKED_OUT', removalFromPlatformFacetFields, 'READ')
  expect(listNotificationNode(readRemoval, noTeams)).toMatchObject({
    kind: 'listed',
    notification: {status: 'READ'}
  })
})

test('a Page mention is listed, with its Page as the scope', () => {
  const pageMention = makeNode('PAGE_MENTIONED', {
    __typename: 'NotifyPageMentioned',
    mentionAuthor: {preferredName: 'Ana Lopez'},
    page: {id: 'page:7', title: 'Roadmap', isSyncedBlock: false}
  })
  expect(listNotificationNode(pageMention, noTeams)).toMatchObject({
    kind: 'listed',
    notification: {
      id: 'n1',
      searchText: 'Ana Lopez\nRoadmap',
      scope: {kind: 'page', option: {id: 'page:7', name: 'Roadmap'}},
      burstCandidate: null,
      notificationRef: pageMention
    }
  })
})

test('hides a type the page does not show', () => {
  const mention = makeNode('MENTIONED', {__typename: 'NotifyMentioned'})
  expect(listNotificationNode(mention, noTeams)).toEqual({kind: 'hidden'})
})

test('lists a meeting notification for a team the viewer is on', () => {
  const mentionInTeam = discussionMentionedInTeam('team1')
  expect(listNotificationNode(mentionInTeam, new Set(['team1']))).toMatchObject({
    kind: 'listed',
    notification: {id: 'n1', notificationRef: mentionInTeam}
  })
})

test('names a meeting notification for a team the viewer has left', () => {
  const mentionInLeftTeam = discussionMentionedInTeam('team9')
  expect(listNotificationNode(mentionInLeftTeam, new Set(['team1']))).toEqual({
    kind: 'leftTeam',
    id: 'n1'
  })
})
