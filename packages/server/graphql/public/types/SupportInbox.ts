import {GraphQLError} from 'graphql'
import SupportInboxCursor from '../../../support/SupportInboxCursor'
import selectSupportInboxThreads from '../../../support/selectSupportInboxThreads'
import type {SupportInboxResolvers} from '../resolverTypes'

export type SupportInboxSource = Record<string, never>

export const SUPPORT_INBOX_PAGE_LIMIT = 50

const SupportInbox: SupportInboxResolvers = {
  openCount: async (_source, _args, {dataLoader}) =>
    (await dataLoader.get('supportInboxCounts').load('all')).openCount,
  waitingOnUsCount: async (_source, _args, {dataLoader}) =>
    (await dataLoader.get('supportInboxCounts').load('all')).waitingOnUsCount,
  threads: async (_source, {filter, search, first, after}, {dataLoader}) => {
    if (first < 1 || first > SUPPORT_INBOX_PAGE_LIMIT) {
      throw new GraphQLError(`first must be from 1 to ${SUPPORT_INBOX_PAGE_LIMIT}`, {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
    const afterThread = after == null ? null : SupportInboxCursor.split(after)
    if (after != null && !afterThread) {
      throw new GraphQLError('That cursor is not valid', {extensions: {code: 'BAD_USER_INPUT'}})
    }
    const rows = await selectSupportInboxThreads({
      filter,
      search: search ?? null,
      first,
      after: afterThread
    }).execute()
    const supportThreads = dataLoader.get('supportThreads')
    rows.forEach((row) => {
      supportThreads.clear(row.id).prime(row.id, row)
    })
    const edges = rows
      .slice(0, first)
      .map((node) => ({cursor: SupportInboxCursor.join(node), node}))
    return {
      edges,
      pageInfo: {
        hasNextPage: rows.length > first,
        hasPreviousPage: false,
        startCursor: edges[0]?.cursor ?? null,
        endCursor: edges.at(-1)?.cursor ?? null
      }
    }
  }
}

export default SupportInbox
