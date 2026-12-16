import {Button} from '../../ui/Button/Button'
import {Error as ErrorIcon} from '../../ui/icons'
import type {PendingMessageAction} from './getPendingMessageCopy'

interface Props {
  statusText: string | null
  actions: PendingMessageAction[]
  onAction: (action: PendingMessageAction) => void
}

const SupportPendingMessageStatus = ({statusText, actions, onAction}: Props) => {
  if (actions.length === 0) {
    return (
      <p role='status' className='m-0 text-fg-secondary text-xs'>
        {statusText}
      </p>
    )
  }
  return (
    <div role='alert' className='mt-1 flex flex-wrap items-center gap-2'>
      <ErrorIcon className='shrink-0 text-base text-fg-error' />
      <span className='font-semibold text-fg-primary text-xs'>{statusText}</span>
      {actions.map((action) => (
        <Button
          key={action}
          variant={action === 'Try again' ? 'outline' : 'flat'}
          size='sm'
          onClick={() => onAction(action)}
        >
          {action}
        </Button>
      ))}
    </div>
  )
}

export default SupportPendingMessageStatus
