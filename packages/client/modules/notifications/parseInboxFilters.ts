import type {InboxFilters} from './filterInboxNotifications'

const parseInboxFilters = (searchStr: string): InboxFilters => ({
  query: new URLSearchParams(searchStr).get('q')?.trim() ?? ''
})

export default parseInboxFilters
