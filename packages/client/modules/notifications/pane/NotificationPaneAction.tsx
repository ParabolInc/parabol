import {useState} from 'react'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import type {NotificationContentAction} from '../content/NotificationContent'
import PaneLinkButton from './PaneLinkButton'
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
  if ('href' in action) {
    return (
      <PaneLinkButton
        label={action.label}
        href={action.href}
        onClick={markClicked}
        wrapLabel={action.wrapLabel}
      />
    )
  }
  return (
    <Button
      variant='dialogPrimary'
      size='md'
      aria-disabled={hasActed}
      className={cn(paneActionButtonClassName, action.wrapLabel && paneButtonLabelWrapClassName)}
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
