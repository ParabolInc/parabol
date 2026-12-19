import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import {
  insertSupportUser,
  type SeededSupportThread,
  seedSupportThread
} from '../support/__tests__/supportSeed'
import {type PersonalAccessTokenGrants, signUp, toAuthCookie} from './common'

const pg = getKysely()

export const SUPPORT_THREADS = `query SupportThreadsList { viewer { supportThreads { id subject status isStaffStarted unreadCount resolvedAt organization { id } startedBy { userId isStaff } members { userId isStaff } messages { plaintextContent isInternal source author { userId name isStaff } } } } }`

export const CREATE = `mutation CreateSupportThread($orgId: ID!, $content: String!) { createSupportThread(orgId: $orgId, content: $content) { thread { id subject status unreadCount members { userId } messages { plaintextContent author { userId } } } user { id } } }`
export const ADD = `mutation AddSupportMessage($threadId: ID!, $content: String!) { addSupportMessage(threadId: $threadId, content: $content) { thread { id status } message { id plaintextContent author { userId } } user { id } } }`

export const SET_STATUS = `mutation SetSupportThreadStatus($threadId: ID!, $status: SupportThreadStatusEnum!) { setSupportThreadStatus(threadId: $threadId, status: $status) { thread { status resolvedAt resolvedBy { userId } } user { id } } }`
export const SEEN = `mutation SetSupportThreadSeen($threadId: ID!, $messageId: ID!) { setSupportThreadSeen(threadId: $threadId, messageId: $messageId) { thread { id unreadCount } user { id } } }`

export const INBOX = `query SupportInboxPage($filter: SupportInboxFilterEnum!, $search: String, $first: PositiveInt!, $after: String) { viewer { supportInbox { openCount waitingOnUsCount threads(filter: $filter, search: $search, first: $first, after: $after) { edges { cursor node { id subject status lastMessage { author { isStaff } } } } pageInfo { hasNextPage endCursor } } } } }`

export const ADD_MEMBER = `mutation AddSupportThreadMember($threadId: ID!, $userId: ID!) { addSupportThreadMember(threadId: $threadId, userId: $userId) { thread { id members { userId } } user { id } } }`

export const impersonationCookie = (customer: {userId: string; teamId: string}, staffId: string) =>
  toAuthCookie(
    new AuthToken({
      sub: customer.userId,
      tms: [customer.teamId],
      rol: 'impersonate',
      act: {sub: staffId}
    })
  )

export const superUserCookie = (user: {userId: string}) =>
  toAuthCookie(new AuthToken({sub: user.userId, tms: [], rol: 'su'}))

export const allGrants: PersonalAccessTokenGrants = {
  grantedOrgIds: null,
  grantedTeamIds: null,
  grantedPageIds: null
}

const insertStaffUser = async () => {
  const userId = await insertSupportUser('Staff')
  return {
    userId,
    email: `${userId}@example.com`,
    cookie: toAuthCookie(new AuthToken({sub: userId, tms: []}))
  }
}

export const seedForNewCustomer = async () => {
  const [customer, staff] = await Promise.all([signUp(), insertStaffUser()])
  const seededThread = await seedSupportThread({
    orgId: customer.orgId,
    customerId: customer.userId,
    staffId: staff.userId
  })
  return {customer, staff, ...seededThread}
}

export const joinOrg = async (customer: {orgId: string; teamId: string}) => {
  const userId = await insertSupportUser('Teammate')
  await pg
    .insertInto('OrganizationUser')
    .values({id: `${customer.orgId}:${userId}`, orgId: customer.orgId, userId})
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(customer.teamId, userId),
      teamId: customer.teamId,
      userId,
      isLead: false
    })
    .execute()
  return {userId, cookie: toAuthCookie(new AuthToken({sub: userId, tms: [customer.teamId]}))}
}

export const countMemberRows = async (threadId: number, userId: string) => {
  const {count} = await pg
    .selectFrom('SupportThreadMember')
    .select((eb) => eb.fn.countAll().as('count'))
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()
  return Number(count)
}

export const countOrgThreads = async (orgId: string) => {
  const {count} = await pg
    .selectFrom('SupportThread')
    .select((eb) => eb.fn.countAll().as('count'))
    .where('orgId', '=', orgId)
    .executeTakeFirstOrThrow()
  return Number(count)
}

export const snapshotSupportThread = async (
  {threadId}: SeededSupportThread,
  customerId: string
) => {
  const {orgId, status, resolvedAt, resolvedBy, lastMessageAt} = await pg
    .selectFrom('SupportThread')
    .select(['orgId', 'status', 'resolvedAt', 'resolvedBy', 'lastMessageAt'])
    .where('id', '=', threadId)
    .executeTakeFirstOrThrow()
  const [{count: threadsInOrg}, {count: members}, {count: messages}, {lastSeenAt}] =
    await Promise.all([
      pg
        .selectFrom('SupportThread')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('orgId', '=', orgId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportThreadMember')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('threadId', '=', threadId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportMessage')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('threadId', '=', threadId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportThreadMember')
        .select('lastSeenAt')
        .where('threadId', '=', threadId)
        .where('userId', '=', customerId)
        .executeTakeFirstOrThrow()
    ])
  return {
    threadsInOrg: Number(threadsInOrg),
    members: Number(members),
    messages: Number(messages),
    status,
    resolvedAt,
    resolvedBy,
    lastMessageAt,
    lastSeenAt
  }
}
