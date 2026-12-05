import type {InboxFilters} from './filterInboxNotifications'

const getInboxFilteredByLabel = ({query}: InboxFilters) => `Filtered by “${query}”`

export default getInboxFilteredByLabel
