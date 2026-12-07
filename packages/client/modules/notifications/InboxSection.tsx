import {useId} from 'react'
import {cn} from '../../ui/cn'
import menuSectionTitleClass from '../../ui/Menu/menuSectionTitleClass'
import NotificationListRow from './NotificationListRow'
import type {InboxNotification} from './useInboxNotifications'

interface Props {
  heading: string
  notifications: readonly InboxNotification[]
  selectedId: string | null
  isWide: boolean
  now: number
}

const InboxSection = ({heading, notifications, selectedId, isWide, now}: Props) => {
  const headingId = useId()
  return (
    <>
      <div className='flex items-baseline justify-between'>
        <h2 id={headingId} className={cn(menuSectionTitleClass, 'm-0 pt-3')}>
          {heading}
        </h2>
      </div>
      <ul aria-labelledby={headingId} className='m-0 list-none p-0'>
        {notifications.map(({id, notificationRef, burst}) => (
          <li key={burst?.notificationIds.at(-1) ?? id}>
            <NotificationListRow
              notification={notificationRef}
              isSelected={id === selectedId}
              now={now}
              replace={isWide}
              burst={burst}
            />
          </li>
        ))}
      </ul>
    </>
  )
}

export default InboxSection
