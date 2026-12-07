import {Link} from '@tanstack/react-router'
import {useState} from 'react'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import hrefOptions from '../../../routing/hrefOptions'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import type {NotificationContentAction} from '../content/NotificationContent'
import paneActionButtonClassName from './paneActionButtonClassName'
import paneButtonLabelWrapClassName from './paneButtonLabelWrapClassName'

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
  const labelWrapClassName = action.wrapLabel && paneButtonLabelWrapClassName
  if ('href' in action) {
    return (
      <Button
        asChild
        variant='dialogPrimary'
        size='md'
        className={cn(focusOutlineClassName, labelWrapClassName)}
      >
        <Link {...hrefOptions(action.href)} preload={false} onClick={markClicked}>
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
      className={cn(paneActionButtonClassName, labelWrapClassName)}
      onClick={() => {
        if (hasActed) return
        setHasActed(true)
        markClicked()
        action.onAct(() => setHasActed(false))
      }}
    >
      {action.label}
    </Button>
  )
}

export default NotificationPaneAction
