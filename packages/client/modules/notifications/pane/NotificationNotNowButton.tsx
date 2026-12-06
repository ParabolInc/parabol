import {useNavigate} from '@tanstack/react-router'
import useBreakpoint from '../../../hooks/useBreakpoint'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import {Breakpoint} from '../../../types/constEnums'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import revealNotificationRow from '../revealNotificationRow'

const NOT_NOW_LABEL = 'Not now'

interface Props {
  notificationId: string
}

const NotificationNotNowButton = ({notificationId}: Props) => {
  const [setNotificationStatus] = useSetNotificationStatusMutation()
  const navigate = useNavigate()
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const putAside = () => {
    setNotificationStatus({variables: {notificationId, status: 'CLICKED'}})
    revealNotificationRow(notificationId, {shouldFocus: true})
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: undefined}),
      replace: isWide
    })
  }
  return (
    <Button
      variant='ghost'
      size='md'
      className={cn('text-fg-primary', focusOutlineClassName)}
      onClick={putAside}
    >
      {NOT_NOW_LABEL}
    </Button>
  )
}

export default NotificationNotNowButton
