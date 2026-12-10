import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {UserWhatsNewEntry} from '../../../../whatsNew/getWhatsNewForUser'
import type {GQLContext} from '../../../graphql'
import type {ResolverFn, ResolversParentTypes, UserHistoryArgs} from '../../resolverTypes'
import HistoryItem, {type HistoryItemSource} from '../../types/HistoryItem'
import SupportThread, {type SupportThreadSource} from '../../types/SupportThread'
import WhatsNewEntry from '../../types/WhatsNewEntry'
import {history} from '../history'

const info = {} as GraphQLResolveInfo

const resolveHistory = history as ResolverFn<
  ResolversParentTypes['HistoryConnection'],
  {},
  Pick<GQLContext, 'authToken' | 'dataLoader'>,
  UserHistoryArgs
>

const resolveWhatsNewEntryId = WhatsNewEntry.id as ResolverFn<string, UserWhatsNewEntry, {}, {}>
const resolveSupportThreadId = SupportThread.id as ResolverFn<string, SupportThreadSource, {}, {}>

export const typenameOf = async (node: HistoryItemSource) => {
  const resolver = HistoryItem.__resolveType
  if (typeof resolver !== 'function') throw new Error('resolver must be a function')
  return resolver(node, {} as unknown as GQLContext, info)
}

const graphqlIdOf = async (node: HistoryItemSource) => {
  if (node.historySource === 'whatsNew') return resolveWhatsNewEntryId(node, {}, {}, info)
  if (node.historySource === 'supportThread') return resolveSupportThreadId(node, {}, {}, info)
  return node.id
}

export const insertNotification = async (userId: string, createdAt: Date, id = generateUID()) => {
  await getKysely()
    .insertInto('Notification')
    .values({id, userId, createdAt, type: 'KICKED_OUT'})
    .execute()
  return id
}

export const readHistory = async (
  viewerId: string,
  args: UserHistoryArgs,
  rol: 'su' | null = null
) => {
  const dataLoader = getNewDataLoader('historyTestHelpers')
  try {
    const authToken = new AuthToken({sub: viewerId, tms: [], rol})
    const connection = await resolveHistory({}, args, {authToken, dataLoader}, info)
    const nodes = connection.edges.map(({node}) => node!)
    return {connection, nodes, ids: await Promise.all(nodes.map(graphqlIdOf))}
  } finally {
    dataLoader.dispose()
  }
}

export const readEveryPage = async (viewerId: string, first: number) => {
  const ids: string[] = []
  let after: string | null = null
  for (let pageCount = 0; pageCount < 10; pageCount++) {
    const page: Awaited<ReturnType<typeof readHistory>> = await readHistory(viewerId, {
      first,
      after
    })
    ids.push(...page.ids)
    if (!page.connection.pageInfo.hasNextPage) break
    after = page.connection.pageInfo.endCursor ?? null
  }
  return ids
}
