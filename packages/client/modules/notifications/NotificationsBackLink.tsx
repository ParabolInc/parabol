import {Link} from '@tanstack/react-router'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {ArrowBack} from '../../ui/icons'

const NotificationsBackLink = () => (
  <Link
    to='/notifications'
    search={(prev) => ({...prev, notification: undefined})}
    activeOptions={{exact: true}}
    className={cn(
      'inline-flex sidebar-left:hidden w-fit items-center gap-1 px-4 pt-4 text-accent-strong text-sm',
      focusOutlineClassName
    )}
  >
    <ArrowBack className='size-4' />
    <span className='sr-only'>Back to </span>Notifications
  </Link>
)

export default NotificationsBackLink
