import type {GraphQLResolveInfo} from 'graphql'
import type {GQLContext} from '../../../graphql'
import sendBatchNotificationEmails from '../sendBatchNotificationEmails'

const mockSendEmail = jest.fn(async (_email: {to: string}) => true)
jest.mock('../../../../email/getMailManager', () => ({
  __esModule: true,
  default: () => ({sendEmail: mockSendEmail})
}))
jest.mock('../../../../email/ServerEnvironment', () => ({__esModule: true, default: jest.fn()}))
type SummaryInput = {notificationCount: number; preferredName: string}
const summaryEmail = {subject: 'You have new notifications', html: '', body: ''}
const mockSummaryCreator = jest.fn(async (_summary: SummaryInput) => summaryEmail)
jest.mock('../../../../email/notificationSummaryCreator', () => ({
  __esModule: true,
  default: (summary: SummaryInput) => mockSummaryCreator(summary)
}))
const mockLoggerError = jest.fn()
jest.mock('../../../../utils/Logger', () => ({
  Logger: {error: (...args: unknown[]) => mockLoggerError(...args)}
}))
let mockUserIdsWithRecentUnread: string[] = []
type UnreadNotification = {
  id: string
  type: string
  userId: string
  involvement: null
  teamId: null
  meetingId: string | null
}
const teamInvitation = (id: string, userId: string): UnreadNotification => ({
  id,
  type: 'TEAM_INVITATION',
  userId,
  involvement: null,
  teamId: null,
  meetingId: null
})
const mention = (id: string, userId: string): UnreadNotification => ({
  ...teamInvitation(id, userId),
  type: 'RESPONSE_MENTIONED',
  meetingId: 'meeting1'
})
let mockVisibleUnread: Record<string, UnreadNotification[]> = {}
let mockWaysForMentions: string[] = []
jest.mock('../../../../postgres/getKysely', () => {
  const createBuilder = () => {
    let userId = ''
    const builder = {
      select: () => builder,
      distinct: () => builder,
      where: (column: unknown, _operator?: unknown, value?: unknown) => {
        if (column === 'userId') userId = String(value)
        return builder
      },
      groupBy: () => builder,
      execute: async () =>
        userId
          ? (mockVisibleUnread[userId] ?? [])
          : mockUserIdsWithRecentUnread.map((unreadUserId) => ({userId: unreadUserId}))
    }
    return builder
  }
  return {__esModule: true, default: () => ({selectFrom: () => createBuilder()})}
})

const users = [
  {id: 'activeUser', email: 'active@example.com', preferredName: 'Active', isRemoved: false},
  {
    id: 'deletedUser',
    email: 'DELETED:deletedUser:1794482562652',
    preferredName: 'Deleted',
    isRemoved: true
  },
  {id: 'leftTeamUser', email: 'left@example.com', preferredName: 'Left', isRemoved: false},
  {id: 'otherActiveUser', email: 'other@example.com', preferredName: 'Other', isRemoved: false}
]
const context = {
  dataLoader: {
    get: (loaderName: string) =>
      loaderName === 'users'
        ? {loadMany: async (ids: string[]) => users.filter(({id}) => ids.includes(id))}
        : loaderName === 'newMeetings'
          ? {load: async () => ({teamId: 'team1'})}
          : {load: async () => (loaderName === 'notificationWays' ? mockWaysForMentions : [])}
  }
} as unknown as GQLContext

const resolve = sendBatchNotificationEmails
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

beforeEach(() => {
  jest.clearAllMocks()
  mockUserIdsWithRecentUnread = ['activeUser', 'deletedUser', 'leftTeamUser']
  mockVisibleUnread = {
    activeUser: [
      teamInvitation('invitation1', 'activeUser'),
      teamInvitation('invitation2', 'activeUser')
    ],
    otherActiveUser: [teamInvitation('invitation3', 'otherActiveUser')],
    leftTeamUser: []
  }
  mockWaysForMentions = ['app', 'email']
  mockSendEmail.mockImplementation(async () => true)
  mockSummaryCreator.mockImplementation(async () => summaryEmail)
})

test('sends no notification summary to a removed user', async () => {
  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual(['active@example.com'])
  expect(mockSendEmail).toHaveBeenCalledTimes(1)
  expect(mockSendEmail).toHaveBeenCalledWith(expect.objectContaining({to: 'active@example.com'}))
})

test('sends no summary to someone whose new notifications are all hidden', async () => {
  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual(['active@example.com'])
  expect(mockSendEmail).not.toHaveBeenCalledWith(expect.objectContaining({to: 'left@example.com'}))
  expect(mockSummaryCreator).toHaveBeenCalledTimes(1)
  expect(mockSummaryCreator).toHaveBeenCalledWith(
    expect.objectContaining({preferredName: 'Active', notificationCount: 2})
  )
  expect(mockSummaryCreator).not.toHaveBeenCalledWith(
    expect.objectContaining({preferredName: 'Left'})
  )
})

test('does not report an email the mail provider failed to send', async () => {
  mockSendEmail.mockResolvedValueOnce(false)

  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(mockSendEmail).toHaveBeenCalledTimes(1)
  expect(mockSendEmail).toHaveBeenCalledWith(expect.objectContaining({to: 'active@example.com'}))
  expect(sentTo).toEqual([])
})

test.each([
  [
    'rendering the summary',
    () =>
      mockSummaryCreator.mockImplementation(async ({preferredName}) => {
        if (preferredName === 'Active') throw new Error('render failed')
        return summaryEmail
      })
  ],
  [
    'sending the email',
    () =>
      mockSendEmail.mockImplementation(async ({to}) => {
        if (to === 'active@example.com') throw new Error('send failed')
        return true
      })
  ]
])('still sends everyone else their email when %s fails for one person', async (_step, failFor) => {
  mockUserIdsWithRecentUnread = ['activeUser', 'otherActiveUser']
  failFor()

  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual(['other@example.com'])
  expect(mockSendEmail).toHaveBeenCalledWith(expect.objectContaining({to: 'other@example.com'}))
  expect(mockLoggerError).toHaveBeenCalledTimes(1)
  expect(mockLoggerError).toHaveBeenCalledWith(expect.any(String), expect.any(Error), {
    userId: 'activeUser'
  })
})

test('counts a mention while the user takes mentions by email', async () => {
  mockVisibleUnread.activeUser = [mention('mention1', 'activeUser')]

  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual(['active@example.com'])
  expect(mockSummaryCreator).toHaveBeenCalledWith(
    expect.objectContaining({notificationCount: 1, notificationIds: ['mention1']})
  )
})

test('leaves out what the user turned email off for, and still sends the rest', async () => {
  mockWaysForMentions = ['app']
  mockVisibleUnread.activeUser = [
    mention('mention1', 'activeUser'),
    teamInvitation('invitation1', 'activeUser')
  ]

  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual(['active@example.com'])
  expect(mockSummaryCreator).toHaveBeenCalledWith(
    expect.objectContaining({notificationCount: 1, notificationIds: ['invitation1']})
  )
})

test('sends no summary when everything new is something the user turned email off for', async () => {
  mockWaysForMentions = ['app']
  mockVisibleUnread.activeUser = [mention('mention1', 'activeUser')]

  const sentTo = await resolve({}, {}, context, {} as GraphQLResolveInfo)

  expect(sentTo).toEqual([])
  expect(mockSendEmail).not.toHaveBeenCalled()
})
