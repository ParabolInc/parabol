import {isNotNull} from 'parabol-client/utils/predicates'
import type {SupportThread as SupportThreadDB} from '../../../postgres/types'
import getIsSupportStaffOnline from '../../../support/getIsSupportStaffOnline'
import getSupportAuthor from '../../../support/getSupportAuthor'
import getSupportThreadMember from '../../../support/getSupportThreadMember'
import getSupportTypingAuthors from '../../../support/getSupportTypingAuthors'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId, isSuperUser} from '../../../utils/authorization'
import type {SupportThreadResolvers} from '../resolverTypes'

export type SupportThreadSource = SupportThreadDB & {isStaffOnline?: boolean}

const SupportThread: SupportThreadResolvers = {
  id: ({id}) => SupportThreadId.join(id),
  organization: ({orgId}, _args, {dataLoader}) =>
    dataLoader.get('organizations').loadNonNull(orgId),
  startedBy: ({id, startedBy}, _args, {authToken, dataLoader}) =>
    getSupportAuthor(id, startedBy, dataLoader, authToken),
  resolvedBy: ({id, resolvedBy}, _args, {authToken, dataLoader}) =>
    getSupportAuthor(id, resolvedBy, dataLoader, authToken),
  members: async ({id}, _args, {authToken, dataLoader}) => {
    const members = await dataLoader.get('supportThreadMembersByThreadId').load(id)
    const authors = await Promise.all(
      members.map(({userId}) => getSupportAuthor(id, userId, dataLoader, authToken))
    )
    return authors.filter(isNotNull)
  },
  messages: ({id}, _args, {authToken, dataLoader}) =>
    dataLoader
      .get(isSuperUser(authToken) ? 'supportMessagesByThreadId' : 'publicSupportMessagesByThreadId')
      .load(id),
  lastMessage: async ({id}, _args, {dataLoader}) =>
    (await dataLoader.get('publicSupportMessagesByThreadId').load(id)).at(-1) ?? null,
  unreadCount: async ({id}, _args, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)
    const [member, messages] = await Promise.all([
      getSupportThreadMember(id, viewerId, authToken, dataLoader),
      dataLoader.get('publicSupportMessagesByThreadId').load(id)
    ])
    if (!member) return 0
    const {lastSeenAt} = member
    return messages.filter(
      ({createdBy, createdAt}) => createdBy !== viewerId && (!lastSeenAt || createdAt > lastSeenAt)
    ).length
  },
  typingAuthors: ({id}, _args, {authToken, dataLoader}) =>
    getSupportTypingAuthors(id, authToken, dataLoader),
  isStaffOnline: ({id, isStaffOnline}, _args, {dataLoader}) =>
    isStaffOnline ?? getIsSupportStaffOnline(id, dataLoader)
}

export default SupportThread
