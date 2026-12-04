import {Link} from '@tanstack/react-router'
import backLinkClassName from '../../ui/backLinkClassName'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {ArrowBack} from '../../ui/icons'

const NotificationsBackLink = () => (
  <div className='sidebar-left:hidden px-4 pt-4'>
    <Link
      to='/notifications'
      search={(prev) => ({...prev, notification: undefined})}
      activeOptions={{exact: true}}
      className={cn(backLinkClassName, focusOutlineClassName)}
    >
      <ArrowBack className='size-4' />
      <span className='sr-only'>Back to </span>Notifications
    </Link>
  </div>
)

export default NotificationsBackLink
