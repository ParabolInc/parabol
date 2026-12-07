import {cn} from '../../ui/cn'

const notificationsListColumnClassName = (isPaneOpen: boolean) =>
  cn(
    'sidebar-left:flex min-h-0 sidebar-left:w-100 w-full sidebar-left:shrink-0 flex-col border-hairline sidebar-left:border-r bg-surface-card',
    isPaneOpen ? 'hidden' : 'flex'
  )

export default notificationsListColumnClassName
