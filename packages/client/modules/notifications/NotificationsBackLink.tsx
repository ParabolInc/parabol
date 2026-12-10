import {Link} from '@tanstack/react-router'
import backLinkClassName from '../../ui/backLinkClassName'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {ArrowBack} from '../../ui/icons'
import getSelectionSearch from './getSelectionSearch'

interface Props {
  to: '/notifications' | '/notifications/history'
  label: 'Notifications' | 'History'
}

const NotificationsBackLink = ({to, label}: Props) => (
  <div className='sidebar-left:hidden px-4 pt-4'>
    <Link
      to={to}
      search={(prev) => ({...prev, ...getSelectionSearch(null)})}
      activeOptions={{exact: true}}
      className={cn(backLinkClassName, focusOutlineClassName)}
    >
      <ArrowBack className='size-4' />
      <span className='sr-only'>Back to </span>
      {label}
    </Link>
  </div>
)

export default NotificationsBackLink
