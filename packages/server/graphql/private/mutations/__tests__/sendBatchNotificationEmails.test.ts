import type {GraphQLResolveInfo} from 'graphql'
import type {GQLContext} from '../../../graphql'
import sendBatchNotificationEmails from '../sendBatchNotificationEmails'

const mockSendEmail = jest.fn(async () => true)
jest.mock('../../../../email/getMailManager', () => ({
  __esModule: true,
  default: () => ({sendEmail: mockSendEmail})
}))
jest.mock('../../../../email/ServerEnvironment', () => ({__esModule: true, default: jest.fn()}))
type SummaryInput = {notificationCount: number; preferredName: string}
const mockSummaryCreator = jest.fn(async (_summary: SummaryInput) => ({
  subject: 'You have new notifications',
  html: '',
  body: ''
}))
jest.mock('../../../../email/notificationSummaryCreator', () => ({
  __esModule: true,
  default: (summary: SummaryInput) => mockSummaryCreator(summary)
}))
jest.mock('../../../../postgres/getKysely', () => {
  const usersWithRecentUnread = [
    {userId: 'activeUser'},
    {userId: 'deletedUser'},
    {userId: 'leftTeamUser'}
  ]
  const visibleUnreadCounts: Record<string, string> = {activeUser: '2', leftTeamUser: '0'}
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
      execute: async () => usersWithRecentUnread,
      executeTakeFirstOrThrow: async () => ({visibleUnreadCount: visibleUnreadCounts[userId]})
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
  {id: 'leftTeamUser', email: 'left@example.com', preferredName: 'Left', isRemoved: false}
]
const context = {
  dataLoader: {
    get: (loaderName: string) =>
      loaderName === 'users'
        ? {loadMany: async (ids: string[]) => users.filter(({id}) => ids.includes(id))}
        : {load: async () => []}
  }
} as unknown as GQLContext

const resolve = sendBatchNotificationEmails
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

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
