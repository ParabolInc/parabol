import type {InboxFilters} from './filterInboxNotifications'
import parseScopeFilter from './scope/parseScopeFilter'

const parseInboxFilters = (searchStr: string): InboxFilters => ({
  query: new URLSearchParams(searchStr).get('q')?.trim() ?? '',
  scope: parseScopeFilter(searchStr)
})

export default parseInboxFilters
