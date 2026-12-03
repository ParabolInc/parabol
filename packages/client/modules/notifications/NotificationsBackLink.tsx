import {Link} from '@tanstack/react-router'
import backLinkClassName from '../../ui/backLinkClassName'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {ArrowBack} from '../../ui/icons'

const NotificationsBackLink = () => (
  <Link
    to='/notifications'
    search={(prev) => ({...prev, notification: undefined})}
    activeOptions={{exact: true}}
    className={cn(backLinkClassName, 'sidebar-left:hidden px-4 pt-4', focusOutlineClassName)}
  >
    <ArrowBack className='size-4' />
    <span className='sr-only'>Back to </span>Notifications
  </Link>
)

export default NotificationsBackLink
