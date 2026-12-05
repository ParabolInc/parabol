import InboxTextButton from './InboxTextButton'

interface Props {
  onClear: () => void
}

const InboxNoMatch = ({onClear}: Props) => (
  <div className='flex flex-col items-center gap-1.5 px-8 py-12 text-center'>
    <p className='m-0 font-semibold text-fg-primary text-sm'>Nothing in Inbox matches</p>
    <InboxTextButton onClick={onClear}>Clear search and filters</InboxTextButton>
  </div>
)

export default InboxNoMatch
