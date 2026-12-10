import Badge from '../../../components/Badge/Badge'
import getUnreadCountBadgeText from '../getUnreadCountBadgeText'

interface Props {
  unreadCount: number
}

const SupportUnreadCount = ({unreadCount}: Props) => {
  if (unreadCount === 0) return null
  return (
    <>
      <Badge aria-hidden className='bg-surface-selected text-fg-selected shadow-none'>
        {getUnreadCountBadgeText(unreadCount)}
      </Badge>
      <span className='sr-only'>
        {unreadCount === 1 ? '1 unread message' : `${unreadCount} unread messages`}
      </span>
    </>
  )
}

export default SupportUnreadCount
