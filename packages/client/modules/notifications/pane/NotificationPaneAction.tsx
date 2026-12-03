import {Link} from '@tanstack/react-router'
import {useState} from 'react'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import hrefOptions from '../../../routing/hrefOptions'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import type {NotificationContentAction} from '../content/NotificationContent'

interface Props {
  notificationId: string
  action: NotificationContentAction
}

const NotificationPaneAction = ({notificationId, action}: Props) => {
  const [execute] = useSetNotificationStatusMutation()
  const [hasActed, setHasActed] = useState(false)
  const markClicked = () => {
    execute({variables: {notificationId, status: 'CLICKED'}})
  }
  if ('href' in action) {
    return (
      <Button asChild variant='dialogPrimary' size='md' className={focusOutlineClassName}>
        <Link {...hrefOptions(action.href)} onClick={markClicked}>
          {action.label}
        </Link>
      </Button>
    )
  }
  return (
    <Button
      variant='dialogPrimary'
      size='md'
      aria-disabled={hasActed}
      className={cn(
        focusOutlineClassName,
        'aria-disabled:pointer-events-none aria-disabled:opacity-50'
      )}
      onClick={() => {
        if (hasActed) return
        setHasActed(true)
        markClicked()
        action.onAct()
      }}
    >
      {action.label}
    </Button>
  )
}

export default NotificationPaneAction
