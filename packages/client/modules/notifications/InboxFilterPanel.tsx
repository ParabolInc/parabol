import type {RefObject} from 'react'
import SearchQueryInput from '../../components/SearchQueryInput'
import keepNotificationsArrival from './keepNotificationsArrival'

interface Props {
  panelId: string
  searchInputRef: RefObject<HTMLInputElement | null>
}

const InboxFilterPanel = ({panelId, searchInputRef}: Props) => (
  <div id={panelId} className='border-hairline border-b px-4 py-3'>
    <SearchQueryInput
      label='Search Inbox'
      historyState={keepNotificationsArrival}
      inputRef={searchInputRef}
    />
  </div>
)

export default InboxFilterPanel
