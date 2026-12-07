import {FilterList} from '../../ui/icons'
import InboxTextButton from './InboxTextButton'

interface Props {
  label: string
  onClear: () => void
}

const InboxFilteredBy = ({label, onClear}: Props) => (
  <div className='flex items-center gap-2 border-hairline border-b px-4 py-2 text-fg-secondary text-xs'>
    <FilterList className='size-4 shrink-0' />
    <span className='min-w-0 flex-1 break-words'>{label}</span>
    <InboxTextButton onClick={onClear}>Clear</InboxTextButton>
  </div>
)

export default InboxFilteredBy
