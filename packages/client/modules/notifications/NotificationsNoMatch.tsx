import InboxTextButton from './InboxTextButton'

interface Props {
  message: string
  clearLabel: string
  onClear: () => void
}

const NotificationsNoMatch = ({message, clearLabel, onClear}: Props) => (
  <div className='flex flex-col items-center gap-1.5 px-8 py-12 text-center'>
    <p className='m-0 font-semibold text-fg-primary text-sm'>{message}</p>
    <InboxTextButton onClick={onClear}>{clearLabel}</InboxTextButton>
  </div>
)

export default NotificationsNoMatch
