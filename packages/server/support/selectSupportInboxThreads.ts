import {selectSupportThreads} from '../postgres/select'
import {
  isWaitingOnStaff,
  matchesSupportInboxSearch,
  normalizeSupportInboxSearch
} from './supportInboxConditions'

export type SupportInboxFilter = 'open' | 'waitingOnUs' | 'resolved'

export interface SupportInboxThreadsOptions {
  filter: SupportInboxFilter
  search: string | null
  first: number
  after: {lastMessageAt: Date; threadId: number} | null
}

export default function selectSupportInboxThreads({
  filter,
  search,
  first,
  after
}: SupportInboxThreadsOptions) {
  const term = normalizeSupportInboxSearch(search)
  const threadsInTab = selectSupportThreads()
    .where('status', '=', filter === 'resolved' ? 'resolved' : 'open')
    .$if(filter === 'waitingOnUs', (qb) => qb.where(isWaitingOnStaff))
  const matchingThreads = term ? threadsInTab.where(matchesSupportInboxSearch(term)) : threadsInTab
  const threadsAfterCursor = after
    ? matchingThreads
        .where('lastMessageAt', '<=', after.lastMessageAt)
        .where(({eb, refTuple, tuple}) =>
          eb(refTuple('lastMessageAt', 'id'), '<', tuple(after.lastMessageAt, after.threadId))
        )
    : matchingThreads
  return threadsAfterCursor
    .orderBy('lastMessageAt', 'desc')
    .orderBy('id', 'desc')
    .limit(first + 1)
}
