import {isNotNull} from 'parabol-client/utils/predicates'
import getSupportAuthor from '../../../support/getSupportAuthor'
import getSupportThreadMember from '../../../support/getSupportThreadMember'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId, isSuperUser} from '../../../utils/authorization'
import type {SupportThreadResolvers} from '../resolverTypes'

const SupportThread: SupportThreadResolvers = {
  id: ({id}) => SupportThreadId.join(id),
  organization: ({orgId}, _args, {dataLoader}) =>
    dataLoader.get('organizations').loadNonNull(orgId),
  startedBy: ({id, startedBy}, _args, {dataLoader}) => getSupportAuthor(id, startedBy, dataLoader),
  resolvedBy: ({id, resolvedBy}, _args, {dataLoader}) =>
    getSupportAuthor(id, resolvedBy, dataLoader),
  members: async ({id}, _args, {dataLoader}) => {
    const members = await dataLoader.get('supportThreadMembersByThreadId').load(id)
    const authors = await Promise.all(
      members.map(({userId}) => getSupportAuthor(id, userId, dataLoader))
    )
    return authors.filter(isNotNull)
  },
  messages: ({id}, _args, {authToken, dataLoader}) =>
    dataLoader
      .get(isSuperUser(authToken) ? 'supportMessagesByThreadId' : 'publicSupportMessagesByThreadId')
      .load(id),
  unreadCount: async ({id}, _args, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)
    const [member, messages] = await Promise.all([
      getSupportThreadMember(id, viewerId, dataLoader),
      dataLoader.get('publicSupportMessagesByThreadId').load(id)
    ])
    if (!member) return 0
    const {lastSeenAt} = member
    return messages.filter(
      ({createdBy, createdAt}) => createdBy !== viewerId && (!lastSeenAt || createdAt > lastSeenAt)
    ).length
  }
}

export default SupportThread
