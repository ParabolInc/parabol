import type {DataLoaderWorker} from '../graphql/graphql'
import {
  isRowBeforeKeyset,
  type KeysetCursor,
  toKeysetCreatedAt
} from '../postgres/queries/keysetCursor'
import getWhatsNewForUser from './getWhatsNewForUser'

const getWhatsNewHistoryRows = async (
  viewerId: string,
  dataLoader: DataLoaderWorker,
  afterCursor: KeysetCursor | null
) => {
  const userEntries = await getWhatsNewForUser(viewerId, dataLoader)
  const historyRows = userEntries.map((userEntry) => ({
    ...userEntry,
    historySource: 'whatsNew' as const,
    id: userEntry.entry.id,
    cursorCreatedAt: toKeysetCreatedAt(userEntry.deliveredAt)
  }))
  return afterCursor
    ? historyRows.filter((historyRow) => isRowBeforeKeyset(historyRow, afterCursor))
    : historyRows
}

export default getWhatsNewHistoryRows
