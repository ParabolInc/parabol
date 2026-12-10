import type {DataLoaderWorker} from '../graphql/graphql'
import type {NotificationScope} from '../postgres/isNotificationInScope'
import {
  isRowBeforeKeyset,
  type KeysetCursor,
  toKeysetCreatedAt
} from '../postgres/queries/keysetCursor'
import type {SupportThread} from '../postgres/types'
import getViewerSupportThreads from './getViewerSupportThreads'
import isSupportChatOn from './isSupportChatOn'
import SupportThreadId from './SupportThreadId'

export type SupportHistoryRow = {
  historySource: 'supportThread'
  id: string
  cursorCreatedAt: string
  supportThread: SupportThread
}

export default async function getSupportHistoryRows(
  viewerId: string,
  dataLoader: DataLoaderWorker,
  scope: NotificationScope | null,
  afterCursor: KeysetCursor | null
): Promise<SupportHistoryRow[]> {
  if (!isSupportChatOn()) return []
  if (scope && !('orgIds' in scope)) return []
  const viewerThreads = await getViewerSupportThreads(viewerId, dataLoader)
  const historyRows = viewerThreads
    .filter(({thread}) => !scope || scope.orgIds.includes(thread.orgId))
    .map(({thread}) => ({
      historySource: 'supportThread' as const,
      id: SupportThreadId.join(thread.id),
      cursorCreatedAt: toKeysetCreatedAt(thread.lastMessageAt),
      supportThread: thread
    }))
  return afterCursor
    ? historyRows.filter((historyRow) => isRowBeforeKeyset(historyRow, afterCursor))
    : historyRows
}
