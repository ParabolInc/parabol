import type {Ref} from 'react'
import InboxTextButton from './InboxTextButton'

interface Props {
  message: string
  clearLabel: string
  onClear: () => void
  clearButtonRef?: Ref<HTMLButtonElement>
}

const NotificationsNoMatch = ({message, clearLabel, onClear, clearButtonRef}: Props) => (
  <div className='flex flex-col items-center gap-1.5 px-8 py-12 text-center'>
    <p className='m-0 font-semibold text-fg-primary text-sm'>{message}</p>
    <InboxTextButton ref={clearButtonRef} onClick={onClear}>
      {clearLabel}
    </InboxTextButton>
  </div>
)

export default NotificationsNoMatch
