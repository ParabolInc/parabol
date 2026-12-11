import {cn} from '../../../../ui/cn'
import {notificationTeamColumnClassName} from './notificationTeamColumns'

const headerClassName = 'font-semibold text-fg-primary text-xs leading-4'

const NotificationTeamsHeader = () => (
  <div className='flex items-center gap-x-4 py-2 pr-3 pl-4'>
    <span className={cn(headerClassName, 'min-w-0 flex-1 sm:w-40 sm:flex-none')}>Team</span>
    <span className={cn(headerClassName, 'hidden min-w-0 flex-1 sm:block')}>Posts to</span>
    <span className={cn(headerClassName, notificationTeamColumnClassName)}>Settings</span>
    <span className={cn(headerClassName, notificationTeamColumnClassName)}>Notify me</span>
  </div>
)

export default NotificationTeamsHeader
